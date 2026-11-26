import { config } from '../config/index.js';
import { GeminiContentPart } from '../db/gemini.client.js';

export class AgentRepository {
  private static getApiKey(): string {
    const key = config.geminiApiKey;
    if (!key) {
      throw new Error(
        'GEMINI_API_KEY is not configured in backend environment (.env).'
      );
    }
    return key;
  }

  async getNextActionDecision(
    parts: GeminiContentPart[],
    systemPrompt: string,
    grounded = false,
    voiceGoal = false,
    provider: 'gemini' | 'mercury3' = 'gemini'
  ): Promise<{ text?: string; functionCall?: { name: string; args: Record<string, unknown> } }> {
    const apiKey = AgentRepository.getApiKey();
    const primaryModel = config.geminiModel || 'gemini-3.8-flash';
    const fallbackModels = [
      primaryModel,
      'gemini-3.8-flash',
      'gemini-3.7-flash',
      'gemini-3.5-flash',
      'gemini-2.5-flash',
      'gemini-3.1-flash-lite'
    ].filter((m, i, arr) => arr.indexOf(m) === i);

    const tools = [
      {
        functionDeclarations: [
          {
            name: 'openTab',
            description: 'Opens a new or active tab with the specified URL (e.g. https://www.youtube.com, https://www.google.com)',
            parameters: {
              type: 'OBJECT',
              properties: {
                url: { type: 'STRING', description: 'Full URL to navigate to' },
                active: { type: 'BOOLEAN', description: 'Whether tab is focused' }
              },
              required: ['url']
            }
          },
          {
            name: 'click',
            description: 'Clicks an element on the current page using text label, CSS selector, or coordinates',
            parameters: {
              type: 'OBJECT',
              properties: {
                text: { type: 'STRING', description: 'Visible text or label of element (e.g. Search, Submit, Video title)' },
                selector: { type: 'STRING', description: 'CSS selector (e.g. input[name="q"], button.search)' }
              }
            }
          },
          {
            name: 'typeText',
            description: 'Types text into an input field or search bar and optionally presses Enter',
            parameters: {
              type: 'OBJECT',
              properties: {
                text: { type: 'STRING', description: 'The text query or input to type' },
                selector: { type: 'STRING', description: 'Optional CSS selector of input field' },
                pressEnter: { type: 'BOOLEAN', description: 'Press enter after typing to submit' },
                clearFirst: { type: 'BOOLEAN', description: 'Clear existing text first' }
              },
              required: ['text']
            }
          },
          {
            name: 'scroll',
            description: 'Scrolls the active web page up, down, top, or bottom',
            parameters: {
              type: 'OBJECT',
              properties: {
                direction: { type: 'STRING', enum: ['up', 'down', 'top', 'bottom'], description: 'Scroll direction' },
                amount: { type: 'NUMBER', description: 'Pixel amount to scroll (default 400)' }
              }
            }
          },
          {
            name: 'pressKey',
            description: 'Presses a keyboard key like Enter or Escape',
            parameters: {
              type: 'OBJECT',
              properties: {
                key: { type: 'STRING', description: 'Key name (Enter, Escape, Tab, etc.)' }
              },
              required: ['key']
            }
          },
          {
            name: 'goBack',
            description: 'Navigates back in browser history',
            parameters: { type: 'OBJECT', properties: {} }
          },
          {
            name: 'goForward',
            description: 'Navigates forward in browser history',
            parameters: { type: 'OBJECT', properties: {} }
          },
          {
            name: 'reloadTab',
            description: 'Reloads the current page',
            parameters: { type: 'OBJECT', properties: {} }
          }
        ]
      }
    ];

    if (grounded) {
      const declarations = tools[0].functionDeclarations;
      for (const declaration of declarations) {
        if (['click', 'typeText', 'pressKey'].includes(declaration.name)) {
          const parameters = declaration.parameters as { properties: Record<string, unknown>; required?: string[] };
          parameters.properties.elementId = { type: 'STRING', description: 'Exact elementId from the current observation. Never invent an ID.' };
          parameters.required = [...(parameters.required || []), 'elementId'];
          delete parameters.properties.selector;
          if (declaration.name === 'click') delete parameters.properties.text;
        }
      }
      // Same Gemini function-declaration format as the existing tools.
      declarations.push(...([
        { name: 'selectOption', description: 'Choose a native dropdown option from the observation.', parameters: { type: 'OBJECT', properties: { elementId: { type: 'STRING' }, value: { type: 'STRING' } }, required: ['elementId', 'value'] } },
        { name: 'setChecked', description: 'Set a native checkbox/radio to the requested state.', parameters: { type: 'OBJECT', properties: { elementId: { type: 'STRING' }, checked: { type: 'BOOLEAN' } }, required: ['elementId', 'checked'] } },
        { name: 'navigate', description: 'Navigate current tab using a user-provided or observed URL.', parameters: { type: 'OBJECT', properties: { url: { type: 'STRING' } }, required: ['url'] } },
        { name: 'getTabs', description: 'List tabs to find an application opened in a new tab.', parameters: { type: 'OBJECT', properties: {} } },
        { name: 'closeTab', description: 'Close a tab only when requested by the user.', parameters: { type: 'OBJECT', properties: { tabId: { type: 'NUMBER' } } } },
        { name: 'switchTab', description: 'Switch to an observed tab ID.', parameters: { type: 'OBJECT', properties: { tabId: { type: 'NUMBER' } }, required: ['tabId'] } },
        { name: 'readPage', description: 'Read page text and media information.', parameters: { type: 'OBJECT', properties: {} } },
        { name: 'finishTask', description: 'Finish ONLY with concrete evidence in the current page text that the entire user goal succeeded.', parameters: { type: 'OBJECT', properties: { message: { type: 'STRING' }, evidence: { type: 'STRING', description: 'Exact quote from current observation text demonstrating completion.' } }, required: ['message', 'evidence'] } },
        { name: 'blockTask', description: 'Stop and explain missing information, login/CAPTCHA, file upload, unsupported controls or other blockers. Never pretend completion.', parameters: { type: 'OBJECT', properties: { message: { type: 'STRING' } }, required: ['message'] } }
      ] as unknown as typeof declarations));
    }

    if (voiceGoal) {
      tools[0].functionDeclarations = [{
        name: 'runBrowserTask',
        description: 'Transcribe the complete spoken browser goal for a separate observe-act-verify runtime. No browser action has happened yet.',
        parameters: { type: 'OBJECT', properties: { goal: { type: 'STRING', description: 'Accurate transcription of the full spoken goal, preserving user-supplied details.' } }, required: ['goal'] }
      }] as unknown as typeof tools[0]['functionDeclarations'];
    }

    if (provider === 'mercury3') {
      return await this.callMercury3(parts, systemPrompt, tools[0].functionDeclarations);
    }

    const body = {
      contents: [{ role: 'user', parts }],
      systemInstruction: { parts: [{ text: systemPrompt }] },
      tools,
      generationConfig: {
        temperature: 0.1
      }
    };

    let lastError: Error | null = null;

    for (const modelToTry of fallbackModels) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelToTry}:generateContent?key=${apiKey}`;
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(30000)
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.warn(`[AGENT REPO] Model ${modelToTry} returned status ${response.status}: ${errorText.slice(0, 150)}`);
          if (response.status === 503 || response.status === 429 || response.status === 404) {
            continue; // Try next model immediately
          }
          throw new Error(`Gemini API error (${response.status}): ${errorText}`);
        }

        const data = (await response.json()) as {
          candidates?: Array<{
            content?: {
              parts?: Array<{
                text?: string;
                functionCall?: { name: string; args: Record<string, unknown> };
              }>;
            };
          }>;
        };

        const firstCandidateParts = data.candidates?.[0]?.content?.parts || [];
        const calls = firstCandidateParts.filter(p => p.functionCall);
        if (calls.length > 1) throw new Error('Expected one action per observation; received multiple tool calls.');
        const functionCallPart = calls[0];
        const textPart = firstCandidateParts.find((p) => p.text);

        return {
          text: textPart?.text,
          functionCall: functionCallPart?.functionCall
        };
      } catch (err: any) {
        lastError = err;
      }
    }

    throw lastError || new Error('Failed to get response from all Gemini models');
  }

  /** Calls Inception Labs Mercury 3 (OpenAI-compatible) for fast step planning. */
  private async callMercury3(
    parts: GeminiContentPart[],
    systemPrompt: string,
    declarations: Array<{ name: string; description: string; parameters: unknown }>
  ): Promise<{ text?: string; functionCall?: { name: string; args: Record<string, unknown> } }> {
    const inceptionKey = config.inceptionApiKey;
    if (!inceptionKey) {
      throw new Error('INCEPTION_API_KEY is not configured in backend environment (.env).');
    }

    const toJsonSchema = (node: unknown): unknown => {
      if (Array.isArray(node)) return node.map(toJsonSchema);
      if (!node || typeof node !== 'object') return node;
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node)) {
        out[k] = k === 'type' && typeof v === 'string' ? v.toLowerCase() : toJsonSchema(v);
      }
      return out;
    };

    const userText = parts
      .map((p) => p.text)
      .filter((t): t is string => Boolean(t))
      .join('\n\n');

    const response = await fetch('https://api.inceptionlabs.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${inceptionKey}`
      },
      body: JSON.stringify({
        model: 'mercury-3',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userText }
        ],
        tools: declarations.map((d) => ({
          type: 'function',
          function: {
            name: d.name,
            description: d.description,
            parameters: toJsonSchema(d.parameters)
          }
        })),
        tool_choice: 'required',
        reasoning_effort: 'low',
        temperature: 0.1,
        max_completion_tokens: 1024
      }),
      signal: AbortSignal.timeout(30000)
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Mercury 3 API error (${response.status}): ${errText.slice(0, 200)}`);
    }

    const data = (await response.json()) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{
            function?: { name?: string; arguments?: string };
          }> | null;
        };
      }>;
    };

    const msg = data.choices?.[0]?.message;
    const toolCall = msg?.tool_calls?.[0]?.function;
    let parsedArgs: Record<string, unknown> = {};
    if (toolCall?.arguments) {
      try {
        parsedArgs = JSON.parse(toolCall.arguments) as Record<string, unknown>;
      } catch {
        parsedArgs = {};
      }
    }

    return {
      text: msg?.content || undefined,
      functionCall: toolCall?.name ? { name: toolCall.name, args: parsedArgs } : undefined
    };
  }
}

export const agentRepository = new AgentRepository();

