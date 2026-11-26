// Speech Recognition & Vocal Output Engine

export interface RecordedAudio {
  base64: string;
  mimeType: string;
}

export class VoiceEngine {
  private recognition: any = null;
  private isListening: boolean = false;
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private isMediaRecording: boolean = false;

  constructor() {
    this.initSpeechRecognition();
  }

  private initSpeechRecognition(): void {
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = false;
      this.recognition.interimResults = true;
      this.recognition.lang = 'hi-IN'; // Multi-lingual (Hindi / Indian English / English)
    }
  }

  /**
   * Start native speech recognition with real-time transcript callbacks
   */
  startListening(
    onInterim: (text: string) => void,
    onFinal: (text: string) => void,
    onError: (err: string) => void
  ): void {
    this.stopSpeaking();

    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      onError('Speech recognition not supported in this browser environment.');
      return;
    }

    try {
      if (!this.recognition) {
        this.initSpeechRecognition();
      }

      this.recognition.onstart = () => {
        this.isListening = true;
        console.log('[VOICE ENGINE] Native speech recognition started...');
      };

      this.recognition.onresult = (event: any) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript;
          } else {
            interimTranscript += transcript;
          }
        }

        if (interimTranscript) {
          onInterim(interimTranscript);
        }
        if (finalTranscript) {
          this.isListening = false;
          onFinal(finalTranscript);
        }
      };

      this.recognition.onerror = (event: any) => {
        console.warn('[VOICE ENGINE] Recognition error:', event.error);
        this.isListening = false;
        if (event.error === 'no-speech') {
          onError('No speech detected. Please try again.');
        } else if (event.error === 'not-allowed') {
          onError('Microphone permission blocked. Please enable mic access.');
        } else {
          onError(`Speech recognition error: ${event.error}`);
        }
      };

      this.recognition.onend = () => {
        this.isListening = false;
        console.log('[VOICE ENGINE] Speech recognition ended.');
      };

      this.recognition.start();
    } catch (err: any) {
      this.isListening = false;
      onError(err?.message || 'Failed to start speech recognition');
    }
  }

  /**
   * Stop listening for speech
   */
  stopListening(): void {
    if (this.recognition && this.isListening) {
      try {
        this.recognition.stop();
      } catch {
        // ignore
      }
      this.isListening = false;
    }
  }

  /**
   * Speak text out loud using browser SpeechSynthesis with Hindi/English voice
   */
  speak(text: string, onEnd?: () => void): void {
    if (!('speechSynthesis' in window)) {
      console.warn('[VOICE ENGINE] Speech synthesis not supported');
      onEnd?.();
      return;
    }

    this.stopSpeaking();

    // Clean markdown formatting before speaking
    const cleanText = text
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/\*(.*?)\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/#+\s/g, '');

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.04;
    utterance.pitch = 1.06;
    utterance.volume = 1.0;

    const setVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        // Priority hierarchy for realistic, smooth female voice:
        // 1. Natural/Online Hindi Female voices
        // 2. Microsoft Swara / Heera / Kalpana / Google हिन्दी
        // 3. Indian English / UK English / US English Natural Female voices
        const femaleVoice =
          voices.find((v) => (v.lang.startsWith('hi') || v.lang === 'hi-IN') && (v.name.toLowerCase().includes('natural') || v.name.toLowerCase().includes('online') || v.name.toLowerCase().includes('swara') || v.name.toLowerCase().includes('heera') || v.name.toLowerCase().includes('google') || v.name.toLowerCase().includes('female'))) ||
          voices.find((v) => (v.lang.includes('IN') || v.lang.startsWith('hi')) && !v.name.toLowerCase().includes('male') && !v.name.toLowerCase().includes('ravi') && !v.name.toLowerCase().includes('hemant')) ||
          voices.find((v) => v.name.toLowerCase().includes('natural') && (v.name.toLowerCase().includes('jenny') || v.name.toLowerCase().includes('aria') || v.name.toLowerCase().includes('sonia') || v.name.toLowerCase().includes('swara'))) ||
          voices.find((v) => (v.name.toLowerCase().includes('zira') || v.name.toLowerCase().includes('samantha') || v.name.toLowerCase().includes('karen') || v.name.toLowerCase().includes('victoria')) && !v.name.toLowerCase().includes('david')) ||
          voices.find((v) => (v.lang.startsWith('en') || v.lang.startsWith('hi')) && v.name.toLowerCase().includes('female')) ||
          voices.find((v) => v.lang.startsWith('hi')) ||
          voices.find((v) => v.lang.includes('IN')) ||
          voices[0];

        if (femaleVoice) {
          utterance.voice = femaleVoice;
          console.log('[VOICE ENGINE] Selected Natural Voice:', femaleVoice.name, `(${femaleVoice.lang})`);
        }
      }
    };

    setVoice();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = setVoice;
    }

    let ended = false;
    const handleEnd = () => {
      if (!ended) {
        ended = true;
        onEnd?.();
      }
    };

    utterance.onend = handleEnd;
    utterance.onerror = (err) => {
      console.warn('[VOICE ENGINE] TTS playback error:', err);
      handleEnd();
    };

    window.speechSynthesis.speak(utterance);
    console.log('[VOICE ENGINE] Speaking reply:', cleanText);
  }

  /**
   * Immediately cancel any active speech synthesis output
   */
  stopSpeaking(): void {
    if ('speechSynthesis' in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      console.log('[VOICE ENGINE] Speech playback cancelled.');
    }
  }

  /**
   * Raw MediaRecorder audio capture fallback
   */
  async startRecording(): Promise<void> {
    if (this.isMediaRecording) return;
    this.stopSpeaking();

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.audioChunks = [];

    const options = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? { mimeType: 'audio/webm;codecs=opus' }
      : { mimeType: 'audio/webm' };

    this.mediaRecorder = new MediaRecorder(stream, options);
    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.audioChunks.push(e.data);
    };

    this.mediaRecorder.start(250);
    this.isMediaRecording = true;
  }

  async stopRecording(): Promise<RecordedAudio> {
    const recorder = this.mediaRecorder;
    if (!recorder || !this.isMediaRecording) {
      throw new Error('MediaRecorder is not active');
    }

    return new Promise((resolve, reject) => {
      recorder.onstop = () => {
        try {
          const mimeType = recorder.mimeType || 'audio/webm';
          const audioBlob = new Blob(this.audioChunks, { type: mimeType });
          const reader = new FileReader();
          reader.onloadend = () => {
            recorder.stream.getTracks().forEach((t) => t.stop());
            this.isMediaRecording = false;
            resolve({
              base64: reader.result as string,
              mimeType
            });
          };
          reader.onerror = (err) => reject(err);
          reader.readAsDataURL(audioBlob);
        } catch (err) {
          reject(err);
        }
      };
      recorder.stop();
    });
  }

  getListeningState(): boolean {
    return this.isListening || this.isMediaRecording;
  }
}

export const voiceEngine = new VoiceEngine();
