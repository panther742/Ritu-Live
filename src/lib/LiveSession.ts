/**
 * LiveSession manages client-side WebSocket communication with Ritu's backend proxy,
 * orchestrating mic audio capture (AudioStreamer), audio output playback (AudioPlayer),
 * and function tool execution (ToolManager).
 */

import { AudioPlayer } from './AudioPlayer';
import { AudioStreamer } from './AudioStreamer';
import { ToolManager } from './ToolManager';
import {
  AudioLevels,
  ConversationMessage,
  ConversationState,
  ReminderItem,
  RituState,
  ToolCallAction,
  TranscriptEntry,
  VoiceName,
  WeatherCardData,
} from '../types';

export class LiveSession {
  private ws: WebSocket | null = null;
  private streamer: AudioStreamer;
  private player: AudioPlayer;
  private toolManager: ToolManager;

  private state: RituState = 'disconnected';
  private conversationState: ConversationState = 'DISCONNECTED';
  private selectedVoice: VoiceName = 'Aoede';
  private activeToolAction: ToolCallAction | null = null;
  private reminders: ReminderItem[] = [];
  private latestWeather: WeatherCardData | null = null;
  private transcripts: TranscriptEntry[] = [];
  private conversationHistory: ConversationMessage[] = [];
  private currentRituMessageId: string | null = null;
  private currentPendingUserText: string = '';
  private speechRecognition: any = null;
  private errorMessage: string | null = null;
  private isMicAvailable: boolean = true;

  // Callbacks for React state synchronization
  private onStateChange?: (state: RituState) => void;
  private onConversationChange?: (messages: ConversationMessage[], convState: ConversationState) => void;
  private onLevelsChange?: (levels: AudioLevels) => void;
  private onToolActionChange?: (action: ToolCallAction | null) => void;
  private onRemindersChange?: (reminders: ReminderItem[]) => void;
  private onWeatherChange?: (weather: WeatherCardData | null) => void;
  private onErrorChange?: (msg: string | null) => void;
  private onTranscriptsChange?: (transcripts: TranscriptEntry[]) => void;
  private onMicStatusChange?: (isAvailable: boolean) => void;

  private animFrameId: number | null = null;

  constructor(options?: {
    voice?: VoiceName;
    onStateChange?: (state: RituState) => void;
    onConversationChange?: (messages: ConversationMessage[], convState: ConversationState) => void;
    onLevelsChange?: (levels: AudioLevels) => void;
    onToolActionChange?: (action: ToolCallAction | null) => void;
    onRemindersChange?: (reminders: ReminderItem[]) => void;
    onWeatherChange?: (weather: WeatherCardData | null) => void;
    onErrorChange?: (msg: string | null) => void;
    onTranscriptsChange?: (transcripts: TranscriptEntry[]) => void;
    onMicStatusChange?: (isAvailable: boolean) => void;
  }) {
    if (options?.voice) this.selectedVoice = options.voice;
    this.onStateChange = options?.onStateChange;
    this.onConversationChange = options?.onConversationChange;
    this.onLevelsChange = options?.onLevelsChange;
    this.onToolActionChange = options?.onToolActionChange;
    this.onRemindersChange = options?.onRemindersChange;
    this.onWeatherChange = options?.onWeatherChange;
    this.onErrorChange = options?.onErrorChange;
    this.onTranscriptsChange = options?.onTranscriptsChange;
    this.onMicStatusChange = options?.onMicStatusChange;

    // Audio Streamer (Input)
    this.streamer = new AudioStreamer({
      onData: (base64Pcm) => {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(
            JSON.stringify({
              type: 'audio',
              data: base64Pcm,
            })
          );
        }
      },
      onSpeechStart: () => {
        if (this.state === 'listening') {
          this.updateState('user_speaking');
          this.updateConversationState('USER_SPEAKING');
        }
      },
      onSpeechEnd: () => {
        if (this.state === 'user_speaking') {
          this.finalizeSpokenUserTurn();
          this.updateState('thinking');
          this.updateConversationState('THINKING');
        }
      },
      onBargeIn: () => {
        console.log('[Ritu LiveSession] User barge-in interruption detected');
        this.player.stopAll();
        this.streamer.setSpeakingMode(false);
        this.markRituInterrupted();
        this.updateState('user_speaking');
        this.updateConversationState('USER_SPEAKING');

        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'interrupt' }));
        }
      },
    });

    // Audio Player (Output)
    this.player = new AudioPlayer({
      onPlaybackStateChange: (isPlaying) => {
        if (isPlaying) {
          this.streamer.setSpeakingMode(true);
          if (this.state !== 'disconnected' && this.state !== 'error') {
            this.updateState('speaking');
            this.updateConversationState('RITU_SPEAKING');
            this.ensureActiveRituMessage();
          }
        }
      },
      onPlaybackComplete: () => {
        this.streamer.setSpeakingMode(false);
        this.finalizeRituTurn();
        if (this.state !== 'disconnected' && this.state !== 'error') {
          this.updateState('listening');
          this.updateConversationState('RESPONSE_COMPLETE');
          setTimeout(() => {
            if (this.state === 'listening') {
              this.updateConversationState('LISTENING');
            }
          }, 600);
        }
      },
    });

    // Tool Manager
    this.toolManager = new ToolManager({
      onAction: (action) => {
        this.activeToolAction = action;
        if (this.onToolActionChange) this.onToolActionChange(action);

        // Attach action summary to current active Ritu message if speaking/thinking
        if (action?.displaySummary && this.currentRituMessageId) {
          this.attachToolSummaryToRituMessage(this.currentRituMessageId, action.displaySummary);
        }
      },
      onReminderAdded: (reminder) => {
        this.reminders = [reminder, ...this.reminders];
        if (this.onRemindersChange) this.onRemindersChange(this.reminders);
      },
      onWeatherFetched: (weather) => {
        this.latestWeather = weather;
        if (this.onWeatherChange) this.onWeatherChange(weather);
      },
    });

    this.initUserSpeechRecognition();
  }

  /**
   * Client-side Web Speech recognition to capture user's spoken words for the transcript panel
   */
  private initUserSpeechRecognition(): void {
    try {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) return;

      this.speechRecognition = new SpeechRecognition();
      this.speechRecognition.continuous = true;
      this.speechRecognition.interimResults = true;
      // Use en-IN / hi-IN for natural Indian accented English, Hinglish, Hindi, and Gujarati phonetic captures
      this.speechRecognition.lang = 'en-IN';

      this.speechRecognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript.trim()) {
          this.currentPendingUserText = transcript.trim();
        }
      };

      this.speechRecognition.onerror = (err: any) => {
        // Ignore aborted errors
        if (err?.error !== 'no-speech' && err?.error !== 'aborted') {
          console.warn('[Ritu UserSTT] STT notice:', err?.error);
        }
      };
    } catch (e) {
      console.warn('[Ritu UserSTT] SpeechRecognition not initialized:', e);
    }
  }

  private startUserSTT(): void {
    if (!this.speechRecognition) return;
    try {
      this.speechRecognition.start();
    } catch (_) {}
  }

  private stopUserSTT(): void {
    if (!this.speechRecognition) return;
    try {
      this.speechRecognition.stop();
    } catch (_) {}
  }

  private finalizeSpokenUserTurn(): void {
    const text = this.currentPendingUserText.trim();
    if (text) {
      this.addUserMessage(text);
      this.currentPendingUserText = '';
    }
  }

  /**
   * Connect to Ritu's persistent voice session
   */
  public async connect(voice?: VoiceName): Promise<void> {
    if (this.state === 'connecting' || this.state === 'listening' || this.state === 'speaking' || this.state === 'user_speaking' || this.state === 'thinking') {
      return;
    }

    if (voice) this.selectedVoice = voice;
    this.errorMessage = null;
    if (this.onErrorChange) this.onErrorChange(null);

    this.updateState('connecting');
    this.updateConversationState('THINKING');

    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/api/live?voice=${encodeURIComponent(this.selectedVoice)}`;

      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = async () => {
        console.log('[Ritu LiveSession] WebSocket connection opened');
      };

      this.ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === 'connected') {
            console.log('[Ritu LiveSession] Session initialized with voice:', msg.voice);
            try {
              await this.startAudioStream();
              this.isMicAvailable = true;
              if (this.onMicStatusChange) this.onMicStatusChange(true);
              this.startUserSTT();
            } catch (micErr: any) {
              console.warn('[Ritu LiveSession] Microphone not available, running in Text & Voice Output Mode:', micErr?.message || micErr);
              this.isMicAvailable = false;
              if (this.onMicStatusChange) this.onMicStatusChange(false);
            }
            this.updateState('listening');
            this.updateConversationState('LISTENING');
            this.startVisualizerLoop();
          } else if (msg.type === 'audio' && msg.data) {
            // Received 24kHz PCM chunk from Ritu
            this.streamer.setSpeakingMode(true);
            if (this.state !== 'speaking') {
              this.updateState('speaking');
              this.updateConversationState('RITU_SPEAKING');
            }
            this.ensureActiveRituMessage();
            await this.player.playChunk(msg.data);
          } else if (msg.type === 'transcription' && msg.text) {
            if (msg.speaker === 'ritu' || !msg.speaker) {
              this.appendRituStreamingText(msg.text);
            } else if (msg.speaker === 'user') {
              this.addUserMessage(msg.text);
            }
            this.addTranscript(msg.speaker || 'ritu', msg.text);
          } else if (msg.type === 'turn_complete') {
            // Model finished generating turn
            this.player.notifyTurnComplete();
          } else if (msg.type === 'interrupted') {
            console.log('[Ritu LiveSession] Model acknowledged interruption');
            this.player.stopAll();
            this.streamer.setSpeakingMode(false);
            this.markRituInterrupted();
            this.updateState('listening');
            this.updateConversationState('LISTENING');
          } else if (msg.type === 'tool_call' && msg.functionCalls) {
            this.updateState('thinking');
            this.updateConversationState('THINKING');
            await this.handleToolCalls(msg.functionCalls);
          } else if (msg.type === 'error') {
            console.error('[Ritu LiveSession] Server error:', msg.message);
            this.setError(msg.message || 'Ritu session encountered an error');
            this.disconnect(true);
          }
        } catch (err: any) {
          console.error('[Ritu LiveSession] Message handle error:', err);
        }
      };

      this.ws.onerror = (err) => {
        console.error('[Ritu LiveSession] WebSocket error:', err);
        this.setError('Connection failed. Please verify API Key in Settings > Secrets.');
        this.disconnect(true);
      };

      this.ws.onclose = () => {
        console.log('[Ritu LiveSession] WebSocket closed');
        if (this.state !== 'disconnected' && this.state !== 'error') {
          this.disconnect();
        }
      };
    } catch (err: any) {
      console.error('[Ritu LiveSession] Connection setup error:', err);
      this.setError(err?.message || 'Failed to initialize session');
      this.updateState('error');
      this.updateConversationState('DISCONNECTED');
    }
  }

  /**
   * Disconnect the active voice session
   */
  public disconnect(preserveError = false): void {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    this.stopUserSTT();
    this.streamer.stop();
    this.player.stopAll();

    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onerror = null;
      this.ws.onclose = null;
      if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
        this.ws.close();
      }
      this.ws = null;
    }

    this.activeToolAction = null;
    if (this.onToolActionChange) this.onToolActionChange(null);

    this.finalizeRituTurn();

    if (!preserveError && this.state !== 'error') {
      this.updateState('disconnected');
      this.updateConversationState('DISCONNECTED');
    }
  }

  /**
   * Set voice personality
   */
  public setVoice(voice: VoiceName): void {
    this.selectedVoice = voice;
    if (this.state !== 'disconnected' && this.state !== 'error') {
      this.disconnect();
      setTimeout(() => {
        this.connect(voice);
      }, 300);
    }
  }

  public getState(): RituState {
    return this.state;
  }

  public getConversationState(): ConversationState {
    return this.conversationState;
  }

  public getConversationHistory(): ConversationMessage[] {
    return this.conversationHistory;
  }

  public clearConversation(): void {
    this.conversationHistory = [];
    this.currentRituMessageId = null;
    this.currentPendingUserText = '';
    this.notifyConversationChange();
  }

  /**
   * Execute tool directly (e.g., from quick UI command or security confirmation)
   */
  public async executeToolDirectly(name: string, args: Record<string, any>): Promise<any> {
    const callId = 'cmd_' + Date.now();
    return await this.toolManager.executeTool(name, args, callId);
  }

  /**
   * Executes a typed text command through Ritu's unified AI processing pipeline
   * Shares exact same intent detection, ToolManager, DesktopBridge, and feminine response logic.
   */
  public async sendTextMessage(text: string): Promise<void> {
    const cleanText = text.trim();
    if (!cleanText) return;

    const wasListening = this.state === 'listening';

    // 1. Add user command to transcript and history
    this.addUserMessage(cleanText);
    this.addTranscript('user', cleanText);
    this.updateState('thinking');
    this.updateConversationState('THINKING');

    try {
      // 2. Call unified server command API
      const res = await fetch('/api/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: cleanText,
          history: this.conversationHistory.slice(-8),
        }),
      });

      const data = await res.json();
      let rituReply = '';
      let toolActionSummary: string | undefined = undefined;

      if (data.requiresAction && data.toolCall) {
        // 3. Execution progress indicated
        const toolCall = data.toolCall;
        const callId = toolCall.id || ('call_' + Date.now());
        
        // Execute tool directly through shared ToolManager -> DesktopBridge
        const toolResult = await this.toolManager.executeTool(toolCall.name, toolCall.args || {}, callId);
        toolActionSummary = this.activeToolAction?.displaySummary;

        // 4. Send tool result back for authentic feminine response
        const respondRes = await fetch('/api/command/respond', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: cleanText,
            toolCall,
            toolResult,
            candidateContent: data.candidateContent,
          }),
        });

        const respondData = await respondRes.json();
        rituReply = respondData.reply;
      } else {
        rituReply = data.reply || 'Haan, samajh gayi!';
      }

      // 5. Add Ritu's response to transcript and conversation history
      this.addCompletedRituMessage(rituReply, toolActionSummary);
      this.addTranscript('ritu', rituReply);

      // 6. Vocalize Ritu's response aloud
      this.speakTextResponse(rituReply, () => {
        if (wasListening) {
          this.updateState('listening');
          this.updateConversationState('LISTENING');
        } else {
          this.updateState('disconnected');
          this.updateConversationState('DISCONNECTED');
        }
      });

    } catch (err: any) {
      console.error('[Ritu LiveSession Text Command Error]', err);
      const errorMsg = 'Maaf kijiye, command execute karne mein error aaya.';
      this.addCompletedRituMessage(errorMsg);
      this.addTranscript('ritu', errorMsg);

      if (wasListening) {
        this.updateState('listening');
        this.updateConversationState('LISTENING');
      } else {
        this.updateState('disconnected');
        this.updateConversationState('DISCONNECTED');
      }
    }
  }

  /**
   * Adds an already completed Ritu message bubble with optional action badge
   */
  public addCompletedRituMessage(text: string, toolActionSummary?: string): void {
    this.finalizeRituTurn();

    const rituMsg: ConversationMessage = {
      id: 'msg_ritu_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      sender: 'ritu',
      text,
      timestamp: Date.now(),
      isStreaming: false,
      status: 'completed',
      toolActionSummary: toolActionSummary || this.activeToolAction?.displaySummary,
    };

    this.conversationHistory = [...this.conversationHistory, rituMsg];
    this.notifyConversationChange();
  }

  /**
   * Speaks Ritu's text response using speech synthesis with female voice
   */
  private speakTextResponse(text: string, onEndCallback?: () => void): void {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      if (onEndCallback) onEndCallback();
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.05;
      utterance.pitch = 1.1; // Feminine pitch

      const voices = window.speechSynthesis.getVoices();
      const femaleVoice = voices.find((v) =>
        (v.lang.startsWith('hi') || v.lang.includes('IN') || v.name.toLowerCase().includes('female') || v.name.toLowerCase().includes('zira') || v.name.toLowerCase().includes('google'))
      );
      if (femaleVoice) {
        utterance.voice = femaleVoice;
      }

      this.updateState('speaking');
      this.updateConversationState('RITU_SPEAKING');

      let finished = false;
      const done = () => {
        if (!finished) {
          finished = true;
          if (onEndCallback) onEndCallback();
        }
      };

      utterance.onend = done;
      utterance.onerror = done;

      // Safety timeout in case browser does not fire speech events
      const estimatedDurationMs = Math.max(1500, Math.min(10000, text.length * 75));
      setTimeout(() => {
        done();
      }, estimatedDurationMs);

      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn('[Ritu SpeechSynthesis error]', e);
      if (onEndCallback) onEndCallback();
    }
  }

  /**
   * Creates a new USER conversation message bubble
   */
  private addUserMessage(text: string): void {
    // Finalize any in-progress Ritu message before adding user message
    this.finalizeRituTurn();

    const userMsg: ConversationMessage = {
      id: 'msg_user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      sender: 'user',
      text,
      timestamp: Date.now(),
      status: 'completed',
    };

    this.conversationHistory = [...this.conversationHistory, userMsg];
    this.notifyConversationChange();
  }

  /**
   * Ensures an active RITU message bubble exists for the current turn
   */
  private ensureActiveRituMessage(): void {
    if (this.currentRituMessageId) {
      const existing = this.conversationHistory.find((m) => m.id === this.currentRituMessageId);
      if (existing) return;
    }

    const rituMsg: ConversationMessage = {
      id: 'msg_ritu_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      sender: 'ritu',
      text: '',
      timestamp: Date.now(),
      isStreaming: true,
      status: 'speaking',
      toolActionSummary: this.activeToolAction?.displaySummary,
    };

    this.currentRituMessageId = rituMsg.id;
    this.conversationHistory = [...this.conversationHistory, rituMsg];
    this.notifyConversationChange();
  }

  /**
   * Stream / append response text to current active Ritu message bubble
   */
  private appendRituStreamingText(chunk: string): void {
    this.ensureActiveRituMessage();
    if (!this.currentRituMessageId) return;

    this.conversationHistory = this.conversationHistory.map((msg) => {
      if (msg.id === this.currentRituMessageId) {
        return {
          ...msg,
          text: (msg.text ? msg.text + ' ' : '') + chunk.trim(),
          isStreaming: true,
          status: 'speaking',
        };
      }
      return msg;
    });

    this.notifyConversationChange();
  }

  private attachToolSummaryToRituMessage(messageId: string, summary: string): void {
    this.conversationHistory = this.conversationHistory.map((msg) => {
      if (msg.id === messageId) {
        return {
          ...msg,
          toolActionSummary: summary,
        };
      }
      return msg;
    });
    this.notifyConversationChange();
  }

  /**
   * Marks current active Ritu turn as completed
   */
  private finalizeRituTurn(): void {
    if (!this.currentRituMessageId) return;

    const id = this.currentRituMessageId;
    this.currentRituMessageId = null;

    this.conversationHistory = this.conversationHistory.map((msg) => {
      if (msg.id === id) {
        return {
          ...msg,
          isStreaming: false,
          status: 'completed',
          // If text was empty (e.g. tool-only or audio without textual part), display a friendly status
          text: msg.text || (msg.toolActionSummary ? msg.toolActionSummary : 'Done'),
        };
      }
      return msg;
    });

    this.notifyConversationChange();
  }

  /**
   * Marks current active Ritu message as interrupted by user barge-in
   */
  private markRituInterrupted(): void {
    if (!this.currentRituMessageId) return;

    const id = this.currentRituMessageId;
    this.currentRituMessageId = null;

    this.conversationHistory = this.conversationHistory.map((msg) => {
      if (msg.id === id) {
        return {
          ...msg,
          isStreaming: false,
          status: 'interrupted',
          text: msg.text ? msg.text + ' [Interrupted]' : '[Interrupted]',
        };
      }
      return msg;
    });

    this.notifyConversationChange();
  }

  private notifyConversationChange(): void {
    if (this.onConversationChange) {
      this.onConversationChange([...this.conversationHistory], this.conversationState);
    }
  }

  private async startAudioStream(): Promise<void> {
    await this.streamer.start();
  }

  private async handleToolCalls(functionCalls: Array<{ id: string; name: string; args: Record<string, any> }>): Promise<void> {
    const responses = [];

    for (const call of functionCalls) {
      const response = await this.toolManager.executeTool(call.name, call.args || {}, call.id);
      responses.push({
        id: call.id,
        name: call.name,
        response,
      });
    }

    // Send tool responses back to model
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'tool_response',
          responses,
        })
      );
    }
  }

  private startVisualizerLoop(): void {
    const updateLevels = () => {
      if (this.state === 'disconnected' || this.state === 'error') return;

      const inputLevels = this.isMicAvailable ? this.streamer.getLevels() : { level: 0, frequencies: new Array(16).fill(0) };
      const outputLevels = this.player.getLevels();

      if (this.onLevelsChange) {
        this.onLevelsChange({
          input: inputLevels.level,
          output: outputLevels.level,
          frequencies: this.state === 'speaking' ? outputLevels.frequencies : inputLevels.frequencies,
        });
      }

      this.animFrameId = requestAnimationFrame(updateLevels);
    };

    updateLevels();
  }

  private addTranscript(speaker: 'user' | 'ritu', text: string): void {
    const newEntry: TranscriptEntry = {
      id: 'tr_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      speaker,
      text,
      timestamp: Date.now(),
    };
    this.transcripts = [newEntry, ...this.transcripts.slice(0, 19)];
    if (this.onTranscriptsChange) {
      this.onTranscriptsChange(this.transcripts);
    }
  }

  private updateState(newState: RituState): void {
    if (this.state !== newState) {
      this.state = newState;
      if (this.onStateChange) {
        this.onStateChange(newState);
      }
    }
  }

  private updateConversationState(newConvState: ConversationState): void {
    if (this.conversationState !== newConvState) {
      this.conversationState = newConvState;
      this.notifyConversationChange();
    }
  }

  private setError(msg: string): void {
    this.errorMessage = msg;
    if (this.onErrorChange) {
      this.onErrorChange(msg);
    }
    this.updateState('error');
    this.updateConversationState('DISCONNECTED');
  }

  public destroy(): void {
    this.disconnect();
    this.player.destroy();
  }
}

