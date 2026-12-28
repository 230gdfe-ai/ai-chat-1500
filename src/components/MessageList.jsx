import React, { useEffect, useRef } from 'react';
import { CheckCheck, ExternalLink, Paperclip, Phone, Square, Volume2 } from 'lucide-react';
import SnowBackground3D from './SnowBackground3D';
import { WORKSHOP_PHONE, WORKSHOP_PHONE_HREF } from '../data/mockChatData';

const GENERIC_LINK_LABELS = new Set([
  'ссылка',
  'link',
  'url',
  'источник',
  'source',
  'тут',
  'здесь',
  'подробнее',
  'читать',
  'открыть',
]);

function isSafeHttpUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function formatButtonLabel(rawLabel, url, index) {
  const cleaned = String(rawLabel || '')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned && !GENERIC_LINK_LABELS.has(cleaned.toLowerCase()) && !/^https?:\/\//i.test(cleaned)) {
    return cleaned.length > 42 ? `${cleaned.slice(0, 39)}...` : cleaned;
  }

  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    if (host === 'news.google.com') {
      return `Открыть новость ${index + 1}`;
    }
    return `Перейти: ${host}`;
  } catch {
    return `Перейти по ссылке ${index + 1}`;
  }
}

function parseMessageContent(text = '', attachedSources = []) {
  const extractedLinks = [];
  const seenUrls = new Set();

  const registerLink = (url, label = '') => {
    const cleanUrl = String(url || '').replace(/[),.;:!?]+$/, '').trim();
    if (!isSafeHttpUrl(cleanUrl) || seenUrls.has(cleanUrl)) return;
    seenUrls.add(cleanUrl);
    extractedLinks.push({ url: cleanUrl, rawLabel: label });
  };

  let cleanedText = String(text || '');

  // 1. Remove Markdown links: [label](https://...) including optional newline/space before (
  cleanedText = cleanedText.replace(
    /\[([^\]]+)\]\s*\((https?:\/\/[^\s)]+)\)/gi,
    (_match, label, url) => {
      registerLink(url, label);
      const trimmedLabel = String(label || '').trim();
      if (
        !trimmedLabel ||
        GENERIC_LINK_LABELS.has(trimmedLabel.toLowerCase()) ||
        /^https?:\/\//i.test(trimmedLabel)
      ) {
        return '';
      }
      return trimmedLabel;
    }
  );

  // 2. Remove bare URLs in parentheses: (https://...)
  cleanedText = cleanedText.replace(/\(\s*(https?:\/\/[^\s)]+)\s*\)/gi, (_match, url) => {
    registerLink(url);
    return '';
  });

  // 3. Remove remaining bare URLs: https://...
  cleanedText = cleanedText.replace(/https?:\/\/[^\s<>()]+/gi, (url) => {
    registerLink(url);
    return '';
  });

  // 4. Merge structured sources returned by web search
  for (const src of attachedSources || []) {
    if (src?.url) {
      registerLink(src.url, src.title || '');
    }
  }

  // Clean up leftover empty lines / spaces / stray brackets
  cleanedText = cleanedText
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

  const buttons = extractedLinks.map((item, idx) => ({
    url: item.url,
    label: formatButtonLabel(item.rawLabel, item.url, idx),
  }));

  return { cleanedText, buttons };
}

function renderFormattedText(text) {
  if (!text) return null;
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function MessageList({
  messages,
  isTyping,
  theme,
  speakingMessageId,
  onToggleSpeak,
  voiceSupported,
}) {
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  return (
    <div className="jivo-messages-stage">
      <SnowBackground3D theme={theme} />
      <div className="jivo-messages" role="log" aria-live="polite">
        {messages.length > 0 && <div className="jivo-date-divider">Сегодня</div>}

        {messages.map((msg) => {
          if (msg.sender === 'system') {
            return (
              <div key={msg.id} className="jivo-msg-row system">
                <div className="jivo-system-pill">{msg.text}</div>
              </div>
            );
          }

          const { cleanedText, buttons } =
            msg.sender === 'ai'
              ? parseMessageContent(msg.text, msg.sources)
              : { cleanedText: msg.text, buttons: [] };

          const hasWorkshopPhone =
            msg.sender === 'ai' && cleanedText.includes(WORKSHOP_PHONE);

          return (
            <div key={msg.id} className={`jivo-msg-row ${msg.sender}`}>
              <div className="jivo-bubble">
                {msg.sender === 'ai' ? renderFormattedText(cleanedText) : cleanedText}

                {(buttons.length > 0 || hasWorkshopPhone) && (
                  <div className="jivo-link-buttons">
                    {hasWorkshopPhone && (
                      <a
                        href={WORKSHOP_PHONE_HREF}
                        className="jivo-link-btn"
                        title={`Позвонить в автомастерскую ${WORKSHOP_PHONE}`}
                      >
                        <Phone size={13} className="jivo-link-btn-icon" />
                        <span className="jivo-link-btn-label">
                          Позвонить: {WORKSHOP_PHONE}
                        </span>
                      </a>
                    )}
                    {buttons.map((btn, idx) => (
                      <a
                        key={`${msg.id}-link-${idx}`}
                        href={btn.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="jivo-link-btn"
                        title={btn.label}
                      >
                        <ExternalLink size={13} className="jivo-link-btn-icon" />
                        <span className="jivo-link-btn-label">{btn.label}</span>
                      </a>
                    ))}
                  </div>
                )}

                {msg.attachment && (
                  <div className="jivo-attachment-chip">
                    <Paperclip size={13} />
                    <span>{msg.attachment}</span>
                  </div>
                )}
              </div>
              <div className="jivo-msg-meta">
                <span>{msg.time}</span>
                {msg.sender === 'user' && <CheckCheck size={13} />}
                {msg.sender === 'ai' && voiceSupported && cleanedText && (
                  <button
                    type="button"
                    className={`jivo-speak-btn ${speakingMessageId === msg.id ? 'speaking' : ''}`}
                    onClick={() => onToggleSpeak?.(msg.id, cleanedText)}
                    title={speakingMessageId === msg.id ? 'Остановить озвучку' : 'Озвучить ответ'}
                    aria-label={
                      speakingMessageId === msg.id ? 'Остановить озвучку' : 'Озвучить ответ'
                    }
                  >
                    {speakingMessageId === msg.id ? (
                      <>
                        <Square size={10} />
                        <span>Стоп</span>
                      </>
                    ) : (
                      <>
                        <Volume2 size={12} />
                        <span>Озвучить</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {isTyping && (
          <div className="jivo-msg-row ai" aria-label="ИИ-ассистент печатает">
            <div className="jivo-typing-bubble">
              <span className="jivo-typing-dot" />
              <span className="jivo-typing-dot" />
              <span className="jivo-typing-dot" />
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>
    </div>
  );
}
