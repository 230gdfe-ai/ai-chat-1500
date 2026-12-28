export const WORKSHOP_PHONE = '+7 (495) 740-25-90';
export const WORKSHOP_PHONE_HREF = 'tel:+74957402590';

export const ASSISTANT_PROFILE = {
  name: 'Алиса',
  badge: 'AI',
  role: 'ИИ-ассистент · поиск в интернете',
  initials: 'АИ',
};

export const INITIAL_MESSAGES = [];

export const INITIAL_QUICK_REPLIES = [
  'Какие главные новости сегодня?',
  'Курс доллара сегодня',
  'Что нового в технологиях?',
  'Объясни квантовые компьютеры',
  'Идея для подарка',
  'Посоветуй фильм на вечер',
];

export const POPULAR_EMOJIS = [
  '👋',
  '😊',
  '👍',
  '🔥',
  '🎉',
  '🤝',
  '💡',
  '✅',
  '🚀',
  '📎',
  '🙏',
  '💬',
];

export const DEMO_FEATURES = [
  {
    id: 'widget',
    title: 'Виджет в стиле Jivo',
    description:
      'Плавающая кнопка в правом нижнем углу, приветственный тултип, бейдж непрочитанных и плавное открытие.',
  },
  {
    id: 'ai-mock',
    title: 'Универсальный ИИ-ассистент',
    description:
      'Отвечает на любые вопросы через бесплатные модели OpenRouter с поиском актуальной информации в интернете.',
  },
  {
    id: 'themes',
    title: 'Светлая и темная тема',
    description:
      'Мгновенное переключение темы на странице и прямо в шапке виджета с сохранением в localStorage.',
  },
  {
    id: 'attachments',
    title: 'Голос, эмодзи и вложения',
    description:
      'Голосовой ввод и озвучка ответов, быстрые эмодзи, вложения и сохранение истории диалога.',
  },
];

export function formatCurrentTime() {
  return new Date().toLocaleTimeString('ru-RU', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function generateMockAiReply(userText, attachmentName = null) {
  const text = (userText || '').toLowerCase();

  if (attachmentName) {
    return {
      reply: `Файл «${attachmentName}» получен! Подскажите, что именно нужно с ним сделать или на какой вопрос ответить.`,
      quickReplies: ['Какие главные новости сегодня?', 'Курс доллара сегодня', 'Спасибо!'],
    };
  }

  if (text.includes('спасибо') || text.includes('благодар')) {
    return {
      reply: 'Всегда рада помочь! Если появятся новые вопросы — просто напишите или продиктуйте их голосом 😊',
      quickReplies: INITIAL_QUICK_REPLIES.slice(0, 3),
    };
  }

  return {
    reply: `Сейчас сервер ИИ временно недоступен, но как только соединение восстановится, я смогу ответить на ваш вопрос «${userText}» с поиском актуальных данных в интернете.`,
    quickReplies: INITIAL_QUICK_REPLIES,
  };
}
