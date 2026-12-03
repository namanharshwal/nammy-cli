import { fetchT } from '../http.js';
/**
 * WebSearch tool — search the web for information.
 * Uses DuckDuckGo HTML endpoint (no API key required).
 */

export async function websearch({ query, limit = 5 }, workdir) {
  try {
    const encoded = encodeURIComponent(query);
    const url = `https://html.duckduckgo.com/html/?q=${encoded}`;
    const res = await fetchT(url, {
      headers: { 'User-Agent': 'nammy-cli/2.0.0' },
    });
    if (!res.ok) {
      return { error: `Search failed: HTTP ${res.status}` };
    }
    const html = await res.text();
    const results = [];
    const resultRegex = /<a rel="nofollow" class="result__a" href="([^"]+)">([^<]+)<\/a>/g;
    let match;
    while ((match = resultRegex.exec(html)) !== null && results.length < limit) {
      results.push({ title: match[2], url: match[1] });
    }
    const snippetRegex = /<a class="result__snippet"[^>]*>([^<]+)<\/a>/g;
    let snippets = [];
    let sMatch;
    while ((sMatch = snippetRegex.exec(html)) !== null) {
      snippets.push(sMatch[1]);
    }
    for (let i = 0; i < results.length; i++) {
      if (snippets[i]) results[i].snippet = snippets[i];
    }
    if (results.length === 0) return { content: 'No search results found.' };
    return {
      content: results
        .map((r, i) => `${i + 1}. ${r.title}\n   ${r.url}${r.snippet ? '\n   ' + r.snippet : ''}`)
        .join('\n\n'),
      count: results.length,
    };
  } catch (err) {
    return { error: err.message };
  }
}
