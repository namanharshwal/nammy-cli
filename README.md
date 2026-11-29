# nammy-cli — Complete Agentic Terminal CLI

`nammy-cli` is a **complete** agentic CLI for your terminal — combining the best of Claude Code, Codex, zcode-cli, antigravity-cli, and more. Give it a task in plain language and it plans, calls tools, observes results, and iterates until done.

## Install

```sh
# From the nammy-cli directory:
npm install
npm link   # puts `nammy` on your PATH globally
```

## Quick Start

```sh
# 1. Configure a model
nammy model set nvidia openai-compatible https://integrate.api.nvidia.com/v1 nemotron-3.5-super-vl-120b-a12b NVIDIA_API_KEY

# 2. Set your API key (never stored, read from env at runtime)
export NVIDIA_API_KEY=your-key-here

# 3. Run a task
nammy "create a hello-world.txt file and read it back"

# 4. Interactive chat with streaming
nammy chat --stream
```

## Commands Reference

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

### Provider Management
| Command | Description |
|---------|-------------|
| `nammy provider list` | List registered providers |
| `nammy provider add <id> <name> <modulePath>` | Register a provider |
| `nammy provider remove <id>` | Remove a provider |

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

## Model Providers (3 built-in)

| Provider | Endpoint Example | Models |
|----------|-----------------|--------|
| **openai-compatible** | `https://integrate.api.nvidia.com/v1` | NVIDIA build, OpenAI, any proxy |
| **anthropic** | `https://api.anthropic.com/v1` | Claude 3.5 Sonnet, Claude 3 Opus |
| **gemini** | `https://generativelanguage.googleapis.com/v1beta` | Gemini 1.5 Pro, Gemini 1.5 Flash |

## 35+ Agent Tools

| Category | Tools |
|----------|-------|
| **Filesystem** | read, write, edit, mkdir, cp, mv, rm, chmod, ls, stat |
| **Search** | grep, glob, websearch |
| **System** | bash, env, process, filewatch |
| **Version control** | git |
| **Packages** | pkg (npm, pip, cargo, go, apt, brew, winget) |
| **Containers** | docker |
| **Databases** | db (SQLite, PostgreSQL, MySQL), mongodb, cassandra, memcached |
| **Remote** | ssh |
| **GitHub** | github |
| **Code quality** | lint |
| **Testing** | test |
| **Building** | build |
| **Deployment** | deploy |
| **Monitoring** | monitor |
| **Connectivity** | fetch (HTTP to any API/website) |
| **Configuration** | dotenv, secret |
| **Scaffolding** | scaffold |
| **Integration** | webhook, task |
| **Health** | health |
| **Extensibility** | `mcp__*__*` (any MCP server tool) |
| **Serverless** | lambda, azureFunctions, gcf, cloudflareWorkers |
| **Containers Registry** | ecr, gcr, acr |
| **Data Pipeline** | airflow |
| **Data Warehouse** | bigquery |
| **CDN** | fastly |
| **Object Storage** | b2 (Backblaze), r2 (Cloudflare R2) |
| **Chaos Engineering** | chaosMesh |
| **AI/ML** | huggingface |
| **Cost Management** | costMgmt (AWS, Azure, GCP) |
| **Certificate** | acme (Let's Encrypt) |
| **Service Discovery** | etcd, consul |
| **Message Queue** | nats |

## Advanced Features

### MCP — Connect to Any Software
```sh
nammy mcp add filesystem npx -y @modelcontextprotocol/server-filesystem /tmp
nammy mcp connect filesystem
```

### Plugin System
```sh
nammy plugin install my-plugin ./path/to/plugin
nammy plugin enable my-plugin
```

### Persistent Memory
```sh
nammy memory set "preferred-editor" "vim"
nammy memory list
```

### Encrypted Secrets
```sh
export NAMMY_SECRET_KEY=your-secure-key
nammy secret set api-key sk-1234567890
nammy secret list
```

### Project Scaffolding
```sh
nammy scaffold new node my-app
nammy scaffold new react my-webapp
nammy scaffold new python my-script
```

### Scheduled Tasks (Cron)
```sh
nammy task add "daily-backup" "0 2 * * *" "nammy backup create nightly"
nammy task list
nammy task run <id>
```

### Webhooks
```sh
nammy webhook add deploy https://hooks.example.com/deploy
nammy webhook send deploy '{"status":"success"}'
```

### Backup & Restore
```sh
nammy backup create weekly-2026
nammy backup list
nammy backup restore weekly-2026
```

### Shell Completion
```sh
nammy completion bash   # Output bash completion script
nammy completion zsh    # Output zsh completion script
nammy completion fish   # Output fish completion script
nammy completion powershell  # Output PowerShell completion script
```

### Health & Metrics
```sh
nammy health    # System health check
nammy metrics   # Performance metrics
```

### Project Instructions
Create `NAMMY.md` or `CLAUDE.md` in your project directory — auto-injected into the agent's system prompt.

### Subagents (in chat)
```
/subagent researcher "find all TODO comments"
/subagent tester "run the test suite"
```

## Cross-Platform Compatibility

- **Operating systems:** Windows, macOS, Linux
- **Architectures:** x64, arm64 (Apple Silicon, Raspberry Pi), ia32
- **Node.js:** 18+

Declared in `package.json`: `os: ["win32", "darwin", "linux"]`, `cpu: ["x64", "arm64", "ia32"]`.

## Safety

- File writes confined to configurable workdir (default: current directory)
- Destructive shell commands blocked (`rm -rf`, `mkfs`, `dd`, `format`, etc.)
- `rm` requires user confirmation unless `--force` is used
- API keys never stored in config or logged — read from env vars at runtime
- Secrets encrypted with AES-256-GCM using `NAMMY_SECRET_KEY`

## Architecture

nammy-cli follows the agentic loop: model → tool_calls → execute → results → repeat, with:
- Parallel tool execution
- Streaming responses (`--stream`)
- Subagent delegation
- MCP server connections
- Plugin extensibility
- Persistent memory and sessions
- Result caching with TTL
- Rate limiting for API calls
- Health checks and metrics
- Backup and restore

## License

MIT
