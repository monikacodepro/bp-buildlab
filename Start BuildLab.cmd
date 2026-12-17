@echo off
setlocal
cd /d "%~dp0"
node -e "fetch('http://localhost:5173/',{signal:AbortSignal.timeout(2000)}).then(r=>r.text()).then(t=>process.exit(t.includes('BP BuildLab')?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 (
  start "" "http://localhost:5173/"
  exit /b 0
)
echo Keep this window open while using BP BuildLab.
call npm.cmd run dev -- --port 5173 --strictPort --open
if errorlevel 1 pause
