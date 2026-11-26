import { VisionRepository, visionRepository } from '../repositories/vision.repository.js';
import { ScreenAnalysisResult, AnalyzeScreenRequest } from '../types/index.js';

export class VisionService {
  constructor(private readonly repo: VisionRepository = visionRepository) {}

  async analyzeScreen(request: AnalyzeScreenRequest): Promise<ScreenAnalysisResult> {
    if (!request.screenshot) {
      throw new Error('Screenshot data is required for visual analysis');
    }

    // Extract mime type and clean base64 data
    let mimeType = 'image/png';
    let base64Data = request.screenshot;

    if (request.screenshot.startsWith('data:')) {
      const commaIndex = request.screenshot.indexOf(',');
      if (commaIndex !== -1) {
        base64Data = request.screenshot.substring(commaIndex + 1);
        const header = request.screenshot.substring(5, commaIndex);
        const extractedMime = header.split(';')[0].trim();
        if (extractedMime) mimeType = extractedMime;
      }
    }

    const systemPrompt = `You are the Visual Perception Engine of an AI Browser Automation Agent.
Your task is to observe the provided browser screenshot and describe what is visible on the screen.

You MUST output ONLY valid JSON matching this schema:
{
  "summary": "Concise 1-2 sentence description of the current page and its main content",
  "pageType": "e.g. YouTube Home, Google Search, Article, Form, Login Page, Dashboard, etc.",
  "interactiveElements": [
    {
      "id": "e.g. search_bar, login_btn, video_card_1, etc.",
      "type": "button | input | link | video | text | other",
      "label": "Visible text or label on the element",
      "description": "What clicking or interacting with this does",
      "locationHint": "e.g. top center, left sidebar, main feed"
    }
  ],
  "suggestedActions": [
    "e.g. Type query in search box",
    "e.g. Click on first video result"
  ]
}

Ensure all visible key interactive controls (search inputs, major action buttons, main items) are identified.`;

    const userPrompt = `Analyze this browser screenshot.
Current Page Title: ${request.title || 'Unknown'}
Current Page URL: ${request.url || 'Unknown'}
${request.customPrompt ? `User's Goal: ${request.customPrompt}` : 'Identify the page state and visible interactive elements.'}`;

    const rawJson = await this.repo.analyzeImageWithPrompt(
      base64Data,
      mimeType,
      userPrompt,
      systemPrompt
    );

    try {
      const parsed = JSON.parse(rawJson) as ScreenAnalysisResult;
      return {
        summary: parsed.summary || 'No summary provided',
        pageType: parsed.pageType || 'General Web Page',
        interactiveElements: Array.isArray(parsed.interactiveElements) ? parsed.interactiveElements : [],
        suggestedActions: Array.isArray(parsed.suggestedActions) ? parsed.suggestedActions : []
      };
    } catch {
      throw new Error(`Failed to parse Gemini vision response: ${rawJson.slice(0, 100)}...`);
    }
  }
}

export const visionService = new VisionService();
