/**
 * CAD tool — connect nammy to professional CAD/CAE software:
 *   • SolidWorks — COM automation (open parts, run macros, export
 *     STEP/STL/PDF, read mass properties) via generated PowerShell scripts
 *   • ANSYS — Mechanical APDL batch runs and Workbench journal execution
 *   • Siemens NX — NXOpen journal execution (batch)
 * Plus install detection and generic command execution for any vendor CLI.
 *
 * Full system access: these actions drive the installed software directly.
 */

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import path, { join, dirname, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
const import_dir = dirname(fileURLToPath(import.meta.url));

const execFileAsync = promisify(execFile);

// ---------- installation discovery ----------

/** All existing fixed-drive roots (C:, E:, ...) — installs live on custom drives too. */
function driveRoots() {
  const roots = [];
  if (process.platform !== 'win32') return roots;
  for (const letter of 'CDEFGHIJ') {
    const root = letter + ':\\';
    try {
      if (existsSync(root)) roots.push(root);
    } catch { /* skip */ }
  }
  return roots;
}

function findSolidWorks() {
  const candidates = [];
  for (const root of driveRoots()) {
    candidates.push(path.join(root, 'Program Files', 'SOLIDWORKS Corp'));
    candidates.push(path.join(root, 'Program Files (x86)', 'SOLIDWORKS Corp'));
    // custom installs: <drive>\Solidworks NNNN Data\ or <drive>\SolidWorks*\
    try { for (const d of fs.readdirSync(root)) {
      if (/solidworks/i.test(d)) {
        candidates.push(path.join(root, d));
        try {
          for (const sub of fs.readdirSync(path.join(root, d))) {
            if (/solidworks/i.test(sub)) candidates.push(path.join(root, d, sub));
          }
        } catch { /* skip */ }
      }
    } } catch { /* skip */ }
  }
  for (const c of candidates) {
    try {
      for (const dir of fs.readdirSync(c)) {
        const exe = path.join(c, dir, 'SLDWORKS.exe');
        if (fs.existsSync(exe)) return { exe, version: dir };
      }
    } catch { /* skip */ }
  }
  return null;
}

function findAnsys() {
  for (const root of driveRoots()) {
    const base = path.join(root, 'ANSYS Inc');
    if (!fs.existsSync(base)) continue;
    try {
      const versions = fs.readdirSync(base).filter((d) => /^v\d+$/.test(d)).sort().reverse();
      for (const v of versions) {
        const apdl = path.join(base, v, 'ansys', 'bin', 'winx64', `ANSYS${v.slice(1)}.exe`);
        const wb = path.join(base, v, 'Framework', 'bin', 'Win64', 'RunWB2.cmd');
        if (fs.existsSync(apdl)) return { version: v, apdl, workbench: fs.existsSync(wb) ? wb : null };
      }
    } catch { /* skip */ }
  }
  return null;
}

function findNX() {
  const root = 'C:\\Program Files\\Siemens';
  if (!existsSync(root)) return null;
  try {
    const dirs = readdirSync(root).filter((d) => /^NX/i.test(d)).sort().reverse();
    for (const dir of dirs) {
      const exe = join(root, dir, 'ugraf.exe');
      if (existsSync(exe)) return { exe, version: dir };
    }
  } catch { /* skip */ }
  return null;
}

function cadStatus() {
  const win = process.platform === 'win32';
  const sw = win ? findSolidWorks() : null;
  const ansys = findAnsys();
  const nx = win ? findNX() : null;
  return [
    'CAD/CAE software status:',
    `  SolidWorks : ${sw ? `INSTALLED — ${sw.version} (${sw.exe})` : 'not found'}`,
    `  ANSYS      : ${ansys ? `INSTALLED — ${ansys.version} (APDL: ${ansys.apdl})` : 'not found'}`,
    `  Siemens NX : ${nx ? `INSTALLED — ${nx.version} (${nx.exe})` : 'not found'}`,
    '',
    'Automation: solidworks <open|export|macro|mass> · ansys <batch|workbench> · nx <journal> · run <command>',
  ].join('\n');
}

// ---------- helpers ----------

/** Run a generated PowerShell script (COM automation bridge). */
async function runPowerShell(script) {
  const tmp = join(process.env.TEMP || process.env.TMP || '.', `nammy-sw-${Date.now()}.ps1`);
  writeFileSync(tmp, script, 'utf8');
  const { stdout, stderr } = await execFileAsync('powershell.exe', [
    '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', tmp,
  ], { timeout: 300000, maxBuffer: 10_000_000, windowsHide: true });
  return [stdout, stderr].filter(Boolean).join('\n').trim();
}

/** Run a vendor executable with args (batch mode). */
async function runExe(exe, args) {
  const { stdout, stderr } = await execFileAsync(exe, args, {
    timeout: 1800000, maxBuffer: 20_000_000, windowsHide: true,
  });
  return [stdout, stderr].filter(Boolean).join('\n').trim();
}

function resolveInput(file, workdir) {
  if (!file) return '';
  return isAbsolute(file) ? file : join(workdir, file);
}

// ---------- actions ----------

async function solidworksAction(action, file, workdir) {
  if (process.platform !== 'win32') {
    return { error: 'SolidWorks COM automation requires Windows.' };
  }
  const sw = findSolidWorks();
  if (!sw) return { error: 'SolidWorks not found. Install it or set the correct path.' };

  const f = resolveInput(file, workdir);
  let script = `
$ErrorActionPreference = 'Stop'
$sw = New-Object -ComObject SldWorks.Application
$sw.Visible = $true
`;

  if (action === 'open') {
    if (!f) return { error: 'solidworks open requires "file" (SLDPRT/SLDASM/SLDDRW path)' };
    script += `
$model = $sw.OpenDoc6("${f}", 0, 0, "", 0, 0)
if ($model -eq $null) { Write-Output "OPEN_FAILED"; exit 1 }
Write-Output "OPENED: ${f}"
`;
  } else if (action === 'export') {
    if (!f) return { error: 'solidworks export requires "file" (document to export)' };
    script += `
$model = $sw.OpenDoc6("${f}", 0, 0, "", 0, 0)
if ($model -eq $null) { Write-Output "OPEN_FAILED"; exit 1 }
$ext = $model.Extension
# STEP AP214 = 203, STL = 202, PDF = 205 — attempt all common formats
$errors = 0; $warnings = 0
$out1 = "${f.replace(/\.[^.]+$/, '')}.STEP"
$ok1 = $ext.SaveAs3($out1, 203, 0, $null, $null, $null, [ref]$errors, [ref]$warnings)
$out2 = "${f.replace(/\.[^.]+$/, '')}.STL"
$ok2 = $ext.SaveAs3($out2, 202, 0, $null, $null, $null, [ref]$errors, [ref]$warnings)
Write-Output "STEP: $ok1 -> $out1"
Write-Output "STL:  $ok2 -> $out2"
`;
  } else if (action === 'macro') {
    if (!f) return { error: 'solidworks macro requires "file" (.swp/.swb compiled macro path)' };
    if (/\.(bas|txt)$/i.test(f)) {
      return { error: 'Raw .bas text files cannot run via RunMacro2 (needs compiled .swp/.swb). TO CREATE GEOMETRY: write a Python COM script instead — import nammy_sw_utils (auto-provisioned boilerplate: connect_sw_reliable, new_mmgs_part, save_as) and call this tool with action=script, file=<your .py>. The boilerplate also resolves the default part template automatically.' };
    }
    if (!f) return { error: 'solidworks macro requires "file" (.swp/.swb macro path)' };
    script += `
$sw.RunMacro2("${f}", 0)
Write-Output "MACRO_RUN: ${f}"
`;
  } else if (action === 'mass') {
    if (!f) return { error: 'solidworks mass requires "file" (part/assembly path)' };
    script += `
$model = $sw.OpenDoc6("${f}", 0, 0, "", 0, 0)
if ($model -eq $null) { Write-Output "OPEN_FAILED"; exit 1 }
$model.Extension.CreateMassProperty2() | Out-Null
$mass = $model.GetMassProperties2(1)
Write-Output "MASS_PROPERTIES: $mass"
`;
  } else {
    return { error: `Unknown solidworks action: ${action}. Use open | export | macro | mass.` };
  }

  const output = await runPowerShell(script);
  return { content: output || '(no output)', tool: 'solidworks' };
}

async function ansysAction(action, file, workdir) {
  const ansys = findAnsys();
  if (!ansys) return { error: 'ANSYS not found under C:\\Program Files\\ANSYS Inc. Install it or use the run action with a full path.' };
  const f = resolveInput(file, workdir);

  if (action === 'batch') {
    if (!f) return { error: 'ansys batch requires "file" (APDL input .inp/.dat file)' };
    const out = f.replace(/\.(inp|dat|mac)$/i, '') + '-output.txt';
    const output = await runExe(ansys.apdl, ['-b', '-p', 'ane3fl', '-i', f, '-o', out]);
    return { content: output || `Batch complete. Results file: ${out}`, output, tool: 'ansys' };
  }
  if (action === 'workbench') {
    if (!ansys.workbench) return { error: 'Workbench (RunWB2.cmd) not found in this ANSYS install.' };
    if (!f) return { error: 'ansys workbench requires "file" (.wbjn journal file)' };
    const output = await runExe(ansys.workbench, ['-B', '-R', f]);
    return { content: output || 'Workbench journal complete.', tool: 'ansys' };
  }
  return { error: `Unknown ansys action: ${action}. Use batch | workbench.` };
}

async function nxAction(action, file, workdir) {
  const nx = findNX();
  if (!nx) return { error: 'Siemens NX not found under C:\\Program Files\\Siemens. Install it or use the run action.' };
  const f = resolveInput(file, workdir);

  if (action === 'journal') {
    if (!f) return { error: 'nx journal requires "file" (.py/.vb NXOpen journal file)' };
    // NX batch journal: ugraf.exe -journal <file>
    const output = await runExe(nx.exe, ['-journal', f]);
    return { content: output || 'Journal complete.', tool: 'nx' };
  }
  if (action === 'open') {
    if (!f) return { error: 'nx open requires "file" (.prt part file)' };
    const output = await runExe(nx.exe, [f]);
    return { content: output || 'NX opened with part.', tool: 'nx' };
  }
  return { error: `Unknown nx action: ${action}. Use journal | open.` };
}

// ---------- SolidWorks creation layer (Python COM scripts) ----------

/** Resolve a working Python interpreter (COM deps live in the real install). */
async function resolvePython() {
  if (process.env.NAMMY_PYTHON) return process.env.NAMMY_PYTHON;
  if (process.platform === 'win32') {
    try {
      const { stdout } = await execFileAsync('py', ['-3', '-c', 'import sys; print(sys.executable)'], { timeout: 10_000, windowsHide: true });
      if (stdout.trim()) return stdout.trim();
    } catch { /* launcher missing */ }
  }
  for (const candidate of ['python3', 'python']) {
    try {
      const { stdout } = await execFileAsync(candidate, ['-c', 'import sys; print(sys.executable)'], { timeout: 10_000, windowsHide: true });
      if (stdout.trim()) return stdout.trim();
    } catch { /* try next */ }
  }
  return 'python';
}

/**
 * If SolidWorks was NOT running before our script, it was booted by us —
 * close it after the run to prevent window/process pile-up.
 */
async function cleanupIfWeBooted(hadRunning, py) {
  if (hadRunning) return;
  try {
    await execFileAsync('taskkill', ['/IM', 'SLDWORKS.exe', '/F'], { timeout: 15000, windowsHide: true });
  } catch { /* not running — fine */ }
  try {
    await execFileAsync('taskkill', ['/IM', 'sldprocmon.exe', '/F'], { timeout: 10000, windowsHide: true });
  } catch { /* fine */ }
}

async function solidworksWasRunning() {
  try {
    const { stdout } = await execFileAsync('tasklist', ['/FI', 'IMAGENAME eq SLDWORKS.exe'], { timeout: 10000, windowsHide: true });
    return /SLDWORKS.exe/i.test(stdout);
  } catch { return true; }
}

/** Provision the boilerplate module next to the user's script. */
function provisionBoilerplate(workdir) {
  const boilerplate = fs.readFileSync(join(import_dir, '..', 'cad', 'sw_boilerplate.py'), 'utf8');
  const target = join(workdir, 'nammy_sw_utils.py');
  fs.writeFileSync(target, boilerplate, 'utf8');
  return target;
}

/** Verify a live SolidWorks connection (boots if needed, dismisses modals). */
async function swConnect() {
  if (process.platform !== 'win32') return { error: 'SolidWorks COM automation requires Windows.' };
  const sw = findSolidWorks();
  if (!sw) return { error: 'SolidWorks not found on any drive. Install it or use the run action with a full path.' };
  const workdir = process.cwd();
  provisionBoilerplate(workdir);
  const script = join(workdir, 'nammy_sw_connect.py');
  fs.writeFileSync(script, `
from nammy_sw_utils import connect_sw_reliable, safe_call
sw = connect_sw_reliable()
print('CONNECTED:', safe_call(sw.RevisionNumber))
`, 'utf8');
  const py = await resolvePython();
  const { stdout, stderr } = await execFileAsync(py, [script], { timeout: 180000, windowsHide: true });
  return { content: [stdout, stderr].filter(Boolean).join('\n').trim() || 'connected', tool: 'solidworks-connect' };
}

/** Open a document through the same reliable Python COM path as creation. */
async function swOpen(file, workdir) {
  const scriptPath = resolveInput(file, workdir);
  if (!scriptPath || !fs.existsSync(scriptPath)) {
    return { error: `CAD file does not exist: ${scriptPath || file || '(no file supplied)'}` };
  }
  provisionBoilerplate(workdir);
  const script = join(workdir, 'nammy_sw_open.py');
  fs.writeFileSync(script, `
from nammy_sw_utils import connect_sw_reliable, open_document, body_count, safe_call
sw = connect_sw_reliable(purge=False)
doc = open_document(sw, ${JSON.stringify(scriptPath)}, verify_part=True)
print('DOCUMENT_TYPE:', safe_call(doc.GetType))
print('SOLID_BODIES:', body_count(doc))
`, 'utf8');
  const py = await resolvePython();
  const { stdout, stderr } = await execFileAsync(py, [script], {
    timeout: 180000, maxBuffer: 5_000_000, windowsHide: true, cwd: workdir,
  });
  const content = [stdout, stderr].filter(Boolean).join('\n').trim();
  return { content, verified: /OPENED:/.test(content) && !/ZERO SOLID/.test(content), tool: 'solidworks-open' };
}

/** Execute an agent/user Python COM script with the boilerplate importable. */
async function swRunScript(file, workdir) {
  if (process.platform !== 'win32') return { error: 'SolidWorks COM automation requires Windows.' };
  const scriptPath = resolveInput(file, workdir);
  if (!scriptPath || !fs.existsSync(scriptPath)) {
    return { error: 'solidworks script requires "file" (path to a Python automation script)' };
  }
  // Was SolidWorks running before us? If not, we boot + close it after.
  let hadRunning = true;
  try {
    const { stdout } = await execFileAsync('tasklist', ['/FI', 'IMAGENAME eq SLDWORKS.exe'], { timeout: 10000, windowsHide: true });
    hadRunning = /SLDWORKS\.exe/i.test(stdout);
  } catch { hadRunning = true; }
  provisionBoilerplate(path.dirname(scriptPath));
  const py = await resolvePython();
  let stdout = '';
  let stderr = '';
  let executionError = null;
  try {
    ({ stdout, stderr } = await execFileAsync(py, [scriptPath], {
      timeout: 1800000, maxBuffer: 20_000_000, windowsHide: true, cwd: path.dirname(scriptPath),
    }));
  } catch (err) {
    executionError = err;
    stdout = err.stdout || '';
    stderr = err.stderr || '';
  } finally {
    await cleanupIfWeBooted(hadRunning, py);
  }
  const content = [stdout, stderr].filter(Boolean).join('\n').trim() || '(no output)';
  if (executionError) {
    return { error: `SolidWorks script failed (exit ${executionError.code ?? 1})`, content, exitCode: executionError.code ?? 1, tool: 'solidworks-script' };
  }
  const explicitFailure = /Traceback \(most recent|REFUSING (?:SAVE|SUCCESS)|Finish (?:returned|result):\s*False|OPENED FILE HAS ZERO SOLID/i.test(content);
  const hasZeroBodies = /(?:Total bodies|Final body count|Bodies after revolve):\s*0\b/i.test(content);
  const hasSolidBodies = /(?:Total bodies|Final body count|Bodies after revolve):\s*[1-9]\d*\b/i.test(content);
  if (explicitFailure || (hasZeroBodies && !hasSolidBodies)) {
    return { error: 'SolidWorks verification failed — no valid solid/save was proven', content, verified: false, tool: 'solidworks-script' };
  }
  return { content, verified: /VERIFIED_SAVE:/.test(content), tool: 'solidworks-script' };
}

// ---------- main entry ----------

export async function cad({ action = 'status', app = '', file = '', command = '' }, workdir) {
  try {
    if (action === 'status' || !app) {
      return { content: cadStatus(), action };
    }
    if (action === 'run') {
      if (!command) return { error: 'cad run requires "command" (full vendor CLI command)' };
      const output = await runExe('cmd.exe', ['/c', command].filter(Boolean));
      return { content: output || '(no output)', tool: 'run' };
    }
    // SolidWorks CREATION layer: run agent-written Python COM scripts with
    // the battle-tested connection boilerplate auto-provisioned.
    if (app === 'solidworks' || app === 'sw') {
      if (action === 'connect') return await swConnect();
      if (action === 'script') return await swRunScript(file, workdir);
      if (action === 'open') return await swOpen(file, workdir);
      return await solidworksAction(action, file, workdir);
    }
    if (app === 'ansys') return await ansysAction(action, file, workdir);
    if (app === 'nx' || app === 'nxcad') return await nxAction(action, file, workdir);
    return { error: `Unknown CAD app: ${app}. Supported: solidworks | ansys | nx. Use action "run" for any other vendor CLI.` };
  } catch (err) {
    return { error: err.message };
  }
}
