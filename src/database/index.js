/**
 * nammy-cli Local Database
 * Structured, auto-saving, searchable database for all conversations,
 * messages, tool calls, and metadata. Zero dependencies — pure JSON.
 *
 * Layout under ~/.nammy-cli/database/:
 *   index.json           — conversation index (fast lookup)
 *   conv/<id>.json       — full conversation with all messages
 *   tools/<id>.json      — tool call log for each conversation
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync, appendFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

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

  // ---- Message recording ----

  addUserMessage(content) {
    if (!this.currentConv) return;
    this.currentConv.messages.push({
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
    });
    this.currentConv.messageCount++;
    this.currentConv.updatedAt = new Date().toISOString();
    // Auto-title from first user message
    if (this.currentConv.messageCount === 1 && this.currentConv.title === 'New conversation') {
      this.currentConv.title = content.slice(0, 80) + (content.length > 80 ? '…' : '');
    }
    this._saveAll();
  }

  addAssistantMessage(content, toolCalls = []) {
    if (!this.currentConv) return;
    this.currentConv.messages.push({
      role: 'assistant',
      content,
      toolCalls: toolCalls.map(tc => ({ name: tc.name, input: tc.input })),
      timestamp: new Date().toISOString(),
    });
    this.currentConv.messageCount++;
    this.currentConv.updatedAt = new Date().toISOString();
    this._saveAll();
  }

  addToolCall(toolName, input, result, durationMs = 0) {
    if (!this.currentConv) return;
    const entry = {
      tool: toolName,
      input: JSON.stringify(input).slice(0, 2000),
      result: JSON.stringify(result).slice(0, 5000),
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
      c.title.toLowerCase().includes(q) ||
      c.model.toLowerCase().includes(q) ||
      c.provider.toLowerCase().includes(q)
    );
    // Also search message content in full conversations
    const fullMatches = [];
    for (const c of matches) {
      fullMatches.push(c);
    }
    // Deep search: check message contents in conversation files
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
      for (const f of readdirSync(dir)) {
        rmSync(join(dir, f));
      }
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
        md += `- **Messages:** ${conv.messageCount} | **Tool calls:** ${conv.toolCallCount}\n\n`;
        for (const m of conv.messages) {
          const icon = m.role === 'user' ? '👤' : m.role === 'assistant' ? '🤖' : '⚠️';
          md += `### ${icon} ${m.role}\n${m.content}\n\n`;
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
    return {
      conversations: index.length,
      totalMessages,
      totalToolCalls,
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
