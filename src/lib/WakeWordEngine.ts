// Wake Word Engine for Ritu AI Assistant
// Listens continuously for "Hey Ritu", "Hi Ritu", "Hello Ritu", "Ritu", "Ritu suno" in English, Hindi, Hinglish

export interface WakeWordEngineOptions {
  onWakeWordDetected: (commandAfterWakeWord?: string) => void;
  onListeningStateChange?: (isListening: boolean) => void;
}

export function playActivationChime() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    
    const now = ctx.currentTime;
    
    // Smooth dual tone futuristic activation chime (E5 -> A5)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(659.25, now); // E5
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.12); // A5
    
    gain1.gain.setValueAtTime(0.18, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    
    osc1.start(now);
    osc1.stop(now + 0.35);

    setTimeout(() => {
      try {
        if (ctx.state !== 'closed') {
          ctx.close().catch(() => {});
        }
      } catch (_) {}
    }, 500);
  } catch (e) {
    console.warn('[WakeWordEngine] Audio chime unavailable:', e);
  }
}

export class WakeWordEngine {
  private recognition: any = null;
  private isEnabled: boolean = false;
  private isListening: boolean = false;
  private onWakeWordDetected: (commandAfterWakeWord?: string) => void;
  private onListeningStateChange?: (isListening: boolean) => void;
  private restartTimer: any = null;

  // Recognized wake word phrases & patterns
  private wakeWordRegex = /\b(hey|hi|hello|suno)?\s*(ritu|reetu)\b|\b(ritu|reetu)\s*(suno|ji|btao|kholo)?\b/i;

  constructor(options: WakeWordEngineOptions) {
    this.onWakeWordDetected = options.onWakeWordDetected;
    this.onListeningStateChange = options.onListeningStateChange;

    this.initSpeechRecognition();
  }

  private initSpeechRecognition() {
    try {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
        console.warn('[WakeWordEngine] Web Speech API not supported in this browser environment.');
        return;
      }

      this.recognition = new SpeechRecognition();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.lang = 'en-US'; // Also catches Hindi/Hinglish phonetically

      this.recognition.onstart = () => {
        this.isListening = true;
        this.onListeningStateChange?.(true);
      };

      this.recognition.onend = () => {
        this.isListening = false;
        this.onListeningStateChange?.(false);

        // Auto-restart only if wake-word engine is still enabled
        if (this.isEnabled) {
          this.scheduleRestart(1500);
        }
      };

      this.recognition.onerror = (event: any) => {
        const errType = event?.error;
        // Ignore expected silence or aborted errors
        if (errType !== 'no-speech' && errType !== 'aborted') {
          console.warn('[WakeWordEngine] Speech recognition error:', errType);
        }
        
        // If permission was denied or not allowed, disable to prevent infinite error loops
        if (errType === 'not-allowed' || errType === 'service-not-allowed' || errType === 'audio-capture') {
          this.isEnabled = false;
          this.isListening = false;
          this.onListeningStateChange?.(false);
          return;
        }

        if (this.isEnabled) {
          this.scheduleRestart(3000);
        }
      };

      this.recognition.onresult = (event: any) => {
        try {
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            const transcript = event.results[i][0]?.transcript || '';
            const lower = transcript.toLowerCase().trim();

            if (this.wakeWordRegex.test(lower)) {
              console.log('[WakeWordEngine] Wake word detected:', transcript);

              // Extract any command spoken right after the wake word
              let commandAfter = '';
              const match = lower.match(this.wakeWordRegex);
              if (match && match.index !== undefined) {
                const wakeWordEndIndex = match.index + match[0].length;
                commandAfter = transcript.substring(wakeWordEndIndex).trim();
              }

              // Stop recognition while Live session connects
              this.stop();

              // Play chime & notify callback
              playActivationChime();
              this.onWakeWordDetected(commandAfter.length > 0 ? commandAfter : undefined);
              break;
            }
          }
        } catch (err) {
          console.warn('[WakeWordEngine] Error in onresult handler:', err);
        }
      };
    } catch (err) {
      console.warn('[WakeWordEngine] Failed to initialize SpeechRecognition:', err);
    }
  }

  private scheduleRestart(delayMs: number) {
    if (this.restartTimer) clearTimeout(this.restartTimer);
    this.restartTimer = setTimeout(() => {
      if (this.isEnabled && !this.isListening) {
        this.start();
      }
    }, delayMs);
  }

  public start() {
    this.isEnabled = true;
    if (!this.recognition) return;

    try {
      if (!this.isListening) {
        this.recognition.start();
      }
    } catch (e) {
      // If already started or permission blocked, do not throw
      console.warn('[WakeWordEngine] recognition start caught:', e);
    }
  }

  public stop() {
    this.isEnabled = false;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }

    if (this.recognition && this.isListening) {
      try {
        this.recognition.stop();
      } catch (e) {
        // Ignore stop errors
      }
    }
    this.isListening = false;
    this.onListeningStateChange?.(false);
  }

  public destroy() {
    this.stop();
    this.recognition = null;
  }
}
