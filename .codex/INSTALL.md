# Codex 설치 가이드

## macOS/Linux
```bash
git clone https://github.com/records-ai-workspace.git ~/.codex/records-ai
mkdir -p ~/.agents/skills
ln -s ~/.codex/records-ai/skills ~/.agents/skills/records-ai
```

## Windows
```cmd
git clone https://github.com/records-ai-workspace.git %USERPROFILE%\.codex\records-ai
mkdir %USERPROFILE%\.agents\skills
mklink /D %USERPROFILE%\.agents\skills\records-ai %USERPROFILE%\.codex\records-ai\skills
```

## 확인
Codex를 재시작하면 AGENTS.md와 skills/ 디렉토리가 자동 감지됩니다.
