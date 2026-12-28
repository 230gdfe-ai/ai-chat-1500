export async function sendMessageToAI({ message, history, attachmentName = null }) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message,
      history,
      attachmentName,
    }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || 'Ошибка при обращении к ИИ-серверу');
    error.code = data.error || 'HTTP_ERROR';
    error.model = data.model;
    throw error;
  }

  return data;
}
