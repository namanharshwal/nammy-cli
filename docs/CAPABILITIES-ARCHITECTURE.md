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
