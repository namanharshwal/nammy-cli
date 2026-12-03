#!/usr/bin/env bash
# ============================================================================
# nammy-cli system installer — Linux, macOS, WSL, Termux
#
#   curl -fsSL https://raw.githubusercontent.com/namanharshwal/nammy-cli/main/install.sh | bash
#
# Checks and installs all requirements (Node.js 18+ via the system package
# manager), then installs nammy-cli globally and verifies it runs.
# ============================================================================
set -euo pipefail

BLUE='\033[1;34m'; GREEN='\033[1;32m'; YELLOW='\033[1;33m'; RED='\033[1;31m'; NC='\033[0m'
info()  { printf "${BLUE}▸${NC} %s\n" "$1"; }
ok()    { printf "${GREEN}✓${NC} %s\n" "$1"; }
warn()  { printf "${YELLOW}!${NC} %s\n" "$1"; }
fail()  { printf "${RED}✗ %s${NC}\n" "$1"; exit 1; }

echo ""
echo "  ╔═══════════════════════════════════════════════╗"
echo "  ║   nammy-cli — agentic terminal CLI installer   ║"
echo "  ╚═══════════════════════════════════════════════╝"
echo ""

# ---- detect package manager ------------------------------------------------
detect_pm() {
  for pm in apt-get dnf pacman zypper apk brew; do
    if command -v "$pm" >/dev/null 2>&1; then echo "$pm"; return; fi
  done
  echo ""
}

PM="$(detect_pm)"
info "System: $(uname -s) $(uname -m)${PM:+ · package manager: $PM}"

# ---- ensure Node.js >= 18 ---------------------------------------------------
node_ok() {
  command -v node >/dev/null 2>&1 || return 1
  local major
  major="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
  [ "$major" -ge 18 ]
}

install_node() {
  case "$PM" in
    apt-get)
      info "Installing Node.js 22 via NodeSource (apt)…"
      curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - 2>/dev/null \
        || curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
      sudo apt-get install -y nodejs 2>/dev/null || apt-get install -y nodejs
      ;;
    dnf)
      info "Installing Node.js 22 via dnf…"
      curl -fsSL https://rpm.nodesource.com/setup_22.x | sudo bash -
      sudo dnf install -y nodejs
      ;;
    pacman)
      info "Installing nodejs via pacman (Arch/BlackArch)…"
      sudo pacman -Sy --noconfirm nodejs npm
      ;;
    zypper)
      info "Installing nodejs via zypper…"
      sudo zypper install -y nodejs22 || sudo zypper install -y nodejs
      ;;
    apk)
      info "Installing nodejs via apk…"
      sudo apk add --no-cache nodejs npm
      ;;
    brew)
      info "Installing Node.js via Homebrew…"
      brew install node@22 || brew install node
      ;;
    *)
      fail "No supported package manager found. Install Node.js 18+ manually: https://nodejs.org"
      ;;
  esac
}

if node_ok; then
  ok "Node.js $(node --version) — requirement satisfied"
else
  warn "Node.js 18+ not found — installing…"
  install_node
  node_ok || fail "Node.js installation failed. Install Node.js 18+ from https://nodejs.org and re-run."
  ok "Node.js $(node --version) installed"
fi

command -v npm >/dev/null 2>&1 || fail "npm not found even after Node install."

# ---- install nammy-cli ------------------------------------------------------
info "Installing nammy-cli globally (npm install -g)…"
NPM_GLOBAL=""
if [ -z "${NPM_CONFIG_PREFIX:-}" ] && [ -d /usr/local/lib/node_modules ] && [ ! -w /usr/local/lib/node_modules ] && [ "$(id -u)" != "0" ] && [ "$PM" != "brew" ]; then
  # npm global dir not writable without sudo (common on apt-installed node)
  if sudo -n true 2>/dev/null; then
    NPM_GLOBAL="sudo"
  fi
fi
$NPM_GLOBAL npm install -g nammy-cli --no-fund --no-audit \
  || npm install -g nammy-cli --no-fund --no-audit \
  || fail "npm install -g nammy-cli failed. Try: sudo npm install -g nammy-cli"

# ---- verify -----------------------------------------------------------------
if command -v nammy >/dev/null 2>&1; then
  ok "nammy-cli $(nammy --version 2>/dev/null | tail -1 | grep -o '[0-9][0-9.]*' | head -1) installed successfully"
else
  fail "nammy binary not on PATH. Add npm global bin to PATH and re-open your shell."
fi

echo ""
echo "  ${GREEN}Installation complete!${NC}"
echo ""
echo "  Next steps:"
echo "    1. Connect a free model:"
echo "       nammy model set nvidia openai-compatible https://integrate.api.nvidia.com/v1 nvidia/nemotron-3.5-super-vl-120b-a12b NVIDIA_API_KEY"
echo "    2. Set your key (get one free at https://build.nvidia.com):"
echo "       export NVIDIA_API_KEY=nvapi-..."
echo "    3. Start:"
echo "       nammy chat --stream"
echo ""
