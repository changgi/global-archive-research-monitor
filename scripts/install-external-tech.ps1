#Requires -Version 5.1
# ═══════════════════════════════════════════════════════════════
# Records AI Agent Workspace — 74 외부기술 자동 설치 (PowerShell)
# 사용법: .\scripts\install-external-tech.ps1 [-Mode all|npm|pip|bin|skills|docker|report]
# ═══════════════════════════════════════════════════════════════

[CmdletBinding()]
param(
    [ValidateSet('all','npm','pip','bin','skills','docker','report')]
    [string]$Mode = 'all'
)

$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$PSDefaultParameterValues['*:Encoding'] = 'utf8'

$InstallDir = Split-Path -Parent (Split-Path -Parent $PSCommandPath)
$SkillsDir = Join-Path $InstallDir '.claude\skills'
$ExternalDir = Join-Path $InstallDir 'external'
$LogDir = Join-Path $InstallDir 'data\logs'

New-Item -ItemType Directory -Path $SkillsDir, $ExternalDir, $LogDir -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $InstallDir 'data\pending-ingestion') -Force | Out-Null

function Write-OK($msg)   { Write-Host "[✅] $msg" -ForegroundColor Green }
function Write-Warn($msg)  { Write-Host "[⚠️] $msg" -ForegroundColor Yellow }
function Write-Fail($msg)  { Write-Host "[❌] $msg" -ForegroundColor Red }
function Write-Section($msg) { Write-Host "`n═══ $msg ═══`n" -ForegroundColor Cyan }

# ─── 1. NPM 패키지 ────────────────────────────────────────
function Install-NpmPackages {
    Write-Section "NPM 패키지 설치"
    
    $packages = @(
        @{name='@openai/codex-sdk';      desc='69: Codex SDK'}
        @{name='@anthropic-ai/agent-sdk'; desc='70: Claude Agent SDK'}
        @{name='litellm';                 desc='64: LiteLLM JS'}
        @{name='chromadb';                desc='60: ChromaDB'}
        @{name='nanoid';                  desc='유틸리티'}
    )
    
    foreach ($pkg in $packages) {
        $installed = npm list $pkg.name 2>$null
        if ($LASTEXITCODE -eq 0) {
            Write-OK "$($pkg.name) 이미 설치됨"
        } else {
            Write-Host "[+] $($pkg.name) 설치 중... ($($pkg.desc))"
            npm install $pkg.name --save 2>$null
            if ($LASTEXITCODE -eq 0) { Write-OK "$($pkg.name) 설치 완료" }
            else { Write-Warn "$($pkg.name) 설치 실패 (선택사항)" }
        }
    }
}

# ─── 2. PIP 패키지 ────────────────────────────────────────
function Install-PipPackages {
    Write-Section "PIP 패키지 설치"
    
    $packages = @('litellm','browser-use','chromadb','fastapi','uvicorn','sentence-transformers','pyyaml')
    
    foreach ($pkg in $packages) {
        $check = pip show $pkg 2>$null
        if ($LASTEXITCODE -eq 0) {
            Write-OK "$pkg 이미 설치됨"
        } else {
            Write-Host "[+] $pkg 설치 중..."
            pip install $pkg 2>$null
            if ($LASTEXITCODE -eq 0) { Write-OK "$pkg 설치 완료" }
            else { Write-Warn "$pkg 설치 실패" }
        }
    }
}

# ─── 3. 바이너리 ──────────────────────────────────────────
function Install-Binaries {
    Write-Section "바이너리 도구 확인"
    
    @('codex','hf-mount','termaid','rustunnel','grok') | ForEach-Object {
        if (Get-Command $_ -ErrorAction SilentlyContinue) {
            Write-OK "$_ 설치됨"
        } else {
            Write-Warn "$_ 미설치 — 수동 설치 필요"
        }
    }
    
    if (-not (Get-Command codex -ErrorAction SilentlyContinue)) {
        Write-Host "[+] codex CLI 설치 중..."
        npm i -g @openai/codex 2>$null
    }
}

# ─── 4. 에이전트 스킬 ────────────────────────────────────
function Install-Skills {
    Write-Section "에이전트 스킬 설치 (git clone)"
    
    $skills = @{
        'claude-scientific-skills' = 'https://github.com/K-Dense-AI/claude-scientific-skills'
        'pm-skills'               = 'https://github.com/phuryn/pm-skills'
        'memento-skills'          = 'https://github.com/Memento-Teams/Memento-Skills'
        'proofshot'               = 'https://github.com/AmElmo/proofshot'
        'feynman'                 = 'https://github.com/getcompanion-ai/feynman'
        'ai-scientist-v2'         = 'https://github.com/SakanaAI/AI-Scientist-v2'
        'gov-chat-bot'            = 'https://github.com/sinmb79/Gov-chat-bot'
        'memory-decay'            = 'https://github.com/memory-decay/claude-code-memory-decay'
    }
    
    foreach ($name in $skills.Keys) {
        $target = Join-Path $ExternalDir $name
        if (Test-Path $target) {
            Write-OK "$name 이미 존재 → git pull"
            Push-Location $target; git pull --quiet 2>$null; Pop-Location
        } else {
            Write-Host "[+] $name 클론 중..."
            git clone --depth 1 $skills[$name] $target 2>$null
            if ($LASTEXITCODE -eq 0) { Write-OK "$name 클론 완료" }
            else { Write-Warn "$name 클론 실패" }
        }
    }
}

# ─── 5. Docker ────────────────────────────────────────────
function Install-Docker {
    Write-Section "Docker 서비스 설정"
    
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        Write-Warn "Docker Desktop 미설치 — https://docs.docker.com/desktop/install/windows-install/"
        return
    }
    
    $configPath = Join-Path $ExternalDir 'litellm-config.yaml'
    if (-not (Test-Path $configPath)) {
        @"
model_list:
  - model_name: claude-sonnet
    litellm_params:
      model: anthropic/claude-sonnet-4-20250514
      api_key: os.environ/ANTHROPIC_API_KEY
  - model_name: gpt-4o
    litellm_params:
      model: openai/gpt-4o
      api_key: os.environ/OPENAI_API_KEY
router_settings:
  routing_strategy: least-busy
  num_retries: 3
  fallbacks:
    - claude-sonnet: [gpt-4o]
"@ | Out-File -FilePath $configPath -Encoding utf8
        Write-OK "LiteLLM config 생성 완료"
    } else {
        Write-OK "LiteLLM config 이미 존재"
    }
}

# ─── 6. 리포트 ────────────────────────────────────────────
function Show-Report {
    Write-Section "설치 상태 리포트"
    
    $npmCount = (npm list --depth=0 2>$null | Select-String "─").Count
    $extCount = (Get-ChildItem $ExternalDir -Directory -ErrorAction SilentlyContinue).Count
    
    Write-Host "  NPM 패키지: ${npmCount}개 설치됨"
    Write-Host "  외부 기술: ${extCount}개 클론됨"
    Write-Host ""
    Write-Host "  참조만 (설치 불필요):" -ForegroundColor Gray
    Write-Host "  TurboQuant, RLCF, JHU, Vibe-Physics, Flash-MoE" -ForegroundColor Gray
    Write-Host "  xMemory, NvidiaAIStudio (패턴만 적용)" -ForegroundColor Gray
}

# ─── 메인 ─────────────────────────────────────────────────
Write-Host ""
Write-Host "╔═══════════════════════════════════════════════════════════════╗" -ForegroundColor Blue
Write-Host "║  Records AI — 74 외부기술 자동 설치 (PowerShell)            ║" -ForegroundColor Blue
Write-Host "║  모드: $Mode                                                 " -ForegroundColor Blue
Write-Host "╚═══════════════════════════════════════════════════════════════╝" -ForegroundColor Blue

switch ($Mode) {
    'all'    { Install-NpmPackages; Install-PipPackages; Install-Binaries; Install-Skills; Install-Docker; Show-Report }
    'npm'    { Install-NpmPackages }
    'pip'    { Install-PipPackages }
    'bin'    { Install-Binaries }
    'skills' { Install-Skills }
    'docker' { Install-Docker }
    'report' { Show-Report }
}

Write-Host "`n설치 완료!" -ForegroundColor Green
