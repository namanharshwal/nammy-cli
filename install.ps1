# ============================================================================
# nammy-cli system installer — Windows 10/11 (PowerShell)
#
#   irm  https://raw.githubusercontent.com/namanharshwal/nammy-cli/main/install.ps1 | iex
#
# Checks and installs all requirements (Node.js 18+ via winget), then
# installs nammy-cli globally and verifies it runs.
# ============================================================================
$ErrorActionPreference = 'Stop'

function Info($m)  { Write-Host "  [>] $m" -ForegroundColor Cyan }
function Ok($m)    { Write-Host "  [v] $m" -ForegroundColor Green }
function Warn($m)  { Write-Host "  [!] $m" -ForegroundColor Yellow }
function Fail($m)  { Write-Host "  [x] $m" -ForegroundColor Red; exit 1 }

Write-Host ""
Write-Host "  =================================================" -ForegroundColor DarkCyan
Write-Host "   nammy-cli - agentic terminal CLI installer"        -ForegroundColor DarkCyan
Write-Host "  =================================================" -ForegroundColor DarkCyan
Write-Host ""

Info "System: Windows $([Environment]::OSVersion.Version.ToString(3)) · $env:PROCESSOR_ARCHITECTURE"

# ---- ensure Node.js >= 18 ---------------------------------------------------
function Test-Node {
  try {
    $v = (node -p 'process.versions.node.split(".")[0]' 2>$null)
    return ($null -ne $v) -and ([int]$v -ge 18)
  } catch { return $false }
}

if (Test-Node) {
  Ok "Node.js $(node --version) - requirement satisfied"
} else {
  Warn "Node.js 18+ not found - installing via winget..."
  $winget = Get-Command winget -ErrorAction SilentlyContinue
  if ($winget) {
    winget install --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements --silent
  } else {
    Warn "winget unavailable - trying direct MSI download..."
    $arch = if ([Environment]::Is64BitOperatingSystem) { 'x64' } else { 'x86' }
    $msi = "$env:TEMP\node-lts.msi"
    Invoke-WebRequest -Uri "https://nodejs.org/dist/v22.14.0/node-v22.14.0-$arch.msi" -OutFile $msi -UseBasicParsing
    Start-Process msiexec.exe -ArgumentList "/i $msi /qn" -Wait
  }
  # refresh PATH for the current session
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
  if (Test-Node) { Ok "Node.js $(node --version) installed" }
  else { Fail "Node.js installation failed. Install Node.js 18+ from https://nodejs.org and re-run." }
}

# ---- install nammy-cli ------------------------------------------------------
Info "Installing nammy-cli globally (npm install -g)..."
npm install -g nammy-cli --no-fund --no-audit
if ($LASTEXITCODE -ne 0) { Fail "npm install -g nammy-cli failed. Run it manually in a new terminal." }

# ---- verify -----------------------------------------------------------------
$env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
$nammy = Get-Command nammy -ErrorAction SilentlyContinue
if ($nammy) {
  Ok "nammy-cli installed successfully"
} else {
  Fail "'nammy' not on PATH. Open a NEW terminal and run: nammy --version"
}

Write-Host ""
Write-Host "  Installation complete!" -ForegroundColor Green
Write-Host ""
Write-Host "  Next steps:"
Write-Host "    1. Connect a free model:"
Write-Host "       nammy model set nvidia openai-compatible https://integrate.api.nvidia.com/v1 nvidia/nemotron-3.5-super-vl-120b-a12b NVIDIA_API_KEY"
Write-Host "    2. Set your key (get one free at https://build.nvidia.com):"
Write-Host '       setx NVIDIA_API_KEY "nvapi-..."'
Write-Host "    3. Start:"
Write-Host "       nammy chat --stream"
Write-Host ""
