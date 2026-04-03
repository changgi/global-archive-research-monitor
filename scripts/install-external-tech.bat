@echo off
chcp 65001 >nul 2>&1
setlocal EnableDelayedExpansion

set "MODE=%~1"
if "%MODE%"=="" set "MODE=all"

echo.
echo ============================================================
echo   Records AI - External Tech Installer (Windows)
echo   Mode: %MODE%
echo ============================================================
echo.

if "%MODE%"=="all"    goto :do_all
if "%MODE%"=="npm"    goto :do_npm
if "%MODE%"=="pip"    goto :do_pip
if "%MODE%"=="skills" goto :do_skills
if "%MODE%"=="report" goto :do_report

echo Usage: %~nx0 [all^|npm^|pip^|skills^|report]
goto :eof

:do_all
call :do_npm
call :do_pip
call :do_skills
call :do_report
goto :done

:do_npm
echo.
echo === NPM Packages ===
call :npm_pkg "@openai/codex-sdk"
call :npm_pkg "@anthropic-ai/agent-sdk"
call :npm_pkg "litellm"
call :npm_pkg "chromadb"
goto :eof

:npm_pkg
npm list %~1 >nul 2>&1 && (echo [OK] %~1) || (
    echo [+] Installing %~1...
    npm install %~1 --save >nul 2>&1 && echo [OK] %~1 || echo [WARN] %~1 failed
)
goto :eof

:do_pip
echo.
echo === PIP Packages ===
where python >nul 2>&1 || (echo [WARN] Python not found & goto :eof)
pip install litellm chromadb fastapi uvicorn pyyaml requests sentence-transformers 2>nul
echo [OK] PIP packages done
goto :eof

:do_skills
echo.
echo === Agent Skills (git clone) ===
if not exist "external" mkdir external
call :clone_repo claude-scientific-skills https://github.com/K-Dense-AI/claude-scientific-skills
call :clone_repo pm-skills https://github.com/phuryn/pm-skills
call :clone_repo memento-skills https://github.com/Memento-Teams/Memento-Skills
call :clone_repo feynman https://github.com/getcompanion-ai/feynman
call :clone_repo gov-chat-bot https://github.com/sinmb79/Gov-chat-bot
call :clone_repo memory-decay https://github.com/memory-decay/claude-code-memory-decay
goto :eof

:clone_repo
if exist "external\%~1" (
    echo [OK] %~1 exists
) else (
    echo [+] Cloning %~1...
    git clone --depth 1 %~2 "external\%~1" 2>nul
    if errorlevel 1 (echo [WARN] %~1 failed) else (echo [OK] %~1 done)
)
goto :eof

:do_report
echo.
echo === Install Report ===
echo   NPM: see npm list --depth=0
set /a ext=0
if exist "external" for /d %%d in (external\*) do set /a ext+=1
echo   External tech: %ext% cloned
echo   Reference only: TurboQuant, RLCF, JHU, xMemory (no install needed)
goto :eof

:done
echo.
echo [OK] All done!
endlocal
