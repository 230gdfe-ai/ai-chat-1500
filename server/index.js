import 'dotenv/config';
import express from 'express';
import { searchWeb } from './webSearch.js';

const app = express();
const PORT = Number(process.env.PORT) || 3001;
const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_MODEL = process.env.OPENROUTER_MODEL?.trim() || 'openrouter/free';

app.use(express.json({ limit: '1mb' }));

function getSystemInstruction() {
  const now = new Date().toLocaleString('ru-RU', {
    dateStyle: 'full',
    timeStyle: 'short',
  });

  return [
    'Ты — Алиса, дружелюбный, умный и лаконичный ИИ-ассистент в онлайн-чате Lalo (в стиле Jivo).',
    `Текущие дата и время: ${now}.`,
    'Отвечай на любые вопросы пользователя точно, понятно и по делу на том языке, на котором задан вопрос (по умолчанию — на русском).',
    'Если вопрос касается актуальных событий, новостей, погоды, курсов валют, цен, свежих релизов, статистики или фактов, в которых ты не уверена на 100%, обязательно вызови инструмент web_search для получения свежих данных из интернета.',
    'Опирайся на результаты поиска, не выдумывай факты и при необходимости кратко упоминай название источника.',
    'Никогда не вставляй длинные URL-адреса и Markdown-ссылки вида [текст](https://...) в текст ответа — кнопки для перехода к источникам отображаются в интерфейсе автоматически.',
    'Избегай лишней воды, используй структурированные списки, когда это улучшает читаемость, и не используй громоздкую Markdown-разметку, которая плохо читается в компактном пузырьке чата.',
  ].join(' ');
}

const WEB_SEARCH_TOOL = {
  type: 'function',
  function: {
    name: 'web_search',
    description:
      'Поиск актуальной информации в интернете (новости, погода, курсы валют, цены, события, факты, документация). Используй всегда, когда нужны свежие или проверяемые данные.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Четкий поисковый запрос на русском или английском языке.',
        },
      },
      required: ['query'],
    },
  },
};

function buildMessages(history = [], message = '', attachmentName = null, extraContext = null) {
  const systemContent = extraContext
    ? `${getSystemInstruction()}\n\nАктуальные результаты поиска из интернета:\n${extraContext}`
    : getSystemInstruction();

  const messages = [{ role: 'system', content: systemContent }];

  for (const item of history.slice(-20)) {
    if (!item || !item.text) continue;
    if (item.sender !== 'user' && item.sender !== 'ai') continue;

    const text = item.attachment
      ? `${item.text}\n[Прикрепленный файл: ${item.attachment}]`
      : item.text;

    messages.push({
      role: item.sender === 'user' ? 'user' : 'assistant',
      content: text,
    });
  }

  const latestText = attachmentName
    ? `${message || 'Пользователь отправил файл'}\n[Прикрепленный файл: ${attachmentName}]`
    : message;

  messages.push({
    role: 'user',
    content: latestText,
  });

  return messages;
}

async function callOpenRouter({ apiKey, model, messages, tools = null }) {
  const body = {
    model,
    messages,
  };

  if (tools && tools.length > 0) {
    body.tools = tools;
    body.tool_choice = 'auto';
  }

  const response = await fetch(OPENROUTER_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'http://localhost:5173',
      'X-Title': 'JivoAI Assistant',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errMsg = data?.error?.message || data?.message || `OpenRouter HTTP ${response.status}`;
    const err = new Error(errMsg);
    err.status = response.status;
    err.raw = data;
    throw err;
  }

  return data;
}

function formatSearchResultsForModel(searchData) {
  if (!searchData?.results?.length) {
    return 'Поиск в интернете не дал результатов по этому запросу.';
  }

  return searchData.results
    .map(
      (item, index) =>
        `${index + 1}. ${item.title}\nURL: ${item.url}\nОписание: ${item.snippet}`
    )
    .join('\n\n');
}

async function runAssistantWithSearch({ apiKey, model, history, message, attachmentName }) {
  const messages = buildMessages(history, message, attachmentName);
  const maxToolRounds = 3;
  let usedModel = model;
  const collectedSources = [];
  const seenSourceUrls = new Set();

  const addSources = (searchResult) => {
    for (const item of searchResult?.results || []) {
      if (!item?.url || seenSourceUrls.has(item.url)) continue;
      seenSourceUrls.add(item.url);
      collectedSources.push({
        title: item.title || 'Открыть источник',
        url: item.url,
      });
      if (collectedSources.length >= 5) break;
    }
  };

  try {
    for (let round = 0; round < maxToolRounds; round++) {
      const data = await callOpenRouter({
        apiKey,
        model,
        messages,
        tools: [WEB_SEARCH_TOOL],
      });

      if (data?.model) {
        usedModel = data.model;
      }

      const choice = data?.choices?.[0];
      const assistantMessage = choice?.message;

      if (!assistantMessage) {
        break;
      }

      const toolCalls = assistantMessage.tool_calls;
      if (Array.isArray(toolCalls) && toolCalls.length > 0) {
        messages.push(assistantMessage);

        for (const toolCall of toolCalls) {
          if (toolCall?.function?.name !== 'web_search') continue;

          let query = message;
          try {
            const parsed = JSON.parse(toolCall.function.arguments || '{}');
            if (parsed?.query) query = parsed.query;
          } catch {
            // keep original message as query fallback
          }

          console.log(`[WebSearch] Tool query: "${query}"`);
          const searchResult = await searchWeb(query);
          addSources(searchResult);

          messages.push({
            role: 'tool',
            tool_call_id: toolCall.id,
            content: formatSearchResultsForModel(searchResult),
          });
        }
        continue;
      }

      const content = typeof assistantMessage.content === 'string' ? assistantMessage.content.trim() : '';
      if (content) {
        return { reply: content, model: usedModel, sources: collectedSources };
      }
      break;
    }
  } catch (err) {
    // Some free upstream providers occasionally reject tool-calling payloads;
    // fall back to direct search enrichment + plain chat completion.
    const isToolOrProviderError =
      err?.status === 400 || err?.status === 404 || err?.status === 422;

    if (!isToolOrProviderError) {
      throw err;
    }

    console.warn(`[OpenRouter] Tool-calling fallback triggered (${err.message})`);
  }

  // Fallback path: enrich with live web search and request completion without tools
  const fallbackSearch = message ? await searchWeb(message).catch(() => null) : null;
  if (fallbackSearch) {
    addSources(fallbackSearch);
  }
  const enrichedContext = fallbackSearch?.results?.length
    ? formatSearchResultsForModel(fallbackSearch)
    : null;

  const fallbackMessages = buildMessages(history, message, attachmentName, enrichedContext);
  const fallbackData = await callOpenRouter({
    apiKey,
    model,
    messages: fallbackMessages,
    tools: null,
  });

  const fallbackReply = fallbackData?.choices?.[0]?.message?.content?.trim();
  return {
    reply:
      fallbackReply ||
      'Извините, не удалось сформировать ответ. Попробуйте переформулировать вопрос.',
    model: fallbackData?.model || usedModel,
    sources: collectedSources,
  };
}

app.get('/api/health', (_req, res) => {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  res.json({
    ok: true,
    provider: 'openrouter',
    model: DEFAULT_MODEL,
    hasApiKey: Boolean(apiKey && apiKey !== 'your_openrouter_api_key_here'),
    webSearch: true,
  });
});

app.post('/api/chat', async (req, res) => {
  const { message, history = [], attachmentName = null } = req.body || {};

  if ((!message || typeof message !== 'string' || !message.trim()) && !attachmentName) {
    return res.status(400).json({
      error: 'EMPTY_MESSAGE',
      message: 'Сообщение не может быть пустым.',
    });
  }

  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey || apiKey === 'your_openrouter_api_key_here') {
    return res.status(503).json({
      error: 'MISSING_API_KEY',
      message: 'OPENROUTER_API_KEY не задан в файле .env.',
      model: DEFAULT_MODEL,
    });
  }

  try {
    const result = await runAssistantWithSearch({
      apiKey,
      model: DEFAULT_MODEL,
      history,
      message: message?.trim() || '',
      attachmentName,
    });

    return res.json({
      reply: result.reply,
      model: result.model,
      sources: result.sources || [],
    });
  } catch (err) {
    const errMsg = err?.message || 'Неизвестная ошибка OpenRouter API';
    console.error('[OpenRouter API error]:', errMsg);

    return res.status(502).json({
      error: 'OPENROUTER_API_ERROR',
      message: errMsg,
      model: DEFAULT_MODEL,
    });
  }
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(
      `[JivoAI Server] Listening on http://localhost:${PORT} (provider: OpenRouter, model: ${DEFAULT_MODEL}, webSearch: enabled)`
    );
  });
}

export default app;
