@echo off
echo.
echo === Records AI Setup ===
echo.
node --version
if errorlevel 1 (
  echo ERROR: Node.js not installed
  echo Download from https://nodejs.org
  pause
  exit /b 1
)
echo.
echo Installing packages...
call npm install
echo.
echo Creating folders...
if not exist data\logs mkdir data\logs
if not exist data\exports mkdir data\exports
if not exist data\ontology mkdir data\ontology
if not exist data\vectors mkdir data\vectors
if not exist data\pending-ingestion mkdir data\pending-ingestion
if not exist data\obsidian-vault mkdir data\obsidian-vault
echo.
echo === Setup Done ===
echo Run: npm run dev
pause
