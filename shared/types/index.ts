import type { PageObservation, ObservedTarget } from './observation';
export type { PageObservation, PageElement, ObservedTarget, BrowserObservation } from './observation';
export type ToolName =
  | 'runBrowserTask'
  | 'observeBrowser'
  | 'navigate'
  | 'selectOption'
  | 'setChecked'
  | 'openTab'
  | 'closeTab'
  | 'switchTab'
  | 'reloadTab'
  | 'goBack'
  | 'goForward'
  | 'getCurrentTab'
  | 'getTabs'
  | 'readPage'
  | 'captureScreen'
  | 'click'
  | 'typeText'
  | 'pressKey'
  | 'scroll';

export interface ToolCall<T = Record<string, unknown>> {
  id: string;
  name: ToolName;
  params: T;
}

export interface ToolResult<T = unknown> {
  toolCallId: string;
  toolName: ToolName;
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
  timestamp: number;
}

export interface ScreenshotParams {
  format?: 'png' | 'jpeg';
  quality?: number;
}

export interface ScreenshotData {
  dataUrl: string;
  url: string;
  title: string;
  tabId: number;
  timestamp: number;
  width?: number;
  height?: number;
}

export interface InteractiveElement {
  id: string;
  type: 'button' | 'input' | 'link' | 'video' | 'text' | 'other';
  label: string;
  description: string;
  locationHint?: string;
}

export interface ScreenAnalysisResult {
  summary: string;
  pageType: string;
  interactiveElements: InteractiveElement[];
  suggestedActions: string[];
}

export interface AnalyzeScreenRequest {
  screenshot: string;
  url?: string;
  title?: string;
  customPrompt?: string;
}

export interface ClickParams extends ObservedTarget {
  selector?: string;
  text?: string;
  x?: number;
  y?: number;
}

export interface TypeTextParams extends ObservedTarget {
  selector?: string;
  text: string;
  pressEnter?: boolean;
  clearFirst?: boolean;
}

export interface PressKeyParams extends ObservedTarget {
  key: string;
  code?: string;
}

export interface ScrollParams extends ObservedTarget {
  direction?: 'up' | 'down' | 'top' | 'bottom';
  amount?: number;
  selector?: string;
}

export interface AgentActionLog {
  stepNumber: number;
  toolName: ToolName;
  params: Record<string, unknown>;
  result?: unknown;
  error?: string;
  observationBefore?: string;
  verification?: string;
  success: boolean;
  timestamp: number;
}

export interface ActionConfirmation {
  id: string;
  toolName: ToolName;
  params: Record<string, unknown>;
  prompt: string;
  riskLevel: 'medium' | 'high';
}

export interface AgentTask {
  taskId: string;
  goal: string;
  status: 'idle' | 'running' | 'waiting_confirmation' | 'completed' | 'failed' | 'cancelled' | 'blocked';
  currentStep?: string;
  actions: AgentActionLog[];
  startedAt: number;
  retryCount: number;
  finalResponse?: string;
  pendingConfirmation?: ActionConfirmation;
}

export interface MemoryItem {
  id: string;
  key: string;
  value: string;
  source: string;
  confidence: number;
  createdAt: number;
}

export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  type: 'voice' | 'text';
  text: string;
  timestamp: number;
}

export type AiProvider = 'gemini' | 'mercury3';

export interface AgentStepRequest {
  taskId: string;
  goal: string;
  stepNumber: number;
  previousActions: AgentActionLog[];
  observation?: PageObservation;
  observationError?: string;
  screenshot?: string;
  provider?: AiProvider;
  currentUrl?: string;
  currentTitle?: string;
  conversationHistory?: ConversationMessage[];
  memories?: MemoryItem[];
}

export interface AgentStepResponse {
  outcome?: 'continue' | 'completed' | 'blocked';
  evidence?: string;
  thought: string;
  isFinished: boolean;
  finalMessage?: string;
  requiresConfirmation?: boolean;
  confirmationPrompt?: string;
  riskLevel?: 'medium' | 'high';
  toolCall?: {
    name: ToolName;
    params: Record<string, unknown>;
  };
}

export interface VoiceProcessRequest {
  audioBase64: string;
  mimeType: string;
  screenshot?: string;
  currentUrl?: string;
  currentTitle?: string;
  conversationHistory?: ConversationMessage[];
  memories?: MemoryItem[];
}

export interface VoiceProcessResponse {
  transcript: string;
  replyText: string;
  requiresConfirmation?: boolean;
  confirmationPrompt?: string;
  riskLevel?: 'medium' | 'high';
  toolCall?: {
    name: ToolName;
    params: Record<string, unknown>;
  };
}

export interface EphemeralTokenResponse {
  token: string;
  expiresAt: number;
}

export interface AgentDecideRequest {
  userPrompt: string;
  screenshot?: string;
  currentUrl?: string;
  currentTitle?: string;
  conversationHistory?: ConversationMessage[];
  memories?: MemoryItem[];
}

export interface AgentDecision {
  thought: string;
  toolCall?: {
    name: ToolName;
    params: Record<string, unknown>;
  };
  message?: string;
  requiresConfirmation?: boolean;
  confirmationPrompt?: string;
  riskLevel?: 'medium' | 'high';
  status: 'continue' | 'finished' | 'need_clarification' | 'blocked' | 'waiting_confirmation';
}

export interface OpenTabParams {
  url: string;
  active?: boolean;
}

export interface CloseTabParams {
  tabId?: number;
}

export interface SwitchTabParams {
  tabId: number;
}

export interface TabInfo {
  id?: number;
  url?: string;
  title?: string;
  active?: boolean;
  favIconUrl?: string;
  status?: 'loading' | 'complete';
}

export type AgentStatus =
  | 'idle'
  | 'running'
  | 'listening'
  | 'thinking'
  | 'acting'
  | 'observing'
  | 'waiting_confirmation'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'error';

export type MessageType =
  | 'EXECUTE_TOOL'
  | 'TOOL_RESULT'
  | 'GET_BROWSER_STATE'
  | 'BROWSER_STATE_RESULT'
  | 'AGENT_STATUS_UPDATE'
  | 'PING'
  | 'PONG';

export interface ExtensionMessage<T = unknown> {
  type: MessageType;
  payload: T;
  source?: 'sidepanel' | 'background' | 'content';
}
