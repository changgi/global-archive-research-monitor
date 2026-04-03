#Requires -Version 5.1
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'Continue'

Write-Host ""
Write-Host "╔═══════════════════════════════════════════════════════════════╗" -ForegroundColor Blue
Write-Host "║  Records AI — 전체 의존성 한번에 설치 (PowerShell)          ║" -ForegroundColor Blue
Write-Host "╚═══════════════════════════════════════════════════════════════╝" -ForegroundColor Blue

# 1. NPM
Write-Host "`n[1/4] NPM 패키지 설치..." -ForegroundColor Cyan
npm install --ignore-scripts 2>$null
npm install sql.js --save 2>$null
Write-Host "[✅] NPM 완료" -ForegroundColor Green

# 2. Python
Write-Host "`n[2/4] Python 패키지 설치..." -ForegroundColor Cyan
if (Get-Command python -ErrorAction SilentlyContinue) {
    if (-not (Test-Path ".venv")) {
        python -m venv .venv
    }
    & .\.venv\Scripts\Activate.ps1 2>$null
    pip install -r requirements.txt 2>$null
    if ($LASTEXITCODE -ne 0) { pip install -r requirements-minimal.txt }
    Write-Host "[✅] PIP 완료" -ForegroundColor Green
} else {
    Write-Host "[⚠️] Python 미설치" -ForegroundColor Yellow
}

# 3. 외부기술
Write-Host "`n[3/4] 외부기술 설치..." -ForegroundColor Cyan
if (Test-Path "scripts\install-external-tech.ps1") {
    & .\scripts\install-external-tech.ps1 -Mode skills
}

# 4. 환경변수
Write-Host "`n[4/4] 환경변수 확인..." -ForegroundColor Cyan
if (-not (Test-Path ".env")) {
    Copy-Item .env.example .env
    Write-Host "[✅] .env 생성 — API 키 설정 필요" -ForegroundColor Green
}

Write-Host "`n설치 완료! → npm run dev" -ForegroundColor Green
