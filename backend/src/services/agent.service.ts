import { AgentRepository, agentRepository } from '../repositories/agent.repository.js';
import { AgentDecideRequest, AgentDecision, ToolName } from '../types/index.js';
import { GeminiContentPart } from '../db/gemini.client.js';
import { SafetyService } from './safety.service.js';

export class AgentService {
  constructor(private readonly repo: AgentRepository = agentRepository) {}

  async decideNextAction(request: AgentDecideRequest): Promise<AgentDecision> {
    if (!request.userPrompt) {
      throw new Error('User prompt is required for agent decision');
    }

    const systemPrompt = `You are the Decision Engine of an autonomous AI Browser Agent.
Your goal is to fulfill the user's intent by choosing the single most appropriate browser tool action.

User Language: English, Hindi, or Hinglish (e.g., "YouTube kholo", "Arijit Singh search karo", "Scroll down", "First video chalao").

Behavior rules:
1. If the user wants to visit a new website (e.g. "open youtube", "google kholo"), call openTab with the correct full URL (e.g. https://www.youtube.com).
2. If the user wants to search something on current page, call typeText with text and pressEnter: true.
3. If the user wants to click a video or link, call click with the text description or selector.
4. If the user wants to scroll, call scroll.
5. If the user wants to go back/forward, call goBack or goForward.
6. If the task is already satisfied or purely conversational, provide a helpful answer and no tool call.`;

    const parts: GeminiContentPart[] = [];

    // Add screenshot if provided
    if (request.screenshot) {
      let mimeType = 'image/png';
      let base64Data = request.screenshot;

      if (request.screenshot.startsWith('data:')) {
        const matches = request.screenshot.match(/^data:([^;]+);base64,(.+)$/);
        if (matches) {
          mimeType = matches[1];
          base64Data = matches[2];
        }
      }

      parts.push({
        inline_data: {
          mime_type: mimeType,
          data: base64Data
        }
      });
    }

    // Add contextual text
    const memoryContext = request.memories?.length
      ? `\nSAVED USER PREFERENCES & MEMORIES:\n` +
        request.memories.map((m) => `- ${m.key}: ${m.value}`).join('\n')
      : '';

    const historyContext = request.conversationHistory?.length
      ? `\nRECENT CONVERSATION HISTORY:\n` +
        request.conversationHistory
          .slice(-6)
          .map((c) => `${c.role.toUpperCase()}: ${c.text}`)
          .join('\n')
      : '';

    const promptText = `User Command: "${request.userPrompt}"
Current Page Title: ${request.currentTitle || 'None'}
Current Page URL: ${request.currentUrl || 'None'}${memoryContext}${historyContext}

Decide the single best tool call to fulfill this command while respecting conversation context and preferences.`;

    parts.push({ text: promptText });

    const decision = await this.repo.getNextActionDecision(parts, systemPrompt);

    if (decision.functionCall) {
      const toolName = decision.functionCall.name as ToolName;
      const toolParams = decision.functionCall.args || {};
      const safety = SafetyService.evaluateAction(toolName, toolParams, request.userPrompt);

      return {
        thought: decision.text || `Executing ${toolName}`,
        toolCall: {
          name: toolName,
          params: toolParams
        },
        message: safety.isHighRisk ? safety.prompt : `Calling tool: ${toolName}`,
        requiresConfirmation: safety.isHighRisk,
        confirmationPrompt: safety.prompt,
        riskLevel: safety.riskLevel,
        status: safety.isHighRisk ? 'waiting_confirmation' : 'continue'
      };
    }

    return {
      thought: decision.text || 'Understood request.',
      message: decision.text || 'No browser action required.',
      status: 'finished'
    };
  }
}

export const agentService = new AgentService();

