# OpenCode 설치 가이드

## macOS/Linux
```bash
git clone https://github.com/records-ai-workspace.git ~/.records-ai
mkdir -p ~/.config/opencode/skills
ln -s ~/.records-ai/skills/* ~/.config/opencode/skills/
```

## Windows
```cmd
git clone https://github.com/records-ai-workspace.git %USERPROFILE%\.records-ai
mkdir %USERPROFILE%\.config\opencode\skills
for /D %d in (%USERPROFILE%\.records-ai\skills\*) do mklink /D %USERPROFILE%\.config\opencode\skills\%~nd %d
```

## 확인
OpenCode를 재시작하면 skills가 자동 감지됩니다.
