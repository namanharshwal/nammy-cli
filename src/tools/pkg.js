/**
 * Pkg tool — package management across npm, pip, cargo, go, apt, brew.
 * Cross-platform: detects the OS and uses the appropriate package manager.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { platform } from 'node:os';

const execFileAsync = promisify(execFile);

const OS = platform();

function detectPkgManager() {
  switch (OS) {
    case 'win32': return 'winget';
    case 'darwin': return 'brew';
    case 'linux': return 'apt';
    default: return 'npm';
  }
}

function runNpm(args, workdir) {
  return runCmd('npm', args, workdir);
}

function runPip(args, workdir) {
  return runCmd('pip', args, workdir);
}

function runCargo(args, workdir) {
  return runCmd('cargo', args, workdir);
}

function runGo(args, workdir) {
  return runCmd('go', args, workdir);
}

function runApt(args, workdir) {
  return runCmd('apt', args, workdir, true);
}

function runBrew(args, workdir) {
  return runCmd('brew', args, workdir);
}

function runWinget(args, workdir) {
  return runCmd('winget', args, workdir);
}

function runCmd(cmd, args, workdir, needsSudo = false) {
  const fullArgs = needsSudo ? ['sudo', cmd, ...args] : [cmd, ...args];
  const shell = OS === 'win32' ? 'cmd.exe' : '/bin/sh';
  const shellArgs = OS === 'win32' ? ['/c', fullArgs.join(' ')] : ['-c', fullArgs.join(' ')];
  return execFileAsync(shell, shellArgs, {
    cwd: workdir,
    timeout: 120000,
    maxBuffer: 10_000_000,
    encoding: 'utf8',
  });
}

export async function pkg({ action = 'list', target, manager, ...opts }, workdir) {
  try {
    const mgr = manager || detectPkgManager();
    let stdout = '';
    let stderr = '';

    switch (mgr) {
      case 'npm': {
        if (action === 'install' && target) {
          ({ stdout, stderr } = await runNpm(['install', target], workdir));
        } else if (action === 'uninstall' && target) {
          ({ stdout, stderr } = await runNpm(['uninstall', target], workdir));
        } else if (action === 'list') {
          ({ stdout, stderr } = await runNpm(['list', '--depth=0'], workdir));
        } else if (action === 'outdated') {
          ({ stdout, stderr } = await runNpm(['outdated'], workdir));
        } else if (action === 'update' && target) {
          ({ stdout, stderr } = await runNpm(['update', target], workdir));
        } else {
          return { error: `Unknown npm action: ${action}. Use: install, uninstall, list, outdated, update` };
        }
        break;
      }
      case 'pip': {
        if (action === 'install' && target) {
          ({ stdout, stderr } = await runPip(['install', target], workdir));
        } else if (action === 'uninstall' && target) {
          ({ stdout, stderr } = await runPip(['uninstall', '-y', target], workdir));
        } else if (action === 'list') {
          ({ stdout, stderr } = await runPip(['list'], workdir));
        } else if (action === 'outdated') {
          ({ stdout, stderr } = await runPip(['list', '--outdated'], workdir));
        } else if (action === 'update' && target) {
          ({ stdout, stderr } = await runPip(['install', '--upgrade', target], workdir));
        } else {
          return { error: `Unknown pip action: ${action}` };
        }
        break;
      }
      case 'cargo': {
        if (action === 'install' && target) {
          ({ stdout, stderr } = await runCargo(['install', target], workdir));
        } else if (action === 'list') {
          ({ stdout, stderr } = await runCargo(['install', '--list'], workdir));
        } else if (action === 'update' && target) {
          ({ stdout, stderr } = await runCargo(['update', '-p', target], workdir));
        } else {
          return { error: `Unknown cargo action: ${action}` };
        }
        break;
      }
      case 'go': {
        if (action === 'install' && target) {
          ({ stdout, stderr } = await runGo(['install', target], workdir));
        } else if (action === 'list') {
          ({ stdout, stderr } = await runGo(['list', '-m', 'all'], workdir));
        } else {
          return { error: `Unknown go action: ${action}` };
        }
        break;
      }
      case 'apt': {
        if (action === 'install' && target) {
          ({ stdout, stderr } = await runApt(['install', '-y', target], workdir));
        } else if (action === 'remove' && target) {
          ({ stdout, stderr } = await runApt(['remove', '-y', target], workdir));
        } else if (action === 'list') {
          ({ stdout, stderr } = await runApt(['list', '--installed'], workdir));
        } else if (action === 'update') {
          ({ stdout, stderr } = await runApt(['update'], workdir));
        } else if (action === 'upgrade') {
          ({ stdout, stderr } = await runApt(['upgrade', '-y'], workdir));
        } else {
          return { error: `Unknown apt action: ${action}` };
        }
        break;
      }
      case 'brew': {
        if (action === 'install' && target) {
          ({ stdout, stderr } = await runBrew(['install', target], workdir));
        } else if (action === 'uninstall' && target) {
          ({ stdout, stderr } = await runBrew(['uninstall', target], workdir));
        } else if (action === 'list') {
          ({ stdout, stderr } = await runBrew(['list'], workdir));
        } else if (action === 'outdated') {
          ({ stdout, stderr } = await runBrew(['outdated'], workdir));
        } else if (action === 'update' && target) {
          ({ stdout, stderr } = await runBrew(['upgrade', target], workdir));
        } else {
          return { error: `Unknown brew action: ${action}` };
        }
        break;
      }
      case 'winget': {
        if (action === 'install' && target) {
          ({ stdout, stderr } = await runWinget(['install', target], workdir));
        } else if (action === 'uninstall' && target) {
          ({ stdout, stderr } = await runWinget(['uninstall', target], workdir));
        } else if (action === 'list') {
          ({ stdout, stderr } = await runWinget(['list'], workdir));
        } else if (action === 'update' && target) {
          ({ stdout, stderr } = await runWinget(['upgrade', target], workdir));
        } else {
          return { error: `Unknown winget action: ${action}` };
        }
        break;
      }
      default:
        return { error: `Unknown package manager: ${mgr}` };
    }

    const output = [stdout, stderr].filter(Boolean).join('\n');
    return { content: output || '(no output)', manager: mgr, action };
  } catch (err) {
    return { error: err.message };
  }
}
