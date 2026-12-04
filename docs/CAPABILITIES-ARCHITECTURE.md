# nammy-cli — Complete Capability Architecture

*Research basis: live documentation of Claude Code, OpenAI Codex CLI, Google Antigravity CLI (`agy`), and Gemini CLI — surveyed 2026-12-05 — plus the open ecosystem (Goose, OpenCode, Aider).*

---

## 1. What today's CLIs actually do (verified capability matrix)

| Capability | Claude Code | Codex | Antigravity | Gemini CLI | **nammy-cli today** |
|---|---|---|---|---|---|
| Agentic loop + tools | ✅ | ✅ | ✅ | ✅ | ✅ |
| Execution modes (plan/auto/accept-edits) | ✅ | ✅ permissions | ✅ 4 modes, Shift+Tab | ✅ | ✅ plan + auto (`--plan`, `--auto`, `/plan`, `/auto`) |
| Token streaming | ✅ | ✅ | ✅ | ✅ | ✅ SSE |
| Live tool display | ✅ | ✅ | ✅ tool pills | ✅ | ✅ |
| Subagents | ✅ + background agents + dynamic workflows | ✅ | ✅ `/agents` `/swarm` `/teamwork` | ❌ | ✅ basic subagents |
| MCP client | ✅ | ✅ `codex mcp` | ✅ | ✅ | ✅ |
| MCP **server** mode | ❌ | ❌ | ❌ | ❌ | ❌ *opportunity* |
| Skills (packaged workflows) | ✅ + marketplaces | ✅ + plugin marketplaces (GitHub/Gmail/GCal/Drive) | ✅ `/run-workflow` | ✅ extensions | ❌ |
| Hooks (pre/post actions) | ✅ | ✅ rules | ❌ | ❌ | ❌ |
| Plugins | ✅ | ✅ | ❌ | ✅ extensions | ✅ basic |
| Project instructions | ✅ CLAUDE.md/AGENTS.md | ✅ AGENTS.md + rules | ✅ | ✅ | ✅ NAMMY.md |
| Auto-memory | ✅ | ✅ | ✅ | ✅ save_memory | ✅ memory.json |
| Checkpoints / undo | ✅ | ✅ git checkpoints | ✅ | ✅ checkpointing | ✅ + `/undo` |
| Context compaction | ✅ | ✅ | ✅ `/compact` | ✅ | ❌ **gap** |
| Context usage view | ✅ | ✅ | ✅ `/context` | ✅ | ❌ **gap** |
| Repo code search/index | ✅ | ✅ | ✅ `/codesearch` | ❌ | ❌ **gap** |
| Image/vision input | ✅ | ✅ `--image` | ✅ | ❌ | ❌ **gap** (VL models unused) |
| Voice input | ❌ | ❌ | ✅ `/voice` | ❌ | ❌ |
| Web search | ✅ Chrome debugging | ✅ `--search` | ✅ `/codesearch` | ✅ | ✅ websearch tool |
| Diff viewer / artifact review | ✅ | ✅ | ✅ `/diff` + Ctrl+R artifacts | ❌ | ❌ **gap** |
| Code review presets | ✅ PR review | ✅ `/review` presets | ❌ | ❌ | ❌ **gap** |
| Model picker + reasoning effort | ✅ | ✅ `/model` | ✅ + thinking budgets + `/effort` | ✅ | ✅ arrow pickers + levels |
| Prompt history ↑/↓ | ✅ | ✅ | ✅ | ✅ | ✅ persisted |
| Sessions/resume | ✅ | ✅ `resume` + search | ✅ `/resume` | ✅ | ✅ by chat ID |
| Scheduling | ✅ cloud routines, `/loop`, desktop tasks | ❌ | ✅ `/schedule` | ❌ | ✅ `task` cron |
| Headless/CI mode | ✅ `claude -p` | ✅ `codex exec` | ✅ headless | ✅ | ✅ single-shot |
| SDK | ✅ Agent SDK | ✅ Codex SDK | ❌ | ❌ | ❌ **gap** |
| Channels (Slack/Discord/Telegram) | ✅ Channels + Claude Tag | ✅ Slack/Linear | ❌ | ❌ | ❌ **gap** (webhooks only) |
| Cloud execution | ✅ cloud sessions | ✅ Codex Cloud | ❌ | ❌ | ❌ |
| IDE integration | ✅ VS Code/JetBrains | ❌ | ✅ ACP protocol + 7 IDEs | ✅ IDE companion | ❌ **gap** |
| Desktop app | ✅ | ❌ | ✅ | ❌ | ❌ |
| Status line / vim mode / title | ✅ | ✅ themes | ✅ all three | ✅ theming | ✅ themes only |
| Permissions UI / sandbox | ✅ | ✅ sandbox profiles | ✅ `/permissions` + trust + sandbox | ✅ trusted folders | ✅ plan/auto gates |
| Auto-update installer | ✅ | ✅ | ✅ | ❌ | ❌ **gap** |
| OAuth/subscription login | ✅ | ✅ ChatGPT login | ✅ oauth-personal/business | ✅ | ❌ (API keys) |
| Telemetry/usage | ✅ | ✅ | ✅ `/usage` `/credits` | ✅ | ✅ metrics |
| **Desktop app control** | ❌ | ❌ | ❌ | ❌ | ✅ **unique — apps tool** |
| **CAD/CAE automation (SolidWorks/ANSYS/NX)** | ❌ | ❌ | ❌ | ❌ | ✅ **unique — cad tool** |

**nammy's unique advantages today:** any-model switching with free tiers, desktop app control, CAD/CAE automation, full-access AUTO mode, unlimited local history by chat ID.


---

## 1b. HOW THEY WORK — execution mechanics (deep dive)

*Sources: code.claude.com/docs (internals pages), learn.chatgpt.com Codex docs, antigravity.google/docs — fetched 2026-12-05.*

### The agentic harness (Claude Code)

- The loop blends three phases: **gather context → take action → verify results**, chaining tool calls and course-correcting on every result.
- **Interruption:** Esc cancels the running tool call; a typed correction while a tool runs is **queued** and read by the agent after the call finishes, within the same turn.
- **System reminders:** the harness injects CLAUDE.md content, output-style rules, **notices when edited files changed on disk**, and git attribution lines as synthetic context — not user messages.
- **Deferred tool loading:** MCP tool definitions consume only *names* until used (loaded on demand via tool search); **skills load on demand** — descriptions at session start, full body only on invocation.
- **Auto-compaction:** summarizes the conversation near the threshold; if one huge file refills context immediately, it stops auto-compacting after a few attempts and errors out. `/context` shows usage.

### Sessions (Claude Code)

- Conversations persist as **plaintext JSONL** under `~/.claude/projects/` → enables rewind/resume/fork. Resume appends to the same session ID; fork copies history to a new ID. Worktrees enable parallel sessions per directory.

### Subagents (Claude Code — the reference implementation)

- Definition = **Markdown + YAML frontmatter** (name, description required; body = system prompt). Sources by priority: managed settings → `--agents` CLI JSON → `.claude/agents/` (project) → `~/.claude/agents/` (user) → plugin agents (scoped names `plugin:review:security`). Files are **watched on disk** — edits load live.
- Fields: `tools`, `disallowedTools`, `model`, `permissionMode`, `maxTurns`, `skills`, `mcpServers`, `memory`, `isolation: worktree`, `effort` (low→max), `background`, `omitClaudeMd`.
- **Context isolation:** each subagent gets its own window — agent prompt + task + CLAUDE.md hierarchy + git snapshot; NEVER the conversation history. Result = a **summary** back to the parent; all tool output stays inside the subagent.
- **Nesting:** subagents can spawn their own up to **3 layers deep** (configurable); at the limit the Agent tool is withheld.
- **Model resolution order:** spawn-time param → definition `model` → env `CLAUDE_CODE_SUBAGENT_MODEL` → parent's model. Per-agent `effort`. Concurrent limit ≈ 20.

### Permissions + checkpoints (Claude Code)

- Four modes cycled with Shift+Tab: **Auto** (a *background classifier* reviews actions and blocks risky ones — the default in v2.1.283+), **Manual**, **Accept edits**, **Plan**. Allow-lists in settings, org→personal scoped.
- **Checkpoints** snapshot edited files *separate from git*, restored via double-Esc; symlinked/hard-linked files are skipped; remote actions (DBs, APIs, deploys) can't be checkpointed.

### Sandboxing (Codex)

- Approval modes + sandbox policies with **writable roots**; OS-level enforcement — **Landlock/seccomp on Linux, Seatbelt on macOS**, Windows sandbox + WSL support. Network policy is separate from filesystem policy.

### Antigravity specifics

- Alt-screen vs inline rendering; artifact review screen (Ctrl+R) over plans/diffs; `/swarm` + `/teamwork` multi-agent; `/voice`; `/effort` + thinking budgets; ACP protocol for editor connection; workspace trust gate; SSH remote sessions.

### Thinking modes

- Reasoning effort levels + thinking budgets are per-model settings (Codex `/model` + Antigravity `/effort`); Claude Code historically mapped prompt keywords (think / megathink / ultrathink) to thinking budgets; interleaved thinking lets the model think between tool calls.

### Hooks (Claude Code — from prior knowledge; page timed out)

- Events: PreToolUse, PostToolUse, UserPromptSubmit, Stop, SubagentStop, SessionStart, SessionEnd, PreCompact, Notification.
- Matchers by tool name; hook receives JSON on stdin (session_id, tool_name, tool_input); **exit code 2 blocks** the action (stderr feeds back to the model); JSON output supports `{"decision":"block"|"approve"}` with reason.

---

## 2b. What nammy must implement — mechanism-level

| Mechanism (verified) | nammy implementation |
|---|---|
| Gather→act→verify loop + queued messages | loop already verifies; ADD: Esc-interrupt + message queue during tool runs |
| System reminders | inject file-changed-on-disk notices + NAMMY.md as synthetic context each iteration |
| Auto-compaction + failure handling | S1 ContextEngine: estimate tokens, compact at 75%, keep last N turns, bail after 3 failed compactions |
| JSONL sessions (rewind/fork) | migrate sessions + chat DB lines to JSONL; `--fork-session` |
| Deferred MCP tool loading | send only MCP tool NAMES until used; fetch full schema on demand |
| Skills on-demand loading | S2: descriptions in system prompt, body loaded on invocation |
| Subagent definition files | `.nammy/agents/*.md` (YAML frontmatter), priority chain, disk-watch, per-agent tools/model/effort/maxTurns |
| Subagent context isolation | own window: task + env snapshot only; return summary; nesting depth 3 |
| Background risk classifier (Auto mode) | auto-approve everything EXCEPT a risk-scored blocklist (rm -rf outside workdir, curl|sh, registry edits, force-push) — classifier = rule-based scorer v1 |
| Checkpoints (already shipped) | extend: skip symlinks, exclude remote-action tools from undo |
| Hooks | S2b: 9 events, JSON stdin, exit-2 blocking |
| Vision | S6: /image → base64 content parts |
| MCP server + SDK | S7 |


---

## 2. Architecture for 100% coverage

### Layer model (how everything plugs together)

```
┌────────────────────────── SURFACES ──────────────────────────┐
│  Terminal (REPL + headless) · IDE (ACP) · Web/Remote · Bot   │
├────────────────────────── ORCHESTRATION ─────────────────────┤
│  Lead agent ⇄ Subagents ⇄ Background agents ⇄ Swarms        │
│  Workflows (skills) · Scheduler (cron/events) · Channels     │
├────────────────────────── AGENT CORE ────────────────────────┤
│  Modes: plan ⇄ auto ⇄ normal · Streaming · Context engine    │
│  (compaction, usage, repo index) · Memory (project + auto)   │
│  Checkpoints · Review engine                                 │
├────────────────────────── CAPABILITY BUS ────────────────────┤
│  Tool registry (130+) · Skills · Hooks · Plugins · MCP       │
│  client+server · Apps launcher · CAD bridge · Vision         │
├────────────────────────── PROVIDERS ─────────────────────────┤
│  OpenAI-compat · Anthropic · Gemini · OAuth · local          │
├────────────────────────── PERSISTENCE ───────────────────────┤
│  Chat DB (by ID) · Sessions · Prompt history · Config ·      │
│  Checkpoint store · Metrics                                  │
└──────────────────────────────────────────────────────────────┘
```

### The eight systems to build (priority order)

**S1. Context engine** *(biggest reliability gap — every top CLI has it)*
- `ContextEngine`: token-estimates message history; at ~75% of the model's window, auto-compact: older messages → model-summarized digest + keep last N turns; `/context` renders a live usage bar (system/tools/history/headroom); compaction preserves the chat DB in full (compaction only affects what's SENT).

**S2. Skills + Hooks** *(the extensibility standard set by Claude Code/Codex)*
- Skills: `.nammy/skills/<name>/SKILL.md` (frontmatter: name, description, trigger) + optional scripts; auto-injected into the system prompt by trigger; `/skills list|run <name>`; shareable via repos.
- Hooks: `.nammy/hooks.json` — events `preToolUse | postToolUse | onPrompt | onStop`, matchers by tool name, shell commands with JSON stdin, blockable exit codes.

**S3. Review & artifact engine**
- `/diff` — per-turn diff viewer (git-based); plan artifacts saved to `.nammy/artifacts/<task>/plan.md`; `/review` presets (uncommitted / branch / commit / custom) that run a read-only review agent; findings report, never modifies the tree.

**S4. Channels + integrations**
- `channels.json`: Telegram bot (long-polling), Discord bot, generic webhook in/out — messages become prompts; replies routed back; pairs with the existing scheduler for event-driven runs (Claude "Channels" parity).

**S5. Background agents + swarms**
- `agent spawn --background` — detached sessions writing to `.nammy/agents/<id>/` (log + result); `/agents` to list/attach; `/swarm <goal> <n>` fans out n subagents with a merge step. Builds on the existing SubagentManager.

**S6. Vision + multimodal**
- `/image <path>` attaches images as base64 `image_url` content parts (OpenAI-compat + Anthropic blocks + Gemini inlineData) — unlocks the VL models already configured (nemotron-3.5-super-vl).

**S7. MCP server mode + SDK**
- `nammy mcp-serve` — expose nammy's own 130+ tools over MCP stdio so OTHER agents (Claude Code, Codex) can use nammy as their tool layer; `nammy sdk` — programmatic AgentLoop access (`import { createAgent } from 'nammy-cli'`).

**S8. Distribution hardening**
- `nammy update` self-update check against the npm registry; workspace trust gate on first run in a new directory; `/statusline` + `/title` customization; vim editing mode.

---

## 3. Roadmap

| Phase | Systems | Outcome |
|---|---|---|
| **P1 — Intelligence** | S1 context engine, S3 review/diff | Long-session reliability, review parity |
| **P2 — Extensibility** | S2 skills + hooks, S7 MCP server | Ecosystem parity with Claude Code/Codex |
| **P3 — Reach** | S4 channels, S6 vision, S8 updates/trust | Automation + multimodal parity |
| **P4 — Orchestration** | S5 background agents/swarms, ACP IDE link | Antigravity swarm parity |

Already unique and kept: any-model switching with free tiers, desktop app control, CAD/CAE automation, full-access AUTO mode, unlimited history by chat ID, 7-platform CI, zero dependencies.
