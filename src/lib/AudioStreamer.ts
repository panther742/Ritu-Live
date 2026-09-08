/**
 * AudioStreamer handles microphone capture at 16kHz with echo cancellation,
 * noise suppression, automatic gain control, real-time voice activity detection (VAD),
 * natural end-of-speech detection, and barge-in interruption detection.
 */

export interface AudioStreamerOptions {
  onData?: (base64Pcm: string) => void;
  onSpeechStart?: () => void;
  onSpeechEnd?: () => void;
  onBargeIn?: () => void;
}

export class AudioStreamer {
  private audioCtx: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private analyserNode: AnalyserNode | null = null;

  private onDataCallback: ((base64Pcm: string) => void) | null = null;
  private onSpeechStartCallback: (() => void) | null = null;
  private onSpeechEndCallback: (() => void) | null = null;
  private onBargeInCallback: (() => void) | null = null;

  private isRecording = false;
  private isSpeakingMode = false; // When true, Ritu is speaking -> mute outgoing stream to prevent echo
  private isUserSpeaking = false;
  private silenceTimer: any = null;
  private consecutiveBargeInFrames = 0;

  // Thresholds tuned for natural speech and noise immunity
  private readonly SPEECH_START_THRESHOLD = 0.025;
  private readonly BARGE_IN_THRESHOLD = 0.35;
  private readonly SILENCE_TIMEOUT_MS = 800; // 800ms natural silence window before ending turn

  constructor(options?: AudioStreamerOptions) {
    if (options?.onData) this.onDataCallback = options.onData;
    if (options?.onSpeechStart) this.onSpeechStartCallback = options.onSpeechStart;
    if (options?.onSpeechEnd) this.onSpeechEndCallback = options.onSpeechEnd;
    if (options?.onBargeIn) this.onBargeInCallback = options.onBargeIn;
  }

  /**
   * Set whether Ritu is actively speaking (to prevent echo loopback)
   */
  public setSpeakingMode(speaking: boolean): void {
    this.isSpeakingMode = speaking;
    if (speaking) {
      this.consecutiveBargeInFrames = 0;
      this.isUserSpeaking = false;
      if (this.silenceTimer) {
        clearTimeout(this.silenceTimer);
        this.silenceTimer = null;
      }
    }
  }

  /**
   * Start capturing mic audio at 16,000 Hz sample rate
   */
  public async start(onData?: (base64Pcm: string) => void): Promise<void> {
    if (this.isRecording) return;
    if (onData) this.onDataCallback = onData;

    try {
      if (!navigator?.mediaDevices?.getUserMedia) {
        throw new Error('Microphone access is not supported or not available in this browser.');
      }

      try {
        this.mediaStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1,
          },
        });
      } catch (constraintErr: any) {
        console.warn('[AudioStreamer] Advanced audio constraints failed, trying basic audio: true', constraintErr);
        this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      // Initialize AudioContext at 16kHz for Gemini Live API input
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtxClass) {
        throw new Error('Web Audio API is not supported in this browser.');
      }

      try {
        this.audioCtx = new AudioCtxClass({ sampleRate: 16000 });
      } catch {
        this.audioCtx = new AudioCtxClass();
      }

      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume();
      }

      this.sourceNode = this.audioCtx.createMediaStreamSource(this.mediaStream);

      // Setup AnalyserNode for visualizer
      this.analyserNode = this.audioCtx.createAnalyser();
      this.analyserNode.fftSize = 64;
      this.analyserNode.smoothingTimeConstant = 0.8;
      this.sourceNode.connect(this.analyserNode);

      // ScriptProcessor for PCM extraction (4096 buffer size)
      this.processorNode = this.audioCtx.createScriptProcessor(4096, 1, 1);
      this.processorNode.onaudioprocess = (e) => {
        if (!this.isRecording) return;

        const inputChannel = e.inputBuffer.getChannelData(0); // Float32Array (-1.0 to 1.0)
        
        // Calculate RMS audio energy
        let sumSquares = 0;
        for (let i = 0; i < inputChannel.length; i++) {
          sumSquares += inputChannel[i] * inputChannel[i];
        }
        const rms = Math.sqrt(sumSquares / inputChannel.length);

        // CASE 1: Ritu is currently speaking
        if (this.isSpeakingMode) {
          // Do NOT forward audio chunks to Gemini (prevent self-interruption from speaker echo)
          // But monitor for intentional loud barge-in speech
          if (rms > this.BARGE_IN_THRESHOLD) {
            this.consecutiveBargeInFrames++;
            if (this.consecutiveBargeInFrames >= 2) {
              this.consecutiveBargeInFrames = 0;
              this.isSpeakingMode = false;
              if (this.onBargeInCallback) {
                this.onBargeInCallback();
              }
            }
          } else {
            this.consecutiveBargeInFrames = 0;
          }
          return;
        }

        // CASE 2: Ritu is listening for user speech
        if (rms > this.SPEECH_START_THRESHOLD) {
          // User is speaking
          if (!this.isUserSpeaking) {
            this.isUserSpeaking = true;
            if (this.onSpeechStartCallback) {
              this.onSpeechStartCallback();
            }
          }

          // Reset silence timer because user is still talking
          if (this.silenceTimer) {
            clearTimeout(this.silenceTimer);
            this.silenceTimer = null;
          }
        } else if (this.isUserSpeaking) {
          // User paused or finished sentence -> start silence window timer
          if (!this.silenceTimer) {
            this.silenceTimer = setTimeout(() => {
              this.isUserSpeaking = false;
              this.silenceTimer = null;
              if (this.onSpeechEndCallback) {
                this.onSpeechEndCallback();
              }
            }, this.SILENCE_TIMEOUT_MS);
          }
        }

        // Stream PCM16 chunk to Gemini
        const pcm16Base64 = this.float32ToPcm16Base64(inputChannel);
        if (pcm16Base64 && this.onDataCallback) {
          this.onDataCallback(pcm16Base64);
        }
      };

      this.sourceNode.connect(this.processorNode);
      this.processorNode.connect(this.audioCtx.destination);

      this.isRecording = true;
    } catch (err: any) {
      console.warn('[AudioStreamer] Microphone initialization unavailable:', err?.message || err);
      this.stop();
      throw err;
    }
  }

  /**
   * Stop recording audio
   */
  public stop(): void {
    this.isRecording = false;
    this.isSpeakingMode = false;
    this.isUserSpeaking = false;

    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }

    if (this.processorNode) {
      this.processorNode.disconnect();
      this.processorNode.onaudioprocess = null;
      this.processorNode = null;
    }

    if (this.analyserNode) {
      this.analyserNode.disconnect();
      this.analyserNode = null;
    }

    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }

    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }

  /**
   * Get current volume level (0.0 to 1.0) and frequency data for UI visualizers
   */
  public getLevels(): { level: number; frequencies: number[] } {
    if (!this.analyserNode || !this.isRecording) {
      return { level: 0, frequencies: new Array(16).fill(0) };
    }

    const bufferLength = this.analyserNode.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    this.analyserNode.getByteFrequencyData(dataArray);

    let sum = 0;
    const freqs: number[] = [];
    const step = Math.max(1, Math.floor(bufferLength / 16));

    for (let i = 0; i < bufferLength; i++) {
      sum += dataArray[i];
      if (i % step === 0 && freqs.length < 16) {
        freqs.push(dataArray[i] / 255);
      }
    }

    const average = sum / bufferLength;
    const level = Math.min(1.0, average / 128); // Normalized 0..1

    return { level, frequencies: freqs };
  }

  /**
   * Converts Float32Array PCM samples to 16-bit Little-Endian PCM Base64 string
   */
  private float32ToPcm16Base64(input: Float32Array): string {
    const buffer = new ArrayBuffer(input.length * 2);
    const view = new DataView(buffer);

    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      const int16 = s < 0 ? s * 0x8000 : s * 0x7fff;
      view.setInt16(i * 2, int16, true); // true = Little Endian
    }

    // Convert ArrayBuffer to Base64
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }

    return btoa(binary);
  }
}
