# ============================================================
#  Records AI Workspace — PowerShell UTF-8 환경 설정
#
#  사용법:
#    .\setup-utf8.ps1        (최초 1회 실행)
#    .\start.ps1             (서버 시작)
# ============================================================

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  Records AI Workspace - UTF-8 환경 설정" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""

# 1) 콘솔 출력 인코딩 → UTF-8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

# 2) 코드페이지 변경
chcp 65001 | Out-Null

# 3) 환경변수 설정
$env:NODE_OPTIONS = "--experimental-default-type=module"
$env:NODE_NO_WARNINGS = "1"
$env:PYTHONIOENCODING = "utf-8"
$env:PYTHONUTF8 = "1"
$env:LANG = "ko_KR.UTF-8"

Write-Host "  [OK] 콘솔 인코딩: UTF-8" -ForegroundColor Green
Write-Host "  [OK] Node.js 환경변수 설정됨" -ForegroundColor Green
Write-Host "  [OK] Python 인코딩: UTF-8" -ForegroundColor Green
Write-Host ""

# 4) 영구 설정 안내
Write-Host "  [안내] PowerShell 프로필에 영구 적용하려면:" -ForegroundColor Yellow
Write-Host "    notepad `$PROFILE" -ForegroundColor Gray
Write-Host "    아래 내용을 추가하세요:" -ForegroundColor Gray
Write-Host '    [Console]::OutputEncoding = [System.Text.Encoding]::UTF8' -ForegroundColor Gray
Write-Host '    $OutputEncoding = [System.Text.Encoding]::UTF8' -ForegroundColor Gray
Write-Host ""

# 5) Windows Terminal 확인
if ($env:WT_SESSION) {
    Write-Host "  [OK] Windows Terminal 감지됨 — 한글 표시 최적" -ForegroundColor Green
} else {
    Write-Host "  [권장] Windows Terminal 사용을 권장합니다" -ForegroundColor Yellow
    Write-Host "         Microsoft Store에서 'Windows Terminal' 검색 설치" -ForegroundColor Gray
}
Write-Host ""

# 6) 테스트 출력
Write-Host "  한글 테스트: 기록관리 AI 에이전트 워크스페이스 🤖" -ForegroundColor White
Write-Host "  특수문자: ✅ ❌ 📋 ⚖️ 🏷️ 📅 🔍 📊 🧠" -ForegroundColor White
Write-Host ""

if ($args -contains "test") {
    Write-Host "  [테스트] Node.js 한글 출력 확인:" -ForegroundColor Cyan
    node -e "console.log('  Node.js 한글: 기록관리 AI 에이전트 워크스페이스')"
    Write-Host ""
}

Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  UTF-8 설정 완료!" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "  서버 시작: npm run dev" -ForegroundColor White
Write-Host "  또는: start.bat" -ForegroundColor White
Write-Host ""
