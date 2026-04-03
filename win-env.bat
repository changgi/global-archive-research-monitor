@echo off
echo ============================================
echo  Records AI - Environment Setup
echo ============================================
echo.
if not exist .env (
  copy .env.example .env
  echo [OK] .env created from .env.example
) else (
  echo [OK] .env already exists
)
echo.
echo Edit .env and set your API keys:
echo   ANTHROPIC_API_KEY
echo   SUPABASE_URL
echo   SUPABASE_ANON_KEY
echo.
pause
