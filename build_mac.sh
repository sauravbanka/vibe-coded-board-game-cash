#!/bin/bash

# Board Game Money Tracker - macOS Build Script

echo "🚀 Building Board Game Money Tracker for macOS..."

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo "Creating virtual environment..."
    python3 -m venv venv
fi

# Activate virtual environment
echo "Activating virtual environment..."
source venv/bin/activate

# Install dependencies
echo "Installing dependencies..."
pip install -r requirements.txt

# Clean previous builds
echo "Cleaning previous builds..."
rm -rf build dist

# Build the executable
echo "Building executable with PyInstaller..."
pyinstaller --onefile \
    --windowed \
    --name "BoardGameMoneyTracker" \
    --add-data "templates:templates" \
    --add-data "static:static" \
    --icon "static/icon.ico" \
    --hidden-import "eventlet" \
    --hidden-import "eventlet.hubs" \
    --hidden-import "eventlet.hubs.epolls" \
    --hidden-import "eventlet.hubs.kqueue" \
    --hidden-import "eventlet.hubs.selects" \
    --hidden-import "dns" \
    --hidden-import "dns.resolver" \
    app.py

# Check if build was successful
if [ -f "dist/BoardGameMoneyTracker" ]; then
    echo "✅ Build successful!"
    echo "📁 Executable location: dist/BoardGameMoneyTracker"
    echo ""
    echo "To run the application:"
    echo "1. Double-click dist/BoardGameMoneyTracker"
    echo "2. Or run: ./dist/BoardGameMoneyTracker"
    echo ""
    echo "The app will be available at:"
    echo "   Local: http://localhost:5001"
    echo "   Network: http://<your-ip>:5001"
else
    echo "❌ Build failed!"
    exit 1
fi 