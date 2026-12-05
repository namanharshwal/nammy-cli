/**
 * Context engine — keeps the conversation inside the model's window.
 *
 * - estimateTokens: fast char-based estimator (~4 chars/token, tuned for
 *   code-heavy transcripts; JSON-escapes inflate, tool results dominate).
 * - needsCompaction: true when estimated tokens exceed the compaction
 *   threshold (default 75% of the context window).
 * - compactHistory: summarizes the OLDER portion of the conversation via
 *   the provider itself and keeps the most recent turns verbatim — the
 *   same mechanism Claude Code/Gemini CLI use. Returns the new message
 *   array plus the summary.
 */

const CHARS_PER_TOKEN = 4;

export function estimateTokens(messages) {
  let chars = 0;
  for (const m of messages) {
    chars += typeof m.content === 'string' ? m.content.length : JSON.stringify(m.content ?? '').length;
    if (m.toolCalls) chars += JSON.stringify(m.toolCalls).length;
  }
  return Math.ceil(chars / CHARS_PER_TOKEN);
}

export function needsCompaction(messages, contextWindow = 128_000, threshold = 0.75) {
  return estimateTokens(messages) > Math.floor(contextWindow * threshold);
}

/** Number of recent messages preserved verbatim through compaction. */
const KEEP_RECENT = 6;
/** Give up after this many failed compaction attempts (Claude Code behavior). */
export const MAX_COMPACT_ATTEMPTS = 3;

/**
 * Compact the history: everything except the system prompt and the last
 * KEEP_RECENT messages is summarized by the model into a digest that is
 * injected as a synthetic user message. Throws on provider failure — the
 * caller counts attempts and bails after MAX_COMPACT_ATTEMPTS.
 */
export async function compactHistory(provider, messages, { maxTokens = 2048 } = {}) {
  if (messages.length <= KEEP_RECENT + 1) {
    throw new Error('History too short to compact');
  }
  const system = messages[0];
  const recent = messages.slice(-(KEEP_RECENT));
  const older = messages.slice(1, messages.length - KEEP_RECENT);

  const digestPrompt = [
    { role: 'system', content: 'You compress agent conversation history. Produce a dense, factual digest of the transcript: goals, actions taken, files touched (with paths), commands run, results, errors, and any pending obligations. Keep exact file paths, commands, and values. Maximum 400 words. Output only the digest.' },
    { role: 'user', content: older.map((m) => `${m.role}: ${typeof m.content === 'string' ? m.content : JSON.stringify(m.content)}`).join('\n').slice(0, 120_000) },
  ];
  const digest = await provider.chat(digestPrompt, [], { temperature: 0.1, maxTokens });
  const summaryText = (digest.text || '').trim() || '(empty summary)';

  const synthetic = {
    role: 'user',
    content: `<conversation-summary>\nThe earlier portion of this conversation was compacted to free context. Digest of everything before the messages below:\n\n${summaryText}\n</conversation-summary>`,
  };

  return {
    messages: [system, synthetic, ...recent],
    summary: summaryText,
    compactedMessages: older.length,
    tokensBefore: estimateTokens(messages),
    tokensAfter: estimateTokens([system, synthetic, ...recent]),
  };
}
