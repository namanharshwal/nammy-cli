/**
 * Structured agent activity feed.
 *
 * Antigravity-style grouping, thought summaries, collapsed action batches,
 * live tool status, and Ctrl+O expansion of the latest tool input/result.
 */

import { emitKeypressEvents } from 'node:readline';
import { Spinner } from './index.js';
import { t } from '../themes/index.js';
import { getTodos } from '../tools/todowrite.js';

const MAX_VISIBLE_GROUPS = 8;
const MAX_EXPAND_CHARS = 12_000;

const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
const short = (value, max = 58) => {
  const text = clean(value);
  return text.length > max ? text.slice(0, max - 1) + '…' : text;
};
const baseName = (value) => clean(value).split(/[\\/]/).pop() || clean(value);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function actionInfo(name, input = {}) {
  const arg = input && typeof input === 'object' ? input : {};
  switch (name) {
    case 'bash':
      return { key: 'command', kind: 'command', detail: short(arg.command, 76) };
    case 'read': case 'ls': case 'stat':
      return { key: 'explore', kind: 'explore', detail: baseName(arg.path || '.') };
    case 'glob': case 'grep':
      return { key: 'explore', kind: 'explore', detail: short(arg.path || arg.pattern || 'workspace', 48) };
    case 'write': case 'edit':
      return { key: 'edit', kind: 'edit', detail: baseName(arg.path) };
    case 'mkdir':
      return { key: 'mkdir', kind: 'mkdir', detail: baseName(arg.path) };
    case 'cp': case 'mv': case 'rm': case 'chmod':
      return { key: 'filesystem', kind: 'edit', detail: baseName(arg.path || arg.destination || arg.source) };
    case 'todowrite':
      return { key: 'todo', kind: 'todo', detail: '' };
    case 'task': {
      const action = arg.action || 'check';
      return { key: `task:${action}`, kind: 'task', taskAction: action, detail: short(arg.id || arg.name || arg.command || '') };
    }
    case 'wait':
      return { key: 'timer', kind: 'timer', detail: short(`${arg.seconds || arg.ms || ''}${arg.seconds ? 's' : ''}${arg.reason ? ': ' + arg.reason : ''}`, 70) };
    case 'websearch': case 'fetch': case 'curl':
      return { key: 'network', kind: 'network', detail: short(arg.query || arg.url || '', 60) };
    case 'env': case 'process': case 'monitor': case 'health':
      return { key: `check:${name}`, kind: 'check', name, detail: short(arg.action || arg.name || '') };
    case 'skill':
      return { key: 'skill', kind: 'skill', detail: short(arg.name || '') };
    case 'cad': case 'apps':
      return { key: `app:${name}`, kind: 'app', name, detail: short(arg.action || arg.operation || arg.path || '') };
    default:
      if (/agent/i.test(name)) return { key: `agent:${name}`, kind: 'agent', name, detail: short(arg.task || arg.prompt || arg.name || '', 60) };
      return { key: `generic:${name}`, kind: 'generic', name, detail: short(arg.action || arg.path || arg.url || '', 50) };
  }
}

/** Pure formatter used by the renderer and regression tests. */
export function formatActionGroup(actions) {
  const first = actions[0];
  const n = actions.length;
  const failures = actions.filter((a) => a.failed).length;
  let verb;
  switch (first.kind) {
    case 'command': verb = n === 1 ? 'Ran' : `Ran ${n} commands`; break;
    case 'explore': verb = `Explored ${plural(n, 'file')}`; break;
    case 'edit': verb = `Edited ${plural(n, 'file')}`; break;
    case 'mkdir': verb = `Created ${plural(n, 'directory', 'directories')}`; break;
    case 'task': {
      const action = first.taskAction;
      const taskVerb = ['list', 'check'].includes(action) ? 'Checked' : action === 'run' ? 'Ran' : 'Updated';
      verb = `${taskVerb} ${plural(n, 'task')}`;
      break;
    }
    case 'timer': verb = `Scheduled ${plural(n, 'timer')}`; break;
    case 'network': verb = n === 1 ? 'Fetched' : `Fetched ${n} resources`; break;
    case 'check': verb = n === 1 ? `Checked ${first.name}` : `Checked ${first.name} ×${n}`; break;
    case 'skill': verb = n === 1 ? 'Loaded skill' : `Loaded ${n} skills`; break;
    case 'app': verb = n === 1 ? `Used ${first.name}` : `Used ${first.name} ×${n}`; break;
    case 'agent': verb = n === 1 ? 'Agent task' : `Ran ${n} agent tasks`; break;
    default: verb = n === 1 ? `Used ${first.name}` : `Used ${first.name} ×${n}`;
  }
  const shown = actions.slice(0, 2).map((a) => a.detail).filter(Boolean);
  if (n > 2 && shown.length > 0) shown.push(`+${n - 2}`);
  const detail = shown.join(first.kind === 'command' ? ' · ' : ', ');
  return { verb, detail, failures, kind: first.kind };
}

/** Pure collapsed-batch summary: … 8 actions (5 reads, 1 edit, 2 commands: 1 failed) … */
export function collapsedSummary(actions) {
  const counts = new Map();
  let failures = 0;
  for (const action of actions) {
    const label = action.kind === 'explore' ? 'read'
      : action.kind === 'edit' ? 'edit'
        : action.kind === 'command' ? 'command'
          : action.kind === 'mkdir' ? 'directory'
            : action.kind;
    counts.set(label, (counts.get(label) || 0) + 1);
    if (action.failed) failures++;
  }
  const parts = [...counts].map(([label, n]) => plural(n, label, label === 'directory' ? 'directories' : `${label}s`));
  return `… ${plural(actions.length, 'more action')} (${parts.join(', ')}${failures ? `: ${failures} failed` : ''}) …`;
}

function duration(ms) {
  if (ms < 60_000) return `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)}s`;
  const seconds = Math.round(ms / 1000);
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function tokenCount(chars) {
  const tokens = Math.max(1, Math.round(chars / 4));
  return tokens >= 1000 ? `${(tokens / 1000).toFixed(1)}k` : String(tokens);
}

function printable(value) {
  try { return JSON.stringify(value, null, 2) ?? String(value); }
  catch { return String(value); }
}

export class ActivityFeed {
  constructor({ stream = false, autoMode = false, modelName = '' } = {}) {
    this.streaming = stream;
    this.autoMode = autoMode;
    this.modelName = modelName;
    this.startedAt = Date.now();
    this.stage = 'contacting';
    this.statusTimer = null;
    this.spinner = process.stdout.isTTY ? new Spinner('') : null;
    this.thought = null;
    this.thinkTimer = null;
    this.thinkFrame = 0;
    this.liveWidth = 0;
    this.pending = null;
    this.groupTimer = null;
    this.hidden = [];
    this.visibleGroups = 0;
    this.history = [];
    this.activeTools = [];
    this.streamedText = false;
    this.needsNewline = false;
    this.atLineStart = true;
    this.textSinceBlock = false;
    this.running = false;
    this.keyHandler = null;
  }

  start() {
    this.running = true;
    emitKeypressEvents(process.stdin);
    this.keyHandler = (_str, key) => {
      if (key?.ctrl && key.name === 'o') this.expandLast();
    };
    process.stdin.on('keypress', this.keyHandler);
    this.statusTimer = setInterval(() => {
      if (this.running && !this.thought) this.spinner?.setText(this.statusText());
    }, 1000);
    this.resumeStatus();
  }

  setStage(stage) {
    this.stage = stage;
    this.spinner?.setText(this.statusText());
  }

  stop() {
    this.running = false;
    this.flushThought();
    this.flushActionPhase();
    this.breakTextLine();
    this.stopThinkingTimer();
    if (this.statusTimer) clearInterval(this.statusTimer);
    this.statusTimer = null;
    if (this.groupTimer) clearTimeout(this.groupTimer);
    this.groupTimer = null;
    this.spinner?.stop();
    if (this.keyHandler) process.stdin.off('keypress', this.keyHandler);
    this.keyHandler = null;
  }

  statusText() {
    const actions = plural(this.history.length, 'action');
    const mode = this.autoMode ? 'auto' : 'ask';
    const elapsed = Math.floor((Date.now() - this.startedAt) / 1000);
    if (this.activeTools.length > 0) {
      const current = this.activeTools[this.activeTools.length - 1];
      const parallel = this.activeTools.length > 1 ? ` +${this.activeTools.length - 1}` : '';
      const toolElapsed = Math.floor((Date.now() - current.startedAt) / 1000);
      return `Running ${current.name}${parallel} · ${toolElapsed}s · ${short(current.detail, 46)} · ${actions} · ctrl+o expand`;
    }
    const stage = this.stage === 'connected-stream' ? 'Connected · waiting for first token'
      : this.stage === 'connected-response' ? 'Connected · generating response'
        : this.stage === 'fallback' ? 'Stream unavailable · using standard response'
          : this.stage === 'receiving' ? 'Receiving response' : 'Contacting provider';
    return `${stage}… ${elapsed}s · ${mode} · ${this.modelName} · ${actions} · ctrl+o expand`;
  }

  resumeStatus() {
    if (!this.running || this.thought) return;
    this.spinner?.setText(this.statusText());
    this.spinner?.start();
  }

  clearLiveThought() {
    if (this.liveWidth > 0) process.stdout.write('\r' + ' '.repeat(this.liveWidth) + '\r');
    this.liveWidth = 0;
  }

  showThinkingLive() {
    if (!this.thought) return;
    const frames = ['◆', '◇', '◈', '◇'];
    const elapsed = Math.round((Date.now() - this.thought.start) / 1000);
    const line = `  ${frames[this.thinkFrame]} Thinking… ${elapsed}s · ${tokenCount(this.thought.chars)} tokens`;
    const clipped = line.slice(0, Math.max(20, (process.stdout.columns || 100) - 2));
    process.stdout.write('\r' + clipped + ' '.repeat(Math.max(0, this.liveWidth - clipped.length)));
    this.liveWidth = clipped.length;
  }

  stopThinkingTimer() {
    if (this.thinkTimer) clearInterval(this.thinkTimer);
    this.thinkTimer = null;
  }

  flushThought() {
    if (!this.thought) return;
    this.spinner?.stop();
    this.stopThinkingTimer();
    this.clearLiveThought();
    const thought = this.thought;
    this.thought = null;
    const dur = duration(Date.now() - thought.start);
    const tokens = tokenCount(thought.chars);
    const preview = short(thought.preview, 86);
    const detailed = thought.chars >= 800;
    const marker = detailed ? '▸' : '○';
    const timing = detailed ? `${dur}, ${tokens} tokens` : dur;
    console.log(t(`  ${marker} Thought for ${timing}`, 'accent') + t(preview ? ` (${preview})` : '', 'dim'));
  }

  reasoning(delta) {
    if (!this.streaming) return;
    this.spinner?.stop();
    this.flushActionPhase();
    if (this.textSinceBlock) this.breakTextLine(true);
    this.spinner?.stop();
    if (!this.thought) {
      this.thought = { start: Date.now(), preview: '', chars: 0 };
      this.showThinkingLive();
      this.thinkTimer = setInterval(() => {
        this.thinkFrame = (this.thinkFrame + 1) % 4;
        this.showThinkingLive();
      }, 140);
    }
    const text = String(delta || '');
    this.thought.chars += text.length;
    if (this.thought.preview.length < 100) this.thought.preview += text;
  }

  breakTextLine(blank = false) {
    if (this.needsNewline) process.stdout.write('\n');
    if (blank && this.textSinceBlock) process.stdout.write('\n');
    this.needsNewline = false;
    this.atLineStart = true;
    this.textSinceBlock = false;
  }

  token(delta) {
    this.spinner?.stop();
    this.flushThought();
    this.flushActionPhase();
    this.spinner?.stop();
    const text = String(delta || '');
    if (!text) return;
    this.streamedText = true;
    this.textSinceBlock = true;
    let output = text;
    if (this.atLineStart) output = '  ' + output;
    output = output.replace(/\n(?=.)/g, '\n  ');
    this.atLineStart = text.endsWith('\n');
    this.needsNewline = !this.atLineStart;
    process.stdout.write(output);
  }

  toolStart(name, input) {
    const info = actionInfo(name, input);
    this.activeTools.push({ name, ...info, startedAt: Date.now() });
    this.resumeStatus();
  }

  toolCall(name, input, result) {
    const activeIndex = this.activeTools.map((tool) => tool.name).lastIndexOf(name);
    if (activeIndex >= 0) this.activeTools.splice(activeIndex, 1);
    this.flushThought();
    this.breakTextLine();
    this.spinner?.stop();
    const info = actionInfo(name, input);
    if (info.kind === 'todo') {
      this.flushActionPhase();
      this.renderTodos();
      this.resumeStatus();
      return;
    }
    const action = { ...info, name, input, result, failed: !!result?.error, at: Date.now() };
    this.history.push(action);
    if (this.pending?.key === info.key) this.pending.actions.push(action);
    else {
      this.flushPendingGroup();
      this.pending = { key: info.key, actions: [action] };
    }
    if (this.groupTimer) clearTimeout(this.groupTimer);
    this.groupTimer = setTimeout(() => {
      this.groupTimer = null;
      this.flushPendingGroup();
      this.resumeStatus();
    }, 100);
    this.resumeStatus();
  }

  flushPendingGroup() {
    if (this.groupTimer) clearTimeout(this.groupTimer);
    this.groupTimer = null;
    if (!this.pending) return;
    this.spinner?.stop();
    const group = this.pending.actions;
    this.pending = null;
    if (this.visibleGroups >= MAX_VISIBLE_GROUPS) {
      this.hidden.push(...group);
      return;
    }
    const formatted = formatActionGroup(group);
    const verbColor = formatted.kind === 'command' ? 'header'
      : formatted.kind === 'edit' || formatted.kind === 'mkdir' ? 'success'
        : formatted.kind === 'explore' ? 'info' : 'accent';
    const failed = formatted.failures
      ? t(formatted.failures === 1 && group.length === 1 ? ' failed' : ` · ${formatted.failures} failed`, 'error')
      : '';
    const detail = formatted.detail ? t(` (${formatted.detail})`, 'dim') : '';
    console.log(t('  ● ', formatted.failures ? 'error' : 'accent') + t(formatted.verb, verbColor) + detail + failed + t(' (ctrl+o to expand)', 'dim'));
    this.visibleGroups++;
  }

  flushActionPhase() {
    this.spinner?.stop();
    this.flushPendingGroup();
    if (this.hidden.length > 0) {
      console.log(t(`  ${collapsedSummary(this.hidden)}`, 'dim'));
      this.hidden = [];
    }
    this.visibleGroups = 0;
  }

  renderTodos() {
    const todos = getTodos();
    if (!todos?.length) return;
    const done = todos.filter((todo) => todo.status === 'completed').length;
    console.log(t('  ⣽', 'accent') + t(`  ${done}/${todos.length} steps`, 'header'));
    for (const todo of todos) {
      const mark = todo.status === 'completed' ? '✓' : todo.status === 'in_progress' ? '●' : '○';
      const color = todo.status === 'completed' ? 'success' : todo.status === 'in_progress' ? 'accent' : 'dim';
      console.log(t(`     ${mark} `, color) + t(todo.content, todo.status === 'in_progress' ? 'header' : 'dim'));
    }
  }

  notice(note) {
    this.spinner?.stop();
    this.flushThought();
    this.breakTextLine();
    this.flushActionPhase();
    this.spinner?.stop();
    if (/compacted/i.test(note) && !/compacting/i.test(note)) {
      const title = ' Conversation compacted ';
      const width = Math.max(40, Math.min(72, process.stdout.columns || 72));
      const left = Math.max(2, Math.floor((width - title.length) / 2));
      console.log(t(`  ${'─'.repeat(left)}${title}${'─'.repeat(Math.max(2, width - left - title.length))}`, 'border'));
    } else {
      console.log(t(`  ⚙ ${note}`, 'dim'));
    }
    this.resumeStatus();
  }

  expandLast() {
    const action = this.history[this.history.length - 1];
    if (!action) return;
    this.spinner?.stop();
    this.stopThinkingTimer();
    this.clearLiveThought();
    this.breakTextLine();
    this.flushPendingGroup();
    console.log(t(`\n  ───────────── Last action: ${action.name} ─────────────`, 'border'));
    console.log(t('  Input:', 'header'));
    console.log(printable(action.input).split('\n').map((line) => `    ${line}`).join('\n'));
    console.log(t('  Result:', 'header'));
    const result = printable(action.result);
    const shown = result.length > MAX_EXPAND_CHARS ? result.slice(0, MAX_EXPAND_CHARS) + `\n… ${result.length - MAX_EXPAND_CHARS} more chars stored in the chat tool log` : result;
    console.log(shown.split('\n').map((line) => `    ${line}`).join('\n'));
    console.log(t('  ────────────────────────────────────────────────\n', 'border'));
    if (this.thought) {
      this.showThinkingLive();
      if (!this.thinkTimer) this.thinkTimer = setInterval(() => {
        this.thinkFrame = (this.thinkFrame + 1) % 4;
        this.showThinkingLive();
      }, 140);
    } else this.resumeStatus();
  }
}
