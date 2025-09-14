import os
import json
import uuid
from datetime import datetime
from flask import Flask, render_template, request, jsonify
from flask_socketio import SocketIO, join_room, emit

app = Flask(__name__)
app.config['SECRET_KEY'] = 'replace-me'
socketio = SocketIO(app, cors_allowed_origins="*")

if not os.path.exists("games"):
    os.makedirs("games")

games = {}  # session_code -> Game object


def save_game(session_code):
    path = f'games/{session_code}.json'
    with open(path, "w") as f:
        json.dump(games[session_code], f, indent=2)


def load_game(session_code):
    path = f'games/{session_code}.json'
    if os.path.exists(path):
        with open(path) as f:
            games[session_code] = json.load(f)


def generate_session_code():
    return str(uuid.uuid4())[:6].upper()


@app.route('/')
def index():
    return render_template("index.html")


@app.route('/game/<session_code>')
def game_page(session_code):
    if session_code not in games:
        load_game(session_code)
    if session_code not in games:
        return "Game not found", 404
    return render_template("game.html", session_code=session_code)


@app.route('/api/game_mode/<session_code>')
def get_game_mode(session_code):
    if session_code not in games:
        load_game(session_code)
    if session_code not in games:
        return jsonify({"error": "Game not found"}), 404
    
    g = games[session_code]
    return jsonify({
        "seen_mode": g["seen_mode"],
        "everyone_banker": g["everyone_banker"]
    })


@app.route('/api/create_game', methods=['POST'])
def create_game():
    data = request.json
    name = data.get("player_name", "").strip()
    seen_mode = bool(data.get("seen_mode", True))
    everyone_banker = bool(data.get("everyone_banker", False))

    if not name:
        return jsonify({"error": "Player name is required"}), 400

    session_code = generate_session_code()
    while session_code in games:
        session_code = generate_session_code()

    player_id = str(uuid.uuid4())
    games[session_code] = {
        "seen_mode": seen_mode,
        "everyone_banker": everyone_banker,
        "admin_id": player_id,
        "players": {
            player_id: {
                "name": name,
                "balance": 0,
                "is_admin": True,
                "is_banker": everyone_banker,  # Fixed: was everyone_banker or True
                "connected": True,
            }
        },
        "transactions": [],
        "created_at": datetime.now().isoformat()
    }
    save_game(session_code)
    
    return jsonify({
        "session_code": session_code,
        "player_id": player_id,
        "redirect_url": f"/game/{session_code}?pid={player_id}"
    })


@app.route('/api/join_game', methods=['POST'])
def join_game():
    data = request.json
    name = data.get("player_name", "").strip()
    session_code = data.get("session_code", "").strip()

    if not name or not session_code:
        return jsonify({"error": "Name and session code required"}), 400

    if session_code not in games:
        load_game(session_code)
    if session_code not in games:
        return jsonify({"error": "Game not found"}), 404

    g = games[session_code]
    if any(p["name"] == name for p in g["players"].values()):
        return jsonify({"error": "Name already taken"}), 400

    player_id = str(uuid.uuid4())
    g["players"][player_id] = {
        "name": name,
        "balance": 0,
        "is_admin": False,
        "is_banker": g["everyone_banker"],
        "connected": True,
    }
    save_game(session_code)

    socketio.emit("player_update", g["players"], room=session_code)
    return jsonify({
        "session_code": session_code,
        "player_id": player_id,
        "redirect_url": f"/game/{session_code}?pid={player_id}"
    })


@app.route('/api/transfer', methods=['POST'])
def transfer():
    data = request.json
    session_code = data["session_code"]
    from_id = data["from_id"]
    to_id = data["to_id"]
    amount = int(data["amount"])
    transfer_type = data["type"]

    print(f"Transfer request: {transfer_type} from {from_id} to {to_id} amount {amount}")

    if session_code not in games:
        return jsonify({"error": "Game not found"}), 404

    g = games[session_code]
    players = g["players"]

    if to_id not in players and to_id != "BANK":
        return jsonify({"error": "Invalid recipient"}), 400
    if amount <= 0:
        return jsonify({"error": "Amount must be positive"}), 400

    if transfer_type == "player_to_player":
        if from_id not in players:
            return jsonify({"error": "Invalid sender"}), 400
        if players[from_id]["balance"] < amount:
            return jsonify({"error": "Insufficient funds"}), 400

        tx = {
            "id": str(uuid.uuid4()),
            "from": from_id,
            "to": to_id,
            "amount": amount,
            "time": datetime.now().isoformat(),
            "status": "pending"
        }
        g["transactions"].append(tx)
        save_game(session_code)
        socketio.emit("transfer_pending", tx, room=session_code)
        return jsonify({"ok": True})

    elif transfer_type == "bank_to_player":
        if from_id not in players:
            return jsonify({"error": "Invalid sender"}), 400
        if not g["everyone_banker"] and not players[from_id]["is_admin"]:
            return jsonify({"error": "Not allowed to add money from bank"}), 403

        players[to_id]["balance"] += amount
        tx = {
            "id": str(uuid.uuid4()),
            "from": "BANK",
            "to": to_id,
            "amount": amount,
            "time": datetime.now().isoformat(),
            "status": "completed"
        }
        g["transactions"].append(tx)
        save_game(session_code)

        socketio.emit("transaction", tx, room=session_code)
        socketio.emit("player_update", players, room=session_code)
        return jsonify({"ok": True})

    elif transfer_type == "player_to_bank":
        print(f"Processing player_to_bank transfer: from_id={from_id}, initiator_id={data.get('initiator_id')}")
        if from_id not in players:
            return jsonify({"error": "Invalid sender"}), 400
        
        # In admin banker mode, non-admins can only pay for their own account
        if not g["everyone_banker"] and not players[from_id]["is_admin"]:
            # Check if the transfer is being made by the same player
            if from_id != data.get("initiator_id"):
                return jsonify({"error": "You can only pay the bank from your own account"}), 403
        
        if players[from_id]["balance"] < amount:
            return jsonify({"error": "Insufficient funds"}), 400

        print(f"Processing bank payment: deducting {amount} from {from_id}")
        players[from_id]["balance"] -= amount
        tx = {
            "id": str(uuid.uuid4()),
            "from": from_id,
            "to": "BANK",
            "amount": amount,
            "time": datetime.now().isoformat(),
            "status": "completed"
        }
        g["transactions"].append(tx)
        save_game(session_code)

        socketio.emit("transaction", tx, room=session_code)
        socketio.emit("player_update", players, room=session_code)
        return jsonify({"ok": True})

    return jsonify({"error": "Invalid transfer type"}), 400


@app.route('/api/approve_transfer', methods=['POST'])
def approve_transfer():
    data = request.json
    session_code = data["session_code"]
    tx_id = data["transfer_id"]
    approved = bool(data["approved"])

    if session_code not in games:
        return jsonify({"error": "Game not found"}), 404

    g = games[session_code]
    tx = next((t for t in g["transactions"] if t["id"] == tx_id), None)
    if not tx or tx["status"] != "pending":
        return jsonify({"error": "Transfer not found"}), 404

    if approved:
        from_id, to_id = tx["from"], tx["to"]
        if g["players"][from_id]["balance"] < tx["amount"]:
            return jsonify({"error": "Insufficient funds"}), 400
        g["players"][from_id]["balance"] -= tx["amount"]
        g["players"][to_id]["balance"] += tx["amount"]
        tx["status"] = "completed"
    else:
        tx["status"] = "rejected"

    save_game(session_code)
    socketio.emit("transaction", tx, room=session_code)
    socketio.emit("player_update", g["players"], room=session_code)
    return jsonify({"ok": True})


@app.route('/api/leave_game', methods=['POST'])
def leave_game():
    data = request.json
    session_code = data["session_code"]
    player_id = data["player_id"]

    if session_code not in games:
        return jsonify({"error": "Game not found"}), 404

    g = games[session_code]
    if player_id not in g["players"]:
        return jsonify({"error": "Player not found"}), 404

    # Mark player as disconnected
    g["players"][player_id]["connected"] = False
    
    # If admin is leaving, assign admin to another player
    if g["players"][player_id]["is_admin"]:
        other_players = [pid for pid, p in g["players"].items() if pid != player_id and p["connected"]]
        if other_players:
            new_admin_id = other_players[0]
            g["players"][new_admin_id]["is_admin"] = True
            g["admin_id"] = new_admin_id
        else:
            # No other connected players, game ends
            del games[session_code]
            if os.path.exists(f'games/{session_code}.json'):
                os.remove(f'games/{session_code}.json')
            socketio.emit("game_ended", room=session_code)
            return jsonify({"ok": True, "game_ended": True})

    save_game(session_code)
    socketio.emit("player_update", g["players"], room=session_code)
    return jsonify({"ok": True})


# ---- Socket.IO ----

@socketio.on("join_room")
def on_join(data):
    session_code = data["session_code"]
    player_id = data["player_id"]

    if session_code in games and player_id in games[session_code]["players"]:
        join_room(session_code)
        games[session_code]["players"][player_id]["connected"] = True
        save_game(session_code)

        g = games[session_code]
        emit("player_update", g["players"], room=session_code)
        
        # Send game mode to the room so all players get it
        emit("game_mode", {
            "seen_mode": g["seen_mode"],
            "everyone_banker": g["everyone_banker"]
        }, room=session_code)
        
        emit("transaction_log", g["transactions"][-100:], room=player_id)


@socketio.on("disconnect")
def on_disconnect():
    # Note: This is a simplified disconnect handler
    # In a production app, you'd want to track SID to player_id mapping
    # For now, we rely on the leave_game endpoint for proper cleanup
    pass


if __name__ == "__main__":
    socketio.run(app, host="0.0.0.0", port=5001)
