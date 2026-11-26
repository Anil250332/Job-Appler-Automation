import { VoiceRepository, voiceRepository } from '../repositories/voice.repository.js';
import { VoiceProcessRequest, VoiceProcessResponse, ToolName } from '../types/index.js';
import { GeminiContentPart } from '../db/gemini.client.js';

export class VoiceService {
  constructor(private readonly repo: VoiceRepository = voiceRepository) {}

  async processVoiceInput(request: VoiceProcessRequest): Promise<VoiceProcessResponse> {
    if (!request.audioBase64) {
      throw new Error('Audio data is required for voice processing');
    }

    let cleanAudio = request.audioBase64;
    let mimeType = request.mimeType || 'audio/webm';

    if (request.audioBase64.startsWith('data:')) {
      const commaIndex = request.audioBase64.indexOf(',');
      if (commaIndex !== -1) {
        cleanAudio = request.audioBase64.substring(commaIndex + 1);
        const header = request.audioBase64.substring(5, commaIndex);
        const extractedMime = header.split(';')[0].trim();
        if (extractedMime) mimeType = extractedMime;
      }
    }

    // Strip codec parameters for Gemini API compliance (e.g. 'audio/webm;codecs=opus' -> 'audio/webm')
    mimeType = mimeType.split(';')[0].trim() || 'audio/webm';

    const systemPrompt = `You are a fast, intelligent, natural female AI Browser Assistant speaking fluent Hindi and Hinglish.
Listen carefully to the user's spoken audio command (in Hindi, English, or Hinglish).
For a browser request call runBrowserTask with an accurate transcription of the complete spoken goal. A separate runtime will observe the screen and execute it. Do not guess missing details or claim actions already happened. Briefly acknowledge that you will inspect the page first. For conversation without a browser request, respond naturally without a tool.

Speaking Style:
- Use natural female tone ("kar rahi hoon", "dekh rahi hoon", "bata rahi hoon").
- Keep replies to 1 short sentence so speech output is ultra-fast and crisp.
- Do NOT use robotic boilerplate or markdown symbols in voice replies.`;

    const parts: GeminiContentPart[] = [
      {
        inline_data: {
          mime_type: mimeType,
          data: cleanAudio
        }
      }
    ];

    if (request.screenshot) {
      let screenMime = 'image/png';
      let screenData = request.screenshot;
      if (request.screenshot.startsWith('data:')) {
        const commaIndex = request.screenshot.indexOf(',');
        if (commaIndex !== -1) {
          screenData = request.screenshot.substring(commaIndex + 1);
          const header = request.screenshot.substring(5, commaIndex);
          const extractedMime = header.split(';')[0].trim();
          if (extractedMime) screenMime = extractedMime;
        }
      }
      parts.push({
        inline_data: {
          mime_type: screenMime,
          data: screenData
        }
      });
    }

    const contextText = `Active Page URL: ${request.currentUrl || 'None'}
Active Page Title: ${request.currentTitle || 'None'}

Please listen to the audio and pass the complete browser goal to runBrowserTask if requested. No action has been performed yet.`;

    parts.push({ text: contextText });

    const result = await this.repo.processVoiceWithTools(parts, systemPrompt);

    let replyText = result.text || 'Command processed.';
    let transcript = '';

    if (result.functionCall) {
      const toolName = result.functionCall.name;
      if (toolName !== 'runBrowserTask' || typeof result.functionCall.args?.goal !== 'string' || !result.functionCall.args.goal.trim()) {
        throw new Error('Could not transcribe a clear browser goal. Please repeat the command.');
      }
      transcript = result.functionCall.args.goal;
      if (!result.text) {
        replyText = `Executing ${toolName}...`;
      }
      return {
        transcript,
        replyText,
        toolCall: {
          name: toolName as ToolName,
          params: result.functionCall.args || {}
        }
      };
    }

    return {
      transcript,
      replyText
    };
  }
}

export const voiceService = new VoiceService();
