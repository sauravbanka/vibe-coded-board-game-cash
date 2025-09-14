# Board Game Money Tracker

** THIS IS HEAVILY VIBE CODED FOR ME TO GET FAMILIAR WITH CURSOR. IT HAS BEEN COMPLETED UNDER <10minutes OF EFFORT. **

A real-time money tracking application for board games, built with Flask and Socket.IO. Perfect for games like Monopoly, where players need to track money transfers between each other and the bank.

## Features

### Core Functionality
- **Real-time Updates**: All players see updates instantly via WebSocket connections
- **Session Management**: Join games using 6-digit session codes
- **Player Management**: Add/remove players, track connections
- **Money Transfers**: Player-to-player and bank-to-player transfers
- **Transaction History**: Rolling log of the last 100 transactions
- **Reconnection Support**: Players can reconnect and restore their state

### Game Modes
- **Seen Mode**: All players can see everyone's balance
- **Unseen Mode**: Players only see their own balance (others show as "???")
- **Admin Banker**: Only the game creator can make bank transfers
- **Everyone Banker**: All players can make bank transfers

### Transfer Types
- **Player to Player**: Requires recipient approval
- **Bank to Player**: Instant transfer (requires banker permissions)

## Project Structure

```
board_game_cash/
├── app.py                 # Main Flask application
├── requirements.txt       # Python dependencies
├── templates/
│   ├── index.html        # Join/Create game page
│   └── game.html         # Game interface
├── static/
│   ├── css/
│   │   └── style.css     # Styling
│   └── js/
│       ├── index.js      # Join page logic
│       └── game.js       # Game page logic
├── games/                # Game state storage (JSON files)
├── start.sh              # Linux/Mac startup script
├── start.bat             # Windows startup script
└── README.md             # This file
```

## Setup Instructions

### Prerequisites
- Python 3.7 or higher
- pip (Python package installer)

### Installation

1. **Clone or download the project**
   ```bash
   git clone <repository-url>
   cd board_game_cash
   ```

2. **Create a virtual environment**
   ```bash
   # On macOS/Linux:
   python3 -m venv venv
   source venv/bin/activate
   
   # On Windows:
   python -m venv venv
   venv\Scripts\activate
   ```

3. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Run the application**
   ```bash
   # On macOS/Linux:
   ./start.sh
   
   # On Windows:
   start.bat
   
   # Or manually:
   python app.py
   ```

5. **Access the application**
   - Host: Open `http://localhost:5001` in your browser
   - Players: Open `http://<host-ip>:5001` in their browsers

### Network Setup for Mobile Devices

1. **Find your computer's IP address**
   ```bash
   # On macOS/Linux:
   ifconfig | grep "inet " | grep -v 127.0.0.1
   
   # On Windows:
   ipconfig | findstr "IPv4"
   ```

2. **Ensure devices are on the same network**
   - All devices must be connected to the same Wi-Fi network
   - The host computer should allow incoming connections on port 5001

3. **Test connectivity**
   - From a mobile device, try accessing `http://<host-ip>:5001`
   - If it doesn't work, check your firewall settings

## Usage Guide

### Creating a Game

1. Open the application in your browser
2. Click "Create Game" tab
3. Enter your name
4. Choose game mode:
   - **Seen Mode**: All balances visible
   - **Unseen Mode**: Only own balance visible
5. Choose banker mode:
   - **Admin Banker**: Only you can do bank transfers
   - **Everyone Banker**: All players can do bank transfers
6. Click "Create New Game"
7. Share the 6-digit session code with other players

### Joining a Game

1. Open the application in your browser
2. Click "Join Game" tab
3. Enter your name
4. Enter the 6-digit session code
5. Click "Join Game"

### Playing the Game

#### Making Transfers
1. Select transfer type (Player to Player or Bank to Player)
2. Choose recipient from dropdown
3. Enter amount
4. Click "Send Transfer"

#### Approving Transfers
- When someone sends you money, you'll see a pending transfer
- Click "Accept" or "Reject" to approve/deny the transfer

#### Viewing Information
- **Players**: See all players and their balances (or "???" in unseen mode)
- **Transaction History**: Scrollable log of recent transactions
- **Session Code**: Copy the code to share with new players

### Game Features

#### Real-time Updates
- All changes appear instantly for all connected players
- Players can see who is currently connected (green/red indicators)

#### Reconnection
- If you disconnect, simply refresh the page or rejoin with the same name
- Your balance and game state will be restored

#### Mobile Friendly
- Responsive design works on phones and tablets
- Touch-friendly interface with large buttons

## Technical Details

### Backend (Flask)
- **Flask**: Web framework
- **Flask-SocketIO**: Real-time WebSocket support
- **Eventlet**: Async networking library
- **JSON Storage**: Game state saved to files for persistence

### Frontend
- **Vanilla JavaScript**: No frameworks, lightweight
- **Socket.IO Client**: Real-time communication
- **Responsive CSS**: Mobile-first design
- **Progressive Enhancement**: Works without JavaScript for basic functionality

### Security Considerations
- Session codes are randomly generated UUIDs
- No authentication required (suitable for local games)
- Input validation on both client and server
- XSS protection through proper escaping

## Troubleshooting

### Common Issues

**"Connection refused" error**
- Make sure the server is running (`python app.py`)
- Check that port 5001 is not in use
- Verify firewall settings

**Mobile devices can't connect**
- Ensure all devices are on the same Wi-Fi network
- Check your computer's firewall settings
- Try using the computer's IP address instead of localhost

**Real-time updates not working**
- Check browser console for JavaScript errors
- Ensure Socket.IO is loading properly
- Verify network connectivity

**Game state not saving**
- Check that the `games/` directory exists and is writable
- Look for permission errors in the console

### Performance Tips
- Close unused browser tabs to reduce memory usage
- For large groups, consider running on a more powerful machine
- The transaction log is limited to 100 items to prevent memory issues

## Contributing

Feel free to submit issues and enhancement requests! This is a simple project designed for local board game use.

## License

This project is open source and available under the MIT License. 
