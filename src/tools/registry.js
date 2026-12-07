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
import { apps as appsTool } from './apps.js';
import { skill as skillTool } from './skill.js';
import { cad as cadTool } from './cad.js';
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
import { ci as ciToolImpl } from './ci.js';
import { doctor as doctorTool } from './doctor.js';
import { init as initTool } from './init.js';
import { policyAdd, policyRemove, policyList, policyCheck } from './policy.js';
import { quotaSet, quotaList, quotaCheck, quotaUse } from './quota.js';
import { tagAdd, tagRemove, tagList } from './tags.js';
import { links as linksToolImpl } from './links.js';
import { wait as waitTool } from './wait.js';
import { watchTool as watchTool2 } from './watch.js';
import { mongodb } from './mongodb.js';
import { cassandra } from './cassandra.js';
import { memcached } from './memcached.js';
import { nats } from './nats.js';
import { etcd } from './etcd.js';
import { consul } from './consul.js';
import { lambda } from './lambda.js';
import { azureFunctions } from './azureFunctions.js';
import { gcf } from './gcf.js';
import { cloudflareWorkers } from './cloudflareWorkers.js';
import { acme } from './acme.js';
import { ecr } from './ecr.js';
import { gcr } from './gcr.js';
import { acr } from './acr.js';
import { airflow } from './airflow.js';
import { bigquery } from './bigquery.js';
import { fastly } from './fastly.js';
import { b2 } from './b2.js';
import { r2 } from './r2.js';
import { chaosMesh } from './chaosMesh.js';
import { huggingFace as huggingface } from './huggingface.js';
import { costMgmt } from './costMgmt.js';

export const TOOL_IMPL = {
  read: readTool,
  write: writeTool,
  edit: editTool,
  bash,
  grep,
  glob,
  apps: appsTool,
  cad: cadTool,
  skill: skillTool,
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
  mongodb,
  cassandra,
  memcached,
  nats,
  etcd,
  consul,
  lambda,
  azureFunctions,
  gcf,
  cloudflareWorkers,
  acme,
  ecr,
  gcr,
  acr,
  airflow,
  bigquery,
  fastly,
  b2,
  r2,
  chaosMesh,
  huggingface,
  costMgmt,
};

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
    description: 'Read a file from the workspace. Handles ANY file type: text (UTF-8/UTF-16) returns as text; binary files (images, executables, archives, databases) return metadata + hex preview. Huge files are paged — use offset to continue reading.',
    parameters: { type: 'object', properties: { path: { type: 'string', description: 'Path to the file (relative to workdir, or absolute)' }, offset: { type: 'number', description: 'Byte offset to start reading from (for paging large files)' } }, required: ['path'] },
  },
  write: {
    name: 'write',
    description: 'Create or overwrite a file in the workspace.',
    parameters: { type: 'object', properties: { path: { type: 'string', description: 'Path to the file to write (relative to workdir)' }, content: { type: 'string', description: 'File content to write' } }, required: ['path', 'content'] },
  },
  edit: {
    name: 'edit',
    description: 'Replace an exact string in a text file. CRLF-tolerant. Replaces the FIRST occurrence unless replaceAll is true.',
    parameters: { type: 'object', properties: { path: { type: 'string', description: 'Path to the file (relative to workdir, or absolute)' }, oldString: { type: 'string', description: 'Exact text to replace' }, newString: { type: 'string', description: 'Replacement text' }, replaceAll: { type: 'boolean', description: 'Replace every occurrence instead of just the first (default false)' } }, required: ['path', 'oldString', 'newString'] },
  },
  bash: {
    name: 'bash',
    description: 'Run a shell command and return stdout/stderr.',
    parameters: { type: 'object', properties: { command: { type: 'string', description: 'Shell command to execute' }, timeout: { type: 'number', description: 'Timeout in milliseconds (default 30000)', default: 30000 }, description: { type: 'string', description: 'Human-readable description of what this command does' } }, required: ['command'] },
  },
  grep: {
    name: 'grep',
    description: 'Regex search across workspace text files (skips binaries, node_modules, .git, build dirs).',
    parameters: { type: 'object', properties: { pattern: { type: 'string', description: 'Regex pattern to search for' }, path: { type: 'string', description: 'Directory or file to search in (relative to workdir)' }, include: { type: 'string', description: 'Only search files matching this glob, e.g. "*.js" or "*.ts,*.tsx"' }, ignoreCase: { type: 'boolean', description: 'Case-insensitive search' } }, required: ['pattern'] },
  },
  glob: {
    name: 'glob',
    description: 'Find files matching a pattern in the workspace.',
    parameters: { type: 'object', properties: { pattern: { type: 'string', description: 'Glob pattern (e.g. **/*.js, src/**/*.ts)' } }, required: ['pattern'] },
  },
  todowrite: {
    name: 'todowrite',
    description: 'Set the todo list state for tracking multi-step tasks.',
    parameters: { type: 'object', properties: { todos: { type: 'array', description: 'List of todo items', items: { type: 'object', properties: { content: { type: 'string', description: 'Task description' }, status: { type: 'string', enum: ['in_progress', 'completed', 'pending'], description: 'Task status' }, priority: { type: 'string', enum: ['high', 'medium', 'low'], description: 'Task priority' }, id: { type: 'number', description: 'Unique identifier for the todo' } }, required: ['content', 'status'] } } }, required: ['todos'] },
  },
  apps: {
    name: 'apps',
    description: 'Discover and launch ANY application installed on the system (Start Menu / .desktop / /Applications), or open files with their default app — connects nammy to the user\'s desktop software.',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['list', 'launch', 'open'], description: 'Action' }, name: { type: 'string', description: 'App name (for launch, matched against installed apps)' }, path: { type: 'string', description: 'App path or file to open' } }, required: ['action'] },
  },
  skill: {
    name: 'skill',
    description: 'Load a packaged workflow (skill) for the current task. Skills live in .nammy/skills/<name>/SKILL.md. Use action "list" to discover, "run" to load full instructions.',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['list', 'run'], description: 'Action' }, name: { type: 'string', description: 'Skill name (for run)' } } },
  },
  cad: {
    name: 'cad',
    description: 'Drive professional CAD/CAE software. SolidWorks — TO CREATE parts/assemblies: write ONE complete Python COM script in a single step — embed all design decisions (dimensions, features, file paths) as constants in the code, import nammy_sw_utils (auto-provisioned boilerplate: connect_sw_reliable(), new_mmgs_part(sw), save_as(doc, path)) and call action=script. Do NOT deliberate design alternatives in reasoning — decide in the script. VBA .bas macros do NOT run via the macro action (RunMacro2 needs compiled .swp/.swb). Also: open, export STEP/STL, mass properties. ANSYS: APDL batch, Workbench journals. Siemens NX: NXOpen journals. Install detection + generic vendor-CLI run.',
    parameters: { type: 'object', properties: { action: { type: 'string', description: 'status | open | export | macro | mass | batch | workbench | journal | run' }, app: { type: 'string', description: 'solidworks | ansys | nx (required except for status/run)' }, file: { type: 'string', description: 'Part/assembly/drawing/input file' }, command: { type: 'string', description: 'Full vendor CLI command (for the run action)' } } },
  },
  fetch: {
    name: 'fetch',
    description: 'Make an HTTP GET/POST request to any URL. Connects to web APIs, websites, and online services.',
    parameters: { type: 'object', properties: { url: { type: 'string', description: 'URL to fetch' }, method: { type: 'string', enum: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD'], description: 'HTTP method (default GET)' }, body: { type: 'string', description: 'Request body (for POST/PUT/PATCH)' }, headers: { type: 'object', description: 'Optional HTTP headers as key-value pairs' } }, required: ['url'] },
  },
  env: {
    name: 'env',
    description: 'Read environment variables. Use to check API keys, paths, and system configuration.',
    parameters: { type: 'object', properties: { name: { type: 'string', description: 'Name of a specific environment variable to read' } }, required: [] },
  },
  process: {
    name: 'process',
    description: 'List or manage system processes. Cross-platform (Windows, macOS, Linux).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['list', 'kill'], description: "Action: 'list' to list processes, 'kill' to terminate one" }, pid: { type: 'number', description: 'Process ID (required for kill action)' }, name: { type: 'string', description: 'Process name filter' } }, required: [] },
  },
  git: {
    name: 'git',
    description: 'Run git commands in the workspace (status, diff, log, branch, commit, push, pull, add, checkout).',
    parameters: { type: 'object', properties: { command: { type: 'string', description: 'Git subcommand (status, diff, log, branch, commit, push, pull, add, checkout)' }, args: { type: 'string', description: 'Additional arguments for the git command' } }, required: ['command'] },
  },
  mkdir: {
    name: 'mkdir',
    description: 'Create a directory in the workspace.',
    parameters: { type: 'object', properties: { path: { type: 'string', description: 'Directory path to create (relative to workdir)' }, recursive: { type: 'boolean', description: 'Create parent directories as needed (default true)', default: true } }, required: ['path'] },
  },
  cp: {
    name: 'cp',
    description: 'Copy a file or directory in the workspace.',
    parameters: { type: 'object', properties: { source: { type: 'string', description: 'Source path (relative to workdir)' }, destination: { type: 'string', description: 'Destination path (relative to workdir)' }, recursive: { type: 'boolean', description: 'Copy directories recursively (default true)', default: true } }, required: ['source', 'destination'] },
  },
  mv: {
    name: 'mv',
    description: 'Move or rename a file or directory in the workspace.',
    parameters: { type: 'object', properties: { source: { type: 'string', description: 'Source path (relative to workdir)' }, destination: { type: 'string', description: 'Destination path (relative to workdir)' } }, required: ['source', 'destination'] },
  },
  rm: {
    name: 'rm',
    description: 'Remove a file or directory. Requires confirmation for destructive operations.',
    parameters: { type: 'object', properties: { path: { type: 'string', description: 'Path to remove (relative to workdir)' }, recursive: { type: 'boolean', description: 'Remove directories recursively (default false)', default: false }, force: { type: 'boolean', description: 'Force removal without confirmation (default false)', default: false } }, required: ['path'] },
  },
  chmod: {
    name: 'chmod',
    description: 'Change file permissions (Unix-like systems only).',
    parameters: { type: 'object', properties: { mode: { type: 'string', description: 'Permission mode (e.g. 755, 644, +x)' }, path: { type: 'string', description: 'Path to the file (relative to workdir)' }, recursive: { type: 'boolean', description: 'Apply recursively (default false)', default: false } }, required: ['mode', 'path'] },
  },
  ls: {
    name: 'ls',
    description: 'List files and directories in the workspace.',
    parameters: { type: 'object', properties: { path: { type: 'string', description: 'Directory path to list (relative to workdir, default .)' }, recursive: { type: 'boolean', description: 'List recursively (default false)', default: false }, all: { type: 'boolean', description: 'Show hidden files (default false)', default: false } }, required: [] },
  },
  stat: {
    name: 'stat',
    description: 'Get file or directory metadata (size, permissions, timestamps).',
    parameters: { type: 'object', properties: { path: { type: 'string', description: 'Path to the file or directory (relative to workdir)' } }, required: ['path'] },
  },
  websearch: {
    name: 'websearch',
    description: 'Search the web for information. Returns search results with titles, URLs, and snippets.',
    parameters: { type: 'object', properties: { query: { type: 'string', description: 'Search query' }, limit: { type: 'number', description: 'Maximum number of results (default 5)', default: 5 } }, required: ['query'] },
  },
  filewatch: {
    name: 'filewatch',
    description: 'Watch a file or directory for changes and report it.',
    parameters: { type: 'object', properties: { path: { type: 'string', description: 'Path to watch (relative to workdir)' }, action: { type: 'string', enum: ['start', 'stop', 'status'], description: "Action: 'start' to begin watching, 'stop' to stop, 'status' to check" } }, required: ['path', 'action'] },
  },
  pkg: {
    name: 'pkg',
    description: 'Package management across npm, pip, cargo, go, apt, brew, winget.',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['install', 'uninstall', 'list', 'outdated', 'update', 'remove'], description: 'Package action' }, target: { type: 'string', description: 'Package name to install/uninstall/update' }, manager: { type: 'string', enum: ['npm', 'pip', 'cargo', 'go', 'apt', 'brew', 'winget'], description: 'Package manager (auto-detected if not specified)' } }, required: ['action'] },
  },
  docker: {
    name: 'docker',
    description: 'Manage Docker containers and images (ps, images, build, run, stop, rm, pull, push, logs, exec).',
    parameters: { type: 'object', properties: { action: { type: 'string', description: 'Docker action (ps, images, build, run, stop, rm, pull, push, logs, exec, version, info)' }, target: { type: 'string', description: 'Container name, image name, or Dockerfile path' }, args: { type: 'string', description: 'Additional arguments for the docker command' } }, required: ['action'] },
  },
  db: {
    name: 'db',
    description: 'Database query and management. Supports SQLite, PostgreSQL, MySQL.',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['query', 'list', 'connect', 'disconnect'], description: 'Database action' }, query: { type: 'string', description: 'SQL query to execute' }, connect: { type: 'string', description: 'Connection string (e.g. sqlite:///path.db, postgresql://user:pass@host:5432/db)' } }, required: ['action'] },
  },
  ssh: {
    name: 'ssh',
    description: 'Connect to and execute commands on remote servers via SSH.',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['connect', 'exec', 'list', 'disconnect'], description: 'SSH action' }, host: { type: 'string', description: 'Remote host address' }, user: { type: 'string', description: 'SSH username (default root)' }, port: { type: 'number', description: 'SSH port (default 22)' }, command: { type: 'string', description: 'Command to execute on remote host' }, keyFile: { type: 'string', description: 'Path to SSH private key file' } }, required: ['action'] },
  },
  github: {
    name: 'github',
    description: 'Interact with GitHub via REST API (repos, issues, prs, create-issue, create-pr). Requires GITHUB_TOKEN env var.',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['repos', 'issues', 'prs', 'create-issue', 'create-pr'], description: 'GitHub action' }, owner: { type: 'string', description: 'Repository owner (user or org)' }, repo: { type: 'string', description: 'Repository name' }, title: { type: 'string', description: 'Issue or PR title' }, body: { type: 'string', description: 'Issue or PR body' }, state: { type: 'string', enum: ['open', 'closed', 'all'], description: 'Issue/PR state filter (default open)' }, limit: { type: 'number', description: 'Maximum results (default 10)', default: 10 } }, required: ['action'] },
  },
  lint: {
    name: 'lint',
    description: 'Run linters on files or directories (eslint, tsc, pylint, go vet, cargo clippy).',
    parameters: { type: 'object', properties: { target: { type: 'string', description: 'File or directory to lint (default .)' }, fix: { type: 'boolean', description: 'Auto-fix issues where supported (default false)', default: false } }, required: [] },
  },
  test: {
    name: 'test',
    description: 'Run test suites (jest, pytest, cargo test, go test).',
    parameters: { type: 'object', properties: { target: { type: 'string', description: 'Directory or file to test (default .)' }, watch: { type: 'boolean', description: 'Watch mode (default false)', default: false } }, required: [] },
  },
  build: {
    name: 'build',
    description: 'Build projects (npm run build, cargo build, go build, make, mvn, gradle).',
    parameters: { type: 'object', properties: { target: { type: 'string', description: 'Directory to build (default .)' }, prod: { type: 'boolean', description: 'Production build (default false)', default: false } }, required: [] },
  },
  deploy: {
    name: 'deploy',
    description: 'Deploy projects (vercel, netlify, heroku, firebase, aws, docker, gh-pages).',
    parameters: { type: 'object', properties: { target: { type: 'string', enum: ['vercel', 'netlify', 'heroku', 'firebase', 'aws', 'docker', 'gh-pages'], description: 'Deploy target' }, args: { type: 'string', description: 'Additional deploy arguments' } }, required: ['target'] },
  },
  monitor: {
    name: 'monitor',
    description: 'Monitor system, HTTP endpoints, ports, and Docker containers.',
    parameters: { type: 'object', properties: { target: { type: 'string', enum: ['system', 'http', 'port', 'docker'], description: 'Monitor target (default system)' }, url: { type: 'string', description: 'URL to monitor (for http target)' }, port: { type: 'number', description: 'Port to monitor (for port target)' }, interval: { type: 'number', description: 'Check interval in seconds (default 5)', default: 5 }, count: { type: 'number', description: 'Number of checks (default 1)', default: 1 } }, required: [] },
  },
  dotenv: {
    name: 'dotenv',
    description: 'Read, write, and manage .env files for environment configuration.',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['read', 'write', 'set'], description: 'Dotenv action' }, file: { type: 'string', description: 'Env file path (default .env)' }, key: { type: 'string', description: 'Environment variable key (for set action)' }, value: { type: 'string', description: 'Environment variable value (for set action)' }, variables: { type: 'object', description: 'Key-value pairs (for write action)' } }, required: ['action'] },
  },
  secret: {
    name: 'secret',
    description: 'Store and retrieve encrypted secrets (requires NAMMY_SECRET_KEY env var).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['set', 'get', 'list', 'remove'], description: 'Secret action' }, key: { type: 'string', description: 'Secret key name' }, value: { type: 'string', description: 'Secret value (for set action)' } }, required: ['action'] },
  },
  scaffold: {
    name: 'scaffold',
    description: 'Scaffold new projects from templates (node, python, rust, go, static-web, express, react).',
    parameters: { type: 'object', properties: { template: { type: 'string', description: 'Project template name' }, projectName: { type: 'string', description: 'Name of the project directory' } }, required: ['template', 'projectName'] },
  },
  webhook: {
    name: 'webhook',
    description: 'Send and manage webhooks to connect with external services.',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['add', 'remove', 'list', 'send'], description: 'Webhook action' }, name: { type: 'string', description: 'Webhook name' }, url: { type: 'string', description: 'Webhook URL' }, events: { type: 'array', items: { type: 'string' }, description: 'Events to listen for' }, secret: { type: 'string', description: 'Webhook secret for signing' }, payload: { type: 'string', description: 'JSON payload to send (for send action)' } }, required: ['action'] },
  },
  task: {
    name: 'task',
    description: 'Schedule and manage recurring tasks (cron-like).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['add', 'remove', 'list', 'enable', 'disable', 'run'], description: 'Task action' }, name: { type: 'string', description: 'Task name' }, cron: { type: 'string', description: 'Cron schedule (e.g. "0 9 * * *")' }, command: { type: 'string', description: 'Command to execute' }, id: { type: 'string', description: 'Task ID (for remove/enable/disable/run)' }, enabled: { type: 'boolean', description: 'Enable or disable (for enable/disable)' } }, required: ['action'] },
  },
  health: {
    name: 'health',
    description: 'Check system and service health.',
    parameters: { type: 'object', properties: {}, required: [] },
  },
  curl: {
    name: 'curl',
    description: 'Make HTTP requests to any URL with full control (like curl command).',
    parameters: { type: 'object', properties: { url: { type: 'string', description: 'URL to request' }, method: { type: 'string', enum: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD'], description: 'HTTP method' }, headers: { type: 'object', description: 'HTTP headers as key-value pairs' }, body: { type: 'string', description: 'Request body' }, data: { type: 'string', description: 'Request data (alias for body)' }, follow: { type: 'boolean', description: 'Follow redirects (default true)', default: true }, maxRedirects: { type: 'number', description: 'Maximum redirects (default 10)', default: 10 } }, required: ['url'] },
  },
  logs: {
    name: 'logs',
    description: 'View logs from nammy-cli, Docker containers, or system.',
    parameters: { type: 'object', properties: { source: { type: 'string', enum: ['nammy', 'docker'], description: 'Log source' }, follow: { type: 'boolean', description: 'Follow logs in real-time' }, lines: { type: 'number', description: 'Number of lines to show (default 50)', default: 50 }, container: { type: 'string', description: 'Docker container name' } }, required: [] },
  },
  ci: {
    name: 'ci',
    description: 'Continuous integration management (GitHub Actions, local CI).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['status', 'run', 'list'], description: 'CI action' }, workflow: { type: 'string', description: 'Workflow name to run' } }, required: [] },
  },
  doctor: {
    name: 'doctor',
    description: 'Run health diagnostics for nammy-cli setup (Node, npm, config, API keys, MCP).',
    parameters: { type: 'object', properties: {}, required: [] },
  },
  init: {
    name: 'init',
    description: 'Initialize a new nammy-cli project with NAMMY.md, .env, .nammyrc.',
    parameters: { type: 'object', properties: { type: { type: 'string', enum: ['app', 'library', 'api', 'cli'], description: 'Project type' }, force: { type: 'boolean', description: 'Overwrite existing files' } }, required: [] },
  },
  links: {
    name: 'links',
    description: 'Manage symbolic links and project links.',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['list', 'add', 'remove'], description: 'Links action' }, name: { type: 'string', description: 'Link name' }, target: { type: 'string', description: 'Link target path' } }, required: ['action'] },
  },
  policy: {
    name: 'policy',
    description: 'Manage security and access policies.',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['add', 'remove', 'list', 'check'], description: 'Policy action' }, name: { type: 'string', description: 'Policy name' }, rule: { type: 'string', description: 'Policy rule' }, value: { type: 'string', description: 'Policy value' }, resource: { type: 'string', description: 'Resource to check' } }, required: ['action'] },
  },
  quota: {
    name: 'quota',
    description: 'Manage usage quotas and limits.',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['set', 'list', 'check', 'use'], description: 'Quota action' }, resource: { type: 'string', description: 'Resource name' }, limit: { type: 'number', description: 'Usage limit' }, period: { type: 'string', description: 'Time period (default day)', default: 'day' }, amount: { type: 'number', description: 'Amount to use/check' } }, required: ['action'] },
  },
  tag: {
    name: 'tag',
    description: 'Manage tags/labels for resources.',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['add', 'remove', 'list'], description: 'Tag action' }, resource: { type: 'string', description: 'Resource name' }, tags: { type: 'array', items: { type: 'string' }, description: 'Tags to add/remove' } }, required: ['action'] },
  },
  wait: {
    name: 'wait',
    description: 'Wait for a file, port, time, or condition.',
    parameters: { type: 'object', properties: { for: { type: 'string', enum: ['file', 'port', 'time'], description: 'What to wait for' }, path: { type: 'string', description: 'File path to wait for' }, port: { type: 'number', description: 'Port to wait for' }, seconds: { type: 'number', description: 'Seconds to wait' }, timeout: { type: 'number', description: 'Timeout in seconds (default 60)', default: 60 } }, required: [] },
  },
  watch: {
    name: 'watch',
    description: 'Watch files, URLs, or processes for changes.',
    parameters: { type: 'object', properties: { target: { type: 'string', enum: ['file', 'url'], description: 'Watch target' }, path: { type: 'string', description: 'File path to watch' }, url: { type: 'string', description: 'URL to watch' }, command: { type: 'string', description: 'Command to run on change' }, action: { type: 'string', enum: ['start', 'stop', 'status'], description: 'Watch action' } }, required: ['action'] },
  },
  mongodb: {
    name: 'mongodb',
    description: 'MongoDB database operations (read, write, edit, delete, list collections, list databases).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['find', 'insert', 'edit', 'update', 'delete', 'collections', 'databases'], description: 'MongoDB action' }, connectionString: { type: 'string', description: 'MongoDB connection string' }, database: { type: 'string', description: 'Database name' }, collection: { type: 'string', description: 'Collection name' }, query: { type: 'string', description: 'Query filter as JSON string' }, document: { type: 'string', description: 'Document to insert as JSON string' }, filter: { type: 'string', description: 'Filter as JSON string' }, update: { type: 'string', description: 'Update as JSON string' }, id: { type: 'string', description: 'Document ID' } }, required: ['action'] },
  },
  cassandra: {
    name: 'cassandra',
    description: 'Cassandra database operations (query, keyspaces, tables).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['query', 'keyspaces', 'tables'], description: 'Cassandra action' }, connectionString: { type: 'string', description: 'Cassandra connection string' }, keyspace: { type: 'string', description: 'Keyspace name' }, query: { type: 'string', description: 'CQL query' }, params: { type: 'array', description: 'Query parameters as array' }, localDataCenter: { type: 'string', description: 'Local data center name', default: 'datacenter1' } }, required: ['action'] },
  },
  memcached: {
    name: 'memcached',
    description: 'Memcached cache operations (get, set, delete, touch, stats, flush).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['get', 'set', 'delete', 'touch', 'stats', 'flush'], description: 'Memcached action' }, servers: { type: 'array', items: { type: 'string' }, description: 'Memcached server addresses', default: ['localhost:11211'] }, key: { type: 'string', description: 'Cache key' }, value: { type: 'string', description: 'Cache value' }, ttl: { type: 'number', description: 'TTL in seconds' } }, required: ['action'] },
  },
  nats: {
    name: 'nats',
    description: 'NATS messaging operations (publish, subscribe, queue-subscribe, request, jetstream-publish).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['publish', 'subscribe', 'queue-subscribe', 'request', 'jetstream-publish'], description: 'NATS action' }, servers: { type: 'array', items: { type: 'string' }, description: 'NATS server addresses', default: ['nats://localhost:4222'] }, subject: { type: 'string', description: 'NATS subject' }, message: { type: 'string', description: 'Message to publish' }, queue: { type: 'string', description: 'Queue group name' } }, required: ['action'] },
  },
  etcd: {
    name: 'etcd',
    description: 'etcd distributed key-value store operations (get, put, delete, watch, prefix-get, lease-grant, lease-revoke).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['get', 'put', 'delete', 'watch', 'prefix-get', 'lease-grant', 'lease-revoke'], description: 'etcd action' }, endpoints: { type: 'array', items: { type: 'string' }, description: 'etcd endpoint addresses', default: ['http://localhost:2379'] }, key: { type: 'string', description: 'Key' }, value: { type: 'string', description: 'Value' }, prefix: { type: 'string', description: 'Key prefix' }, ttl: { type: 'number', description: 'Lease TTL in seconds' }, leaseId: { type: 'string', description: 'Lease ID' } }, required: ['action'] },
  },
  consul: {
    name: 'consul',
    description: 'Consul service discovery and configuration operations (services, service, register, deregister, nodes, datacenters, kv-get, kv-put, kv-delete, health-checks, agent-self).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['services', 'service', 'register', 'deregister', 'nodes', 'datacenters', 'kv-get', 'kv-put', 'kv-delete', 'health-checks', 'agent-self'], description: 'Consul action' }, host: { type: 'string', description: 'Consul host:port', default: 'localhost:8500' }, token: { type: 'string', description: 'Consul ACL token' }, name: { type: 'string', description: 'Service name' }, address: { type: 'string', description: 'Service address' }, port: { type: 'number', description: 'Service port' }, tags: { type: 'array', items: { type: 'string' }, description: 'Service tags' }, check: { type: 'object', description: 'Health check configuration' }, id: { type: 'string', description: 'Service ID' }, key: { type: 'string', description: 'KV key' }, value: { type: 'string', description: 'KV value' } }, required: ['action'] },
  },
  lambda: {
    name: 'lambda',
    description: 'AWS Lambda function operations (list-functions, get-function, invoke, create-function, update-function-code, delete-function, list-layers, list-event-source-mappings).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['list-functions', 'get-function', 'invoke', 'create-function', 'update-function-code', 'delete-function', 'list-layers', 'list-event-source-mappings'], description: 'Lambda action' }, functionName: { type: 'string', description: 'Lambda function name' }, payload: { type: 'string', description: 'Invocation payload as JSON string' }, qualifier: { type: 'string', description: 'Function qualifier (alias or version)' }, role: { type: 'string', description: 'Execution role ARN' }, handler: { type: 'string', description: 'Function handler' }, runtime: { type: 'string', description: 'Function runtime (e.g. nodejs18.x, python3.9)' }, s3Bucket: { type: 'string', description: 'S3 bucket for code' }, s3Key: { type: 'string', description: 'S3 key for code' }, s3ObjectVersion: { type: 'string', description: 'S3 object version' }, description: { type: 'string', description: 'Function description' }, timeout: { type: 'number', description: 'Function timeout in seconds' }, memorySize: { type: 'number', description: 'Function memory size in MB' }, region: { type: 'string', description: 'AWS region', default: 'us-east-1' }, invocationType: { type: 'string', description: 'Invocation type (RequestResponse, Event, DryRun)', default: 'RequestResponse' } }, required: ['action'] },
  },
  azureFunctions: {
    name: 'azureFunctions',
    description: 'Azure Functions operations (list, list-functions, create, delete, start, stop, restart, logs, keys).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['list', 'list-functions', 'create', 'delete', 'start', 'stop', 'restart', 'logs', 'keys'], description: 'Azure Functions action' }, functionApp: { type: 'string', description: 'Function app name' }, resourceGroup: { type: 'string', description: 'Resource group name' }, storageAccount: { type: 'string', description: 'Storage account name' }, location: { type: 'string', description: 'Azure region' }, runtime: { type: 'string', description: 'Functions runtime (node, python, etc.)', default: 'node' }, version: { type: 'string', description: 'Functions version', default: '4' } }, required: ['action'] },
  },
  gcf: {
    name: 'gcf',
    description: 'Google Cloud Functions operations (list-functions, get-function, create-function, delete-function, invoke, list-locations, generate-upload-url).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['list-functions', 'get-function', 'create-function', 'delete-function', 'invoke', 'list-locations', 'generate-upload-url'], description: 'GCF action' }, project: { type: 'string', description: 'GCP project ID' }, functionName: { type: 'string', description: 'Function name' }, region: { type: 'string', description: 'GCP region', default: 'us-central1' }, entryPoint: { type: 'string', description: 'Function entry point' }, runtime: { type: 'string', description: 'Function runtime' }, sourceArchiveUrl: { type: 'string', description: 'Source archive URL' }, displayName: { type: 'string', description: 'Function display name' }, description: { type: 'string', description: 'Function description' }, eventTrigger: { type: 'object', description: 'Event trigger configuration' }, serviceConfig: { type: 'object', description: 'Service config' }, payload: { type: 'string', description: 'Invocation payload' } }, required: ['action'] },
  },
  cloudflareWorkers: {
    name: 'cloudflareWorkers',
    description: 'Cloudflare Workers operations (list, get, create, delete, deploy, logs, bindings, update-binding, routes, deploy-route).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['list', 'get', 'create', 'delete', 'deploy', 'logs', 'bindings', 'update-binding', 'routes', 'deploy-route'], description: 'Cloudflare Workers action' }, accountId: { type: 'string', description: 'Cloudflare account ID' }, scriptName: { type: 'string', description: 'Worker script name' }, script: { type: 'string', description: 'Worker script content' }, apiToken: { type: 'string', description: 'Cloudflare API token' } }, required: ['action'] },
  },
  acme: {
    name: 'acme',
    description: 'ACME / Let\'s Encrypt certificate management (directory, register, new-order, challenges, challenge-response, finalize-order, download-certificate, revoke-certificate).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['directory', 'register', 'new-order', 'challenges', 'challenge-response', 'finalize-order', 'download-certificate', 'revoke-certificate'], description: 'ACME action' }, directory: { type: 'string', description: 'ACME directory URL', default: 'https://acme-v02.api.letsencrypt.org/directory' }, email: { type: 'string', description: 'Account email' }, domain: { type: 'string', description: 'Domain name' }, challengeType: { type: 'string', description: 'Challenge type', default: 'http-01' }, termsOfServiceAgreed: { type: 'boolean', description: 'Agree to terms of service', default: true }, orderUrl: { type: 'string', description: 'Order URL' }, challengeUrl: { type: 'string', description: 'Challenge URL' }, token: { type: 'string', description: 'Challenge token' }, keyAuthorization: { type: 'string', description: 'Key authorization' }, csr: { type: 'string', description: 'Certificate signing request' }, certificateUrl: { type: 'string', description: 'Certificate URL' }, certificate: { type: 'string', description: 'Certificate to revoke' } }, required: ['action'] },
  },
  ecr: {
    name: 'ecr',
    description: 'AWS ECR container registry operations (list-repositories, list-images, describe-images, batch-delete-image, get-authorization-token, create-repository, delete-repository, set-repository-policy, delete-repository-policy, start-image-scan, describe-image-scan-findings).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['list-repositories', 'list-images', 'describe-images', 'batch-delete-image', 'get-authorization-token', 'create-repository', 'delete-repository', 'set-repository-policy', 'delete-repository-policy', 'start-image-scan', 'describe-image-scan-findings'], description: 'ECR action' }, repository: { type: 'string', description: 'ECR repository name' }, region: { type: 'string', description: 'AWS region', default: 'us-east-1' }, imageIds: { type: 'string', description: 'Image IDs as JSON string' }, imageId: { type: 'string', description: 'Image ID' }, policyText: { type: 'string', description: 'Repository policy text' } }, required: ['action'] },
  },
  gcr: {
    name: 'gcr',
    description: 'GCP Artifact Registry operations (list-images, list-repositories, create-repository, delete-repository, get-iam-policy, set-iam-policy, add-tag, delete-tag, list-tags, delete-tag-by-digest).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['list-images', 'list-repositories', 'create-repository', 'delete-repository', 'get-iam-policy', 'set-iam-policy', 'add-tag', 'delete-tag', 'list-tags', 'delete-tag-by-digest'], description: 'GCR action' }, project: { type: 'string', description: 'GCP project ID' }, repository: { type: 'string', description: 'Repository name' }, region: { type: 'string', description: 'GCP region', default: 'us-central1' }, image: { type: 'string', description: 'Image name' }, tag: { type: 'string', description: 'Image tag' }, policyFile: { type: 'string', description: 'IAM policy file path' } }, required: ['action'] },
  },
  acr: {
    name: 'acr',
    description: 'Azure Container Registry operations (list-registries, list-repositories, list-tags, show-manifests, delete-repository, delete-manifest, login, check-health, show-metadata, update-repository).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['list-registries', 'list-repositories', 'list-tags', 'show-manifests', 'delete-repository', 'delete-manifest', 'login', 'check-health', 'show-metadata', 'update-repository'], description: 'ACR action' }, registry: { type: 'string', description: 'ACR registry name' }, repository: { type: 'string', description: 'Repository name' }, resourceGroup: { type: 'string', description: 'Resource group name' }, digest: { type: 'string', description: 'Manifest digest' } }, required: ['action'] },
  },
  airflow: {
    name: 'airflow',
    description: 'Apache Airflow operations (dags, dag, dag-runs, trigger-dag, delete-dag, pause-dag, unpause-dag, task-instances, task-instance, clear-task-instances, import-error, delete-import-error, config, version).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['dags', 'dag', 'dag-runs', 'trigger-dag', 'delete-dag', 'pause-dag', 'unpause-dag', 'task-instances', 'task-instance', 'clear-task-instances', 'import-error', 'delete-import-error', 'config', 'version'], description: 'Airflow action' }, host: { type: 'string', description: 'Airflow host URL', default: 'http://localhost:8080' }, username: { type: 'string', description: 'Airflow username' }, password: { type: 'string', description: 'Airflow password' }, dag_id: { type: 'string', description: 'DAG ID' }, execution_date: { type: 'string', description: 'Execution date' }, task_id: { type: 'string', description: 'Task ID' }, conf: { type: 'string', description: 'Configuration as JSON string' }, dry_run: { type: 'boolean', description: 'Dry run mode', default: false }, task_ids: { type: 'array', items: { type: 'string' }, description: 'Task IDs' }, limit: { type: 'number', description: 'Result limit', default: 25 } }, required: ['action'] },
  },
  bigquery: {
    name: 'bigquery',
    description: 'Google BigQuery operations (datasets, dataset, create-dataset, delete-dataset, tables, table, query, query-job, job, job-results, cancel-job, jobs, routines, jobs-list-all).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['datasets', 'dataset', 'create-dataset', 'delete-dataset', 'tables', 'table', 'query', 'query-job', 'job', 'job-results', 'cancel-job', 'jobs', 'routines', 'jobs-list-all'], description: 'BigQuery action' }, project: { type: 'string', description: 'GCP project ID' }, dataset: { type: 'string', description: 'Dataset ID' }, tableId: { type: 'string', description: 'Table ID' }, query: { type: 'string', description: 'SQL query' }, useLegacySql: { type: 'boolean', description: 'Use legacy SQL', default: false }, maxResults: { type: 'number', description: 'Max results', default: 1000 }, timeoutMs: { type: 'number', description: 'Timeout in ms', default: 10000 }, dryRun: { type: 'boolean', description: 'Dry run', default: false }, location: { type: 'string', description: 'Dataset location' }, jobId: { type: 'string', description: 'Job ID' }, destinationTable: { type: 'string', description: 'Destination table' }, datasetId: { type: 'string', description: 'Dataset ID' }, writeDisposition: { type: 'string', description: 'Write disposition', default: 'WRITE_TRUNCATE' }, createDisposition: { type: 'string', description: 'Create disposition', default: 'CREATE_IF_NEEDED' }, priority: { type: 'string', description: 'Job priority', default: 'INTERACTIVE' }, projection: { type: 'string', description: 'Projection type', default: 'full' } }, required: ['action'] },
  },
  fastly: {
    name: 'fastly',
    description: 'Fastly CDN operations (services, service, versions, activate-version, deactivate-version, clone-version, validate-version, backends, create-backend, update-backend, delete-backend, domains, create-domain, delete-domain, purge-all, purge-url, stats).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['services', 'service', 'versions', 'activate-version', 'deactivate-version', 'clone-version', 'validate-version', 'backends', 'create-backend', 'update-backend', 'delete-backend', 'domains', 'create-domain', 'delete-domain', 'purge-all', 'purge-url', 'stats'], description: 'Fastly action' }, serviceId: { type: 'string', description: 'Fastly service ID' }, version: { type: 'number', description: 'Service version number' }, name: { type: 'string', description: 'Name (service, backend, or domain)' }, address: { type: 'string', description: 'Backend address' }, port: { type: 'number', description: 'Backend port' }, ssl: { type: 'boolean', description: 'Use SSL' }, condition: { type: 'string', description: 'Condition' }, connect_timeout: { type: 'number', description: 'Connect timeout in ms' }, first_byte_timeout: { type: 'number', description: 'First byte timeout in ms' }, between_bytes_timeout: { type: 'number', description: 'Between bytes timeout in ms' }, comment: { type: 'string', description: 'Comment' }, url: { type: 'string', description: 'URL to purge' }, start: { type: 'string', description: 'Start date/time' }, end: { type: 'string', description: 'End date/time' }, by: { type: 'string', description: 'Group by (minute, hour, day)', default: 'minute' }, region: { type: 'string', description: 'Region (all or specific)', default: 'all' }, format: { type: 'string', description: 'Output format (json or csv)', default: 'json' }, apiKey: { type: 'string', description: 'Fastly API key' } }, required: ['action'] },
  },
  b2: {
    name: 'b2',
    description: 'Backblaze B2 operations (authorize, list-buckets, create-bucket, delete-bucket, list-files, upload-file, delete-file, hide-file, download-file, get-file-info, start-large-file, list-unfinished-large-files, cancel-large-file).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['authorize', 'list-buckets', 'create-bucket', 'delete-bucket', 'list-files', 'upload-file', 'delete-file', 'hide-file', 'download-file', 'get-file-info', 'start-large-file', 'list-unfinished-large-files', 'cancel-large-file'], description: 'B2 action' }, accountId: { type: 'string', description: 'B2 account ID' }, applicationKey: { type: 'string', description: 'B2 application key' }, bucketName: { type: 'string', description: 'Bucket name' }, bucketId: { type: 'string', description: 'Bucket ID' }, fileName: { type: 'string', description: 'File name' }, fileId: { type: 'string', description: 'File ID' }, data: { type: 'string', description: 'File data' }, contentType: { type: 'string', description: 'Content type' }, startFileName: { type: 'string', description: 'Start file name for listing' }, maxFileCount: { type: 'number', description: 'Max files to list', default: 100 }, delimiter: { type: 'string', description: 'Delimiter for listing' }, author: { type: 'string', description: 'File author' } }, required: ['action'] },
  },
  r2: {
    name: 'r2',
    description: 'Cloudflare R2 operations (buckets, bucket, create-bucket, delete-bucket, objects, get-object, put-object, delete-object, delete-multiple-objects, r2-auth, r2-object-metadata).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['buckets', 'bucket', 'create-bucket', 'delete-bucket', 'objects', 'get-object', 'put-object', 'delete-object', 'delete-multiple-objects', 'r2-auth', 'r2-object-metadata'], description: 'R2 action' }, accountId: { type: 'string', description: 'Cloudflare account ID' }, apiKey: { type: 'string', description: 'Cloudflare API token' }, bucketName: { type: 'string', description: 'Bucket name' }, key: { type: 'string', description: 'Object key' }, prefix: { type: 'string', description: 'Object key prefix' }, start_after: { type: 'string', description: 'Start after key' }, limit: { type: 'number', description: 'Max objects', default: 1000 }, body: { type: 'string', description: 'Object body' }, contentType: { type: 'string', description: 'Content type' } }, required: ['action'] },
  },
  chaosMesh: {
    name: 'chaosMesh',
    description: 'Chaos Mesh chaos engineering operations (list, create, delete, pod-chaos, create-pod-chaos, network-chaos, create-network-chaos, stress-chaos, create-stress-chaos, io-chaos, create-io-chaos, time-chaos, create-time-chaos, kernel-chaos, create-kernel-chaos, dns-chaos, create-dns-chaos, jvm-chaos, create-jvm-chaos).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['list', 'create', 'delete', 'pod-chaos', 'create-pod-chaos', 'network-chaos', 'create-network-chaos', 'stress-chaos', 'create-stress-chaos', 'io-chaos', 'create-io-chaos', 'time-chaos', 'create-time-chaos', 'kernel-chaos', 'create-kernel-chaos', 'dns-chaos', 'create-dns-chaos', 'jvm-chaos', 'create-jvm-chaos'], description: 'Chaos Mesh action' }, namespace: { type: 'string', description: 'Kubernetes namespace', default: 'chaos-mesh' }, resource: { type: 'string', description: 'Resource type' }, name: { type: 'string', description: 'Resource name' }, file: { type: 'string', description: 'Manifest file path' }, podSelector: { type: 'object', description: 'Pod selector labels' }, mode: { type: 'string', description: 'Chaos mode' }, value: { type: 'string', description: 'Chaos value' }, action: { type: 'string', description: 'Chaos action' }, direction: { type: 'string', description: 'Network direction' }, target: { type: 'string', description: 'Network target' }, path: { type: 'string', description: 'IO path' }, offset: { type: 'string', description: 'Time offset' }, domain: { type: 'string', description: 'DNS domain' }, stressors: { type: 'string', description: 'Stressors' } }, required: ['action'] },
  },
  huggingface: {
    name: 'huggingface',
    description: 'HuggingFace operations (models, model, model-files, download-model, upload-file, delete-file, discussions, discussion, create-discussion, pull-requests, create-pull-request, models-by-tag, search-models, spaces, space, create-space, space-files, create-space, snapshot-list, delete-snapshot).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['models', 'model', 'model-files', 'download-model', 'upload-file', 'delete-file', 'discussions', 'discussion', 'create-discussion', 'pull-requests', 'create-pull-request', 'models-by-tag', 'search-models', 'spaces', 'space', 'create-space', 'space-files', 'create-space', 'snapshot-list', 'delete-snapshot'], description: 'HuggingFace action' }, modelId: { type: 'string', description: 'Model ID' }, spaceId: { type: 'string', description: 'Space ID' }, filename: { type: 'string', description: 'Filename' }, data: { type: 'string', description: 'Data to upload' }, apiKey: { type: 'string', description: 'HF API key' }, title: { type: 'string', description: 'Discussion/PR title' }, content: { type: 'string', description: 'Content' }, discussionId: { type: 'string', description: 'Discussion ID' }, tag: { type: 'string', description: 'Model tag' }, query: { type: 'string', description: 'Search query' }, name: { type: 'string', description: 'Name' }, sdk: { type: 'string', description: 'SDK type' }, app_file: { type: 'string', description: 'App file path' }, private: { type: 'boolean', description: 'Is private', default: false }, description: { type: 'string', description: 'Description' }, headRef: { type: 'string', description: 'Head ref' }, baseRef: { type: 'string', description: 'Base ref' } }, required: ['action'] },
  },
  costMgmt: {
    name: 'costMgmt',
    description: 'Cloud cost management operations (AWS, Azure, GCP cost analysis, budgets, forecasts).',
    parameters: { type: 'object', properties: { action: { type: 'string', enum: ['list', 'forecast', 'tags', 'dimension-values', 'usage', 'savings-plans', 'reservations', 'recommendations', 'budget', 'create-budget', 'export', 'projects', 'warehouses'], description: 'Cost management action' }, provider: { type: 'string', enum: ['aws', 'azure', 'gcp'], description: 'Cloud provider', default: 'aws' }, start: { type: 'string', description: 'Start date' }, end: { type: 'string', description: 'End date' }, granularity: { type: 'string', description: 'Granularity' }, dimension: { type: 'string', description: 'Dimension' }, service: { type: 'string', description: 'Service name' }, scope: { type: 'string', description: 'Scope' }, billingAccount: { type: 'string', description: 'Billing account ID' }, name: { type: 'string', description: 'Budget name' }, amount: { type: 'string', description: 'Budget amount' }, timePeriod: { type: 'string', description: 'Time period' }, timeframe: { type: 'string', description: 'Timeframe' }, term: { type: 'string', description: 'Reservation term' } }, required: ['action'] },
  },
};

export function getCompactToolDefinitions() {
  // Latency-optimized: keep OpenAI function-calling format, but cap each
  // description at its first sentence (≤60 chars). Saves ~45% of prompt
  // tokens on every provider call — measurably faster first token.
  const trim = (d) => {
    if (!d) return '';
    const first = d.split(/(?<=[.!?])\s/)[0].split('\n')[0].trim();
    return first.length > 60 ? first.slice(0, 57) + '…' : first;
  };
  return Object.values(TOOL_DEFINITIONS).map(def => ({
    type: 'function',
    function: {
      name: def.name,
      description: trim(def.description),
      parameters: def.parameters,
    },
  }));
}

export function getToolDefinitions() {
  // Format tool definitions in OpenAI function-calling format:
  // { type: "function", function: { name, description, parameters } }
  // This is what NVIDIA NIM, OpenAI, Groq, OpenRouter, etc. all expect.
  return Object.values(TOOL_DEFINITIONS).map(def => ({
    type: 'function',
    function: {
      name: def.name,
      description: def.description,
      parameters: def.parameters,
    },
  }));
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