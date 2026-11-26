import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { groundDecision } from '../backend/src/services/groundedAction.service';
import { AgentRuntime } from '../frontend/src/agent/agentRuntime';
import { ExtensionClient } from '../frontend/src/messaging/client';
import { BackendApiClient } from '../frontend/src/services/api';
import { VoiceService } from '../backend/src/services/voice.service';
import type { AgentStepRequest } from '../backend/src/types/index';

const page = {
  snapshotId: 'snapshot-1', tabId: 1, url: 'https://example.test/jobs', title: 'Jobs', timestamp: Date.now(),
  readyState: 'complete', signature: 'before', text: 'Junior developer Apply', viewport: { width: 800, height: 600, scrollX: 0, scrollY: 0 }, limitations: [],
  elements: [{ elementId: 'e1', tag: 'button', role: '', label: 'Apply', required: false, disabled: false, rect: { x: 20, y: 20, width: 100, height: 30 } }]
};
const request: AgentStepRequest = { taskId: 't', goal: 'Apply for this job', stepNumber: 1, previousActions: [], currentUrl: page.url, screenshot: 'image', observation: page };
test('text-only or empty model response never means completion', () => {
  assert.equal(groundDecision(request, undefined, 'Done!').outcome, 'blocked');
  assert.equal(groundDecision(request).isFinished, false);
});
test('completion requires current page evidence', () => {
  assert.equal(groundDecision(request, { name: 'finishTask', args: { message: 'Done', evidence: 'Application submitted' } }).outcome, 'blocked');
  const confirmed = { ...request, observation: { ...page, text: 'Application submitted successfully' } };
  assert.equal(groundDecision(confirmed, { name: 'finishTask', args: { message: 'Done', evidence: 'Application submitted successfully' } }).outcome, 'completed');
});
test('unknown targets, unavailable page, disabled fields and guessed selectors fail closed', () => {
  for (const args of [{ selector: '#apply' }, { elementId: 'invented' }]) assert.equal(groundDecision(request, { name: 'click', args }).outcome, 'blocked');
  assert.equal(groundDecision({ ...request, observation: undefined }, { name: 'click', args: { elementId: 'e1' } }).outcome, 'blocked');
  assert.equal(groundDecision({ ...request, screenshot: undefined }, { name: 'click', args: { elementId: 'e1' } }).outcome, 'blocked');
});
test('trusted observation replaces model-supplied bindings and final submit is confirmed', () => {
  const step = groundDecision(request, { name: 'click', args: { elementId: 'e1', snapshotId: 'fake', expectedTabId: 99 } });
  assert.equal(step.toolCall?.params.snapshotId, page.snapshotId);
  assert.equal(step.toolCall?.params.expectedTabId, 1);
  assert.equal(step.requiresConfirmation, false);
  const submit = { ...request, observation: { ...page, elements: [{ ...page.elements[0], label: 'Submit application' }] } };
  assert.equal(groundDecision(submit, { name: 'click', args: { elementId: 'e1' } }).requiresConfirmation, true);
});

const execute = ExtensionClient.executeTool;
const plan = BackendApiClient.planStep;
afterEach(() => { ExtensionClient.executeTool = execute; BackendApiClient.planStep = plan; });
const callbacks = { onTaskUpdate() {}, onLog() {} };
function mockBrowser() {
  const actions: string[] = [];
  ExtensionClient.executeTool = (async (name: string) => {
    if (name === 'observeBrowser') return { success: true, data: { page, screenshot: 'image', currentUrl: page.url, currentTitle: page.title, tabId: 1 } };
    if (name === 'getCurrentTab') return { success: true, data: { id: 1, url: page.url } };
    actions.push(name);
    return { success: true, data: { dispatched: true } };
  }) as typeof execute;
  return actions;
}
const click = { thought: 'Open job', isFinished: false, outcome: 'continue' as const, toolCall: { name: 'click' as const, params: { elementId: 'e1' } } };
test('stop during planning prevents a late click and rejects overlapping tasks', async () => {
  const actions = mockBrowser();
  let resolve!: (value: typeof click) => void;
  let entered!: () => void;
  const planning = new Promise<void>(r => entered = r);
  BackendApiClient.planStep = () => { entered(); return new Promise(r => resolve = r); };
  const runtime = new AgentRuntime();
  const running = runtime.startTask('Apply', callbacks);
  await planning;
  await assert.rejects(runtime.startTask('Another task', callbacks), /already running/);
  runtime.stopTask(); resolve(click);
  assert.equal((await running).status, 'cancelled');
  assert.deepEqual(actions, []);
});
test('stop while approval is pending unblocks the task without executing', async () => {
  const actions = mockBrowser();
  BackendApiClient.planStep = async () => ({ ...click, requiresConfirmation: true });
  const runtime = new AgentRuntime();
  const task = await runtime.startTask('Submit', { ...callbacks, onTaskUpdate(t) { if (t.status === 'waiting_confirmation') runtime.stopTask(); } });
  assert.equal(task.status, 'cancelled'); assert.deepEqual(actions, []);
});
test('three unchanged actions stop the loop and record verification', async () => {
  const actions = mockBrowser();
  BackendApiClient.planStep = async () => click;
  const task = await new AgentRuntime().startTask('Apply', callbacks);
  assert.equal(task.status, 'failed'); assert.equal(actions.length, 3);
  assert.match(task.actions[0].verification!, /No observable page change/);
});
test('tab switching during reasoning prevents execution', async () => {
  const actions = mockBrowser();
  BackendApiClient.planStep = async () => {
    ExtensionClient.executeTool = (async () => ({ success: true, data: { id: 2, url: 'https://other.test' } })) as typeof execute;
    return click;
  };
  const task = await new AgentRuntime().startTask('Apply', callbacks);
  assert.equal(task.status, 'failed'); assert.deepEqual(actions, []);
});

test('job workflow observes after each step and completes only after submission evidence', async () => {
  let phase = 0;
  let observations = 0;
  const trace: string[] = [];
  ExtensionClient.executeTool = (async (name: string) => {
    if (name === 'observeBrowser') {
      observations++;
      return { success: true, data: { page: { ...page, signature: 'phase-' + phase, text: phase === 2 ? 'Application submitted successfully' : page.text }, screenshot: 'image', currentUrl: page.url, currentTitle: page.title, tabId: 1 } };
    }
    if (name === 'getCurrentTab') return { success: true, data: { id: 1, url: page.url } };
    trace.push(name); phase++;
    return { success: true, data: { dispatched: true } };
  }) as typeof execute;
  BackendApiClient.planStep = async req => {
    if (phase === 0) return click;
    assert.ok(req.previousActions.at(-1)?.verification, 'Previous action result is included before planning again');
    if (phase === 1) return { ...click, requiresConfirmation: true };
    return { thought: 'Confirmed', outcome: 'completed', isFinished: true, evidence: 'Application submitted successfully', finalMessage: 'Application submitted.' };
  };
  const runtime = new AgentRuntime();
  const task = await runtime.startTask('Apply for the job', { ...callbacks, onTaskUpdate(t) { if (t.status === 'waiting_confirmation') runtime.approvePendingAction(); } });
  assert.equal(task.status, 'completed'); assert.equal(observations, 4); assert.deepEqual(trace, ['click', 'click']);
});

test('completion is rejected if the page changes while the model is reasoning', async () => {
  mockBrowser();
  BackendApiClient.planStep = async () => {
    ExtensionClient.executeTool = (async () => ({ success: true, data: { page: { ...page, signature: 'different' }, tabId: 1 } })) as typeof execute;
    return { thought: 'Done', isFinished: true, outcome: 'completed', evidence: 'Junior developer' };
  };
  const task = await new AgentRuntime().startTask('Read the title', callbacks);
  assert.equal(task.status, 'failed');
  assert.match(task.finalResponse!, /changed before completion/);
});

test('tool failures retain actual errors for the next planning step', async () => {
  mockBrowser();
  const original = ExtensionClient.executeTool;
  ExtensionClient.executeTool = (async (name: string, params: any) => name === 'click' ? { success: false, error: { message: 'Target covered by dialog' } } : original(name as any, params)) as typeof execute;
  let calls = 0;
  BackendApiClient.planStep = async req => {
    if (calls++ === 0) return click;
    assert.equal(req.previousActions[0].error, 'Target covered by dialog');
    return { thought: 'Need help', isFinished: false, outcome: 'blocked', finalMessage: 'Please dismiss the dialog.' };
  };
  const task = await new AgentRuntime().startTask('Apply', callbacks);
  assert.equal(task.status, 'blocked'); assert.equal(task.actions.length, 1);
});

test('push-to-talk passes the actual spoken goal, never a placeholder or a blind click', async () => {
  const service = new VoiceService({ processVoiceWithTools: async () => ({ functionCall: { name: 'runBrowserTask', args: { goal: 'Apply for the internship on this page' } } }) } as any);
  const result = await service.processVoiceInput({ audioBase64: 'audio', mimeType: 'audio/webm' });
  assert.equal(result.transcript, 'Apply for the internship on this page');
  assert.equal(result.toolCall?.name, 'runBrowserTask');
  const bad = new VoiceService({ processVoiceWithTools: async () => ({ functionCall: { name: 'click', args: {} } }) } as any);
  await assert.rejects(bad.processVoiceInput({ audioBase64: 'audio', mimeType: 'audio/webm' }), /transcribe/);
});
