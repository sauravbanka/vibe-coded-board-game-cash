function showTab(tabName, event) {
    document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.getElementById(`${tabName}-tab`).classList.add('active');
    event.target.classList.add('active');
}

document.getElementById('create-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const playerName = document.getElementById('create-player-name').value.trim();
    const seenMode = document.querySelector('input[name="seen-mode"]:checked').value === 'true';
    const everyoneBanker = document.querySelector('input[name="banker-mode"]:checked').value === 'true';
    
    if (!playerName) return showMessage('Enter your name', 'error');
    
    const res = await fetch('/api/create_game', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ player_name: playerName, seen_mode: seenMode, everyone_banker: everyoneBanker })
    });
    const data = await res.json();
    if (res.ok) {
        window.location = data.redirect_url;
    } else {
        showMessage(data.error, 'error');
    }
});

document.getElementById('join-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const playerName = document.getElementById('join-player-name').value.trim();
    const sessionCode = document.getElementById('session-code').value.trim();
    
    if (!playerName || !sessionCode) return showMessage('Enter both name and code', 'error');
    
    const res = await fetch('/api/join_game', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ player_name: playerName, session_code: sessionCode })
    });
    const data = await res.json();
    if (res.ok) {
        window.location = data.redirect_url;
    } else {
        showMessage(data.error, 'error');
    }
});

function showMessage(msg, type) {
    const el = document.getElementById('message');
    el.textContent = msg;
    el.className = `message ${type}`;
    el.style.display = 'block';
    setTimeout(() => el.style.display = 'none', 4000);
}
