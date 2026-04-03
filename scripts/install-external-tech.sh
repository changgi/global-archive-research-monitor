#!/usr/bin/env bash
set -euo pipefail

# ═══════════════════════════════════════════════════════════════
# Records AI Agent Workspace — 74 외부기술 자동 설치 스크립트
# 사용법: ./scripts/install-external-tech.sh [all|npm|pip|bin|skills|docker]
# ═══════════════════════════════════════════════════════════════

INSTALL_DIR="$(cd "$(dirname "$0")/.." && pwd)"
SKILLS_DIR="$INSTALL_DIR/.claude/skills"
EXTERNAL_DIR="$INSTALL_DIR/external"
LOG_FILE="$INSTALL_DIR/data/logs/install-$(date +%Y%m%d-%H%M%S).log"

mkdir -p "$SKILLS_DIR" "$EXTERNAL_DIR" "$INSTALL_DIR/data/logs"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'

log() { echo -e "${GREEN}[✅]${NC} $*" | tee -a "$LOG_FILE"; }
warn() { echo -e "${YELLOW}[⚠️]${NC} $*" | tee -a "$LOG_FILE"; }
fail() { echo -e "${RED}[❌]${NC} $*" | tee -a "$LOG_FILE"; }
section() { echo -e "\n${BLUE}═══ $* ═══${NC}" | tee -a "$LOG_FILE"; }

# ─── 1. NPM 패키지 (7개) ───────────────────────────────────
install_npm() {
  section "NPM 패키지 설치"
  
  local packages=(
    "@openai/codex-sdk"           # 69: Codex SDK
    "@anthropic-ai/agent-sdk"     # 70: Claude Agent SDK
    "litellm"                     # 64: LiteLLM JS client
    "chromadb"                    # Gov-chat-bot 벡터DB
    "nanoid"                      # 유틸리티
  )
  
  for pkg in "${packages[@]}"; do
    if npm list "$pkg" &>/dev/null; then
      log "$pkg 이미 설치됨"
    else
      npm install "$pkg" --save 2>>"$LOG_FILE" && log "$pkg 설치 완료" || warn "$pkg 설치 실패 (선택사항)"
    fi
  done
}

# ─── 2. PIP 패키지 (8개) ──────────────────────────────────── 
install_pip() {
  section "PIP 패키지 설치"
  
  local packages=(
    "litellm"                     # 64: LiteLLM 프록시
    "browser-use"                 # 브라우저 자동화 (82K⭐)
    "chromadb"                    # Gov-chat-bot 벡터 검색
    "fastapi"                     # Gov-chat-bot 백엔드
    "uvicorn"                     # FastAPI 서버
    "sentence-transformers"       # 벡터 임베딩
    "pyyaml"                      # YAML 파싱
  )
  
  for pkg in "${packages[@]}"; do
    if python3 -c "import ${pkg//-/_}" &>/dev/null 2>&1; then
      log "$pkg 이미 설치됨"
    else
      pip install "$pkg" --break-system-packages 2>>"$LOG_FILE" && log "$pkg 설치 완료" || warn "$pkg 설치 실패"
    fi
  done
}

# ─── 3. 바이너리 도구 (5개) ──────────────────────────────────
install_binaries() {
  section "바이너리 도구 설치"
  
  # hf-mount (67)
  if ! command -v hf-mount &>/dev/null; then
    warn "hf-mount: https://github.com/huggingface/hf-mount 에서 수동 설치 필요"
    warn "  curl -sSL https://huggingface.co/hf-mount/install.sh | bash"
  else
    log "hf-mount 이미 설치됨"
  fi
  
  # termaid (52)
  if ! command -v termaid &>/dev/null; then
    warn "termaid: go install github.com/calt-laboratory/termaid@latest"
  else
    log "termaid 이미 설치됨"
  fi
  
  # grok-cli (47)
  if ! command -v grok &>/dev/null; then
    warn "grok-cli: npm i -g grok-cli 또는 https://github.com/grok-cli/grok"
  else
    log "grok-cli 이미 설치됨"
  fi
  
  # Rustunnel (39)
  if ! command -v rustunnel &>/dev/null; then
    warn "rustunnel: cargo install rustunnel 또는 https://github.com/niceman-zz/rustunnel"
  else
    log "rustunnel 이미 설치됨"
  fi
  
  # Codex CLI
  if ! command -v codex &>/dev/null; then
    npm i -g @openai/codex 2>>"$LOG_FILE" && log "codex CLI 설치 완료" || warn "codex CLI 설치 실패"
  else
    log "codex CLI 이미 설치됨"
  fi
}

# ─── 4. 에이전트 스킬 (8개) ─────────────────────────────────
install_skills() {
  section "에이전트 스킬 설치 (git clone → $SKILLS_DIR)"
  
  declare -A skills=(
    ["claude-scientific-skills"]="https://github.com/K-Dense-AI/claude-scientific-skills"
    ["pm-skills"]="https://github.com/phuryn/pm-skills"
    ["memento-skills"]="https://github.com/Memento-Teams/Memento-Skills"
    ["proofshot"]="https://github.com/AmElmo/proofshot"
    ["feynman"]="https://github.com/getcompanion-ai/feynman"
    ["ai-scientist"]="https://github.com/SakanaAI/AI-Scientist-v2"
    ["gov-chat-bot"]="https://github.com/sinmb79/Gov-chat-bot"
    ["memory-decay"]="https://github.com/memory-decay/claude-code-memory-decay"
  )
  
  for name in "${!skills[@]}"; do
    local target="$EXTERNAL_DIR/$name"
    if [ -d "$target" ]; then
      log "$name 이미 존재 → git pull"
      (cd "$target" && git pull --quiet 2>>"$LOG_FILE") || true
    else
      git clone --depth 1 "${skills[$name]}" "$target" 2>>"$LOG_FILE" && log "$name 클론 완료" || warn "$name 클론 실패"
    fi
    
    # 스킬 디렉토리에 심볼릭 링크
    if [ -d "$target/skills" ]; then
      ln -sf "$target/skills" "$SKILLS_DIR/$name" 2>/dev/null || true
    elif [ -d "$target/scientific-skills" ]; then
      ln -sf "$target/scientific-skills" "$SKILLS_DIR/$name" 2>/dev/null || true
    fi
  done
}

# ─── 5. Docker 서비스 (Gov-chat-bot, LiteLLM) ──────────────
install_docker() {
  section "Docker 서비스 설정"
  
  if ! command -v docker &>/dev/null; then
    warn "Docker 미설치 — https://docs.docker.com/get-docker/"
    return
  fi
  
  # LiteLLM 프록시 (64)
  if ! docker ps -a --format '{{.Names}}' | grep -q litellm-proxy; then
    cat > "$EXTERNAL_DIR/litellm-config.yaml" << 'LITECFG'
model_list:
  - model_name: claude-sonnet
    litellm_params:
      model: anthropic/claude-sonnet-4-20250514
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: gpt-4o
    litellm_params:
      model: openai/gpt-4o
      api_key: os.environ/OPENAI_API_KEY
  - model_name: haiku
    litellm_params:
      model: anthropic/claude-haiku-4-5-20251001
      api_key: os.environ/ANTHROPIC_API_KEY

router_settings:
  routing_strategy: least-busy
  num_retries: 3
  fallbacks:
    - claude-sonnet: [gpt-4o, haiku]
LITECFG
    log "LiteLLM config 생성 → $EXTERNAL_DIR/litellm-config.yaml"
    warn "시작: docker run -v $EXTERNAL_DIR/litellm-config.yaml:/app/config.yaml -p 4000:4000 ghcr.io/berriai/litellm:main-stable --config /app/config.yaml"
  else
    log "litellm-proxy 이미 존재"
  fi
}

# ─── 6. 설치 상태 리포트 ─────────────────────────────────────
report() {
  section "설치 상태 리포트"
  
  echo ""
  echo "  NPM 패키지: $(npm list --depth=0 2>/dev/null | wc -l) 설치됨"
  echo "  외부 기술: $(ls "$EXTERNAL_DIR" 2>/dev/null | wc -l) 클론됨"
  echo "  스킬 링크: $(ls "$SKILLS_DIR" 2>/dev/null | wc -l) 연결됨"
  echo "  로그: $LOG_FILE"
  echo ""
  
  # 참조만 필요한 기술 (설치 불필요)
  echo "  ─ 참조만 (설치 불필요) ─"
  echo "  TurboQuant, RLCF-Scientific-Taste, JHU-Agentic-AI"
  echo "  Vibe-Physics, Flash-MoE, xMemory (패턴만 적용)"
  echo "  NotebookLM-Importer (Chrome 확장 → 브라우저에서 설치)"
  echo "  NvidiaAIStudio (NVIDIA GPU 필요 시 별도 설치)"
  echo ""
}

# ─── 메인 ────────────────────────────────────────────────────
MODE="${1:-all}"

echo "╔═══════════════════════════════════════════════════════════════╗"
echo "║  Records AI — 74 외부기술 자동 설치 스크립트                ║"
echo "║  모드: $MODE                                                ║"
echo "╚═══════════════════════════════════════════════════════════════╝"

case "$MODE" in
  all)     install_npm; install_pip; install_binaries; install_skills; install_docker; report ;;
  npm)     install_npm ;;
  pip)     install_pip ;;
  bin)     install_binaries ;;
  skills)  install_skills ;;
  docker)  install_docker ;;
  report)  report ;;
  *)       echo "사용법: $0 [all|npm|pip|bin|skills|docker|report]"; exit 1 ;;
esac

log "설치 완료! 로그: $LOG_FILE"

# Harness (85)
clone_skill "harness" "https://github.com/revfactory/harness"
clone_skill "harness-100" "https://github.com/revfactory/harness-100"
clone_skill "claude-code-harness" "https://github.com/revfactory/claude-code-harness"
