import React from 'react';
import { Moon, RotateCcw, Sun, Volume2, VolumeX, X } from 'lucide-react';
import { ASSISTANT_PROFILE } from '../data/mockChatData';

export default function ChatHeader({
  theme,
  onToggleTheme,
  voiceEnabled,
  onToggleVoice,
  voiceSupported,
  onResetChat,
  onClose,
}) {
  return (
    <header className="jivo-header">
      <div className="jivo-header-info">
        <div className="jivo-avatar" aria-hidden="true">
          {ASSISTANT_PROFILE.initials}
          <span className="jivo-online-dot" />
        </div>
        <div className="jivo-header-text">
          <div className="jivo-header-name">
            <span>{ASSISTANT_PROFILE.name}</span>
            <span className="jivo-ai-tag">{ASSISTANT_PROFILE.badge}</span>
          </div>
          <div className="jivo-header-status">{ASSISTANT_PROFILE.role}</div>
        </div>
      </div>

      <div className="jivo-header-actions">
        {voiceSupported && (
          <button
            type="button"
            className={`jivo-header-btn ${voiceEnabled ? 'active' : ''}`}
            onClick={onToggleVoice}
            title={voiceEnabled ? 'Отключить озвучку ответов' : 'Включить озвучку ответов'}
            aria-label={voiceEnabled ? 'Отключить озвучку ответов' : 'Включить озвучку ответов'}
            aria-pressed={voiceEnabled}
          >
            {voiceEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
        )}
        <button
          type="button"
          className="jivo-header-btn"
          onClick={onToggleTheme}
          title={theme === 'light' ? 'Включить темную тему' : 'Включить светлую тему'}
          aria-label="Переключить тему"
        >
          {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
        </button>
        <button
          type="button"
          className="jivo-header-btn"
          onClick={onResetChat}
          title="Начать диалог заново"
          aria-label="Сбросить диалог"
        >
          <RotateCcw size={16} />
        </button>
        <button
          type="button"
          className="jivo-header-btn"
          onClick={onClose}
          title="Свернуть чат"
          aria-label="Закрыть чат"
        >
          <X size={18} />
        </button>
      </div>
    </header>
  );
}
