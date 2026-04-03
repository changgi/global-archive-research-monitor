@echo off
echo WARNING: This will delete all local data
set /p confirm=Type YES to confirm: 
if not "%confirm%"=="YES" goto end
if exist data\records.db del data\records.db
if exist data\records.db-journal del data\records.db-journal
if exist data\ontology\facts.json del data\ontology\facts.json
if exist data\vectors\index.json del data\vectors\index.json
echo [OK] Database reset complete
:end
pause
