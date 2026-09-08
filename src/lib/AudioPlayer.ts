/**
 * AudioPlayer decodes 24kHz 16-bit PCM base64 chunks from Gemini Live API,
 * schedules gapless, continuous audio playback with jitter-buffering via Web Audio API,
 * prevents fragmented/stop-and-start playback, supports instant interruption,
 * and notifies when output audio has completely finished playing.
 */

export class AudioPlayer {
  private audioCtx: AudioContext | null = null;
  private analyserNode: AnalyserNode | null = null;
  private nextStartTime = 0;
  private scheduledEndTime = 0;
  private activeSources: Set<AudioBufferSourceNode> = new Set();
  private isPlaying = false;
  private isTurnCompletePending = false;
  private drainCheckTimeout: any = null;

  private onPlaybackStateChange?: (isPlaying: boolean) => void;
  private onPlaybackComplete?: () => void;

  constructor(options?: {
    onPlaybackStateChange?: (isPlaying: boolean) => void;
    onPlaybackComplete?: () => void;
  }) {
    this.onPlaybackStateChange = options?.onPlaybackStateChange;
    this.onPlaybackComplete = options?.onPlaybackComplete;
  }

  /**
   * Initialize or resume the 24kHz output AudioContext
   */
  public async init(): Promise<void> {
    if (!this.audioCtx) {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtxClass) return;

      try {
        this.audioCtx = new AudioCtxClass({ sampleRate: 24000 });
      } catch (e) {
        try {
          this.audioCtx = new AudioCtxClass();
        } catch (err) {
          console.warn('[AudioPlayer] AudioContext creation failed:', err);
          return;
        }
      }

      try {
        this.analyserNode = this.audioCtx.createAnalyser();
        this.analyserNode.fftSize = 64;
        this.analyserNode.smoothingTimeConstant = 0.8;
        this.analyserNode.connect(this.audioCtx.destination);
      } catch (err) {
        console.warn('[AudioPlayer] AnalyserNode setup error:', err);
      }
    }

    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }
  }

  /**
   * Queue and play raw 24kHz PCM16 base64 audio chunk from Gemini
   */
  public async playChunk(base64Pcm: string): Promise<void> {
    await this.init();
    if (!this.audioCtx || !this.analyserNode) return;

    try {
      // Decode Base64 to ArrayBuffer
      const binaryString = atob(base64Pcm);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      // Convert 16-bit PCM buffer to Float32 array
      const dataView = new DataView(bytes.buffer);
      const numSamples = Math.floor(bytes.length / 2);
      if (numSamples <= 0) return;

      const float32Array = new Float32Array(numSamples);
      for (let i = 0; i < numSamples; i++) {
        const int16 = dataView.getInt16(i * 2, true); // Little endian
        float32Array[i] = int16 < 0 ? int16 / 32768 : int16 / 32767;
      }

      // Create AudioBuffer at 24000 Hz
      const buffer = this.audioCtx.createBuffer(1, numSamples, 24000);
      buffer.getChannelData(0).set(float32Array);

      // Create Source Node
      const source = this.audioCtx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.analyserNode);

      const currentTime = this.audioCtx.currentTime;

      // Jitter buffering: When starting from an idle/empty state, add a small 80ms offset
      // to ensure consecutive incoming chunks are scheduled seamlessly before the first one ends.
      if (this.nextStartTime < currentTime) {
        this.nextStartTime = currentTime + 0.08;
      }

      const scheduledStart = this.nextStartTime;
      source.start(scheduledStart);
      this.nextStartTime += buffer.duration;
      this.scheduledEndTime = this.nextStartTime;

      this.activeSources.add(source);
      this.updatePlayingState(true);

      source.onended = () => {
        this.activeSources.delete(source);
        this.checkQueueDrained();
      };
    } catch (err) {
      console.error('[AudioPlayer] chunk playback error:', err);
    }
  }

  /**
   * Called when server signals that model turn is complete
   */
  public notifyTurnComplete(): void {
    this.isTurnCompletePending = true;
    this.checkQueueDrained();
  }

  /**
   * Checks if all queued audio chunks have physically completed playback
   */
  private checkQueueDrained(): void {
    if (this.drainCheckTimeout) {
      clearTimeout(this.drainCheckTimeout);
      this.drainCheckTimeout = null;
    }

    if (!this.audioCtx) {
      this.finishPlayback();
      return;
    }

    const currentTime = this.audioCtx.currentTime;
    const remainingTime = Math.max(0, (this.scheduledEndTime - currentTime) * 1000);

    if (this.activeSources.size === 0 || remainingTime <= 20) {
      if (this.isTurnCompletePending || this.activeSources.size === 0) {
        this.finishPlayback();
      }
    } else {
      // Schedule safety check when all audio has finished playing
      this.drainCheckTimeout = setTimeout(() => {
        if (this.audioCtx && this.audioCtx.currentTime >= this.scheduledEndTime - 0.05) {
          this.finishPlayback();
        }
      }, remainingTime + 30);
    }
  }

  private finishPlayback(): void {
    if (this.drainCheckTimeout) {
      clearTimeout(this.drainCheckTimeout);
      this.drainCheckTimeout = null;
    }

    this.nextStartTime = 0;
    this.scheduledEndTime = 0;
    this.isTurnCompletePending = false;
    this.updatePlayingState(false);

    if (this.onPlaybackComplete) {
      this.onPlaybackComplete();
    }
  }

  /**
   * Instantly stop all active playback sources and reset scheduling (Interrupt / Barge-in)
   */
  public stopAll(): void {
    if (this.drainCheckTimeout) {
      clearTimeout(this.drainCheckTimeout);
      this.drainCheckTimeout = null;
    }

    this.activeSources.forEach((source) => {
      try {
        source.stop();
        source.disconnect();
      } catch (_) {}
    });
    this.activeSources.clear();
    this.nextStartTime = 0;
    this.scheduledEndTime = 0;
    this.isTurnCompletePending = false;
    this.updatePlayingState(false);
  }

  /**
   * Get output audio levels for visualization (0.0 to 1.0)
   */
  public getLevels(): { level: number; frequencies: number[] } {
    if (!this.analyserNode || !this.isPlaying) {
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
    const level = Math.min(1.0, average / 128);

    return { level, frequencies: freqs };
  }

  /**
   * Check if Ritu is currently playing audio
   */
  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  private updatePlayingState(playing: boolean): void {
    if (this.isPlaying !== playing) {
      this.isPlaying = playing;
      if (this.onPlaybackStateChange) {
        this.onPlaybackStateChange(playing);
      }
    }
  }

  public destroy(): void {
    this.stopAll();
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}
