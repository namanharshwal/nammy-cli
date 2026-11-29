/**
 * Shell completion — generates bash/zsh/fish/powerShell completion scripts.
 */

export function shellCompletion(shell = 'bash') {
  const completions = {
    bash: [
      '# nammy-cli bash completion',
      '_nammy_completion() {',
      '  local cur prev opts',
      '  COMPREPLY=()',
      '  cur="${COMP_WORDS[COMP_CWORD]}"',
      '  prev="${COMP_WORDS[COMP_CWORD-1]}"',
      '  opts="chat model provider config session memory plugin mcp git pkg docker db ssh github lint test build deploy monitor server web update shell-integration --model --provider --stream --version --help"',
      '',
      '  case "${prev}" in',
      '    model) opts="list set use remove" ;;',
      '    provider) opts="list add remove" ;;',
      '    config) opts="get set unset profile export import" ;;',
      '    session) opts="new list switch clear" ;;',
      '    memory) opts="list get set clear" ;;',
      '    plugin) opts="list install uninstall enable disable" ;;',
      '    mcp) opts="list add remove connect" ;;',
      '    git) opts="status diff log branch commit push pull add checkout" ;;',
      '    pkg) opts="install uninstall list outdated update" ;;',
      '    docker) opts="ps images build run stop rm pull push logs exec version info" ;;',
      '    db) opts="query list connect disconnect" ;;',
      '    ssh) opts="connect exec list disconnect" ;;',
      '    github) opts="repos issues prs create-issue create-pr" ;;',
      '    monitor) opts="system http port docker" ;;',
      '    deploy) opts="vercel netlify heroku firebase aws docker gh-pages" ;;',
      '  esac',
      '',
      '  COMPREPLY=( $(compgen -W "${opts}" -- ${cur}) )',
      '  return 0',
      '}',
      'complete -F _nammy_completion nammy',
      '',
    ].join('\n'),
    zsh: [
      '#compdef nammy',
      '',
      '_nammy() {',
      '  local -a commands',
      '  commands=(',
      "    'chat:Start an interactive agent session'",
      "    'model:Manage AI models'",
      "    'provider:Manage model providers'",
      "    'config:Configuration management'",
      "    'session:Session management'",
      "    'memory:Persistent memory management'",
      "    'plugin:Plugin system'",
      "    'mcp:MCP server connections'",
      "    'git:Git integration'",
      "    'pkg:Package management'",
      "    'docker:Docker management'",
      "    'db:Database management'",
      "    'ssh:SSH remote access'",
      "    'github:GitHub API integration'",
      "    'lint:Code linting'",
      "    'test:Test runner'",
      "    'build:Project building'",
      "    'deploy:Deployment'",
      "    'monitor:Monitoring'",
      "    'server:API server mode'",
      "    'web:Web UI'",
      "    'update:Check for updates'",
      "    'shell-integration:Install shell integration'",
      '  )',
      "  _describe 'nammy commands' commands",
      '}',
      '',
      '_nammy "$@"',
      '',
    ].join('\n'),
    fish: [
      'complete -c nammy -f -a \'chat model provider config session memory plugin mcp git pkg docker db ssh github lint test build deploy monitor server web update shell-integration\'',
      "complete -c nammy -f -a 'list set use remove' -n '__fish_nammy_using_command; and test (commandline -opc)[2] = model'",
      "complete -c nammy -f -a 'get set unset profile export import' -n '__fish_nammy_using_command; and test (commandline -opc)[2] = config'",
      '',
    ].join('\n'),
    powershell: [
      'Register-ArgumentCompleter -Native -CommandName nammy -ScriptBlock {',
      '  param($wordToComplete, $commandAst, $cursorPosition)',
      "  $commands = @('chat','model','provider','config','session','memory','plugin','mcp','git','pkg','docker','db','ssh','github','lint','test','build','deploy','monitor','server','web','update','shell-integration')",
      "  $commands | Where-Object { $_ -like \"$wordToComplete*\" } | ForEach-Object {",
      "    [System.Management.Automation.CompletionResult]::new($_, $_, 'ParameterValue', $_)",
      '  }',
      '}',
      '',
    ].join('\n'),
  };

  return completions[shell] || completions.bash;
}

export function installShellCompletion(shell = 'bash') {
  const script = shellCompletion(shell);
  const home = process.env.HOME || process.env.USERPROFILE;
  let rcFile;

  switch (shell) {
    case 'bash': rcFile = `${home}/.bashrc`; break;
    case 'zsh': rcFile = `${home}/.zshrc`; break;
    case 'fish': rcFile = `${home}/.config/fish/config.fish`; break;
    case 'powershell': rcFile = `${home}/Documents/PowerShell/Microsoft.PowerShell_profile.ps1`; break;
    default: rcFile = `${home}/.bashrc`;
  }

  return { script, rcFile, shell };
}
