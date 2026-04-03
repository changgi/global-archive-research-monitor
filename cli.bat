@echo off
if "%1"=="start" npm run dev
if "%1"=="test" npx vitest run
if "%1"=="build" npx tsc --noEmit
if "%1"=="demo" npx tsx scripts/demo.ts
if "%1"=="" echo Usage: cli.bat [start/test/build/demo]
