/**
 * nammy-cli Local Database
 * Unlimited, structured, auto-saving database for ALL conversations.
 *
 * Saves EVERYTHING with NO truncation:
 *   - Every user message (full content)
 *   - Every assistant response (full content + reasoning_content)
 *   - Every tool call (full input + full result + duration)
 *   - Token usage per message (input, output, reasoning, total)
 *   - Model metadata (model, provider, endpoint per conversation)
 *   - Error messages
 *
 * Layout under ~/.nammy-cli/database/:
 *   index.json       — conversation index for fast lookup
 *   conv/<id>.json   — full conversation with all messages (unlimited size)
 *   tools/<id>.json  — complete tool call log (unlimited size)
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const DB_DIR = join(homedir(), '.nammy-cli', 'database');
const CONV_DIR = join(DB_DIR, 'conv');
const TOOL_DIR = join(DB_DIR, 'tools');
const INDEX_FILE = join(DB_DIR, 'index.json');

function ensureDirs() {
  for (const d of [DB_DIR, CONV_DIR, TOOL_DIR]) {
    if (!existsSync(d)) mkdirSync(d, { recursive: true });
  }
}

function safeId() {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
}

export class ChatDatabase {
  constructor() {
    ensureDirs();
    this.currentConvId = null;
    this.currentConv = null;
  }

  // ---- Conversation lifecycle ----

  startConversation({ model, provider, endpoint, workdir }) {
    this.currentConvId = safeId();
    this.currentConv = {
      id: this.currentConvId,
      title: 'New conversation',
      model,
      provider,
      endpoint,
      workdir,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messageCount: 0,
      toolCallCount: 0,
      totalTokensUsed: 0,
      messages: [],
    };
    this._saveIndex();
    this._saveConv();
    return this.currentConvId;
  }

  loadConversation(id) {
    const filePath = join(CONV_DIR, `${id}.json`);
    if (!existsSync(filePath)) return null;
    try {
      this.currentConvId = id;
      this.currentConv = JSON.parse(readFileSync(filePath, 'utf8'));
      return this.currentConv;
    } catch {
      return null;
    }
  }

  /** Resume: returns the message history ready to inject into AgentLoop */
  resumeConversation(id) {
    const conv = this.loadConversation(id);
    if (!conv) return null;
    // Rebuild the message history for the agent loop
    const history = [];
    for (const m of conv.messages) {
      if (m.role === 'user') {
        history.push({ role: 'user', content: m.content });
      } else if (m.role === 'assistant') {
        history.push({ role: 'assistant', content: m.content });
        if (m.toolCalls && m.toolCalls.length > 0) {
          history[history.length - 1].toolCalls = m.toolCalls;
        }
      }
    }
    return { conv, history };
  }

  // ---- Message recording (NO truncation, save EVERYTHING) ----

  addUserMessage(content) {
    if (!this.currentConv) return;
    this.currentConv.messages.push({
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
    });
    this.currentConv.messageCount++;
    this.currentConv.updatedAt = new Date().toISOString();
    if (this.currentConv.messageCount === 1 && this.currentConv.title === 'New conversation') {
      this.currentConv.title = content.slice(0, 120) + (content.length > 120 ? '…' : '');
    }
    this._saveAll();
  }

  addAssistantMessage(content, { toolCalls = [], usage = null, reasoningContent = null, finishReason = null, model = null } = {}) {
    if (!this.currentConv) return;
    const msg = {
      role: 'assistant',
      content,
      timestamp: new Date().toISOString(),
    };
    // Save full tool calls (no truncation)
    if (toolCalls.length > 0) {
      msg.toolCalls = toolCalls.map(tc => ({ name: tc.name, input: tc.input }));
    }
    // Save reasoning content (NVIDIA NIM, Claude thinking, etc.)
    if (reasoningContent) {
      msg.reasoningContent = reasoningContent;
    }
    // Save token usage
    if (usage) {
      msg.usage = usage;
      if (usage.totalTokens) {
        this.currentConv.totalTokensUsed = (this.currentConv.totalTokensUsed || 0) + usage.totalTokens;
      }
    }
    if (finishReason) msg.finishReason = finishReason;
    if (model) msg.model = model;

    this.currentConv.messages.push(msg);
    this.currentConv.messageCount++;
    this.currentConv.updatedAt = new Date().toISOString();
    this._saveAll();
  }

  addToolCall(toolName, input, result, durationMs = 0) {
    if (!this.currentConv) return;
    // NO truncation — save the FULL input and result
    const entry = {
      tool: toolName,
      input,
      result,
      durationMs,
      timestamp: new Date().toISOString(),
    };
    this.currentConv.toolCallCount = (this.currentConv.toolCallCount || 0) + 1;
    this._appendToolLog(entry);
  }

  addErrorMessage(content) {
    if (!this.currentConv) return;
    this.currentConv.messages.push({
      role: 'error',
      content,
      timestamp: new Date().toISOString(),
    });
    this._saveAll();
  }

  // ---- Queries ----

  listConversations() {
    this._ensureIndex();
    return JSON.parse(readFileSync(INDEX_FILE, 'utf8'));
  }

  searchConversations(query) {
    const index = this.listConversations();
    const q = query.toLowerCase();
    const matches = index.filter(c =>
      (c.title || '').toLowerCase().includes(q) ||
      (c.model || '').toLowerCase().includes(q) ||
      (c.provider || '').toLowerCase().includes(q)
    );
    const fullMatches = [...matches];
    for (const c of index) {
      if (fullMatches.some(m => m.id === c.id)) continue;
      const conv = this.getConversation(c.id);
      if (!conv) continue;
      const hasMatch = conv.messages.some(m =>
        typeof m.content === 'string' && m.content.toLowerCase().includes(q)
      );
      if (hasMatch) fullMatches.push({ ...c, matchedIn: 'messages' });
    }
    return fullMatches;
  }

  getConversation(id) {
    const filePath = join(CONV_DIR, `${id}.json`);
    if (!existsSync(filePath)) return null;
    try {
      return JSON.parse(readFileSync(filePath, 'utf8'));
    } catch {
      return null;
    }
  }

  getToolLog(id) {
    const filePath = join(TOOL_DIR, `${id}.json`);
    if (!existsSync(filePath)) return [];
    try {
      return JSON.parse(readFileSync(filePath, 'utf8'));
    } catch {
      return [];
    }
  }

  deleteConversation(id) {
    for (const dir of [CONV_DIR, TOOL_DIR]) {
      const f = join(dir, `${id}.json`);
      if (existsSync(f)) rmSync(f);
    }
    this._removeFromIndex(id);
  }

  deleteAll() {
    for (const dir of [CONV_DIR, TOOL_DIR]) {
      if (!existsSync(dir)) continue;
      for (const f of readdirSync(dir)) rmSync(join(dir, f));
    }
    writeFileSync(INDEX_FILE, '[]', { mode: 0o600 });
  }

  exportAll(format = 'json') {
    const index = this.listConversations();
    if (format === 'json') {
      const all = index.map(c => this.getConversation(c.id)).filter(Boolean);
      return { format: 'json', data: all };
    }
    if (format === 'markdown') {
      let md = '# nammy-cli Conversation History\n\n';
      for (const c of index) {
        const conv = this.getConversation(c.id);
        if (!conv) continue;
        md += `## ${conv.title}\n`;
        md += `- **Model:** ${conv.model} | **Provider:** ${conv.provider}\n`;
        md += `- **Date:** ${conv.createdAt}\n`;
        md += `- **Messages:** ${conv.messageCount} | **Tool calls:** ${conv.toolCallCount} | **Tokens:** ${conv.totalTokensUsed || 0}\n\n`;
        for (const m of conv.messages) {
          const icon = m.role === 'user' ? '👤' : m.role === 'assistant' ? '🤖' : m.role === 'error' ? '⚠️' : '🔧';
          md += `### ${icon} ${m.role} — ${m.timestamp}\n`;
          if (m.reasoningContent) md += `<details><summary>Reasoning</summary>\n\n${m.reasoningContent}\n\n</details>\n\n`;
          md += `${m.content}\n\n`;
          if (m.toolCalls && m.toolCalls.length > 0) {
            md += `**Tools used:** ${m.toolCalls.map(t => t.name).join(', ')}\n\n`;
          }
          if (m.usage) {
            md += `**Tokens:** ${JSON.stringify(m.usage)}\n\n`;
          }
        }
        md += '---\n\n';
      }
      return { format: 'markdown', data: md };
    }
    return { format, data: null };
  }

  // ---- Stats ----

  getStats() {
    const index = this.listConversations();
    const totalMessages = index.reduce((sum, c) => sum + (c.messageCount || 0), 0);
    const totalToolCalls = index.reduce((sum, c) => sum + (c.toolCallCount || 0), 0);
    const totalTokens = index.reduce((sum, c) => sum + (c.totalTokensUsed || 0), 0);
    return {
      conversations: index.length,
      totalMessages,
      totalToolCalls,
      totalTokens,
      oldest: index.length > 0 ? index[index.length - 1].createdAt : null,
      newest: index.length > 0 ? index[0].createdAt : null,
    };
  }

  // ---- Internal ----

  _saveConv() {
    if (!this.currentConv) return;
    writeFileSync(
      join(CONV_DIR, `${this.currentConv.id}.json`),
      JSON.stringify(this.currentConv, null, 2),
      { mode: 0o600 }
    );
  }

  _saveIndex() {
    this._ensureIndex();
    const index = JSON.parse(readFileSync(INDEX_FILE, 'utf8'));
    if (!this.currentConv) return;
    const entry = {
      id: this.currentConv.id,
      title: this.currentConv.title,
      model: this.currentConv.model,
      provider: this.currentConv.provider,
      createdAt: this.currentConv.createdAt,
      updatedAt: this.currentConv.updatedAt,
      messageCount: this.currentConv.messageCount,
      toolCallCount: this.currentConv.toolCallCount || 0,
      totalTokensUsed: this.currentConv.totalTokensUsed || 0,
    };
    const idx = index.findIndex(c => c.id === entry.id);
    if (idx >= 0) index[idx] = entry;
    else index.unshift(entry);
    writeFileSync(INDEX_FILE, JSON.stringify(index, null, 2), { mode: 0o600 });
  }

  _ensureIndex() {
    if (!existsSync(INDEX_FILE)) writeFileSync(INDEX_FILE, '[]', { mode: 0o600 });
  }

  _removeFromIndex(id) {
    this._ensureIndex();
    const index = JSON.parse(readFileSync(INDEX_FILE, 'utf8'));
    const filtered = index.filter(c => c.id !== id);
    writeFileSync(INDEX_FILE, JSON.stringify(filtered, null, 2), { mode: 0o600 });
  }

  _appendToolLog(entry) {
    if (!this.currentConvId) return;
    const toolFile = join(TOOL_DIR, `${this.currentConvId}.json`);
    let log = [];
    if (existsSync(toolFile)) {
      try { log = JSON.parse(readFileSync(toolFile, 'utf8')); } catch { log = []; }
    }
    log.push(entry);
    writeFileSync(toolFile, JSON.stringify(log, null, 2), { mode: 0o600 });
  }

  _saveAll() {
    this._saveConv();
    this._saveIndex();
  }
}
