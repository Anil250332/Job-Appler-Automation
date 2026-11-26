import { GeminiApiClient, GeminiContentPart } from '../db/gemini.client.js';

export class VisionRepository {
  async analyzeImageWithPrompt(
    base64Data: string,
    mimeType: string,
    prompt: string,
    systemPrompt: string
  ): Promise<string> {
    const parts: GeminiContentPart[] = [
      {
        inline_data: {
          mime_type: mimeType,
          data: base64Data
        }
      },
      {
        text: prompt
      }
    ];

    return await GeminiApiClient.generateContent(parts, systemPrompt, true);
  }
}

export const visionRepository = new VisionRepository();
