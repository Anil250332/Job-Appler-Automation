import type { AgentStepRequest, AgentStepResponse, ToolName } from '../types/index.js';
import { SafetyService } from './safety.service.js';

export function blocked(message: string): AgentStepResponse {
  return { thought: message, isFinished: false, outcome: 'blocked', finalMessage: message };
}

export function groundDecision(request: AgentStepRequest, call?: { name: string; args: Record<string, unknown> }, text?: string): AgentStepResponse {
  if (!call) return blocked(text || 'Planner returned no action or verified completion. Please clarify the goal.');
  const p = { ...call.args };
  const page = request.observation;
  if (call.name === 'blockTask') return blocked(String(p.message || 'User input is required.'));
  if (call.name === 'finishTask') {
    const evidence = typeof p.evidence === 'string' ? p.evidence.trim() : '';
    if (!page || !request.screenshot || page.url !== request.currentUrl || evidence.length < 4 || !page.text.toLowerCase().includes(evidence.toLowerCase())) {
      return blocked('Completion could not be verified against the current page.');
    }
    return { thought: text || evidence, isFinished: true, outcome: 'completed', evidence, finalMessage: String(p.message || evidence) };
  }
  const targeted = ['click', 'typeText', 'selectOption', 'setChecked', 'pressKey'].includes(call.name);
  const allowed = ['openTab', 'navigate', 'getTabs', 'switchTab', 'closeTab', 'readPage', 'scroll', 'goBack', 'goForward', 'reloadTab'];
  if (!targeted && !allowed.includes(call.name)) return blocked(`Unsupported planner tool: ${call.name}`);
  if (!page && !['openTab', 'navigate', 'getTabs', 'switchTab'].includes(call.name)) return blocked('No usable page observation. Cannot act blindly.');
  if (page && (!request.screenshot || page.url !== request.currentUrl)) return blocked('Screenshot and page observation are missing or inconsistent.');
  let target;
  if (targeted) {
    target = page?.elements.find(el => el.elementId === p.elementId);
    if (!target || target.disabled) return blocked('The selected target is absent or disabled. Observe again.');
    if (call.name === 'typeText' && (typeof p.text !== 'string' || !['input', 'textarea'].includes(target.tag) && target.role !== 'textbox')) return blocked('Typing requires an observed text field and text.');
    if (call.name === 'typeText' && ['password', 'file', 'checkbox', 'radio'].includes(target.type || '')) return blocked('This field needs a dedicated tool or manual input.');
    if (call.name === 'selectOption' && (target.tag !== 'select' || !target.options?.some(o => o.value === p.value && !o.disabled))) return blocked('Selected dropdown value is not available.');
    if (call.name === 'setChecked' && (!['checkbox', 'radio'].includes(target.type || '') || typeof p.checked !== 'boolean')) return blocked('Invalid checkbox/radio target or state.');
    if (call.name === 'pressKey' && !['Enter', 'Escape'].includes(String(p.key))) return blocked('Unsupported keyboard action; select an observed control directly.');
    delete p.selector; delete p.x; delete p.y;
    if (call.name === 'click') delete p.text;
  }
  if (['openTab', 'navigate'].includes(call.name)) {
    try { if (!['http:', 'https:'].includes(new URL(String(p.url)).protocol)) return blocked('Only http(s) navigation is supported.'); }
    catch { return blocked('Planner returned an invalid URL.'); }
  }
  if (call.name === 'switchTab' && (!Number.isInteger(p.tabId) || Number(p.tabId) < 0)) return blocked('A valid tab ID is required.');
  if (['switchTab', 'closeTab'].includes(call.name) && p.tabId !== undefined && p.tabId !== page?.tabId) {
    const knownTabs = request.previousActions.filter(a => a.toolName === 'getTabs' && a.success && Array.isArray(a.result)).flatMap(a => a.result as { id?: number }[]);
    if (!knownTabs.some(tab => tab.id === p.tabId)) return blocked('Read getTabs before selecting a different tab ID.');
  }
  // Do not let unrelated model arguments redirect an action away from the observed page.
  if (!['switchTab', 'closeTab'].includes(call.name)) delete p.tabId;
  if (call.name === 'scroll') delete p.selector;
  if (call.name === 'scroll' && (!['up', 'down', 'top', 'bottom'].includes(String(p.direction || 'down')) || p.amount !== undefined && (!Number.isFinite(p.amount) || Number(p.amount) <= 0 || Number(p.amount) > 2000))) return blocked('Invalid scroll parameters.');
  // The model cannot supply or override the trusted execution binding.
  delete p.snapshotId; delete p.expectedTabId; delete p.expectedUrl;
  if (page) Object.assign(p, { snapshotId: page.snapshotId, expectedTabId: page.tabId, expectedUrl: page.url });
  const safety = SafetyService.evaluateAction(call.name as ToolName, { ...p, targetLabel: target?.label, targetType: target?.type }, request.goal);
  return {
    thought: text || `Next: ${call.name}${target ? ` — ${target.label}` : ''}`,
    isFinished: false, outcome: 'continue', requiresConfirmation: safety.isHighRisk,
    confirmationPrompt: safety.prompt, riskLevel: safety.riskLevel,
    toolCall: { name: call.name as ToolName, params: p }
  };
}
