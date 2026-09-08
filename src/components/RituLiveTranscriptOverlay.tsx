import React, { useEffect, useState, useMemo } from 'react';
import { ConversationMessage, ConversationState } from '../types';

interface RituLiveTranscriptOverlayProps {
  messages: ConversationMessage[];
  conversationState: ConversationState;
}

export const RituLiveTranscriptOverlay: React.FC<RituLiveTranscriptOverlayProps> = ({
  messages,
  conversationState,
}) => {
  const [isVisible, setIsVisible] = useState(false);

  // Get the most recent relevant messages (at most 2: 1 user prompt + 1 active Ritu response)
  const recentMessages = useMemo(() => {
    if (!messages || messages.length === 0) return [];
    return messages.slice(-2);
  }, [messages]);

  const activeRituMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].sender === 'ritu') {
        return messages[i];
      }
    }
    return null;
  }, [messages]);

  const activeUserMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].sender === 'user') {
        return messages[i];
      }
    }
    return null;
  }, [messages]);

  // Manage visibility & auto-fade after speech completes
  useEffect(() => {
    if (messages.length === 0) {
      setIsVisible(false);
      return;
    }

    const isSpeakingNow =
      conversationState === 'RITU_SPEAKING' ||
      conversationState === 'USER_SPEAKING' ||
      conversationState === 'THINKING' ||
      Boolean(activeRituMessage?.isStreaming);

    if (isSpeakingNow) {
      setIsVisible(true);
      return;
    }

    // If currently idle/listening after speech, keep visible for 6 seconds then smoothly fade out
    setIsVisible(true);
    const fadeTimer = setTimeout(() => {
      setIsVisible(false);
    }, 6000);

    return () => clearTimeout(fadeTimer);
  }, [messages, conversationState, activeRituMessage?.text, activeRituMessage?.isStreaming]);

  if (!isVisible || recentMessages.length === 0) {
    return null;
  }

  const isRituSpeakingLive =
    conversationState === 'RITU_SPEAKING' || Boolean(activeRituMessage?.isStreaming);

  return (
    <div
      id="ritu-live-subtitle-overlay"
      aria-label="Live Voice Transcript"
      className={`fixed bottom-24 sm:bottom-28 right-4 sm:right-8 md:right-10 z-20 max-w-[340px] sm:max-w-[400px] w-[90vw] pointer-events-none transition-all duration-700 ease-out ${
        isVisible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-3 scale-95'
      }`}
    >
      <div className="flex flex-col items-end gap-1.5 font-sans">
        {/* Optional User Speech Line (very small subtle temporary line above Ritu's text) */}
        {activeUserMessage && activeUserMessage.text && (
          <div className="animate-in fade-in slide-in-from-bottom-1 duration-300">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/5 text-[11px] text-white/70 shadow-sm">
              <span className="text-violet-300 font-semibold text-[10px]">You:</span>
              <span className="truncate max-w-[240px]">{activeUserMessage.text}</span>
            </div>
          </div>
        )}

        {/* Real-time Ritu Spoken Text (Cinematic Floating Subtitle Style) */}
        {activeRituMessage && (activeRituMessage.text || isRituSpeakingLive) && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300 w-full flex justify-end">
            <div className="max-w-full px-4 py-2.5 rounded-2xl bg-zinc-950/70 backdrop-blur-xl border border-white/10 shadow-2xl shadow-black/60 text-white/95 text-xs sm:text-[13px] leading-relaxed">
              <div className="flex items-center gap-2 mb-1">
                {/* Ritu Identity Tag */}
                <span className="font-bold text-[11px] tracking-wide text-[#FF4E00] flex items-center gap-1">
                  <span>Ritu</span>
                  {isRituSpeakingLive && (
                    <span className="relative flex h-2 w-2 ml-0.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF4E00] opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-[#FF4E00]" />
                    </span>
                  )}
                </span>
              </div>

              {/* Spoken Utterance */}
              <p className="text-white/90 font-normal break-words text-left selection:bg-[#FF4E00]/30">
                {activeRituMessage.text ? (
                  `"${activeRituMessage.text}"`
                ) : isRituSpeakingLive ? (
                  <span className="text-white/40 italic flex items-center gap-1">
                    <span>Main sun rahi hoon...</span>
                  </span>
                ) : (
                  ''
                )}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
