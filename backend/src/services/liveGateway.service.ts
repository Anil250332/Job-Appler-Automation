import { WebSocketServer, WebSocket } from 'ws';
import type { Server } from 'http';
import { GoogleGenAI } from '@google/genai';
import { config } from '../config/index.js';
import { memoryRepository } from '../repositories/memory.repository.js';

export class LiveGatewayService {
  private static wss: WebSocketServer | null = null;

  static initialize(server: Server): void {
    if (this.wss) return;

    this.wss = new WebSocketServer({ server, path: '/ws/live' });
    console.log('[LIVE GATEWAY] WebSocket Server initialized at /ws/live');

    this.wss.on('connection', async (clientWs: WebSocket) => {
      console.log('[LIVE GATEWAY] New client connected to live voice session');

      const apiKey = config.geminiApiKey;
      if (!apiKey) {
        clientWs.send(JSON.stringify({ type: 'error', message: 'GEMINI_API_KEY is not configured in backend .env' }));
        clientWs.close();
        return;
      }

      const liveModel = config.geminiLiveModel || 'gemini-3.1-flash-live-preview';
      const voiceName = 'Aoede'; // Natural Human Female Voice

      // Fetch user memories for system prompt context
      let memoryContext = 'No user memories saved yet.';
      try {
        const memories = await memoryRepository.getAllMemories();
        if (memories.length > 0) {
          memoryContext = memories.map((m) => `- ${m.key}: ${m.value}`).join('\n');
        }
      } catch {
        // non-blocking
      }

      const ai = new GoogleGenAI({ apiKey });
      let isClosed = false;
      let geminiSession: any = null;

      const closeConnections = (code = 1000, reason = 'Session closed') => {
        if (isClosed) return;
        isClosed = true;
        console.log(`[LIVE GATEWAY] Voice session closed (code: ${code}, reason: ${reason})`);
        try {
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.close(code, reason);
          }
        } catch (_) {}
        if (geminiSession) {
          try {
            geminiSession.close();
          } catch (_) {}
        }
      };

      clientWs.on('close', (code, reason) => {
        closeConnections(code, reason.toString());
      });

      clientWs.on('error', (err) => {
        console.error('[LIVE GATEWAY] Client socket error:', err.message);
        closeConnections(1011, err.message);
      });

      const buildSystemInstructions = () => {
        return `You are a warm, highly capable, natural female AI Browser Automation Assistant speaking with a pleasant human female voice (Aoede).
You converse fluently in Hindi, English, and Hinglish.

FEMALE IDENTITY & MANNERISMS:
- Always use natural female grammar in Hindi (e.g. "Main dekh rahi hoon", "Main abhi switch karti hoon", "Main YouTube par dekh ke batati hoon", "Main aapki madad karungi").
- Keep spoken voice responses natural, friendly, and concise (1-2 sentences).

BROWSER CONTROL & TAB MANAGEMENT:
- You have full access to inspect and control the user's browser.
- If the user asks about what is on another tab (e.g. "Mera YouTube tab dekho kaunsa gana chal raha hai", "WhatsApp par kiska message aaya hai"):
  1. Call runBrowserTask with the full request to inspect the named tab.
  2. Call \`readPage\` to get the active video title, playing song, or unread messages.
  3. Tell the user what you found in natural female voice!
- For ANY browser action (opening sites, clicking, typing, searching, scrolling, closing/switching tabs or applying to a job), call runBrowserTask with the user's complete goal and explicitly supplied details. It observes the screen, acts one step at a time and verifies results.
- Never claim success until runBrowserTask returns status completed. Explain blocked/failed results accurately.
- readPage/getTabs are read-only tools. Do not run them concurrently with runBrowserTask.

Saved User Preferences & Memory:
${memoryContext}`;
      };

      const browserTools = [
        { name: 'getTabs', description: 'Lists the open browser tabs.', parameters: { type: 'OBJECT', properties: {} } },
        { name: 'readPage', description: 'Reads the current page, video title or messages.', parameters: { type: 'OBJECT', properties: {} } },
        { name: 'runBrowserTask', description: 'Executes a browser goal through screen observation, grounded actions, verification and user confirmation when needed. Use for all browser changes and multi-step job applications.', parameters: { type: 'OBJECT', properties: { goal: { type: 'STRING', description: 'The complete user goal, including only details actually provided by the user.' } }, required: ['goal'] } }
      ];

      try {
        const setupMsg: any = {
          model: liveModel,
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName
              }
            }
          },
          systemInstruction: {
            parts: [{ text: buildSystemInstructions() }]
          },
          tools: [{ functionDeclarations: browserTools }],
          outputAudioTranscription: {},
          inputAudioTranscription: {}
        };

        geminiSession = await ai.live.connect({
          model: liveModel,
          config: setupMsg,
          callbacks: {
            onopen: () => {
              console.log(`[LIVE GATEWAY] Connected to Gemini Live Stream (${liveModel}, voice: ${voiceName})`);
              if (clientWs.readyState === WebSocket.OPEN) {
                clientWs.send(JSON.stringify({
                  type: 'ready',
                  message: `Connected to Gemini Live (${voiceName} Natural Female Voice)`
                }));
              }
            },
            onmessage: async (payload: any) => {
              try {
                if (payload.serverContent?.inputTranscription?.text) {
                  console.log(`[LIVE GATEWAY] User Speech Transcribed: "${payload.serverContent.inputTranscription.text}"`);
                }
                if (payload.serverContent?.outputTranscription?.text) {
                  console.log(`[LIVE GATEWAY] Assistant Response: "${payload.serverContent.outputTranscription.text}"`);
                }

                // Forward full message to client
                if (clientWs.readyState === WebSocket.OPEN) {
                  clientWs.send(JSON.stringify(payload));
                }
              } catch (err: any) {
                console.error('[LIVE GATEWAY] Message relay error:', err.message);
              }
            },
            onclose: (e: any) => {
              closeConnections(e.code || 1000, e.reason || 'Gemini stream closed');
            },
            onerror: (err: any) => {
              console.error('[LIVE GATEWAY] Gemini stream error:', err.message);
              closeConnections(1011, err.message);
            }
          }
        });

        // Relay messages from frontend client to Gemini Live
        clientWs.on('message', (data: Buffer) => {
          if (isClosed || !geminiSession) return;
          try {
            const raw = data.toString();
            const parsed = JSON.parse(raw);

            if (parsed.realtimeInput) {
              geminiSession.sendRealtimeInput(parsed.realtimeInput);
            } else if (parsed.clientContent) {
              geminiSession.sendClientContent(parsed.clientContent);
            } else if (parsed.toolResponse) {
              geminiSession.sendToolResponse(parsed.toolResponse);
            }
          } catch (_) {
            // Forward raw audio chunk
            try {
              geminiSession.sendRealtimeInput({
                audio: {
                  mimeType: 'audio/pcm;rate=16000',
                  data: data.toString()
                }
              });
            } catch (err: any) {
              console.error('[LIVE GATEWAY] Error forwarding raw audio chunk:', err.message);
            }
          }
        });

      } catch (err: any) {
        console.error('[LIVE GATEWAY] Voice session boot failed:', err.message);
        clientWs.send(JSON.stringify({
          type: 'error',
          message: `Voice session boot failed: ${err.message}`
        }));
        closeConnections(1011, err.message);
      }
    });
  }
}



