#!/usr/bin/env bash
set -euo pipefail

echo ""
echo "╔═══════════════════════════════════════════════════════════════╗"
echo "║  Records AI — 전체 의존성 한번에 설치 (Linux/macOS)         ║"
echo "╚═══════════════════════════════════════════════════════════════╝"
echo ""

# ─── 1. NPM ───
echo "[1/4] NPM 패키지 설치 중..."
npm install || npm install --ignore-scripts
npm install sql.js --save 2>/dev/null || true
echo "[✅] NPM 완료"

# ─── 2. Python ───
echo ""
echo "[2/4] Python 패키지 설치 중..."
if command -v python3 &>/dev/null; then
  if [ ! -d ".venv" ]; then
    python3 -m venv .venv
    echo "[✅] 가상환경 생성"
  fi
  source .venv/bin/activate 2>/dev/null || true
  pip install -r requirements.txt 2>/dev/null || pip install -r requirements-minimal.txt
  echo "[✅] PIP 완료"
else
  echo "[⚠️] Python 미설치 — Python 없이도 핵심 기능 동작"
fi

# ─── 3. 외부기술 ───
echo ""
echo "[3/4] 외부기술 설치 중..."
if [ -x scripts/install-external-tech.sh ]; then
  ./scripts/install-external-tech.sh skills
fi
echo "[✅] 외부기술 완료"

# ─── 4. 환경변수 ───
echo ""
echo "[4/4] 환경변수 확인..."
if [ ! -f .env ]; then
  cp .env.example .env
  echo "[✅] .env 생성됨 — API 키를 설정해주세요!"
else
  echo "[✅] .env 이미 존재"
fi

echo ""
echo "╔═══════════════════════════════════════════════════════════════╗"
echo "║  설치 완료! → npm run dev                                   ║"
echo "╚═══════════════════════════════════════════════════════════════╝"
