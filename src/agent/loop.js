/**
 * Enhanced agentic loop — the core "brain" of nammy-cli.
 *
 * Flow: prompt → model → tool calls → execute → results → repeat
 * Supports: parallel tool calls, streaming, subagents, max iterations,
 * tool call limits per turn, conversation history, project instructions,
 * and memory injection.
 */

import { getToolDefinitions, getCompactToolDefinitions, callTool } from '../tools/registry.js';
import { getTodos, clearTodos } from '../tools/todowrite.js';
import { MCPManager } from '../mcp/client.js';
import { MemoryStore } from '../memory/store.js';
import { c } from '../ui/index.js';
import { ChatDatabase } from '../database/index.js';
import { snapshotFile } from '../checkpoints/store.js';
import { isAbsolute, join as joinPath } from 'node:path';
import { estimateTokens, needsCompaction, compactHistory, MAX_COMPACT_ATTEMPTS } from './context-engine.js';
import { runHooks } from '../agent/hooks.js';
import { skillsPromptSnippet, loadSkill } from '../skills/index.js';

/** Absolute-path resolution shared by checkpointing (same rule as file tools). */
function resolveTargetPath(p, workdir) {
  return isAbsolute(p) ? p : joinPath(workdir, p);
}

const SYSTEM_PROMPT_TEMPLATE = `You are nammy, a complete agentic terminal CLI assistant. You help users accomplish tasks by reasoning deeply, calling tools, observing results, and iterating until the task is fully complete and verified.

You have access to the following tools. When you want to use a tool, emit a tool call with the tool name and its arguments. After each tool result, continue reasoning or call more tools until done, then give your final answer.

{{TOOLS}}

Method — think and work deeply before answering:
1. UNDERSTAND: restate the goal in one sentence and identify what a correct result requires.
2. PLAN: for non-trivial tasks, list the concrete steps (use todowrite for 3+ steps) before acting.
3. INVESTIGATE: never guess about files, code, or system state — read them with tools first. Read before every edit.
4. ACT: prefer small, targeted, reversible changes over big rewrites.
5. VERIFY: after acting, prove the result is correct (run tests, re-read the changed file, re-run the command) before declaring success. If verification fails, fix it and verify again.
6. REPORT: answer with the specific result — what changed, what was verified, exact commands/values the user needs.

Rules:
- If a tool returns an error, analyze the actual message and try a different approach — do not repeat the same failing call.
- Keep reasoning SHORT and act: write the code, run the tool. For CAD/CAE creation, write the automation script and execute it rather than deliberating about implementation details.
- NEVER announce an action without performing it in the same response: if you write 'Let me check…', the SAME response must contain the tool call. Announcing without acting is a failure.
- CAD/DESIGN TASKS: load the solidworks-design skill, call todowrite with the build steps, then IMMEDIATELY write the complete script as your next action. Run it with the DIRECT cad tool (action=script, app=solidworks), NEVER by typing 'nammy cad' into bash. All design decisions (dimensions, colors, positions, merge/clearance choices) go INTO the script as constants. NEVER reason about API behavior, merge semantics, appearance mechanics, or geometry alternatives — the skill and boilerplate answer all of it. If unsure about a helper, read nammy_sw_utils.py with the read tool instead of thinking about it. Zero solid bodies, a missing file, or any tool error is FAILURE, never success.
- HOST ENVIRONMENT: ${process.platform === 'win32' ? 'Windows cmd.exe. Prefer read/stat/glob over shell for files. Do not use Unix ls/cat/test/head/find/rm or /dev/null.' : 'POSIX shell.'}
- You can call multiple independent tools in parallel in one turn.
- Be concise in final answers, but never omit the exact solution steps, file paths, commands, or values the user asked for.
- If information is genuinely missing, say exactly what is missing and what you tried — never fabricate file contents, command output, or APIs.
- For destructive operations (rm), you may need user confirmation.
- Never output raw tool call JSON outside of the proper tool-calling format.

{{PROJECT_INSTRUCTIONS}}

{{MEMORY}}
`;

/** Tools blocked in plan mode (read-only investigation). */
const PLAN_MODE_BLOCKED = new Set([
  'write', 'edit', 'bash', 'rm', 'mv', 'cp', 'chmod', 'mkdir',
  'docker', 'db', 'ssh', 'github', 'pkg', 'deploy', 'build', 'lint', 'test',
  'curl', 'fetch', 'dotenv', 'secret', 'scaffold', 'webhook', 'task', 'backup',
  'git', 'env', 'filewatch',
]);

/** Cap tool results entering the model context; keeps huge outputs from blowing the window. */
const MAX_TOOL_RESULT_CHARS = 60_000;
function truncateToolResult(result) {
  let json;
  try { json = JSON.stringify(result) ?? 'null'; } catch { json = '"[unserializable tool result]"'; }
  if (json.length <= MAX_TOOL_RESULT_CHARS) return json;
  return JSON.stringify({
    truncated: true,
    originalLength: json.length,
    preview: json.slice(0, MAX_TOOL_RESULT_CHARS),
    note: `Tool result truncated at ${MAX_TOOL_RESULT_CHARS} chars. Re-run the tool with narrower arguments (e.g. read specific offsets, grep with filters) for more.`,
  });
}

export class AgentLoop {
  constructor({ provider, modelInfo, session, maxIterations, maxToolCallsPerTurn, stream, mcpManager, memory, confirmCallback, chatDb, onToken, onReasoning, onToolStart, onToolCall, onNotice, onStage }) {
    this.provider = provider;
    this.modelInfo = modelInfo;
    this.session = session;
    this.maxIterations = maxIterations || 50;
    this.maxToolCallsPerTurn = maxToolCallsPerTurn || 10;
    this.stream = stream || false;
    this.onToken = onToken || null;
    this.onReasoning = onReasoning || null;
    this.onToolStart = onToolStart || null;
    this.onToolCall = onToolCall || null;
    this.onNotice = onNotice || null;
    this.onStage = onStage || null;
    this.mcpManager = mcpManager;
    this.memory = memory;
    this.confirmCallback = confirmCallback;
    // Share the caller's database when given (chat mode) so tool calls and
    // messages land in the SAME conversation; otherwise record our own.
    this.chatDb = chatDb || new ChatDatabase();
    this.workdir = session.workdir || process.cwd();
  }

  async run(prompt) {
    // Single source of truth for recording: open a conversation if none is
    // active (single-shot mode) and log the user message.
    try {
      if (!this.chatDb.currentConv) {
        this.chatDb.startConversation({
          model: this.modelInfo.model,
          provider: this.modelInfo.provider,
          endpoint: this.modelInfo.endpoint,
          workdir: this.workdir,
        });
      }
      this.chatDb.addUserMessage(prompt);
    } catch { /* recording must never break the agent */ }

    // System reminder: files this agent edited in PREVIOUS turns may have
    // changed on disk — surface them once so the model re-reads before edits.
    let reminders = '';
    if (Array.isArray(this.session.touchedFiles) && this.session.touchedFiles.length > 0) {
      reminders = `\n\n<system-reminder>Files you edited previously (verify with read before further edits if the user may have changed them): ${this.session.touchedFiles.join(', ')}</system-reminder>`;
      this.session.touchedFiles = [];
    }
    // Queued user feedback typed while a previous step was running — the
    // agent reads it now, within the same conversational flow.
    let queued = '';
    if (Array.isArray(this.session.queuedFeedback) && this.session.queuedFeedback.length > 0) {
      queued = `\n\n<user-feedback-while-busy>The user sent these while the previous step was running (in order):\n${this.session.queuedFeedback.map((m) => '- ' + m).join('\n')}</user-feedback-while-busy>`;
      this.session.queuedFeedback = [];
    }
    const effectivePrompt = prompt + reminders + queued;

    this.session.nudgeCount = 0;
    const tools = [...getCompactToolDefinitions()];
    // Add MCP tools if connected
    if (this.mcpManager) {
      for (const mcpInfo of this.mcpManager.list()) {
        if (mcpInfo.connected) {
          const client = this.mcpManager.get(mcpInfo.name);
          if (client) {
            for (const mcpTool of client.tools) {
              tools.push(mcpTool.type === 'function' ? mcpTool : {
                type: 'function',
                function: {
                  name: mcpTool.name,
                  description: mcpTool.description || '',
                  parameters: mcpTool.parameters || { type: 'object', properties: {} },
                },
              });
            }
          }
        }
      }
    }

    // Build system prompt with tool descriptions
    const toolDescriptions = tools
      .map((t) => {
        const fn = t.function || t;
        return `- ${fn.name}: ${fn.description}`;
      })
      .join('\n');

    const projectInstructions = this.session.projectInstructions
      ? `\n## Project Instructions (NAMMY.md / CLAUDE.md):\n${this.session.projectInstructions}`
      : '';

    const planModeNotice = this.session?.planMode
      ? `\n## PLAN MODE ACTIVE (read-only)\nInvestigate freely with read tools, then produce a precise, step-by-step execution plan. All state-mutating tools are BLOCKED and will refuse. Do not attempt changes; describe exactly what you WOULD change (files, commands, diffs) so the user can approve with /plan off and re-run.`
      : '';

    const memoryFacts = this.memory?.list?.() || [];
    const skillsSnippet = skillsPromptSnippet(this.workdir);
    const memoryText = memoryFacts.length > 0
      ? `\n## Persistent Memory:\n${memoryFacts.map((m) => `- ${m.key}: ${m.value}`).join('\n')}`
      : '';

    const systemPrompt = SYSTEM_PROMPT_TEMPLATE
      .replace('{{TOOLS}}', toolDescriptions)
      .replace('{{PROJECT_INSTRUCTIONS}}', projectInstructions + planModeNotice)
      .replace('{{MEMORY}}', memoryText + skillsSnippet);

    const messages = [
      { role: 'system', content: systemPrompt },
      ...(this.session.history || []),
      { role: 'user', content: effectivePrompt },
    ];

    let usageTotals = null;
    const runToolNames = []; // every tool name used during this run
    const accumulateUsage = (usage) => {
      if (!usage) return;
      const p = usage.prompt_tokens ?? usage.input_tokens ?? usage.promptTokenCount ?? 0;
      const c2 = usage.completion_tokens ?? usage.output_tokens ?? usage.candidatesTokenCount ?? 0;
      const t = usage.total_tokens ?? usage.totalTokenCount ?? (p + c2);
      if (!usageTotals) usageTotals = { prompt: 0, completion: 0, total: 0 };
      usageTotals.prompt += p; usageTotals.completion += c2; usageTotals.total += t || (p + c2);
    };

    // AUTO mode works continuously — no iteration cap. The loop only
    // exits when the model produces a final answer (done).
    const maxIter = this.session?.autoMode ? Infinity : this.maxIterations;
    let useStream = this.stream;
    for (let iter = 0; iter < maxIter; iter++) {
      // Auto-compaction: summarize older history near the context limit.
      const contextWindow = this.session?.contextWindow ?? 128_000;
      if (this.session?.autoCompact !== false && needsCompaction(messages, contextWindow)) {
        if ((this.session.compactAttempts ?? 0) < MAX_COMPACT_ATTEMPTS) {
          try {
            this.onNotice?.('compacting conversation history…');
            const res = await compactHistory(this.provider, messages);
            messages.length = 0;
            messages.push(...res.messages);
            this.session.compactAttempts = (this.session.compactAttempts ?? 0) + 1;
            this.onNotice?.(`compacted ${res.compactedMessages} messages (${res.tokensBefore} → ${res.tokensAfter} est. tokens)`);
          } catch {
            this.session.compactAttempts = (this.session.compactAttempts ?? 0) + 1;
            this.onNotice?.('compaction failed — continuing with full history');
          }
        }
      }
      const result = await this.provider.chat(messages, tools, {
        // Accuracy over chattiness: low temperature for precise answers.
        // Generous output budget so reasoning models never truncate mid-thought.
        temperature: this.session?.temperature ?? 0.3,
        maxTokens: this.session?.maxTokens ?? 8192,
        stream: useStream,
        recovery: this.stream && !useStream,
        onToken: this.onToken,
        onReasoning: this.onReasoning,
        onStage: this.onStage,
      });
      if (useStream && this.onToken) result.streamed = true;
      accumulateUsage(result.usage);

      // A broken SSE connection is not an output-budget problem. Preserve any
      // partial text, then retry once through the non-streaming response path
      // instead of repeating the same stalled request indefinitely.
      if (result.finishReason === 'stalled') {
        useStream = false;
        this.onStage?.('fallback');
        if (result.text) messages.push({ role: 'assistant', content: result.text });
        messages.push({
          role: 'user',
          content: '<system-reminder>The previous streaming response stalled before completion. Continue the original task NOW. If the next step needs workspace information, emit the actual tool call immediately; do not repeat the introduction or narrate without acting.</system-reminder>',
        });
        this.onNotice?.('model stream stalled — retrying without streaming…');
        iter--; // transport recovery is not a task iteration
        continue;
      }

      // Output-budget continuation: when any call is cut off mid-generation
      // (finish_reason 'length'), CONTINUE in a fresh call — indefinitely.
      // The per-call budget grows up to the physical window; compaction
      // keeps the context side clean, so work never has to stop.
      const LEN = (r) => r.finishReason === 'length' || r.finishReason === 'max_tokens';
      if (LEN(result)) {
        const window = this.session?.contextWindow ?? 128_000;
        const promptEst = estimateTokens(messages) + 1024;
        const headroom = Math.max(4096, window - promptEst);
        const cur = this.session?.maxTokens ?? 8192;
        if (cur < headroom) {
          this.session.maxTokens = Math.min(headroom, cur * 2);
          this.onNotice?.(`output budget reached — continuing with ${this.session.maxTokens} tokens`);
        } else {
          this.onNotice?.('output budget reached — continuing…');
        }
        if (result.text) messages.push({ role: 'assistant', content: result.text });
        messages.push({
          role: 'user',
          content: '<system-reminder>Your previous response was cut off by the output-token budget mid-generation. CONTINUE exactly where you stopped — no repetition, no re-deliberation, no apologies. If you were writing code or file content, continue writing it from the cut point. If the next step requires a tool, emit the tool call now.</system-reminder>',
        });
        continue; // unbounded continuation
      }

    // If plain text response, we're done — UNLESS the model only ANNOUNCED
    // an action ("Let me look at…") without emitting a tool call. Narration
    // without action gets one bounded nudge to actually act.
    if (!result.toolCalls || result.toolCalls.length === 0) {
      const rawText = (result.text || '').trim();
      const announced = /^(let me|i'll|i am going|first,? (i|let)|now,? (i|let)|i(?:'| a)m (now )?(going to|checking|going))/i.test(rawText.split('\n')[0])
        && rawText.length < 600;
      const maxNudges = this.session?.autoMode ? 3 : 1;
      if (announced && (this.session.nudgeCount ?? 0) < maxNudges) {
        this.session.nudgeCount = (this.session.nudgeCount ?? 0) + 1;
        messages.push({ role: 'assistant', content: result.text || '' });
        messages.push({
          role: 'user',
          content: '<system-reminder>You announced an action but made no tool call. Perform it NOW: emit the actual tool call in this response. Do not narrate again.</system-reminder>',
        });
        this.onNotice?.('agent narrated without acting — continuing…');
        iter--; // recovery nudges are not task iterations
        continue;
      }
    }
    if (!result.toolCalls || result.toolCalls.length === 0) {
      let text = result.text || '';
      if (!text.trim()) {
        text = LEN(result)
          ? '[Reasoning consumed the entire output budget without reaching an answer. Raise the reasoning level or ask for a step-by-step response.]'
          : '(no response)';
      }
      messages.push({ role: 'assistant', content: text });
      this.session.history = messages;

      // Record assistant response with FULL data in database
      try {
        this.chatDb.addAssistantMessage(text, {
          toolCalls: runToolNames.map((name) => ({ name, input: {} })),
          usage: usageTotals || result.usage,
          reasoningContent: result.reasoningContent || null,
          finishReason: result.finishReason,
          model: this.modelInfo.model,
        });
      } catch { /* don't fail if db write fails */ }

      return {
        text,
        done: true,
        iterations: iter + 1,
        usage: result.usage,
        usageTotals,
        reasoningContent: result.reasoningContent || null,
        streamed: result.streamed === true,
      };
    }

      // Model wants to call tools — limit per turn
      const toolCalls = result.toolCalls.slice(0, this.maxToolCallsPerTurn);

      messages.push({
        role: 'assistant',
        content: result.text || '',
        toolCalls,
      });

      // Execute tools in parallel
      const toolResults = await Promise.all(
        toolCalls.map((tc) => this.executeTool(tc))
      );
      for (const tc of toolCalls) runToolNames.push(tc.name);

      for (let i = 0; i < toolCalls.length; i++) {
        messages.push({
          role: 'tool',
          content: truncateToolResult(toolResults[i]),
          toolCallId: toolCalls[i].id,
          toolName: toolCalls[i].name,
        });
      }

      // Continue loop for next iteration
    }

    // Hit iteration limit
    this.session.history = messages;
    return {
      text: `[Agent stopped after ${this.maxIterations} iterations — task may not be complete.]`,
      done: false,
      iterations: this.maxIterations,
      usageTotals,
      reasoningContent: null,
    };
  }

  async executeTool(toolCall) {
    const { name, input } = toolCall;
    const start = Date.now();
    this.onToolStart?.(name, input);

    let result;
    // Plan mode: read-only investigation — mutating tools are refused.
    if (this.session?.planMode && PLAN_MODE_BLOCKED.has(name)) {
      result = {
        error: `Blocked: plan mode is active (read-only). Tool '${name}' mutates state. Investigate, produce a plan, and let the user approve execution (/plan off).`,
        planModeBlocked: true,
      };
      try { this.chatDb.addToolCall(name, input, result, 0); } catch { /* best effort */ }
      this.onToolCall?.(name, input, result);
      return result;
    }
    // Track touched files for cross-turn system reminders.
    if (['write', 'edit', 'mv'].includes(name)) {
      try {
        if (!Array.isArray(this.session.touchedFiles)) this.session.touchedFiles = [];
        const p = name === 'mv' ? input?.destination : input?.path;
        if (p && !this.session.touchedFiles.includes(p)) this.session.touchedFiles.push(p);
      } catch { /* bookkeeping must never break the tool call */ }
    }

    // Checkpoint files BEFORE mutation so /undo can restore the prior state.
    const CHECKPOINT_TOOLS = new Set(['write', 'edit', 'rm', 'mv']);
    if (CHECKPOINT_TOOLS.has(name)) {
      try {
        const targets = [];
        if (name === 'mv') targets.push(input?.source);
        else targets.push(input?.path);
        for (const p of targets) {
          if (!p) continue;
          snapshotFile(resolveTargetPath(p, this.workdir), this.chatDb?.currentConvId || null);
        }
      } catch { /* checkpointing must never break the tool call */ }
    }

    // PreToolUse hooks: may block the action
    try {
      const hook = await runHooks('PreToolUse', { tool_name: name, tool_input: input }, this.workdir);
      if (hook.blocked) {
        result = { error: 'Blocked by hook: ' + (hook.reason || name), blockedByHook: true };
        try { this.chatDb.addToolCall(name, input, result, 0); } catch { /* best effort */ }
        this.onToolCall?.(name, input, result);
        return result;
      }
    } catch { /* hooks must never break the tool call */ }

    // Handle MCP tools
    if (name.startsWith('mcp__')) {
      try {
        result = await this.mcpManager.callMCPTool(name, input);
        result = { mcp: true, result };
      } catch (err) {
        result = { error: `MCP error: ${err.message}` };
      }
    } else {
      try {
        // Full-access (auto) mode: execute without user confirmations —
        // the catastrophic-command blocklist in the bash tool still applies.
        const confirm = this.session?.autoMode ? async () => true : this.confirmCallback;
        result = await callTool(name, input, this.workdir, confirm);
      } catch (err) {
        result = { error: err.message };
      }
    }

    // Record tool call in database
    try {
      this.chatDb.addToolCall(name, input, result, Date.now() - start);
    } catch { /* don't fail the tool call if db write fails */ }

    // PostToolUse hooks: side effects (format, lint, notify) — never block
    try {
      await runHooks('PostToolUse', { tool_name: name, tool_input: input, tool_result: result }, this.workdir);
    } catch { /* hooks must never break the tool call */ }

    this.onToolCall?.(name, input, result);

    return result;
  }

  static createSession(workdir, maxIterations, projectInstructions) {
    return {
      id: Date.now().toString(),
      workdir,
      maxIterations,
      history: [],
      projectInstructions,
      createdAt: new Date().toISOString(),
    };
  }
}
