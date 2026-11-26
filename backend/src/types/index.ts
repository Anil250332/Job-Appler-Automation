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

export interface ActionConfirmation {
  id: string;
  toolName: ToolName;
  params: Record<string, unknown>;
  prompt: string;
  riskLevel: 'medium' | 'high';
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

export interface PageElement {
  elementId: string;
  tag: string;
  role: string;
  label: string;
  type?: string;
  value?: string;
  checked?: boolean;
  required: boolean;
  disabled: boolean;
  href?: string;
  options?: { value: string; label: string; disabled: boolean }[];
  rect: { x: number; y: number; width: number; height: number };
}

export interface PageObservation {
  snapshotId: string;
  tabId?: number;
  url: string;
  title: string;
  timestamp: number;
  readyState: string;
  signature: string;
  text: string;
  elements: PageElement[];
  viewport: { width: number; height: number; scrollX: number; scrollY: number };
  limitations: string[];
}

export interface ObservedTarget {
  snapshotId?: string;
  elementId?: string;
  expectedTabId?: number;
  expectedUrl?: string;
}

export interface BrowserObservation {
  page?: PageObservation;
  screenshot?: string;
  currentUrl: string;
  currentTitle: string;
  tabId: number;
  observationError?: string;
}
