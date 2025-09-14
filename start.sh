#!/bin/bash

# Board Game Money Tracker - Quick Start Script

echo "💰 Starting Board Game Money Tracker..."

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
echo "Activating virtual environment..."
source venv/bin/activate

# Install dependencies if needed
echo "Checking dependencies..."
pip install -r requirements.txt

# Get local IP address
LOCAL_IP=$(ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -n 1)

echo ""
echo "🚀 Starting server..."
echo "📱 Local access: http://localhost:5001"
echo "📱 Network access: http://$LOCAL_IP:5001"
echo ""
echo "Press Ctrl+C to stop the server"
echo ""

# Start the application
python3 app.py 