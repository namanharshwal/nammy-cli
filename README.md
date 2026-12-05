<div align="center">

<img src="logo.png" alt="nammy-cli — Robotics Cyber Arm CLI" width="260"/>

# nammy-cli

**The agentic CLI that works while you think.**

Give it a task in plain language — it plans, executes, verifies, and delivers.
On your machine. With your models. Across every OS and chip you own.

[![CI](https://github.com/namanharshwal/nammy-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/namanharshwal/nammy-cli/actions/workflows/ci.yml)
[![Version](https://img.shields.io/badge/version-2.1.0-6C63FF.svg)](https://github.com/namanharshwal/nammy-cli)
[![License](https://img.shields.io/badge/license-Commercial-red.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-18%2B-339933.svg)](https://nodejs.org/)
[![Platforms](https://img.shields.io/badge/Win%20%7C%20macOS%20%7C%20Linux%20%7C%20ARM64-blue.svg)](#-verified-platforms)

[**Complete Setup Guide**](SETUP-GUIDE.md) · [Get Started](#-install) · [Connect a Model](#-connect-a-model) · [Use Cases](#-use-cases) · [Commands](#-command-reference)

</div>

---

## What is nammy-cli?

nammy-cli is an **agentic terminal assistant**. You describe an outcome — it figures
out the steps, uses 100+ built-in capabilities (files, shell, search, git, docker,
databases, cloud CLIs), checks its own work, and iterates until the job is done.

```text
$ nammy "audit this project for hardcoded secrets and fix them"

  ● Planning… 3 steps identified
  ● Scanning source files… 2 findings
  ● Applying fix to src/config.js
  ● Verifying with tests… passing

  ✔ Done — 2 fixes applied. Nothing left in plain text.
```

No pipelines to configure. No plugins to hunt for. It just works.

---

## ✨ Why nammy-cli

| | |
|---|---|
| 🧠 **Truly agentic** | Plans → acts → observes → iterates until done |
| 🔌 **Any model, one command** | NVIDIA, OpenAI, Claude, Gemini, Groq, OpenRouter, Ollama — switch anytime |
| 🧰 **100+ capabilities built in** | Files, shell, git, docker, databases, cloud CLIs, CI/CD, monitoring |
| 📂 **Reads any file** | Text (UTF-8/UTF-16), code, binaries (images, executables, archives, DBs) — big files paged, never crashes |
| 🆓 **Free to run** | Pair it with free API tiers — or go 100% offline with Ollama |
| 🖥️ **Runs everywhere** | Windows, macOS, Linux · x64 & ARM64 · Kali, BlackArch, Ubuntu, Jetson, Raspberry Pi |
| 🔒 **Keys stay yours** | API keys live in environment variables — never stored, never logged |

---

## 📦 Install

**One-line install** (installs Node.js 18+ automatically if missing, then nammy-cli):

**Linux / macOS / WSL / Kali / BlackArch:**
```bash
curl -fsSL https://raw.githubusercontent.com/namanharshwal/nammy-cli/main/install.sh | bash
```

**Windows PowerShell:**
```powershell
irm https://raw.githubusercontent.com/namanharshwal/nammy-cli/main/install.ps1 | iex
```

**With npm directly** (requires [Node.js](https://nodejs.org/) 18+):
```bash
npm install -g nammy-cli
```

Verify:

```bash
nammy --version
nammy --help
nammy doctor
```

---

## 🚀 60-Second Start

```bash
# 1. Connect a model (free NVIDIA endpoint shown)
nammy model set nvidia openai-compatible \
  https://integrate.api.nvidia.com/v1 \
  nemotron-3.5-super-vl-120b-a12b \
  NVIDIA_API_KEY

# 2. Set your key (Windows: setx NVIDIA_API_KEY "your-key")
export NVIDIA_API_KEY="your-key-here"

# 3. Give it a task
nammy "create a hello-world.txt file and read it back"
```

Prefer a conversation? Start the interactive session:

```bash
nammy chat --stream
```

---

## 🤖 Connect a Model

nammy-cli speaks **three dialects** — so it works with virtually every provider:

| Dialect | Providers |
|---|---|
| `openai-compatible` | NVIDIA NIM, OpenAI, Groq, OpenRouter, Ollama, LM Studio, Mistral, DeepSeek, Together, Cerebras, xAI — any `/v1/chat/completions` endpoint |
| `anthropic` | Claude 3.5 Sonnet, Opus |
| `gemini` | Google Gemini (1.5 Pro / Flash) |

**Pattern for every provider:**

```bash
nammy model set <name> <dialect> <endpoint> <model-id> <API_KEY_ENV_NAME>
nammy model use <name>
```

### 🆓 Free endpoints

| Provider | Endpoint | Key env | Get a key |
|---|---|---|---|
| **NVIDIA NIM** | `https://integrate.api.nvidia.com/v1` | `NVIDIA_API_KEY` | [build.nvidia.com](https://build.nvidia.com) — free credits |
| **Groq** | `https://api.groq.com/openai/v1` | `GROQ_API_KEY` | [console.groq.com](https://console.groq.com) — free tier |
| **OpenRouter** | `https://openrouter.ai/api/v1` | `OPENROUTER_API_KEY` | [openrouter.ai](https://openrouter.ai) — models tagged `:free` |
| **Google AI Studio** | `https://generativelanguage.googleapis.com/v1beta` | `GEMINI_API_KEY` | [aistudio.google.com](https://aistudio.google.com) — free tier |
| **Ollama** 🏠 | `http://localhost:11434/v1` | `OLLAMA_API_KEY` *(set any value)* | [ollama.com](https://ollama.com) — 100% local, offline |
| **LM Studio** 🏠 | `http://localhost:1234/v1` | `LMSTUDIO_API_KEY` *(set any value)* | [lmstudio.ai](https://lmstudio.ai) — 100% local, offline |

> 🏠 **Fully offline:** Ollama and LM Studio run models on your own machine —
> ideal for Jetson, Raspberry Pi, and air-gapped environments. Local servers
> don't issue keys, so set the env var to any placeholder value.

```bash
# Free — NVIDIA
nammy model set nvidia openai-compatible https://integrate.api.nvidia.com/v1 nemotron-3.5-super-vl-120b-a12b NVIDIA_API_KEY

# Free — Groq (blazing fast)
nammy model set groq openai-compatible https://api.groq.com/openai/v1 llama-3.3-70b-versatile GROQ_API_KEY

# Free — OpenRouter (pick any model tagged ":free")
nammy model set openrouter openai-compatible https://openrouter.ai/api/v1 meta-llama/llama-3.3-70b-instruct:free OPENROUTER_API_KEY

# Free — Google AI Studio
nammy model set gemini gemini https://generativelanguage.googleapis.com/v1beta gemini-1.5-flash GEMINI_API_KEY

# Free & offline — Ollama
nammy model set ollama openai-compatible http://localhost:11434/v1 llama3.2 OLLAMA_API_KEY
```

### 💳 Paid endpoints

| Provider | Endpoint | Dialect | Key env |
|---|---|---|---|
| **OpenAI** | `https://api.openai.com/v1` | `openai-compatible` | `OPENAI_API_KEY` |
| **Anthropic Claude** | `https://api.anthropic.com/v1` | `anthropic` | `ANTHROPIC_API_KEY` |
| **Google Gemini** | `https://generativelanguage.googleapis.com/v1beta` | `gemini` | `GEMINI_API_KEY` |
| **Mistral** | `https://api.mistral.ai/v1` | `openai-compatible` | `MISTRAL_API_KEY` |
| **DeepSeek** | `https://api.deepseek.com/v1` | `openai-compatible` | `DEEPSEEK_API_KEY` |
| **Together AI** | `https://api.together.xyz/v1` | `openai-compatible` | `TOGETHER_API_KEY` |
| **xAI (Grok)** | `https://api.x.ai/v1` | `openai-compatible` | `XAI_API_KEY` |

```bash
# Claude
nammy model set claude anthropic https://api.anthropic.com/v1 claude-3-5-sonnet-20241022 ANTHROPIC_API_KEY

# OpenAI
nammy model set openai openai-compatible https://api.openai.com/v1 gpt-4o OPENAI_API_KEY
```

> 💡 Model names change often — copy the exact model ID from your provider's catalog.
> Manage everything with `nammy model list`, `nammy model use <name>`, `nammy model remove <name>`,
> and override per-run with `nammy --model <name> "task"`.

---

## 🎯 Use Cases

**💻 Write & refactor code**
```bash
nammy "add input validation to src/api/users.js and update the tests"
nammy "convert this project's callbacks to async/await"
```

**🐳 DevOps & infrastructure**
```bash
nammy docker ps
nammy "write a docker-compose.yml for postgres, redis and my app, then verify it"
nammy deploy docker
nammy monitor system
```

**🌿 Git workflows**
```bash
nammy git status
nammy git commit "feat: add streaming chat"
nammy github create-issue --owner me --repo my-repo --title "Bug report"
```

**🗄️ Data & databases**
```bash
nammy db list
nammy db query --query "SELECT * FROM users LIMIT 5" --connect sqlite:///app.db
nammy "design a schema for a multi-tenant billing system and write the migration"
```

**🌐 Research & automation**
```bash
nammy "compare the top 3 JS task runners and write a summary to report.md"
nammy curl https://api.github.com/zen
nammy webhook send deploy '{"status":"success"}'
```

**🤖 Everyday automation**
```bash
nammy task add "nightly-backup" "0 2 * * *" "nammy backup create nightly"
nammy ssh exec --host myserver --user root --command "df -h"
nammy lint src/ --fix && nammy test
```

**💬 Interactive pair-programming**
```bash
nammy chat --stream
# inside the session:
#   /clear · /memory list · /session list · /subagent <name> <task> · exit
```

---

## ⌨️ Command Reference

| Area | Commands |
|---|---|
| **Agent** | `nammy "task"` · `nammy chat [--stream]` · `nammy --model <name> "task"` |
| **Models** | `nammy model list\|set\|use\|remove` · `nammy provider list\|add\|remove` |
| **Code** | `nammy lint [--fix]` · `nammy test [--watch]` · `nammy build [--prod]` |
| **Git & GitHub** | `nammy git <subcommand>` · `nammy github <action>` |
| **Ops** | `nammy docker <action>` · `nammy pkg <action>` · `nammy db <action>` · `nammy ssh <action>` |
| **Ship** | `nammy deploy <target>` · `nammy monitor <target>` · `nammy ci status` |
| **Setup** | `nammy init` · `nammy config get\|set\|profile\|export\|import` · `nammy completion <shell>` |
| **State** | `nammy session new\|list\|switch\|clear` · `nammy memory list\|get\|set\|clear` |
| **Extras** | `nammy dotenv` · `nammy secret` · `nammy scaffold` · `nammy webhook` · `nammy task` · `nammy backup` · `nammy health` · `nammy metrics` · `nammy doctor` |

Extend further with **plugins** (`nammy plugin`) and **MCP servers** (`nammy mcp`) —
connect any MCP-compatible tool, database, or service in one command.

---

## 🔐 API Keys & Security

- Keys are read from **environment variables at runtime** — never written to disk, never logged
- Config lives in `~/.nammy-cli/` with restrictive permissions
- Built-in guards block destructive commands; risky operations ask first
- `nammy doctor` verifies your whole setup in one command

---

## 🖥️ Verified Platforms

Every push is verified on real machines via CI — not just compiled, but the installed
CLI is executed end-to-end on each platform:

| | x64 | ARM64 |
|---|---|---|
| **Ubuntu** 22.04 / 24.04 / newer | ✅ | ✅ Jetson · Raspberry Pi · cloud ARM |
| **Kali Linux** (rolling) | ✅ | ✅ |
| **BlackArch / Arch** (rolling) | ✅ | ✅ |
| **macOS** | ✅* | ✅ Apple Silicon |
| **Windows** | ✅ | ✅ Snapdragon / Surface |

<sub>*Intel Macs: GitHub has retired Intel macOS runners; nammy-cli is pure JavaScript and
installs normally on Intel Macs (`x64` is a supported target).</sub>

**Node.js:** 20 · 22 · 24 (any ≥ 18 works) · **Distro note:** nammy-cli is pure
JavaScript with zero native dependencies — if Node runs, nammy runs. Shell tools
prefer `bash` (default on Kali, BlackArch, Ubuntu) and fall back to `/bin/sh`
elsewhere. Install Node via `apt`/`pacman` or [nodesource](https://github.com/nodesource/distributions).

---

## 📄 License

Commercial license — see [LICENSE](LICENSE). © 2026 Naman Harshwal.

## 🔗 Links

[Repository](https://github.com/namanharshwal/nammy-cli) ·
[Issues](https://github.com/namanharshwal/nammy-cli/issues) ·
[Actions](https://github.com/namanharshwal/nammy-cli/actions)

<div align="center">

**If nammy-cli saves you time, a ⭐ helps others find it.**

</div>
