import { ExtensionClient } from '../messaging/client';
import { ToolName, AgentTask } from '@shared/types/index';
import { agentRuntime, AgentRuntimeOptions } from '../agent/agentRuntime';

export type LiveVoiceState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'speaking'
  | 'interrupted'
  | 'error';

export interface LiveVoiceCallbacks {
  onTaskUpdate?: (task: AgentTask) => void;
  taskOptions?: AgentRuntimeOptions;
  onStateChange?: (state: LiveVoiceState, message?: string) => void;
  onTranscript?: (text: string, role?: 'user' | 'assistant') => void;
  onToolExecuted?: (toolName: string, params: Record<string, unknown>) => void;
  onError?: (error: string) => void;
}

// PCM 24kHz Player for Gemini Live Voice (Aoede)
class PCMPlayer {
  public audioContext: AudioContext | null = null;
  public nextPlayTime: number = 0;
  private sampleRate: number;
  private activeSources: AudioBufferSourceNode[] = [];

  constructor(sampleRate: number = 24000) {
    this.sampleRate = sampleRate;
  }

  public init() {
    if (!this.audioContext || this.audioContext.state === 'closed') {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.audioContext = new AudioContextClass({ sampleRate: this.sampleRate });
    }
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume().catch((err) => console.warn('[PCMPlayer] Resume error:', err));
    }
    this.nextPlayTime = this.audioContext.currentTime;
    this.activeSources = [];
  }

  public playChunk(base64Data: string, onEnded?: () => void) {
    if (!this.audioContext) this.init();
    if (!this.audioContext) return;

    try {
      const binary = window.atob(base64Data);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }

      const int16Array = new Int16Array(bytes.buffer);
      const float32Array = new Float32Array(int16Array.length);
      for (let i = 0; i < int16Array.length; i++) {
        float32Array[i] = int16Array[i] / 32768.0;
      }

      const audioBuffer = this.audioContext.createBuffer(1, float32Array.length, this.sampleRate);
      audioBuffer.getChannelData(0).set(float32Array);

      const source = this.audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.audioContext.destination);

      const currentTime = this.audioContext.currentTime;
      if (this.nextPlayTime < currentTime) {
        this.nextPlayTime = currentTime;
      }
      source.start(this.nextPlayTime);
      this.nextPlayTime += audioBuffer.duration;

      this.activeSources.push(source);

      source.onended = () => {
        const idx = this.activeSources.indexOf(source);
        if (idx !== -1) this.activeSources.splice(idx, 1);
        if (this.activeSources.length === 0) {
          onEnded?.();
        }
      };
    } catch (err) {
      console.warn('[PCMPlayer] Audio decode error:', err);
    }
  }

  public clear() {
    for (const source of this.activeSources) {
      try {
        source.stop();
        source.disconnect();
      } catch (_) {}
    }
    this.activeSources = [];
    if (this.audioContext) {
      this.nextPlayTime = this.audioContext.currentTime;
    }
  }

  public close() {
    this.clear();
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }
  }
}

export class LiveVoiceClient {
  private ws: WebSocket | null = null;
  private pcmPlayer = new PCMPlayer(24000);
  private mediaStream: MediaStream | null = null;
  private inputAudioContext: AudioContext | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private isConnected: boolean = false;
  private ownsBrowserTask = false;
  private callbacks: LiveVoiceCallbacks = {};

  constructor(callbacks: LiveVoiceCallbacks = {}) {
    this.callbacks = callbacks;
  }

  setCallbacks(callbacks: LiveVoiceCallbacks): void {
    this.callbacks = callbacks;
  }

  async start(): Promise<void> {
    if (this.isConnected) return;

    this.callbacks.onStateChange?.('connecting', 'Connecting to Gemini Live Voice Stream...');

    // 1. Initialize 24kHz PCM Audio Player on click
    this.pcmPlayer.init();

    // 2. Open WebSocket to Live Gateway
    const wsUrl = 'ws://localhost:3001/ws/live';
    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = async () => {
      console.log('[LIVE CLIENT] Connected to backend Live Voice Gateway');
      this.isConnected = true;
      this.callbacks.onStateChange?.('connected', '🟢 Live Gemini Session Active (Aoede Voice)');

      // 3. Start 16kHz microphone stream
      try {
        await this.startRecording();
        // Send initial greeting prompt
        setTimeout(() => {
          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({
              clientContent: {
                turns: [{ role: 'user', parts: [{ text: 'Hello! Please introduce yourself briefly in warm Hindi.' }] }],
                turnComplete: true
              }
            }));
          }
        }, 300);
      } catch (err: any) {
        console.error('[LIVE CLIENT] Mic init failed:', err);
        this.callbacks.onError?.(err?.message || 'Microphone access denied');
        if (chrome && chrome.tabs && chrome.runtime) {
          chrome.tabs.create({ url: chrome.runtime.getURL('permission.html') });
        }
        this.stop();
      }
    };

    this.ws.onmessage = async (event: MessageEvent) => {
      try {
        const payload = JSON.parse(event.data);

        // 0. Handle Custom Ready / Error
        if (payload.type === 'ready') {
          this.callbacks.onStateChange?.('connected', `🟢 ${payload.message || 'Live Session Active'}`);
          return;
        }
        if (payload.type === 'error') {
          this.callbacks.onError?.(payload.message || 'Live connection error');
          return;
        }

        // 1. Handle Gemini Server Content
        if (payload.serverContent) {
          const sc = payload.serverContent;

          // User speech transcription
          if (sc.inputTranscription?.text) {
            this.callbacks.onTranscript?.(sc.inputTranscription.text, 'user');
          }

          // Assistant speech transcription
          if (sc.outputTranscription?.text) {
            this.callbacks.onTranscript?.(sc.outputTranscription.text, 'assistant');
          }

          // Model turn audio output (Aoede Female Voice)
          if (sc.modelTurn?.parts) {
            this.callbacks.onStateChange?.('speaking', 'Gemini speaking...');
            for (const part of sc.modelTurn.parts) {
              if (part.inlineData?.data) {
                this.pcmPlayer.playChunk(part.inlineData.data, () => {
                  if (this.isConnected) {
                    this.callbacks.onStateChange?.('connected', '🟢 Live Gemini Session Active (Listening)');
                  }
                });
              }
            }
          }

          // Turn complete
          if (sc.turnComplete) {
            if (this.isConnected) {
              this.callbacks.onStateChange?.('connected', '🟢 Live Gemini Session Active (Listening)');
            }
          }

          // User speech interruption (Barge-in)
          if (sc.interrupted) {
            console.log('[LIVE CLIENT] Interruption detected. Clearing audio playback buffer.');
            this.pcmPlayer.clear();
            agentRuntime.stopTask();
            this.callbacks.onStateChange?.('interrupted', 'Listening to you...');
          }
        }

        // 2. Handle Tool Calls
        if (payload.toolCall?.functionCalls) {
          const functionCalls = payload.toolCall.functionCalls;
          const responses = [];

          for (const call of functionCalls) {
            console.log('[LIVE CLIENT] Executing Tool Call:', call.name, call.args);
            this.callbacks.onToolExecuted?.(call.name, call.args || {});

            try {
              if (agentRuntime.isRunning()) throw new Error('A browser task is already active. Wait for its result or stop it.');
              if (!this.isConnected) throw new Error('Live session disconnected.');
              let toolResult: unknown;
              if (call.name === 'runBrowserTask') {
                if (typeof call.args?.goal !== 'string') throw new Error('A browser goal is required.');
                this.ownsBrowserTask = true;
                try {
                  toolResult = await agentRuntime.startTask(call.args.goal, {
                    onTaskUpdate: task => this.callbacks.onTaskUpdate?.(task),
                    onLog: (name, _status, message) => this.callbacks.onToolExecuted?.(name, { message })
                  }, this.callbacks.taskOptions);
                } finally { this.ownsBrowserTask = false; }
              } else if (['readPage', 'getTabs'].includes(call.name)) {
                toolResult = await ExtensionClient.executeTool(call.name as ToolName, call.args || {});
              } else throw new Error('Use runBrowserTask for browser actions.');
              responses.push({
                name: call.name,
                id: call.id,
                response: { output: toolResult }
              });
            } catch (err: any) {
              console.error('[LIVE CLIENT] Tool execution error:', err);
              responses.push({
                name: call.name,
                id: call.id,
                response: { output: { error: err.message || 'Tool execution failed' } }
              });
            }
          }

          if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify({
              toolResponse: {
                functionResponses: responses
              }
            }));
          }
        }
      } catch (err) {
        console.warn('[LIVE CLIENT] Message parsing warning:', err);
      }
    };

    this.ws.onerror = (err) => {
      console.error('[LIVE CLIENT] WebSocket error:', err);
      this.callbacks.onStateChange?.('error', 'Live connection error');
    };

    this.ws.onclose = () => {
      console.log('[LIVE CLIENT] WebSocket closed');
      this.stop();
      this.callbacks.onStateChange?.('idle', 'Live session ended');
    };
  }

  private async startRecording(): Promise<void> {
    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        sampleRate: 16000,
        echoCancellation: true,
        noiseSuppression: true
      }
    });

    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    this.inputAudioContext = new AudioContextClass({ sampleRate: 16000 });
    if (this.inputAudioContext.state === 'suspended') {
      await this.inputAudioContext.resume();
    }

    const source = this.inputAudioContext.createMediaStreamSource(this.mediaStream);

    // 2048 buffer size = 128ms audio frames at 16kHz
    this.processorNode = this.inputAudioContext.createScriptProcessor(2048, 1, 1);

    this.processorNode.onaudioprocess = (e) => {
      if (!this.isConnected || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;

      const inputData = e.inputBuffer.getChannelData(0);
      const pcmData = new Int16Array(inputData.length);
      for (let i = 0; i < inputData.length; i++) {
        const s = Math.max(-1, Math.min(1, inputData[i]));
        pcmData[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
      }

      const bytes = new Uint8Array(pcmData.buffer);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64Chunk = window.btoa(binary);

      this.ws.send(JSON.stringify({
        realtimeInput: {
          audio: {
            mimeType: 'audio/pcm;rate=16000',
            data: base64Chunk
          }
        }
      }));
    };

    source.connect(this.processorNode);
    this.processorNode.connect(this.inputAudioContext.destination);
  }

  stop(): void {
    if (this.ownsBrowserTask) agentRuntime.stopTask();
    this.isConnected = false;
    this.pcmPlayer.close();

    if (this.processorNode) {
      try { this.processorNode.disconnect(); } catch (_) {}
      this.processorNode = null;
    }

    if (this.inputAudioContext && this.inputAudioContext.state !== 'closed') {
      try { this.inputAudioContext.close(); } catch (_) {}
      this.inputAudioContext = null;
    }

    if (this.mediaStream) {
      try {
        this.mediaStream.getTracks().forEach((track) => track.stop());
      } catch (_) {}
      this.mediaStream = null;
    }

    if (this.ws) {
      if (this.ws.readyState === WebSocket.OPEN) {
        this.ws.close();
      }
      this.ws = null;
    }

    this.callbacks.onStateChange?.('idle', 'Live session ended');
  }

  get active(): boolean {
    return this.isConnected;
  }
}

export const liveVoiceClient = new LiveVoiceClient();

