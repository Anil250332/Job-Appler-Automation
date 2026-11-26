import { AgentRepository, agentRepository } from './agent.repository.js';
import { GeminiContentPart } from '../db/gemini.client.js';

export class VoiceRepository {
  constructor(private readonly agentRepo: AgentRepository = agentRepository) {}

  async processVoiceWithTools(
    parts: GeminiContentPart[],
    systemPrompt: string
  ): Promise<{ text?: string; functionCall?: { name: string; args: Record<string, unknown> } }> {
    return await this.agentRepo.getNextActionDecision(parts, systemPrompt, false, true);
  }
}

export const voiceRepository = new VoiceRepository();
