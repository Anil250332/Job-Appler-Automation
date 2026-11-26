import { ExtensionClient } from '../messaging/client';
import { BackendApiClient } from '../services/api';
import type { AgentTask, AgentActionLog, BrowserObservation, MemoryItem, ConversationMessage, ToolName, AiProvider } from '@shared/types/index';

export const MAX_ACTIONS = 200;
export const MAX_TASK_DURATION_MS = 1_800_000;
export const MAX_RETRIES_PER_ACTION = 3;

export interface AgentRuntimeCallbacks {
  onTaskUpdate: (task: AgentTask) => void;
  onLog: (toolName: string, status: 'success' | 'error' | 'pending', message: string) => void;
}
export interface AgentRuntimeOptions { memories?: MemoryItem[]; conversationHistory?: ConversationMessage[]; provider?: AiProvider; originUrl?: string; }

export class AgentRuntime {
  private currentTask: AgentTask | null = null;
  private controller: AbortController | null = null;
  private running = false;
  private confirmationResolver: ((approved: boolean) => void) | null = null;

  approvePendingAction(): void { this.confirmationResolver?.(true); }
  rejectPendingAction(): void { this.confirmationResolver?.(false); }

  // Chrome messages cannot be retracted after dispatch, but late responses must never trigger a new action.
  private bounded<T>(work: Promise<T>, timeoutMs: number): Promise<T> {
    const signal = this.controller!.signal;
    return new Promise((resolve, reject) => {
      const cleanup = () => { clearTimeout(timer); signal.removeEventListener('abort', cancel); };
      const cancel = () => { cleanup(); reject(new Error('Task cancelled')); };
      const timer = setTimeout(() => { cleanup(); reject(new Error('Browser/planner request timed out')); }, timeoutMs);
      signal.addEventListener('abort', cancel, { once: true });
      if (signal.aborted) { cancel(); return; }
      work.then(value => { cleanup(); resolve(value); }, error => { cleanup(); reject(error); });
    });
  }

  async startTask(goal: string, callbacks: AgentRuntimeCallbacks, options?: AgentRuntimeOptions): Promise<AgentTask> {
    if (this.running) throw new Error('A browser task is already running. Stop it before starting another.');
    if (!goal.trim()) throw new Error('A goal is required.');
    this.running = true;
    this.controller = new AbortController();
    const task: AgentTask = {
      taskId: 'task_' + Date.now(), goal, status: 'running', currentStep: 'Observing browser...',
      actions: [], startedAt: Date.now(), retryCount: 0
    };
    this.currentTask = task;
    const update = () => callbacks.onTaskUpdate({ ...task, actions: [...task.actions] });
    let pausedMs = 0;
    let noProgress = 0;
    let consecutiveRecoveries = 0;
    const originUrl = options?.originUrl?.trim() || '';
    const attempts = new Map<string, number>();
    const check = () => {
      if (this.controller!.signal.aborted) throw new Error('Task cancelled');
      if (Date.now() - task.startedAt - pausedMs >= MAX_TASK_DURATION_MS) throw new Error('Task time limit reached (30 minutes of active work).');
    };
    const recoverToOrigin = async (reason: string): Promise<boolean> => {
      if (!originUrl || consecutiveRecoveries >= 5) return false;
      consecutiveRecoveries++;
      noProgress = 0;
      task.retryCount = 0;
      attempts.clear();
      callbacks.onLog('recovery', 'pending', `${reason} Returning to Origin Point: ${originUrl}`);
      try {
        await this.bounded(ExtensionClient.executeTool('navigate', { url: originUrl }), 15000);
        await new Promise(resolve => setTimeout(resolve, 1500));
        return true;
      } catch {
        return false;
      }
    };
    update();
    try {
      while (true) {
        check();
        task.currentStep = 'Observing screen and visible controls...'; update();
        const observed = await this.bounded(ExtensionClient.executeTool<Record<string, never>, BrowserObservation>('observeBrowser', {}), 15000);
        check();
        if (!observed.success || !observed.data) throw new Error(observed.error?.message || 'Browser observation failed.');
        const state = observed.data;
        const last = task.actions[task.actions.length - 1];
        if (last && !last.verification) {
          const changed = state.page?.signature !== last.observationBefore;
          last.verification = last.success ? (changed ? 'Page changed; inspect current state to verify intended result.' : 'No observable page change. Do not repeat blindly.') : 'Tool failed: ' + (last.error || 'Unknown error');
          const readOnly = ['readPage', 'getTabs', 'getCurrentTab'].includes(last.toolName);
          noProgress = last.success && (changed || readOnly) ? 0 : noProgress + 1;
          callbacks.onLog('verification', changed && last.success ? 'success' : 'pending', last.verification);
          if (changed && last.success) consecutiveRecoveries = 0;
          if (noProgress >= MAX_RETRIES_PER_ACTION) {
            if (await recoverToOrigin('Stuck after 3 unchanged steps.')) continue;
            throw new Error('Stopped after 3 failed or unchanged steps. Review the page before retrying.');
          }
        }
        task.currentStep = 'Checking previous result and choosing the next step...'; update();
        const step = await this.bounded(BackendApiClient.planStep({
          taskId: task.taskId, goal, stepNumber: task.actions.length + 1, previousActions: task.actions,
          screenshot: state.screenshot, observation: state.page, observationError: state.observationError,
          currentUrl: state.currentUrl, currentTitle: state.currentTitle,
          memories: options?.memories, conversationHistory: options?.conversationHistory,
          provider: options?.provider
        }, this.controller.signal), 95000);
        check();
        callbacks.onLog('planner', 'pending', step.thought);
        check();
        if (step.outcome === 'completed' && step.isFinished && step.evidence && state.page?.text.toLowerCase().includes(step.evidence.toLowerCase())) {
          const verified = await this.bounded(ExtensionClient.executeTool<Record<string, never>, BrowserObservation>('observeBrowser', {}), 15000);
          check();
          if (!verified.success || verified.data?.tabId !== state.tabId || verified.data?.page?.signature !== state.page.signature ||
              !verified.data?.page?.text.toLowerCase().includes(step.evidence.toLowerCase())) {
            throw new Error('Page changed before completion could be verified. Please inspect the current page.');
          }
          task.status = 'completed'; task.finalResponse = step.finalMessage || 'Goal verified.'; task.currentStep = 'Completed'; break;
        }
        if (step.outcome === 'blocked' || !step.toolCall || step.isFinished) {
          if (step.outcome === 'blocked' && await recoverToOrigin(step.finalMessage || 'Blocked on current page.')) continue;
          task.status = 'blocked'; task.finalResponse = step.finalMessage || 'No verified next action. More information is required.';
          task.currentStep = task.finalResponse; break;
        }
        if (task.actions.length >= MAX_ACTIONS) throw new Error(`Maximum action limit (${MAX_ACTIONS}) reached.`);
        const { name, params } = step.toolCall;
        const cleanParams = Object.fromEntries(Object.entries(params).filter(([key]) => !['snapshotId', 'expectedTabId', 'expectedUrl'].includes(key)));
        const key = JSON.stringify([state.tabId, state.page?.signature, name, cleanParams]);
        const count = (attempts.get(key) || 0) + 1;
        if (count > MAX_RETRIES_PER_ACTION) {
          if (await recoverToOrigin('Repeated action on same page.')) continue;
          throw new Error('Repeated action on the same page state blocked.');
        }
        attempts.set(key, count);
        if (step.requiresConfirmation) {
          const pauseStart = Date.now();
          task.status = 'waiting_confirmation'; task.currentStep = 'Review the proposed submission.';
          task.pendingConfirmation = { id: 'conf_' + Date.now(), toolName: name, params, prompt: step.confirmationPrompt || 'Approve this action?', riskLevel: step.riskLevel || 'medium' };
          const approval = new Promise<boolean>(resolve => { this.confirmationResolver = resolve; });
          update();
          const approved = await approval;
          this.confirmationResolver = null; task.pendingConfirmation = undefined;
          pausedMs += Date.now() - pauseStart;
          check();
          if (!approved) { task.status = 'blocked'; task.currentStep = task.finalResponse = 'Action rejected by user. Task stopped.'; break; }
          task.status = 'running';
        }
        check();
        // Recheck all actions, including navigation, against the observed tab immediately before dispatch.
        const tab = await this.bounded(ExtensionClient.executeTool('getCurrentTab', {}), 5000);
        check();
        const current = tab.data as { id?: number; url?: string } | undefined;
        if (!tab.success || current?.id !== state.tabId || current?.url !== state.currentUrl) {
          callbacks.onLog('agentEngine', 'pending', 'Page or tab changed during planning; re-observing...');
          continue;
        }
        task.currentStep = 'Executing ' + name + '...'; update();
        check();
        const result = await this.bounded(ExtensionClient.executeTool(name as ToolName, params), 15000);
        check();
        const action: AgentActionLog = {
          stepNumber: task.actions.length + 1, toolName: name, params, result: result.data,
          success: result.success, error: result.error?.message, observationBefore: state.page?.signature, timestamp: Date.now()
        };
        task.actions.push(action);
        task.retryCount = result.success ? 0 : task.retryCount + 1;
        const detail = String(params.elementId || params.url || params.direction || '');
        callbacks.onLog(name, result.success ? 'success' : 'error', result.success ? `Action dispatched${detail ? ` (${detail})` : ''}; checking the page next.` : result.error?.message || 'Action failed.');
        update();
        if (task.retryCount >= MAX_RETRIES_PER_ACTION) {
          if (await recoverToOrigin('3 consecutive tool failures.')) continue;
          throw new Error('Stopped after 3 consecutive tool failures.');
        }
      }
    } catch (error) {
      task.status = this.controller.signal.aborted ? 'cancelled' : 'failed';
      task.currentStep = task.finalResponse = task.status === 'cancelled' ? 'Task cancelled by user.' : error instanceof Error ? error.message : String(error);
      callbacks.onLog('agentEngine', 'error', task.finalResponse);
    } finally {
      this.controller.abort();
      this.confirmationResolver = null;
      task.pendingConfirmation = undefined;
      this.running = false;
      update();
    }
    return task;
  }

  stopTask(): void {
    this.controller?.abort();
    this.confirmationResolver?.(false);
    if (this.currentTask && this.running) {
      this.currentTask.status = 'cancelled'; this.currentTask.currentStep = 'Cancelled by user';
    }
  }
  isRunning(): boolean { return this.running; }
  getCurrentTask(): AgentTask | null { return this.currentTask; }
}
export const agentRuntime = new AgentRuntime();
