import React from 'react';
import {
  Bot,
  MessageSquare,
  Moon,
  Paperclip,
  RotateCcw,
  Sparkles,
  Sun,
} from 'lucide-react';
import { DEMO_FEATURES } from '../data/mockChatData';

const FEATURE_ICONS = {
  widget: MessageSquare,
  'ai-mock': Bot,
  themes: Sun,
  attachments: Paperclip,
};

export default function DemoPage({ theme, onToggleTheme, onOpenChat, onResetChat }) {
  return (
    <div className="demo-shell">
      <nav className="demo-topbar">
        <div className="demo-brand">
          <span className="demo-brand-badge">
            <MessageSquare size={18} />
          </span>
          <span>Lalo</span>
        </div>

        <div className="demo-topbar-actions">
          <button
            type="button"
            className="theme-toggle-pill"
            onClick={onToggleTheme}
            aria-label="Переключить тему интерфейса"
          >
            {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
            <span>{theme === 'light' ? 'Темная тема' : 'Светлая тема'}</span>
          </button>
        </div>
      </nav>

      <main className="demo-main">
        <section className="demo-hero">
          <div className="demo-kicker">
            <Sparkles size={13} />
            <span>Демо-страница встраиваемого виджета</span>
          </div>
          <h1>Онлайн-чат с ИИ-ассистентом в стиле Jivo</h1>
          <p>
            Нажмите на зеленую кнопку в правом нижнем углу, чтобы открыть чат с
            ИИ-ассистентом Алисой. Внутри уже подготовлены реалистичные сценарии
            ответов, быстрые подсказки, выбор эмодзи, вложения и переключение тем.
          </p>

          <div className="demo-cta-row">
            <button type="button" className="btn-primary" onClick={onOpenChat}>
              <MessageSquare size={17} />
              <span>Открыть чат-виджет</span>
            </button>
            <button type="button" className="btn-secondary" onClick={onResetChat}>
              <RotateCcw size={16} />
              <span>Сбросить историю чата</span>
            </button>
          </div>
        </section>

        <section className="demo-grid" aria-label="Возможности виджета">
          {DEMO_FEATURES.map((item) => {
            const Icon = FEATURE_ICONS[item.id] || Sparkles;
            return (
              <article key={item.id} className="demo-card">
                <div className="demo-card-icon">
                  <Icon size={19} />
                </div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
              </article>
            );
          })}
        </section>
      </main>
    </div>
  );
}
