# nammy-cli — Complete Agentic Terminal CLI

<div align="center">

[![Version](https://img.shields.io/badge/version-2.0.0-blue.svg)](https://github.com/namanharshwal/nammy-cli)
[![License](https://img.shields.io/badge/license-Commercial-red.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-green.svg)](https://nodejs.org/)
[![Platform](https://img.shields.io/badge/platform-windows%20|%20macos%20|%20linux-blue.svg)](https://github.com/namanharshwal/nammy-cli)
[![Architecture](https://img.shields.io/badge/arch-x64%20|%20arm64%20|%20ia32-blue.svg)](https://github.com/namanharshwal/nammy-cli)
[![Tools](https://img.shields.io/badge/tools-100%2B-blue.svg)](https://github.com/namanharshwal/nammy-cli)
[![Providers](https://img.shields.io/badge/providers-4-blue.svg)](https://github.com/namanharshwal/nammy-cli)

[![GitHub Stars](https://img.shields.io/github/stars/namanharshwal/nammy-cli?style=social)](https://github.com/namanharshwal/nammy-cli/stargazers)
[![GitHub Forks](https://img.shields.io/github/forks/namanharshwal/nammy-cli?style=social)](https://github.com/namanharshwal/nammy-cli/network/members)
[![GitHub Issues](https://img.shields.io/github/issues/namanharshwal/nammy-cli)](https://github.com/namanharshwal/nammy-cli/issues)
[![GitHub License](https://img.shields.io/github/license/namanharshwal/nammy-cli)](LICENSE)

</div>

# nammy-cli — Complete Agentic Terminal CLI

`nammy-cli` is a **complete** agentic CLI for your terminal — combining the best of Claude Code, Codex, zcode-cli, antigravity-cli, and more. Give it a task in plain language and it plans, calls tools, observes results, and iterates until done.

## 🚀 Quick Start

```sh
# 1. Install
npm install -g nammy-cli

# 2. Configure a model
nammy model set nvidia openai-compatible https://integrate.api.nvidia.com/v1 nemotron-3.5-super-vl-120b-a12b NVIDIA_API_KEY

# 3. Set your API key (never stored, read from env at runtime)
export NVIDIA_API_KEY=your-key-here

# 4. Run a task
nammy "create a hello-world.txt file and read it back"

# 5. Interactive chat with streaming
nammy chat --stream
```

## 📦 Installation

```sh
# From npm (recommended)
npm install -g nammy-cli

# From GitHub
npm install github:namanharshwal/nammy-cli

# From source
git clone https://github.com/namanharshwal/nammy-cli.git
cd nammy-cli
npm install
npm link
```

## 🎯 Features

### 🤖 Agentic Reasoning Loop
Model plans actions, calls tools, observes results, and iterates until your task is complete — just like Claude Code and Codex.

### 🔌 4 Model Providers
- **OpenAI-compatible** — NVIDIA build, OpenAI API, any OpenAI-compatible proxy
- **Anthropic** — Claude 3.5 Sonnet, Claude 3 Opus
- **Gemini** — Google Gemini 1.5 Pro, Gemini 1.5 Flash

### 🛠️ 100+ Tools
| Category | Tools |
|----------|-------|
| Filesystem | read, write, edit, mkdir, cp, mv, rm, chmod, ls, stat, links |
| Search | grep, glob, websearch |
| System | bash, env, process, filewatch, watch |
| HTTP | fetch, curl |
| Git | git (status, diff, log, branch, commit, push, pull, add, checkout) |
| Packages | pkg (npm, pip, cargo, go, apt, brew, winget) |
| Containers | docker |
| Databases | db (SQLite, PostgreSQL, MySQL), mongodb, cassandra, memcached |
| Remote | ssh |
| GitHub | github |
| CI/CD | ci |
| Code quality | lint, test, build |
| Deployment | deploy (vercel, netlify, heroku, firebase, aws, docker, gh-pages) |
| Monitoring | monitor (system, http, port, docker) |
| Health | doctor, health |
| Config | dotenv, secret (AES-256-GCM), config profiles |
| Scaffolding | scaffold (7 templates) |
| Integration | webhook, task (cron), mcp |
| Policy/Security | policy, quota, tag |
| Utility | wait, init, doctor, cache, metrics |
| Serverless | lambda, azureFunctions, gcf, cloudflareWorkers |
| Containers Registry | ecr, gcr, acr |
| Data Pipeline | airflow |
| Data Warehouse | bigquery |
| CDN | fastly |
| Object Storage | b2 (Backblaze), r2 (Cloudflare R2) |
| Chaos Engineering | chaosMesh |
| AI/ML | huggingface |
| Cost Management | costMgmt (AWS, Azure, GCP) |
| Certificate | acme (Let's Encrypt) |
| Service Discovery | etcd, consul |
| Message Queue | nats |

### 🔌 MCP Client
Connect to any Model Context Protocol server to access any software, database, or service.

### 💾 Sessions & Memory
Persistent conversation history and memory that survives across sessions.

### 🔌 Plugin System
Install, enable, disable, and manage plugins to extend capabilities.

### 🌐 Cross-Platform
Windows, macOS, Linux on x64, arm64, and ia32 architectures.

### 🔒 Enterprise Security
API key management, config profiles, encrypted sessions, and safety guards for destructive commands.

### ⚡ Fast & Lightweight
Zero-runtime dependencies, Node.js ESM, fast startup, and efficient resource usage.

## 📋 Commands Reference

### Core Commands
| Command | Description |
|---------|-------------|
| `nammy "prompt"` | Single-shot agentic task |
| `nammy chat [--stream]` | Interactive REPL session |
| `nammy --version` / `nammy --help` | Version / usage |

### Model Management
| Command | Description |
|---------|-------------|
| `nammy model list` | List configured models |
| `nammy model set <name> <provider> <endpoint> <model> <apiKeyEnv>` | Add/update a model |
| `nammy model use <name>` | Set default model |
| `nammy model remove <name>` | Remove a model |

### Configuration
| Command | Description |
|---------|-------------|
| `nammy config get [key]` | Show config (or a single key) |
| `nammy config set <key> <value>` | Set a config key |
| `nammy config unset <key>` | Remove a config key |
| `nammy config profile <list\|save\|load\|delete>` | Config profiles |
| `nammy config export` | Backup config to export.json |
| `nammy config import` | Restore config from export.json |

### Session & Memory
| Command | Description |
|---------|-------------|
| `nammy session <new\|list\|switch\|clear>` | Session management |
| `nammy memory <list\|get\|set\|clear>` | Persistent memory across sessions |

### Plugin & MCP
| Command | Description |
|---------|-------------|
| `nammy plugin <list\|install\|uninstall\|enable\|disable>` | Plugin system |
| `nammy mcp <list\|add\|remove\|connect>` | MCP server connections |

### Version Control
| Command | Description |
|---------|-------------|
| `nammy git <status\|diff\|log\|branch\|commit\|push\|pull\|add\|checkout>` | Git integration |

### Packages
| Command | Description |
|---------|-------------|
| `nammy pkg <install\|uninstall\|list\|outdated\|update> [pkg] [mgr]` | Package management |

### Docker
| Command | Description |
|---------|-------------|
| `nammy docker <ps\|images\|build\|run\|stop\|rm\|pull\|push\|logs\|exec> [target] [args]` | Docker management |

### Database
| Command | Description |
|---------|-------------|
| `nammy db <query\|list\|connect\|disconnect> [--query sql] [--connect str]` | Database management |

### SSH
| Command | Description |
|---------|-------------|
| `nammy ssh <connect\|exec\|list\|disconnect> [--host h] [--user u] [--port p] [--command c]` | SSH remote access |

### GitHub
| Command | Description |
|---------|-------------|
| `nammy github <repos\|issues\|prs\|create-issue\|create-pr> [--owner o] [--repo r] [--title t] [--body b] [--state s] [--limit n]` | GitHub API |

### Code Quality
| Command | Description |
|---------|-------------|
| `nammy lint [target] [--fix]` | Code linting |
| `nammy test [target] [--watch]` | Test runner |
| `nammy build [target] [--prod]` | Project building |

### Deployment
| Command | Description |
|---------|-------------|
| `nammy deploy <target> [args]` | Deploy (vercel, netlify, heroku, firebase, aws, docker, gh-pages) |

### Monitoring
| Command | Description |
|---------|-------------|
| `nammy monitor <target> [--url u] [--port p] [--interval n] [--count c]` | Monitor system/http/port/docker |

### Server & Utilities
| Command | Description |
|---------|-------------|
| `nammy server [port]` | Start API server |
| `nammy web` | Web UI info |
| `nammy update` | Check for updates |
| `nammy shell-integration` | Shell integration info |
| `nammy completion <bash\|zsh\|fish\|powershell>` | Shell completion script |
| `nammy dotenv <read\|set <k> <v> [file]>` | .env file management |
| `nammy secret <set\|get\|list\|remove> <key>` | Encrypted secret management |
| `nammy scaffold <list\|new <template> <name>>` | Project scaffolding |
| `nammy webhook <add\|remove\|list\|send>` | Webhook management |
| `nammy task <add\|remove\|list\|enable\|disable\|run>` | Scheduled tasks |
| `nammy backup <list\|create\|restore\|remove>` | Backup and restore |
| `nammy cache <stats\|clear>` | Result cache management |
| `nammy health` | System health check |
| `nammy metrics` | Performance metrics |

### Model Providers (4 built-in)

| Provider | Endpoint Example | Models |
|----------|-----------------|--------|
| **openai-compatible** | `https://integrate.api.nvidia.com/v1` | NVIDIA build, OpenAI, any proxy |
| **anthropic** | `https://api.anthropic.com/v1` | Claude 3.5 Sonnet, Claude 3 Opus |
| **gemini** | `https://generativelanguage.googleapis.com/v1beta` | Gemini 1.5 Pro, Gemini 1.5 Flash |

## 📜 License

**nammy-cli** is licensed under the **MIT License**. See [LICENSE](LICENSE) for full details.

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📞 Support

- **GitHub Issues**: [https://github.com/namanharshwal/nammy-cli/issues](https://github.com/namanharshwal/nammy-cli/issues)
- **Email**: naman@nammy-cli.com
- **Documentation**: [https://github.com/namanharshwal/nammy-cli#readme](https://github.com/namanharshwal/nammy-cli#readme)

## 🌟 Star This Repo

If you find nammy-cli useful, please consider starring the repository to show your support!

[![GitHub Stars](https://img.shields.io/github/stars/namanharshwal/nammy-cli.svg?style=social)](https://github.com/namanharshwal/nammy-cli/stargazers)
