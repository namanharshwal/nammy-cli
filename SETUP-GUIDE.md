# nammy-cli — Complete Setup Guide

*From zero to full power: installation, model connection, every feature, desktop apps, CAD, and troubleshooting.*

---

## 1. Requirements

| Requirement | Minimum | Check |
|---|---|---|
| Node.js | 18+ (22 recommended) | `node --version` |
| Operating system | Windows 10/11, macOS, Linux (Ubuntu, Kali, BlackArch, Fedora, Arch…), x64 or ARM64 | — |
| Disk | ~5 MB | — |
| A model API key | free NVIDIA key works | [build.nvidia.com](https://build.nvidia.com) |

---

## 2. Install

**One-line (installs Node if missing):**
```bash
# Linux / macOS / WSL / Kali / BlackArch
curl -fsSL https://raw.githubusercontent.com/namanharshwal/nammy-cli/main/install.sh | bash
```
```powershell
# Windows PowerShell
irm https://raw.githubusercontent.com/namanharshwal/nammy-cli/main/install.ps1 | iex
```

**With npm directly:**
```bash
npm install -g nammy-cli
```

**From source:**
```bash
git clone https://github.com/namanharshwal/nammy-cli.git
cd nammy-cli && npm install && npm link
```

**Verify:**
```bash
nammy --version     # shows the dot-matrix logo + version
nammy doctor        # full system diagnostics
```

---

## 3. Connect a model (60 seconds)

The default example uses NVIDIA's **free** endpoint:

```bash
# 1. Register the model (name · dialect · endpoint · model-id · key-env)
nammy model set nvidia openai-compatible \
  https://integrate.api.nvidia.com/v1 \
  nvidia/nemotron-3.5-super-vl-120b-a12b \
  NVIDIA_API_KEY

# 2. Set your key
#    Windows (persistent — new terminals):
setx NVIDIA_API_KEY "nvapi-..."
#    Linux/macOS:
export NVIDIA_API_KEY="nvapi-..."    # add to ~/.bashrc or ~/.zshrc

# 3. Test
nammy "say hello"
```

**Free alternatives:**

| Provider | Command | Key source |
|---|---|---|
| NVIDIA NIM | shown above | [build.nvidia.com](https://build.nvidia.com) |
| Groq | `nammy model set groq openai-compatible https://api.groq.com/openai/v1 llama-3.3-70b-versatile GROQ_API_KEY` | [console.groq.com](https://console.groq.com) |
| OpenRouter | `nammy model set openrouter openai-compatible https://openrouter.ai/api/v1 meta-llama/llama-3.3-70b-instruct:free OPENROUTER_API_KEY` | [openrouter.ai](https://openrouter.ai) |
| Gemini | `nammy model set gemini gemini https://generativelanguage.googleapis.com/v1beta gemini-1.5-pro GEMINI_API_KEY` | [aistudio.google.com](https://aistudio.google.com) |
| Ollama (offline) | `nammy model set ollama openai-compatible http://localhost:11434/v1 llama3.2 OLLAMA_API_KEY` | any value works, e.g. `"local"` |

Paid: OpenAI (`gpt-4o`), Anthropic (`claude-3-5-sonnet-20241022` via dialect `anthropic`), DeepSeek, Mistral — same pattern.

**Manage models:** `nammy model list|use|remove` · `nammy provider list|add|remove`
**Switch live in chat:** `/model` → arrow picker → **Browse all models** → reasoning level

---

## 4. Using chat (the main surface)

```bash
nammy chat --stream     # streaming + interactive
nammy "single task"     # one-shot
```

**Inside chat:**

| Command | What it does |
|---|---|
| `/model` | Arrow picker: configured models + **live catalog of every model on the provider** + reasoning level |
| `/levels` | Reasoning level: Low (4096) · Standard (8192) · Deep (16384 tokens) |
| `/plan` | Plan mode — read-only investigation, proposes a plan for approval |
| `/auto` | **Full system access** — runs everything without confirmations |
| `/context` | Live context-window usage bar |
| `/undo` | Restore the last file the agent changed (checkpoints) |
| `/history`, `/stats` | Full conversation data by chat ID |
| `/skills`, `/hooks` | Extensibility (below) |
| `↑` / `↓` | Recall previous prompts (persisted across sessions) |
| Type while agent works | Message is **queued** and read by the agent after the current step |

**Modes:**
- `--plan` / `/plan` — read-only investigation first
- `--auto` / `/auto` — full system access, no confirmations (catastrophic commands still blocked)
- `--stream` — token-by-token streaming

---

## 5. Hooking into your system

**Apps** (discover and launch anything installed):
```bash
nammy apps list              # every installed application
nammy apps launch "SolidWorks"
nammy apps open report.pdf
```
Or just ask the agent: *"launch Chrome"*, *"open the design folder"*.

**CAD / CAE** — SolidWorks, ANSYS, Siemens NX (auto-detected on any drive):
```bash
nammy cad status             # detects installs (e.g. E:\Solidworks 2024 Data\, E:\ANSYS Inc\v241\)
nammy cad solidworks open "part.SLDPRT"
nammy cad solidworks export "assembly.SLDASM"     # STEP + STL
nammy cad solidworks mass "part.SLDPRT"           # mass properties
nammy cad ansys batch "analysis.inp"              # APDL solve
nammy cad nx journal "automation.py"              # NXOpen journal

CREATE designs and assemblies: the agent writes a Python COM script
(using the auto-provisioned nammy_sw_utils.py boilerplate that handles
every SolidWorks pitfall — orphan processes, startup modals, COM
variants), then nammy executes it against your real SolidWorks:

  nammy cad solidworks connect          # reliable boot/attach (prints rev)
  nammy cad solidworks script "make_bracket.py"

In chat (with --auto): *"create a 60x40x20 mm bracket in SolidWorks,
save as bracket.SLDPRT, export STEP"* — the agent writes and runs the
script itself. Verified live: SolidWorks 2024 Rev 32.1.0 connects.
```
In chat: *"open the bracket in SolidWorks and export STEP"* — the agent drives it.

**MCP** (connect any external tool server):
```bash
nammy mcp add <name> -- <command> [args...]
nammy mcp list
```

---

## 6. Extensibility

**Skills** (packaged workflows the agent loads on demand):
```
.nammy/skills/review-pr/SKILL.md
---
name: review-pr
description: Review the current diff for bugs
---
Your full instructions here...
```
`/skills` lists them; the agent invokes them automatically when relevant.

**Hooks** (script any behavior, can block actions):
```
.nammy/hooks.json
{
  "PreToolUse":  [{ "matcher": "bash", "command": "node check-safety.js" }],
  "PostToolUse": [{ "matcher": "edit", "command": "npm run format" }]
}
```
Hook gets JSON on stdin; **exit 2 blocks** the action with stderr as the reason.

**Project instructions:** drop a `NAMMY.md` in any project root — loaded every chat.

---

## 7. Updating & uninstalling

```bash
npm update -g nammy-cli        # or re-run the install script
nammy update                   # check for updates
npm uninstall -g nammy-cli     # remove (data stays in ~/.nammy-cli/)
```

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| `command not found: nammy` | Re-open the terminal, or add npm's global bin to PATH (`npm config get prefix`) |
| 401/403 from provider | Key missing or wrong env name — `nammy model list` shows the expected env var |
| 404 model | Copy the exact model ID from the provider (`/nvidia-api list` in chat) |
| Picker/menu garbled | Restart the chat session (old code stays loaded); classic cmd falls back to numbered menus automatically |
| CAD "not found" | Custom install path? `nammy cad run "<path to exe> ..."` works regardless |
| Stuck/odd state | `nammy doctor` diagnoses everything at once |
