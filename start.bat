@echo off
REM Board Game Money Tracker - Quick Start Script for Windows

echo 💰 Starting Board Game Money Tracker...

REM Check if virtual environment exists
if not exist "venv" (
    echo Creating virtual environment...
    python -m venv venv
)

REM Activate virtual environment
echo Activating virtual environment...
call venv\Scripts\activate.bat

REM Install dependencies if needed
echo Checking dependencies...
pip install -r requirements.txt

REM Get local IP address
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /C:"IPv4"') do (
    set LOCAL_IP=%%a
    goto :found_ip
)
:found_ip
set LOCAL_IP=%LOCAL_IP: =%

echo.
echo 🚀 Starting server...
echo 📱 Local access: http://localhost:5001
echo 📱 Network access: http://%LOCAL_IP%:5001
echo.
echo Press Ctrl+C to stop the server
echo.

REM Start the application
python app.py

pause 