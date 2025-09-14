@echo off
REM Board Game Money Tracker - Windows Build Script

echo 🚀 Building Board Game Money Tracker for Windows...

REM Check if virtual environment exists
if not exist "venv" (
    echo Creating virtual environment...
    python -m venv venv
)

REM Activate virtual environment
echo Activating virtual environment...
call venv\Scripts\activate.bat

REM Install dependencies
echo Installing dependencies...
pip install -r requirements.txt

REM Clean previous builds
echo Cleaning previous builds...
if exist "build" rmdir /s /q build
if exist "dist" rmdir /s /q dist

REM Build the executable
echo Building executable with PyInstaller...
pyinstaller --onefile ^
    --windowed ^
    --name "BoardGameMoneyTracker" ^
    --add-data "templates;templates" ^
    --add-data "static;static" ^
    --icon "static/icon.ico" ^
    --hidden-import "eventlet" ^
    --hidden-import "eventlet.hubs" ^
    --hidden-import "eventlet.hubs.epolls" ^
    --hidden-import "eventlet.hubs.kqueue" ^
    --hidden-import "eventlet.hubs.selects" ^
    --hidden-import "dns" ^
    --hidden-import "dns.resolver" ^
    app.py

REM Check if build was successful
if exist "dist\BoardGameMoneyTracker.exe" (
    echo ✅ Build successful!
    echo 📁 Executable location: dist\BoardGameMoneyTracker.exe
    echo.
    echo To run the application:
    echo 1. Double-click dist\BoardGameMoneyTracker.exe
    echo 2. Or run: dist\BoardGameMoneyTracker.exe
    echo.
    echo The app will be available at:
    echo    Local: http://localhost:5001
    echo    Network: http://^<your-ip^>:5001
) else (
    echo ❌ Build failed!
    pause
    exit /b 1
)

pause 