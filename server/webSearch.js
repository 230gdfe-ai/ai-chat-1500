const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function decodeHtmlEntities(str = '') {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&nbsp;/g, ' ');
}

function stripTags(html = '') {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

async function searchBrave(query, limit = 5) {
  const url = `https://search.brave.com/search?q=${encodeURIComponent(query)}&source=web`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      'Accept': 'text/html,application/xhtml+xml',
      'Accept-Language': 'ru-RU,ru;q=0.9,en;q=0.8',
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new Error(`Brave Search HTTP ${res.status}`);
  }

  const html = await res.text();
  const results = [];

  // Brave Search organic results are inside blocks with data-type="web"
  const blockRegex = /<div[^>]*data-type="web"[^>]*>([\s\S]*?)(?=<div[^>]*data-type="web"|<\/main>|$)/g;
  let match;

  while ((match = blockRegex.exec(html)) !== null && results.length < limit) {
    const block = match[1];
    const linkMatch = block.match(/<a[^>]+href="(https?:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!linkMatch) continue;

    const resultUrl = decodeHtmlEntities(linkMatch[1]);
    if (resultUrl.includes('search.brave.com')) continue;

    const titleMatch = block.match(/<div[^>]*class="[^"]*title[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    const title = stripTags(titleMatch ? titleMatch[1] : linkMatch[2]);

    const snippetMatch =
      block.match(/<div[^>]*class="[^"]*snippet-description[^"]*"[^>]*>([\s\S]*?)<\/div>/i) ||
      block.match(/<p[^>]*class="[^"]*snippet-description[^"]*"[^>]*>([\s\S]*?)<\/p>/i);
    const snippet = stripTags(snippetMatch ? snippetMatch[1] : '');

    if (title || snippet) {
      results.push({
        title: title || resultUrl,
        url: resultUrl,
        snippet: snippet || title,
        source: 'web',
      });
    }
  }

  return results;
}

async function searchGoogleNews(query, limit = 4) {
  const isCyrillic = /[а-яА-ЯёЁ]/.test(query);
  const hl = isCyrillic ? 'ru' : 'en-US';
  const gl = isCyrillic ? 'RU' : 'US';
  const ceid = isCyrillic ? 'RU:ru' : 'US:en';

  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${hl}&gl=${gl}&ceid=${ceid}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(6000),
  });

  if (!res.ok) {
    throw new Error(`Google News HTTP ${res.status}`);
  }

  const xml = await res.text();
  const results = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match;

  while ((match = itemRegex.exec(xml)) !== null && results.length < limit) {
    const item = match[1];
    const title = stripTags((item.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '');
    const link = stripTags((item.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '');
    const pubDate = stripTags((item.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '');

    if (title) {
      results.push({
        title,
        url: link,
        snippet: pubDate ? `Опубликовано: ${pubDate}` : title,
        source: 'news',
      });
    }
  }

  return results;
}

async function searchWikipedia(query, limit = 3) {
  const lang = /[а-яА-ЯёЁ]/.test(query) ? 'ru' : 'en';
  const url = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=${limit}&format=json&utf8=1`;

  const res = await fetch(url, {
    headers: { 'User-Agent': 'JivoAI-Assistant/1.0' },
    signal: AbortSignal.timeout(5000),
  });

  if (!res.ok) {
    throw new Error(`Wikipedia HTTP ${res.status}`);
  }

  const data = await res.json();
  const items = data?.query?.search || [];

  return items.map((item) => ({
    title: item.title,
    url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`,
    snippet: stripTags(item.snippet || ''),
    source: 'wikipedia',
  }));
}

/**
 * Searches the internet using free public sources (Brave Search, Google News RSS, Wikipedia).
 * @param {string} query
 * @returns {Promise<{query: string, results: Array<{title: string, url: string, snippet: string, source: string}>}>}
 */
export async function searchWeb(query) {
  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) {
    return { query: '', results: [] };
  }

  const [braveRes, newsRes, wikiRes] = await Promise.allSettled([
    searchBrave(cleanQuery, 5),
    searchGoogleNews(cleanQuery, 3),
    searchWikipedia(cleanQuery, 2),
  ]);

  const combined = [];
  const seenUrls = new Set();

  for (const settled of [braveRes, newsRes, wikiRes]) {
    if (settled.status !== 'fulfilled') continue;
    for (const item of settled.value) {
      if (!item.url || seenUrls.has(item.url)) continue;
      seenUrls.add(item.url);
      combined.push(item);
      if (combined.length >= 7) break;
    }
    if (combined.length >= 7) break;
  }

  return {
    query: cleanQuery,
    results: combined,
  };
}
