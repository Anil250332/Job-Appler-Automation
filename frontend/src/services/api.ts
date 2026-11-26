import { 
  AnalyzeScreenRequest, 
  ScreenAnalysisResult, 
  AgentDecideRequest, 
  AgentDecision,
  AgentStepRequest,
  AgentStepResponse,
  VoiceProcessRequest,
  VoiceProcessResponse,
  EphemeralTokenResponse,
  MemoryItem
} from '@shared/types/index';

const API_BASE_URL = 'http://localhost:3001/api';

export class BackendApiClient {
  static async analyzeScreen(request: AnalyzeScreenRequest): Promise<ScreenAnalysisResult> {
    const response = await fetch(`${API_BASE_URL}/vision/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request)
    });

    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.error?.message || `Screen analysis failed (Status ${response.status})`);
    }
    return result.data as ScreenAnalysisResult;
  }

  static async decideNextAction(request: AgentDecideRequest): Promise<AgentDecision> {
    const response = await fetch(`${API_BASE_URL}/agent/decide`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request)
    });

    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.error?.message || `Agent decision failed (Status ${response.status})`);
    }
    return result.data as AgentDecision;
  }

  static async planStep(request: AgentStepRequest, signal?: AbortSignal): Promise<AgentStepResponse> {
    const response = await fetch(`${API_BASE_URL}/agent/step`, {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request)
    });

    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.error?.message || `Step planning failed (Status ${response.status})`);
    }
    return result.data as AgentStepResponse;
  }

  static async processVoice(request: VoiceProcessRequest): Promise<VoiceProcessResponse> {
    const response = await fetch(`${API_BASE_URL}/voice/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request)
    });

    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.error?.message || `Voice processing failed (Status ${response.status})`);
    }
    return result.data as VoiceProcessResponse;
  }

  static async getEphemeralToken(): Promise<EphemeralTokenResponse> {
    const response = await fetch(`${API_BASE_URL}/auth/token`);
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.error?.message || `Failed to fetch session token (Status ${response.status})`);
    }
    return result.data as EphemeralTokenResponse;
  }

  static async getMemories(): Promise<MemoryItem[]> {
    const response = await fetch(`${API_BASE_URL}/memory`);
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.error?.message || `Failed to fetch memories (Status ${response.status})`);
    }
    return result.data as MemoryItem[];
  }

  static async addMemory(key: string, value: string, source: string = 'explicit_user_statement'): Promise<MemoryItem> {
    const response = await fetch(`${API_BASE_URL}/memory`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, value, source })
    });
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.error?.message || `Failed to add memory (Status ${response.status})`);
    }
    return result.data as MemoryItem;
  }

  static async deleteMemory(id: string): Promise<boolean> {
    const response = await fetch(`${API_BASE_URL}/memory/${id}`, {
      method: 'DELETE'
    });
    const result = await response.json();
    if (!response.ok || !result.success) {
      throw new Error(result.error?.message || `Failed to delete memory (Status ${response.status})`);
    }
    return result.success;
  }
}
