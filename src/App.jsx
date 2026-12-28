import React, { useEffect, useState } from 'react';
import DemoPage from './components/DemoPage';
import ChatWidget from './components/ChatWidget';

const STORAGE_THEME_KEY = 'jivo_ai_chat_theme_v1';

export default function App() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THEME_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Fallback to light theme
    }
    return 'light';
  });

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const handleResetChat = () => {
    setResetSignal((prev) => prev + 1);
    setIsChatOpen(true);
  };

  return (
    <>
      <DemoPage
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onOpenChat={() => setIsChatOpen(true)}
        onResetChat={handleResetChat}
      />
      <ChatWidget
        isOpen={isChatOpen}
        onOpen={() => setIsChatOpen(true)}
        onClose={() => setIsChatOpen(false)}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        resetSignal={resetSignal}
      />
    </>
  );
}
