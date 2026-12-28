import React, { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import {
  formatCurrentTime,
  generateMockAiReply,
  INITIAL_MESSAGES,
  INITIAL_QUICK_REPLIES,
} from '../data/mockChatData';
import { sendMessageToAI } from '../services/chatApi';
import {
  isSpeechSynthesisSupported,
  speakText,
  stopSpeaking,
} from '../services/voiceService';
import ChatHeader from './ChatHeader';
import MessageList from './MessageList';
import QuickReplies from './QuickReplies';
import ChatInput from './ChatInput';

const STORAGE_MESSAGES_KEY = 'jivo_ai_chat_messages_v2';
const STORAGE_VOICE_KEY = 'jivo_ai_voice_enabled_v1';

function SupportPersonIcon() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Headset band */}
      <path d="M5 11V9a7 7 0 0 1 14 0v2" />
      {/* Left & right earcups */}
      <rect x="3" y="10" width="2.5" height="4.5" rx="1.2" fill="currentColor" stroke="none" />
      <rect x="18.5" y="10" width="2.5" height="4.5" rx="1.2" fill="currentColor" stroke="none" />
      {/* Mic boom */}
      <path d="M19.5 14v1.2a2.3 2.3 0 0 1-2.3 2.3H14.5" />
      {/* Person head */}
      <circle cx="12" cy="10.5" r="3.4" />
      {/* Person shoulders */}
      <path d="M6.8 20.5a5.6 5.6 0 0 1 10.4 0" />
    </svg>
  );
}

export default function ChatWidget({
  isOpen,
  onOpen,
  onClose,
  theme,
  onToggleTheme,
  resetSignal,
}) {
  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_MESSAGES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Fallback to initial mock messages
    }
    return INITIAL_MESSAGES;
  });

  const [quickReplies, setQuickReplies] = useState(INITIAL_QUICK_REPLIES);
  const [isTyping, setIsTyping] = useState(false);
  const [unreadCount, setUnreadCount] = useState(1);
  const [showGreeting, setShowGreeting] = useState(true);
  const [hasClickedLauncher, setHasClickedLauncher] = useState(false);
  const [rippleTick, setRippleTick] = useState(1);
  const [speakingMessageId, setSpeakingMessageId] = useState(null);
  const [voiceEnabled, setVoiceEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_VOICE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const voiceSupported = isSpeechSynthesisSupported();

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_VOICE_KEY, String(voiceEnabled));
    } catch {
      // Ignore storage errors
    }
    if (!voiceEnabled) {
      stopSpeaking();
      setSpeakingMessageId(null);
    }
  }, [voiceEnabled]);

  useEffect(() => {
    if (!isOpen) {
      stopSpeaking();
      setSpeakingMessageId(null);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MESSAGES_KEY, JSON.stringify(messages));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    if (isOpen) {
      setUnreadCount(0);
      setShowGreeting(false);
      setHasClickedLauncher(true);
    }
  }, [isOpen]);

  useEffect(() => {
    if (hasClickedLauncher || isOpen) return undefined;

    const intervalId = window.setInterval(() => {
      setRippleTick((prev) => prev + 1);
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, [hasClickedLauncher, isOpen]);

  const handleResetChat = () => {
    stopSpeaking();
    setSpeakingMessageId(null);
    setMessages(INITIAL_MESSAGES);
    setQuickReplies(INITIAL_QUICK_REPLIES);
    setIsTyping(false);
    try {
      localStorage.removeItem(STORAGE_MESSAGES_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const handleSpeakMessage = (msgId, text) => {
    if (!voiceSupported || !text) return;

    if (speakingMessageId === msgId) {
      stopSpeaking();
      setSpeakingMessageId(null);
      return;
    }

    speakText(text, {
      onStart: () => setSpeakingMessageId(msgId),
      onEnd: () => setSpeakingMessageId((current) => (current === msgId ? null : current)),
      onError: () => setSpeakingMessageId((current) => (current === msgId ? null : current)),
    });
  };

  useEffect(() => {
    if (resetSignal > 0) {
      handleResetChat();
    }
  }, [resetSignal]);

  const handleSendMessage = async (text, attachmentName = null) => {
    const userMsg = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text,
      attachment: attachmentName,
      time: formatCurrentTime(),
      status: 'read',
    };

    const historySnapshot = [...messages];
    setMessages((prev) => [...prev, userMsg]);
    setQuickReplies([]);
    setIsTyping(true);

    try {
      const data = await sendMessageToAI({
        message: text,
        history: historySnapshot,
        attachmentName,
      });

      const aiMsgId = `ai-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: aiMsgId,
          sender: 'ai',
          text: data.reply,
          sources: Array.isArray(data.sources) ? data.sources : [],
          time: formatCurrentTime(),
        },
      ]);
      setQuickReplies(INITIAL_QUICK_REPLIES);

      if (voiceEnabled && voiceSupported && data.reply) {
        handleSpeakMessage(aiMsgId, data.reply);
      }
    } catch (err) {
      const fallback = generateMockAiReply(text, attachmentName);
      const nextMessages = [];

      if (err?.code === 'MISSING_API_KEY') {
        nextMessages.push({
          id: `sys-${Date.now()}`,
          sender: 'system',
          text: `Демо-режим: добавьте OPENROUTER_API_KEY в .env для ответов через ${err.model || 'openrouter/free'}.`,
          time: formatCurrentTime(),
        });
      } else if (err?.code === 'OPENROUTER_API_ERROR' || err?.code === 'GEMINI_API_ERROR') {
        nextMessages.push({
          id: `sys-${Date.now()}`,
          sender: 'system',
          text: `Ошибка модели ${err.model || 'openrouter/free'}: ${err.message}`,
          time: formatCurrentTime(),
        });
      } else if (fallback.systemNotice) {
        nextMessages.push({
          id: `sys-${Date.now()}`,
          sender: 'system',
          text: fallback.systemNotice,
          time: formatCurrentTime(),
        });
      }

      const fallbackMsgId = `ai-${Date.now() + 1}`;
      nextMessages.push({
        id: fallbackMsgId,
        sender: 'ai',
        text: fallback.reply,
        time: formatCurrentTime(),
      });

      setMessages((prev) => [...prev, ...nextMessages]);
      setQuickReplies(fallback.quickReplies || INITIAL_QUICK_REPLIES);

      if (voiceEnabled && voiceSupported && fallback.reply) {
        handleSpeakMessage(fallbackMsgId, fallback.reply);
      }
    } finally {
      setIsTyping(false);
    }
  };

  return (
    <div className="jivo-widget-root">
      {isOpen ? (
        <section className="jivo-window" aria-label="Чат ИИ-ассистента">
          <ChatHeader
            theme={theme}
            onToggleTheme={onToggleTheme}
            voiceEnabled={voiceEnabled}
            onToggleVoice={() => setVoiceEnabled((prev) => !prev)}
            voiceSupported={voiceSupported}
            onResetChat={handleResetChat}
            onClose={onClose}
          />
          <MessageList
            messages={messages}
            isTyping={isTyping}
            theme={theme}
            speakingMessageId={speakingMessageId}
            onToggleSpeak={handleSpeakMessage}
            voiceSupported={voiceSupported}
          />
          <QuickReplies
            replies={quickReplies}
            onSelect={(reply) => handleSendMessage(reply)}
            disabled={isTyping}
          />
          <ChatInput onSendMessage={handleSendMessage} disabled={isTyping} />
          <div className="jivo-footer">
            <Sparkles size={12} />
            <span>
              Работает на базе <strong>JivoAI</strong>
            </span>
          </div>
        </section>
      ) : (
        <>
          {showGreeting && (
            <div
              className="jivo-greeting-bubble"
              role="button"
              tabIndex={0}
              onClick={onOpen}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') onOpen();
              }}
            >
              <button
                type="button"
                className="jivo-greeting-close"
                aria-label="Скрыть приветствие"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowGreeting(false);
                }}
              >
                <X size={13} />
              </button>
              <div className="jivo-greeting-title">Алиса · Автотовары</div>
              <div className="jivo-greeting-text">
                Здравствуйте! Помогу подобрать автотовары, масла, шины и аксессуары для вашего авто.
              </div>
            </div>
          )}

          <div className="jivo-launcher-wrap">
            {!hasClickedLauncher && (
              <div key={rippleTick} className="jivo-ripple-layer" aria-hidden="true">
                <span className="jivo-ripple-ring jivo-ripple-ring-1" />
                <span className="jivo-ripple-ring jivo-ripple-ring-2" />
                <span className="jivo-ripple-ring jivo-ripple-ring-3" />
              </div>
            )}
            <button
              type="button"
              className="jivo-launcher"
              onClick={() => {
                setHasClickedLauncher(true);
                onOpen();
              }}
              aria-label="Открыть чат ИИ-ассистента"
            >
              <SupportPersonIcon />
              {unreadCount > 0 && (
                <span className="jivo-launcher-badge">{unreadCount}</span>
              )}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
