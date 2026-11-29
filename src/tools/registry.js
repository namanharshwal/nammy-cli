/**
 * Tool registry: maps tool names to implementations and builds
 * JSON-schema tool definitions for the model provider.
 */

import { edit as editTool } from './edit.js';
import { read as readTool } from './read.js';
import { write as writeTool } from './write.js';
import { bash } from './bash.js';
import { grep } from './grep.js';
import { glob } from './glob.js';
import { todowrite } from './todowrite.js';
import { fetch as fetchTool } from './fetch.js';
import { env as envTool } from './env.js';
import { process as processTool } from './process.js';
import { git } from './git.js';
import { mkdir as mkdirTool } from './mkdir.js';
import { cp as cpTool } from './cp.js';
import { mv as mvTool } from './mv.js';
import { rm as rmTool } from './rm.js';
import { chmod as chmodTool } from './chmod.js';
import { ls as lsTool } from './ls.js';
import { stat as statTool } from './stat.js';
import { websearch as websearchTool } from './websearch.js';
import { filewatch as filewatchTool } from './filewatch.js';
import { pkg as pkgTool } from './pkg.js';
import { docker as dockerTool } from './docker.js';
import { db as dbTool } from './db.js';
import { ssh as sshTool } from './ssh.js';
import { github as githubTool } from './github.js';
import { lint as lintTool } from './lint.js';
import { test as testTool } from './test.js';
import { build as buildTool } from './build.js';
import { deploy as deployTool } from './deploy.js';
import { monitor as monitorTool } from './monitor.js';
import { dotenvRead as dotenvReadTool, dotenvWrite as dotenvWriteTool, dotenvSet as dotenvSetTool } from '../dotenv/index.js';
import { secretSet as secretSetTool, secretGet as secretGetTool, secretList as secretListTool, secretRemove as secretRemoveTool } from '../secrets/index.js';
import { scaffoldList as scaffoldListTool, scaffold as scaffoldTool } from '../scaffold/index.js';
import { webhookAdd as webhookAddTool, webhookRemove as webhookRemoveTool, webhookList as webhookListTool, webhookSend as webhookSendTool } from '../webhook/index.js';
import { taskAdd as taskAddTool, taskRemove as taskRemoveTool, taskList as taskListTool, taskEnable as taskEnableTool, taskRun as taskRunTool } from '../tasks/index.js';
import { healthCheck as healthCheckTool } from '../health/index.js';
import { curl as curlTool } from './curl.js';
import { logs as logsTool } from './logs.js';
import { doctor as doctorTool } from './doctor.js';
import { init as initTool } from './init.js';
import { policyAdd, policyRemove, policyList, policyCheck } from './policy.js';
import { quotaSet, quotaList, quotaCheck, quotaUse } from './quota.js';
import { tagAdd, tagRemove, tagList } from './tags.js';
import { ci as ciToolImpl } from './ci.js';
import { links as linksToolImpl } from './links.js';
import { wait as waitTool } from './wait.js';
import { watchTool as watchTool2 } from './watch.js';

const TOOL_IMPL = {
  read: readTool,
  write: writeTool,
  edit: editTool,
  bash,
  grep,
  glob,
  todowrite,
  fetch: fetchTool,
  env: envTool,
  process: processTool,
  git,
  mkdir: mkdirTool,
  cp: cpTool,
  mv: mvTool,
  rm: rmTool,
  chmod: chmodTool,
  ls: lsTool,
  stat: statTool,
  websearch: websearchTool,
  filewatch: filewatchTool,
  pkg: pkgTool,
  docker: dockerTool,
  db: dbTool,
  ssh: sshTool,
  github: githubTool,
  lint: lintTool,
  test: testTool,
  build: buildTool,
  deploy: deployTool,
  monitor: monitorTool,
  dotenv: dotenvReadTool,
  secret: secretSetTool,
  scaffold: scaffoldTool,
  webhook: webhookAddTool,
  task: taskAddTool,
  health: healthCheckTool,
  curl: curlTool,
  logs: logsTool,
  ci: ciToolImpl,
  doctor: doctorTool,
  init: initTool,
  links: linksToolImpl,
  policy: policyDispatcher,
  quota: quotaDispatcher,
  tag: tagDispatcher,
  wait: waitTool,
  watch: watchTool2,
};

// Multi-action tool dispatchers
async function policyDispatcher(args, workdir) {
  switch (args.action) {
    case 'add': return policyAdd(args);
    case 'remove': return policyRemove(args);
    case 'list': return policyList(args);
    case 'check': return policyCheck(args);
    default: return { error: `Unknown policy action: ${args.action}` };
  }
}

async function quotaDispatcher(args, workdir) {
  switch (args.action) {
    case 'set': return quotaSet(args);
    case 'list': return quotaList(args);
    case 'check': return quotaCheck(args);
    case 'use': return quotaUse(args);
    default: return { error: `Unknown quota action: ${args.action}` };
  }
}

async function tagDispatcher(args, workdir) {
  switch (args.action) {
    case 'add': return tagAdd(args);
    case 'remove': return tagRemove(args);
    case 'list': return tagList(args);
    default: return { error: `Unknown tag action: ${args.action}` };
  }
}

const TOOL_DEFINITIONS = {
  read: {
    name: 'read',
    description: 'Read the contents of a file from the workspace.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path to the file to read (relative to workdir)' },
      },
      required: ['path'],
    },
  },
  write: {
    name: 'write',
    description: 'Create or overwrite a file in the workspace.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path to the file to write (relative to workdir)' },
        content: { type: 'string', description: 'File content to write' },
      },
      required: ['path', 'content'],
    },
  },
  edit: {
    name: 'edit',
    description: 'Replace an exact string in a file with another string.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path to the file (relative to workdir)' },
        oldString: { type: 'string', description: 'Exact text to replace' },
        newString: { type: 'string', description: 'Replacement text' },
      },
      required: ['path', 'oldString', 'newString'],
    },
  },
  bash: {
    name: 'bash',
    description: 'Run a shell command and return stdout/stderr.',
    parameters: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'Shell command to execute' },
        timeout: { type: 'number', description: 'Timeout in milliseconds (default 30000)', default: 30000 },
        description: { type: 'string', description: 'Human-readable description of what this command does' },
      },
      required: ['command'],
    },
  },
  grep: {
    name: 'grep',
    description: 'Search for text across files in the workspace.',
    parameters: {
      type: 'object',
      properties: {
        pattern: { type: 'string', description: 'Regex pattern to search for' },
        path: { type: 'string', description: 'Directory or file to search in (relative to workdir)' },
      },
      required: ['pattern'],
    },
  },
  glob: {
    name: 'glob',
    description: 'Find files matching a pattern in the workspace.',
    parameters: {
      type: 'object',
      properties: {
        pattern: { type: 'string', description: 'Glob pattern (e.g. **/*.js, src/**/*.ts)' },
      },
      required: ['pattern'],
    },
  },
  todowrite: {
    name: 'todowrite',
    description: 'Set the todo list state for tracking multi-step tasks.',
    parameters: {
      type: 'object',
      properties: {
        todos: {
          type: 'array',
          description: 'List of todo items',
          items: {
            type: 'object',
            properties: {
              content: { type: 'string', description: 'Task description' },
              status: { type: 'string', enum: ['in_progress', 'completed', 'pending'], description: 'Task status' },
              priority: { type: 'string', enum: ['high', 'medium', 'low'], description: 'Task priority' },
              id: { type: 'number', description: 'Unique identifier for the todo' },
            },
            required: ['content', 'status'],
          },
        },
      },
      required: ['todos'],
    },
  },
  fetch: {
    name: 'fetch',
    description: 'Make an HTTP GET/POST request to any URL. Connects to web APIs, websites, and online services.',
    parameters: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'URL to fetch' },
        method: { type: 'string', enum: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD'], description: 'HTTP method (default GET)' },
        body: { type: 'string', description: 'Request body (for POST/PUT/PATCH)' },
        headers: { type: 'object', description: 'Optional HTTP headers as key-value pairs' },
      },
      required: ['url'],
    },
  },
  env: {
    name: 'env',
    description: 'Read environment variables. Use to check API keys, paths, and system configuration.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Name of a specific environment variable to read' },
      },
      required: [],
    },
  },
  process: {
    name: 'process',
    description: 'List or manage system processes. Cross-platform (Windows, macOS, Linux).',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list', 'kill'], description: "Action: 'list' to list processes, 'kill' to terminate one" },
        pid: { type: 'number', description: 'Process ID (required for kill action)' },
        name: { type: 'string', description: 'Process name filter' },
      },
      required: [],
    },
  },
  git: {
    name: 'git',
    description: 'Run git commands in the workspace (status, diff, log, branch, commit, push, pull, add, checkout).',
    parameters: {
      type: 'object',
      properties: {
        command: { type: 'string', description: 'Git subcommand (status, diff, log, branch, commit, push, pull, add, checkout)' },
        args: { type: 'string', description: 'Additional arguments for the git command' },
      },
      required: ['command'],
    },
  },
  mkdir: {
    name: 'mkdir',
    description: 'Create a directory in the workspace.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Directory path to create (relative to workdir)' },
        recursive: { type: 'boolean', description: 'Create parent directories as needed (default true)', default: true },
      },
      required: ['path'],
    },
  },
  cp: {
    name: 'cp',
    description: 'Copy a file or directory in the workspace.',
    parameters: {
      type: 'object',
      properties: {
        source: { type: 'string', description: 'Source path (relative to workdir)' },
        destination: { type: 'string', description: 'Destination path (relative to workdir)' },
        recursive: { type: 'boolean', description: 'Copy directories recursively (default true)', default: true },
      },
      required: ['source', 'destination'],
    },
  },
  mv: {
    name: 'mv',
    description: 'Move or rename a file or directory in the workspace.',
    parameters: {
      type: 'object',
      properties: {
        source: { type: 'string', description: 'Source path (relative to workdir)' },
        destination: { type: 'string', description: 'Destination path (relative to workdir)' },
      },
      required: ['source', 'destination'],
    },
  },
  rm: {
    name: 'rm',
    description: 'Remove a file or directory. Requires confirmation for destructive operations.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path to remove (relative to workdir)' },
        recursive: { type: 'boolean', description: 'Remove directories recursively (default false)', default: false },
        force: { type: 'boolean', description: 'Force removal without confirmation (default false)', default: false },
      },
      required: ['path'],
    },
  },
  chmod: {
    name: 'chmod',
    description: 'Change file permissions (Unix-like systems only).',
    parameters: {
      type: 'object',
      properties: {
        mode: { type: 'string', description: 'Permission mode (e.g. 755, 644, +x)' },
        path: { type: 'string', description: 'Path to the file (relative to workdir)' },
        recursive: { type: 'boolean', description: 'Apply recursively (default false)', default: false },
      },
      required: ['mode', 'path'],
    },
  },
  ls: {
    name: 'ls',
    description: 'List files and directories in the workspace.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Directory path to list (relative to workdir, default .)' },
        recursive: { type: 'boolean', description: 'List recursively (default false)', default: false },
        all: { type: 'boolean', description: 'Show hidden files (default false)', default: false },
      },
      required: [],
    },
  },
  stat: {
    name: 'stat',
    description: 'Get file or directory metadata (size, permissions, timestamps).',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path to the file or directory (relative to workdir)' },
      },
      required: ['path'],
    },
  },
  websearch: {
    name: 'websearch',
    description: 'Search the web for information. Returns search results with titles, URLs, and snippets.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query' },
        limit: { type: 'number', description: 'Maximum number of results (default 5)', default: 5 },
      },
      required: ['query'],
    },
  },
  filewatch: {
    name: 'filewatch',
    description: 'Watch a file or directory for changes and report them.',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path to watch (relative to workdir)' },
        action: { type: 'string', enum: ['start', 'stop', 'status'], description: "Action: 'start' to begin watching, 'stop' to stop, 'status' to check" },
      },
      required: ['path', 'action'],
    },
  },
  pkg: {
    name: 'pkg',
    description: 'Package management across npm, pip, cargo, go, apt, brew, winget.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['install', 'uninstall', 'list', 'outdated', 'update', 'remove'], description: 'Package action' },
        target: { type: 'string', description: 'Package name to install/uninstall/update' },
        manager: { type: 'string', enum: ['npm', 'pip', 'cargo', 'go', 'apt', 'brew', 'winget'], description: 'Package manager (auto-detected if not specified)' },
      },
      required: ['action'],
    },
  },
  docker: {
    name: 'docker',
    description: 'Manage Docker containers and images (ps, images, build, run, stop, rm, pull, push, logs, exec).',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', description: 'Docker action (ps, images, build, run, stop, rm, pull, push, logs, exec, version, info)' },
        target: { type: 'string', description: 'Container name, image name, or Dockerfile path' },
        args: { type: 'string', description: 'Additional arguments for the docker command' },
      },
      required: ['action'],
    },
  },
  db: {
    name: 'db',
    description: 'Database query and management. Supports SQLite, PostgreSQL, MySQL.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['query', 'list', 'connect', 'disconnect'], description: 'Database action' },
        query: { type: 'string', description: 'SQL query to execute' },
        connect: { type: 'string', description: 'Connection string (e.g. sqlite:///path.db, postgresql://user:pass@host:5432/db)' },
      },
      required: ['action'],
    },
  },
  ssh: {
    name: 'ssh',
    description: 'Connect to and execute commands on remote servers via SSH.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['connect', 'exec', 'list', 'disconnect'], description: 'SSH action' },
        host: { type: 'string', description: 'Remote host address' },
        user: { type: 'string', description: 'SSH username (default root)' },
        port: { type: 'number', description: 'SSH port (default 22)' },
        command: { type: 'string', description: 'Command to execute on remote host' },
        keyFile: { type: 'string', description: 'Path to SSH private key file' },
      },
      required: ['action'],
    },
  },
  github: {
    name: 'github',
    description: 'Interact with GitHub via REST API (repos, issues, prs, create-issue, create-pr). Requires GITHUB_TOKEN env var.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['repos', 'issues', 'prs', 'create-issue', 'create-pr'], description: 'GitHub action' },
        owner: { type: 'string', description: 'Repository owner (user or org)' },
        repo: { type: 'string', description: 'Repository name' },
        title: { type: 'string', description: 'Issue or PR title' },
        body: { type: 'string', description: 'Issue or PR body' },
        state: { type: 'string', enum: ['open', 'closed', 'all'], description: 'Issue/PR state filter (default open)' },
        limit: { type: 'number', description: 'Maximum results (default 10)', default: 10 },
      },
      required: ['action'],
    },
  },
  lint: {
    name: 'lint',
    description: 'Run linters on files or directories (eslint, tsc, pylint, go vet, cargo clippy).',
    parameters: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'File or directory to lint (default .)' },
        fix: { type: 'boolean', description: 'Auto-fix issues where supported (default false)', default: false },
      },
      required: [],
    },
  },
  test: {
    name: 'test',
    description: 'Run test suites (jest, pytest, cargo test, go test).',
    parameters: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'Directory or file to test (default .)' },
        watch: { type: 'boolean', description: 'Watch mode (default false)', default: false },
      },
      required: [],
    },
  },
  build: {
    name: 'build',
    description: 'Build projects (npm run build, cargo build, go build, make, mvn, gradle).',
    parameters: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'Directory to build (default .)' },
        prod: { type: 'boolean', description: 'Production build (default false)', default: false },
      },
      required: [],
    },
  },
  deploy: {
    name: 'deploy',
    description: 'Deploy projects (vercel, netlify, heroku, firebase, aws, docker, gh-pages).',
    parameters: {
      type: 'object',
      properties: {
        target: { type: 'string', enum: ['vercel', 'netlify', 'heroku', 'firebase', 'aws', 'docker', 'gh-pages'], description: 'Deploy target' },
        args: { type: 'string', description: 'Additional deploy arguments' },
      },
      required: ['target'],
    },
  },
  monitor: {
    name: 'monitor',
    description: 'Monitor system, HTTP endpoints, ports, and Docker containers.',
    parameters: {
      type: 'object',
      properties: {
        target: { type: 'string', enum: ['system', 'http', 'port', 'docker'], description: 'Monitor target (default system)' },
        url: { type: 'string', description: 'URL to monitor (for http target)' },
        port: { type: 'number', description: 'Port to monitor (for port target)' },
        interval: { type: 'number', description: 'Check interval in seconds (default 5)', default: 5 },
        count: { type: 'number', description: 'Number of checks (default 1)', default: 1 },
      },
      required: [],
    },
  },
  dotenv: {
    name: 'dotenv',
    description: 'Read, write, and manage .env files for environment configuration.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['read', 'write', 'set'], description: 'Dotenv action' },
        file: { type: 'string', description: 'Env file path (default .env)' },
        key: { type: 'string', description: 'Environment variable key (for set action)' },
        value: { type: 'string', description: 'Environment variable value (for set action)' },
        variables: { type: 'object', description: 'Key-value pairs (for write action)' },
      },
      required: ['action'],
    },
  },
  secret: {
    name: 'secret',
    description: 'Store and retrieve encrypted secrets (requires NAMMY_SECRET_KEY env var).',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['set', 'get', 'list', 'remove'], description: 'Secret action' },
        key: { type: 'string', description: 'Secret key name' },
        value: { type: 'string', description: 'Secret value (for set action)' },
      },
      required: ['action'],
    },
  },
  scaffold: {
    name: 'scaffold',
    description: 'Scaffold new projects from templates (node, python, rust, go, static-web, express, react).',
    parameters: {
      type: 'object',
      properties: {
        template: { type: 'string', description: 'Project template name' },
        projectName: { type: 'string', description: 'Name of the project directory' },
      },
      required: ['template', 'projectName'],
    },
  },
  webhook: {
    name: 'webhook',
    description: 'Send and manage webhooks to connect with external services.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['add', 'remove', 'list', 'send'], description: 'Webhook action' },
        name: { type: 'string', description: 'Webhook name' },
        url: { type: 'string', description: 'Webhook URL' },
        events: { type: 'array', items: { type: 'string' }, description: 'Events to listen for' },
        secret: { type: 'string', description: 'Webhook secret for signing' },
        payload: { type: 'string', description: 'JSON payload to send (for send action)' },
      },
      required: ['action'],
    },
  },
  task: {
    name: 'task',
    description: 'Schedule and manage recurring tasks (cron-like).',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['add', 'remove', 'list', 'enable', 'disable', 'run'], description: 'Task action' },
        name: { type: 'string', description: 'Task name' },
        cron: { type: 'string', description: 'Cron schedule (e.g. "0 9 * * *")' },
        command: { type: 'string', description: 'Command to execute' },
        id: { type: 'string', description: 'Task ID (for remove/enable/disable/run)' },
        enabled: { type: 'boolean', description: 'Enable or disable (for enable/disable)' },
      },
      required: ['action'],
    },
  },
  health: {
    name: 'health',
    description: 'Check system and service health.',
    parameters: { type: 'object', properties: {}, required: [] },
  },
  curl: {
    name: 'curl',
    description: 'Make HTTP requests to any URL with full control (like curl command).',
    parameters: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'URL to request' },
        method: { type: 'string', enum: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD'], description: 'HTTP method' },
        headers: { type: 'object', description: 'HTTP headers as key-value pairs' },
        body: { type: 'string', description: 'Request body' },
        data: { type: 'string', description: 'Request data (alias for body)' },
        follow: { type: 'boolean', description: 'Follow redirects (default true)', default: true },
        maxRedirects: { type: 'number', description: 'Maximum redirects (default 10)', default: 10 },
      },
      required: ['url'],
    },
  },
  logs: {
    name: 'logs',
    description: 'View logs from nammy-cli, Docker containers, or system.',
    parameters: {
      type: 'object',
      properties: {
        source: { type: 'string', enum: ['nammy', 'docker'], description: 'Log source' },
        follow: { type: 'boolean', description: 'Follow logs in real-time' },
        lines: { type: 'number', description: 'Number of lines to show (default 50)', default: 50 },
        container: { type: 'string', description: 'Docker container name' },
      },
      required: [],
    },
  },
  ci: {
    name: 'ci',
    description: 'Continuous integration management (GitHub Actions, local CI).',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['status', 'run', 'list'], description: 'CI action' },
        workflow: { type: 'string', description: 'Workflow name to run' },
      },
      required: [],
    },
  },
  doctor: {
    name: 'doctor',
    description: 'Run health diagnostics for nammy-cli setup (Node, npm, config, API keys, MCP).',
    parameters: { type: 'object', properties: {}, required: [] },
  },
  init: {
    name: 'init',
    description: 'Initialize a new nammy-cli project with NAMMY.md, .env, .nammyrc.',
    parameters: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: ['app', 'library', 'api', 'cli'], description: 'Project type' },
        force: { type: 'boolean', description: 'Overwrite existing files' },
      },
      required: [],
    },
  },
  links: {
    name: 'links',
    description: 'Manage symbolic links and project links.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list', 'add', 'remove'], description: 'Links action' },
        name: { type: 'string', description: 'Link name' },
        target: { type: 'string', description: 'Link target path' },
      },
      required: ['action'],
    },
  },
  policy: {
    name: 'policy',
    description: 'Manage security and access policies.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['add', 'remove', 'list', 'check'], description: 'Policy action' },
        name: { type: 'string', description: 'Policy name' },
        rule: { type: 'string', description: 'Policy rule' },
        value: { type: 'string', description: 'Policy value' },
        action: { type: 'string', description: 'Action to check' },
        resource: { type: 'string', description: 'Resource to check' },
      },
      required: ['action'],
    },
  },
  quota: {
    name: 'quota',
    description: 'Manage usage quotas and limits.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['set', 'list', 'check', 'use'], description: 'Quota action' },
        resource: { type: 'string', description: 'Resource name' },
        limit: { type: 'number', description: 'Usage limit' },
        period: { type: 'string', description: 'Time period (default day)', default: 'day' },
        amount: { type: 'number', description: 'Amount to use/check' },
      },
      required: ['action'],
    },
  },
  tag: {
    name: 'tag',
    description: 'Manage tags/labels for resources.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['add', 'remove', 'list'], description: 'Tag action' },
        resource: { type: 'string', description: 'Resource name' },
        tags: { type: 'array', items: { type: 'string' }, description: 'Tags to add/remove' },
      },
      required: ['action'],
    },
  },
  wait: {
    name: 'wait',
    description: 'Wait for a file, port, time, or condition.',
    parameters: {
      type: 'object',
      properties: {
        for: { type: 'string', enum: ['file', 'port', 'time'], description: 'What to wait for' },
        path: { type: 'string', description: 'File path to wait for' },
        port: { type: 'number', description: 'Port to wait for' },
        seconds: { type: 'number', description: 'Seconds to wait' },
        timeout: { type: 'number', description: 'Timeout in seconds (default 60)', default: 60 },
      },
      required: [],
    },
  },
  watch: {
    name: 'watch',
    description: 'Watch files, URLs, or processes for changes.',
    parameters: {
      type: 'object',
      properties: {
        target: { type: 'string', enum: ['file', 'url'], description: 'Watch target' },
        path: { type: 'string', description: 'File path to watch' },
        url: { type: 'string', description: 'URL to watch' },
        command: { type: 'string', description: 'Command to run on change' },
        action: { type: 'string', enum: ['start', 'stop', 'status'], description: 'Watch action' },
      },
      required: ['action'],
    },
  },
};

export function getToolDefinitions() {
  return Object.values(TOOL_DEFINITIONS);
}

export function getToolNames() {
  return Object.keys(TOOL_IMPL);
}

export async function callTool(name, args, workdir, confirmCallback) {
  const impl = TOOL_IMPL[name];
  if (!impl) throw new Error(`Unknown tool: ${name}`);

  // Safety: require confirmation for destructive operations
  if (name === 'rm' && !args.force) {
    if (confirmCallback) {
      const confirmed = await confirmCallback(
        `Remove '${args.path}'${args.recursive ? ' recursively' : ''}? This cannot be undone.`,
        `nammy rm ${args.path}${args.recursive ? ' --recursive' : ''}`
      );
      if (!confirmed) {
        return { error: 'Operation cancelled by user.', cancelled: true };
      }
    }
  }

  return await impl(args, workdir);
}
