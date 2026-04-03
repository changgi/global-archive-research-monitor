@echo off
chcp 65001 >nul 2>&1
setlocal EnableDelayedExpansion

echo.
echo ============================================================
echo   Records AI - Install All Dependencies (Windows)
echo ============================================================
echo.

:: --- Step 1: Check Node.js ---
where node >nul 2>&1 || (
    echo [ERROR] Node.js not installed - https://nodejs.org
    pause
    exit /b 1
)
for /f "tokens=*" %%i in ('node -v') do echo [OK] Node.js %%i

:: --- Step 2: NPM packages ---
echo.
echo [1/4] Installing NPM packages...
echo.
call npm install --ignore-scripts 2>nul
if errorlevel 1 (
    echo [WARN] Retrying with --force...
    call npm install --ignore-scripts --force 2>nul
)
call npm install sql.js --save 2>nul
echo [OK] NPM packages done

:: --- Step 3: Python packages ---
echo.
echo [2/4] Installing Python packages...
echo.
where python >nul 2>&1 || (
    echo [WARN] Python not installed - https://python.org
    echo        Core features work without Python.
    goto :skip_pip
)
for /f "tokens=*" %%i in ('python --version') do echo [OK] %%i

if not exist ".venv" (
    echo [+] Creating virtual environment...
    python -m venv .venv
)

if exist ".venv\Scripts\activate.bat" (
    call .venv\Scripts\activate.bat
    echo [OK] Virtual environment activated
)

pip install -r requirements.txt 2>nul
if errorlevel 1 (
    echo [WARN] Full install failed - trying minimal...
    pip install -r requirements-minimal.txt 2>nul
)
echo [OK] Python packages done

:skip_pip

:: --- Step 4: External tech (git clone) ---
echo.
echo [3/4] Installing external skills...
echo.
where git >nul 2>&1 || (
    echo [WARN] Git not installed - https://git-scm.com
    goto :skip_skills
)

if not exist "external" mkdir external

call :clone_repo claude-scientific-skills https://github.com/K-Dense-AI/claude-scientific-skills
call :clone_repo pm-skills https://github.com/phuryn/pm-skills
call :clone_repo memento-skills https://github.com/Memento-Teams/Memento-Skills
call :clone_repo proofshot https://github.com/AmElmo/proofshot
call :clone_repo feynman https://github.com/getcompanion-ai/feynman
call :clone_repo ai-scientist-v2 https://github.com/SakanaAI/AI-Scientist-v2
call :clone_repo gov-chat-bot https://github.com/sinmb79/Gov-chat-bot
call :clone_repo memory-decay https://github.com/memory-decay/claude-code-memory-decay

echo [OK] External skills done

:skip_skills

:: --- Step 5: Environment file ---
echo.
echo [4/4] Checking environment file...
echo.
if not exist ".env" (
    copy .env.example .env >nul 2>&1
    echo [OK] .env created - Please set your API keys!
    echo      Open .env file and set ANTHROPIC_API_KEY
) else (
    echo [OK] .env already exists
)

:: --- Done ---
echo.
echo ============================================================
echo   Installation complete!
echo.
echo   Start server:  npm run dev
echo   Health check:  http://localhost:3200/health
echo   API docs:      http://localhost:3200/api/docs
echo ============================================================
echo.

endlocal
pause
exit /b 0

:: --- Helper: git clone ---
:clone_repo
if exist "external\%~1" (
    echo [OK] %~1 exists - pulling...
    pushd "external\%~1"
    git pull --quiet 2>nul
    popd
) else (
    echo [+] Cloning %~1...
    git clone --depth 1 %~2 "external\%~1" 2>nul
    if errorlevel 1 (echo [WARN] %~1 clone failed) else (echo [OK] %~1 done)
)
goto :eof
