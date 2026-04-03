@echo off
if "%1"=="start" npx pm2 start ecosystem.config.cjs
if "%1"=="stop" npx pm2 stop all
if "%1"=="restart" npx pm2 restart all
if "%1"=="status" npx pm2 status
if "%1"=="logs" npx pm2 logs
if "%1"=="" echo Usage: pm2.bat [start/stop/restart/status/logs]
