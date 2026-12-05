# =============================================
# Records AI Agent Workspace — Dockerfile
# v3.2.1 | 85 tech | 20 skills | 180 API
# =============================================
FROM node:22-slim

WORKDIR /app

# Dependencies
# 주의: --ignore-scripts로 설치하면 better-sqlite3 네이티브 바이너리가 없어
# sql.js 폴백으로 떨어지고, 폴백 어댑터가 미완성이라 서버가 기동 직후 죽는다.
# node:22-slim에서는 prebuild-install이 미리 빌드된 바이너리를 내려받으므로
# 설치 스크립트를 그대로 실행한다.
COPY package*.json ./
# postinstall(check-sqlite.js)이 의존성 설치 단계에서 돌기 때문에 먼저 복사한다.
COPY scripts/check-sqlite.js scripts/
RUN npm ci --no-audit --no-fund

# Source
COPY . .

# Data directories
RUN mkdir -p data/logs data/exports data/pending-ingestion data/obsidian-vault data/vectors data/ontology

# Build
RUN npx tsc --noEmit || true

# 컨테이너 밖(호스트 포트 매핑)에서 접근하려면 0.0.0.0 바인딩이 필요하다.
# 앱 기본값은 127.0.0.1이므로 여기서만 연다.
ENV HOST=0.0.0.0
EXPOSE 3200

HEALTHCHECK --interval=30s --timeout=10s --retries=3 \
  CMD curl -f http://localhost:3200/health || exit 1

# tsx 4.x는 --loader 대신 --import로 로드해야 한다 (Node 20.6+)
CMD ["node", "--import", "tsx", "src/index.ts"]
