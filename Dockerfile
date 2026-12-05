# =============================================
# Records AI Agent Workspace — Dockerfile
# v3.2.1 | 85 tech | 20 skills | 180 API
# =============================================
FROM node:22-slim

WORKDIR /app

# Dependencies
COPY package*.json ./
RUN npm install --ignore-scripts && npm install sql.js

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
