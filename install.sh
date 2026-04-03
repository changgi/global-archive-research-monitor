#!/bin/bash
# ============================================================
#  Records AI Workspace — 크로스플랫폼 설치 스크립트
#
#  사용법:
#    ./install.sh claude     # Claude Code 플러그인 설치
#    ./install.sh cursor     # Cursor 스킬 설치
#    ./install.sh codex      # Codex 스킬 설치
#    ./install.sh opencode   # OpenCode 스킬 설치
#    ./install.sh all        # 전체 설치
# ============================================================

set -e
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

install_claude() {
  echo "🔧 Claude Code 플러그인 설치..."
  if [ -d "$HOME/.claude/skills" ]; then
    ln -sf "$SCRIPT_DIR/skills" "$HOME/.claude/skills/records-ai"
    echo "  ✅ Skills 심볼릭 링크 생성: ~/.claude/skills/records-ai"
  fi
  echo "  📋 또는: /plugin marketplace add records-ai-workspace"
  echo ""
}

install_cursor() {
  echo "🔧 Cursor 스킬 설치..."
  mkdir -p "$HOME/.cursor/skills"
  ln -sf "$SCRIPT_DIR/skills" "$HOME/.cursor/skills/records-ai"
  cp "$SCRIPT_DIR/AGENTS.md" "$HOME/.cursor/AGENTS.md" 2>/dev/null || true
  echo "  ✅ Cursor 설치 완료: ~/.cursor/skills/records-ai"
  echo ""
}

install_codex() {
  echo "🔧 Codex 스킬 설치..."
  mkdir -p "$HOME/.agents/skills"
  ln -sf "$SCRIPT_DIR/skills" "$HOME/.agents/skills/records-ai"
  echo "  ✅ Codex 설치 완료: ~/.agents/skills/records-ai"
  echo ""
}

install_opencode() {
  echo "🔧 OpenCode 스킬 설치..."
  mkdir -p "$HOME/.config/opencode/skills"
  for skill_dir in "$SCRIPT_DIR/skills"/*/; do
    skill_name=$(basename "$skill_dir")
    ln -sf "$skill_dir" "$HOME/.config/opencode/skills/$skill_name"
  done
  echo "  ✅ OpenCode 설치 완료: ~/.config/opencode/skills/"
  echo ""
}

case "${1:-all}" in
  claude)   install_claude ;;
  cursor)   install_cursor ;;
  codex)    install_codex ;;
  opencode) install_opencode ;;
  all)
    install_claude
    install_cursor
    install_codex
    install_opencode
    echo "✅ 전체 플랫폼 설치 완료!"
    ;;
  *)
    echo "사용법: $0 {claude|cursor|codex|opencode|all}"
    exit 1
    ;;
esac
