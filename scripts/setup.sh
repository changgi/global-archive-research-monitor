#!/bin/bash
# =============================================
# Records AI Workspace — 초기 설정 스크립트
# =============================================

set -e

echo "🚀 Records AI Agent Workspace 초기 설정"
echo "========================================="

# 1) Node.js 버전 확인
NODE_VERSION=$(node -v 2>/dev/null || echo "none")
echo "📌 Node.js: $NODE_VERSION"

if [[ "$NODE_VERSION" == "none" ]]; then
  echo "❌ Node.js가 설치되어 있지 않습니다. v20+ 를 설치하세요."
  exit 1
fi

# 2) 의존성 설치
echo ""
echo "📦 의존성 설치 중..."
npm install

# 3) 데이터 디렉토리 생성
echo ""
echo "📁 데이터 디렉토리 생성..."
mkdir -p data/logs data/vectors

# 4) 환경 변수 설정
if [ ! -f .env ]; then
  echo ""
  echo "⚙️  .env 파일 생성..."
  cp .env.example .env
  echo "   → .env 파일을 열어 API 키를 입력하세요."
fi

# 5) DB 초기화 및 시드
echo ""
echo "🗄️  데이터베이스 초기화..."
npx tsx scripts/db-seed.ts

# 6) 스킬 유효성 검사
echo ""
echo "🔍 스킬 유효성 검사..."
echo "   (서버 실행 시 자동 수행)"

echo ""
echo "========================================="
echo "✅ 설정 완료!"
echo ""
echo "시작하려면:"
echo "  npm run dev     — 개발 서버 실행"
echo "  npm run dashboard — 대시보드 UI 실행"
echo ""
echo "슬래시 커맨드:"
echo "  /classify  — 기록물 자동 분류"
echo "  /legal     — 공공기록물법 법률 자문"
echo "  /research  — 아카이브 연구 검색"
echo "  /retention — 보존기간 산정"
echo "  /review    — 코드 리뷰"
echo "========================================="
