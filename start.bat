@echo off
setlocal
cd /d "%~dp0"

if not exist "src\api\.env" (
  echo Missing src\api\.env. Copy src\api\.env.example there and set your MySQL credentials.
  pause
  exit /b 1
)

where docker >nul 2>nul
if errorlevel 1 (
  echo Docker CLI was not found. Install Docker Desktop, then run this script again.
  pause
  exit /b 1
)

docker info >nul 2>nul
if errorlevel 1 (
  if not exist "%ProgramFiles%\Docker\Docker\Docker Desktop.exe" (
    echo Docker Desktop is not running and was not found at:
    echo %ProgramFiles%\Docker\Docker\Docker Desktop.exe
    echo Start Docker Desktop manually, then run this script again.
    pause
    exit /b 1
  )
  echo Starting Docker Desktop...
  start "" "%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
  echo Waiting for Docker Desktop to be ready...
  powershell -NoProfile -ExecutionPolicy Bypass -Command "$deadline = (Get-Date).AddMinutes(3); do { docker info *> $null; if ($LASTEXITCODE -eq 0) { exit 0 }; Start-Sleep -Seconds 3 } while ((Get-Date) -lt $deadline); exit 1"
  if errorlevel 1 (
    echo Docker Desktop did not become ready within 3 minutes.
    pause
    exit /b 1
  )
)

docker compose up --build -d
if errorlevel 1 (
  echo Failed to start the app. Check Docker Desktop, database settings, and MySQL connectivity.
  pause
  exit /b 1
)

echo Waiting for the API and UI to connect to MySQL...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$deadline = (Get-Date).AddMinutes(3); do { try { $response = Invoke-WebRequest -Uri 'http://localhost:3000/pgf/api/categories' -UseBasicParsing -TimeoutSec 3; if ($response.StatusCode -eq 200) { exit 0 } } catch {}; Start-Sleep -Seconds 2 } while ((Get-Date) -lt $deadline); exit 1"
if errorlevel 1 (
  echo The app did not become ready. Recent container logs:
  docker compose logs --tail 50
  pause
  exit /b 1
)

start "" "http://localhost:3000"
echo Personal Goal Financial is running at http://localhost:3000
