import React, { useEffect, useRef, useState } from 'react';
import { Mic, Paperclip, Send, Smile, Square } from 'lucide-react';
import { POPULAR_EMOJIS } from '../data/mockChatData';
import {
  createSpeechRecognition,
  isSpeechRecognitionSupported,
  stopSpeaking,
} from '../services/voiceService';

export default function ChatInput({ onSendMessage, disabled }) {
  const [value, setValue] = useState('');
  const [showEmojis, setShowEmojis] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const baseTextRef = useRef('');

  const speechSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort?.();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  useEffect(() => {
    if (!voiceError) return undefined;
    const timer = window.setTimeout(() => setVoiceError(''), 4000);
    return () => window.clearTimeout(timer);
  }, [voiceError]);

  const handleSubmit = (event) => {
    event?.preventDefault();
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    if (isListening) {
      recognitionRef.current?.stop?.();
    }
    onSendMessage(trimmed);
    setValue('');
    setShowEmojis(false);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSubmit();
    }
  };

  const handleEmojiClick = (emoji) => {
    setValue((prev) => `${prev}${emoji}`);
    setShowEmojis(false);
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    onSendMessage('Отправил(а) файл во вложении', file.name);
    event.target.value = '';
  };

  const handleToggleVoiceInput = () => {
    if (disabled) return;

    if (!speechSupported) {
      setVoiceError('Голосовой ввод не поддерживается в этом браузере.');
      return;
    }

    if (isListening) {
      try {
        recognitionRef.current?.stop?.();
      } catch {
        setIsListening(false);
      }
      return;
    }

    stopSpeaking();
    setVoiceError('');
    setShowEmojis(false);
    baseTextRef.current = value.trim();

    const recognition = createSpeechRecognition({
      lang: 'ru-RU',
      onStart: () => setIsListening(true),
      onInterim: (transcript) => {
        const prefix = baseTextRef.current ? `${baseTextRef.current} ` : '';
        setValue(`${prefix}${transcript}`);
      },
      onFinal: (transcript) => {
        const prefix = baseTextRef.current ? `${baseTextRef.current} ` : '';
        const finalText = `${prefix}${transcript}`.trim();
        if (finalText) {
          onSendMessage(finalText);
          setValue('');
        }
      },
      onError: (errCode) => {
        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          setVoiceError('Разрешите доступ к микрофону в браузере.');
        } else if (errCode === 'no-speech') {
          setVoiceError('Речь не распознана — попробуйте ещё раз.');
        } else if (errCode !== 'aborted') {
          setVoiceError('Не удалось распознать голос.');
        }
      },
      onEnd: () => {
        setIsListening(false);
        recognitionRef.current = null;
      },
    });

    if (!recognition) {
      setVoiceError('Голосовой ввод недоступен.');
      return;
    }

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceError('Не удалось запустить микрофон.');
    }
  };

  return (
    <form className="jivo-input-wrap" onSubmit={handleSubmit}>
      {showEmojis && (
        <div className="jivo-emoji-popover" role="listbox" aria-label="Выбор эмодзи">
          {POPULAR_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="jivo-emoji-btn"
              onClick={() => handleEmojiClick(emoji)}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {isListening && (
        <div className="jivo-voice-banner" role="status" aria-live="polite">
          <span className="jivo-voice-pulse" />
          <span>Слушаю… говорите, сообщение отправится автоматически</span>
        </div>
      )}

      {voiceError && !isListening && (
        <div className="jivo-voice-error" role="alert">
          {voiceError}
        </div>
      )}

      <div className="jivo-input-row">
        <textarea
          className="jivo-textarea"
          rows={1}
          placeholder={isListening ? 'Говорите…' : 'Напишите или продиктуйте вопрос…'}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
        />

        <div className="jivo-input-actions">
          <input
            ref={fileInputRef}
            type="file"
            hidden
            onChange={handleFileChange}
          />
          <button
            type="button"
            className="jivo-icon-btn"
            title="Прикрепить файл"
            aria-label="Прикрепить файл"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
          >
            <Paperclip size={17} />
          </button>
          <button
            type="button"
            className="jivo-icon-btn"
            title="Добавить эмодзи"
            aria-label="Добавить эмодзи"
            onClick={() => setShowEmojis((prev) => !prev)}
            disabled={disabled}
          >
            <Smile size={17} />
          </button>
          <button
            type="button"
            className={`jivo-icon-btn jivo-mic-btn ${isListening ? 'listening' : ''}`}
            title={isListening ? 'Остановить запись' : 'Голосовой ввод'}
            aria-label={isListening ? 'Остановить голосовой ввод' : 'Начать голосовой ввод'}
            aria-pressed={isListening}
            onClick={handleToggleVoiceInput}
            disabled={disabled}
          >
            {isListening ? <Square size={14} /> : <Mic size={17} />}
          </button>
          <button
            type="submit"
            className="jivo-send-btn"
            title="Отправить"
            aria-label="Отправить сообщение"
            disabled={!value.trim() || disabled}
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </form>
  );
}
