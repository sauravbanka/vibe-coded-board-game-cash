const socket = io();
const players = {};
let currentPlayer = null;
let gameMode = { seen_mode: true, everyone_banker: false };

socket.emit("join_room", { session_code: sessionCode, player_id: playerId });

socket.on("player_update", (updatedPlayers) => {
    Object.assign(players, updatedPlayers);
    currentPlayer = players[playerId];
    updatePlayers(updatedPlayers);
    updateDropdowns(updatedPlayers);
    // Don't call updateBankTransferControls here - wait for game_mode event
});

socket.on("transaction", (tx) => {
    addTransaction(tx);
});

socket.on("transfer_pending", (tx) => {
    if (tx.to === playerId) {
        showTransferModal(tx);
    }
});

socket.on("transaction_log", (transactions) => {
    const container = document.getElementById("transactions-container");
    container.innerHTML = "";
    transactions.reverse().forEach(tx => {
        addTransaction(tx, tx.status === "pending");
    });
});

socket.on("game_mode", (mode) => {
    console.log("Received game mode:", mode);
    gameMode = mode;
    updateBankTransferControls();
    updateModeDisplay(mode);
    // Refresh player display with correct mode
    updatePlayers(players);
});

// Fallback: if we don't receive game mode within 2 seconds, try to get it from the URL
setTimeout(() => {
    if (!gameMode || (gameMode.seen_mode === true && gameMode.everyone_banker === false)) {
        console.log("Game mode not received, checking URL parameters...");
        // Try to get game mode from URL or make a request to get it
        fetchGameMode();
    }
}, 2000);

// Additional fallback: retry after 5 seconds
setTimeout(() => {
    if (!gameMode || (gameMode.seen_mode === true && gameMode.everyone_banker === false)) {
        console.log("Game mode still not received, retrying...");
        fetchGameMode();
    }
}, 5000);

async function fetchGameMode() {
    try {
        const res = await fetch(`/api/game_mode/${sessionCode}`);
        if (res.ok) {
            const mode = await res.json();
            console.log("Fetched game mode:", mode);
            gameMode = mode;
            updateBankTransferControls();
            updateModeDisplay(mode);
            updatePlayers(players);
        }
    } catch (error) {
        console.error("Error fetching game mode:", error);
    }
}

socket.on("game_ended", () => {
    showMessage("Game has ended. All players have left.", "info");
    setTimeout(() => {
        window.location.href = "/";
    }, 3000);
});

// Player to Player Transfer
document.getElementById("send-player-transfer").addEventListener("click", async () => {
    const toId = document.getElementById("to-player").value;
    const amount = parseInt(document.getElementById("player-amount").value);
    
    if (!toId || !amount) return showMessage("Select a player and amount", "error");

    const res = await fetch("/api/transfer", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
            session_code: sessionCode,
            from_id: playerId,
            to_id: toId,
            amount,
            type: "player_to_player"
        })
    });
    const data = await res.json();
    if (!res.ok) {
        showMessage(data.error, "error");
    } else {
        showMessage("Transfer sent!", "success");
        document.getElementById("player-amount").value = "";
    }
});

// Bank to Player Transfer
document.getElementById("send-bank-transfer").addEventListener("click", async () => {
    const bankButton = document.getElementById("send-bank-transfer");
    
    // Check if button is disabled
    if (bankButton.disabled) {
        console.log("Bank transfer button is disabled, ignoring click");
        return;
    }
    
    const toId = document.getElementById("bank-to-player").value;
    const amount = parseInt(document.getElementById("bank-amount").value);
    
    console.log("Bank transfer clicked:", {
        toId,
        amount,
        currentPlayer,
        gameMode,
        isAdmin: currentPlayer?.is_admin,
        everyoneBanker: gameMode?.everyone_banker,
        buttonDisabled: bankButton.disabled
    });
    
    if (!toId || !amount) return showMessage("Select a player and amount", "error");
    
    // Frontend validation - check if user has permission
    if (!currentPlayer || (!currentPlayer.is_admin && !gameMode.everyone_banker)) {
        showMessage("You don't have permission to add money from the bank", "error");
        return;
    }

    const res = await fetch("/api/transfer", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
            session_code: sessionCode,
            from_id: playerId,
            to_id: toId,
            amount,
            type: "bank_to_player"
        })
    });
    const data = await res.json();
    if (!res.ok) {
        showMessage(data.error, "error");
    } else {
        showMessage("Bank transfer completed!", "success");
        document.getElementById("bank-amount").value = "";
    }
});

// Player to Bank Transfer
document.getElementById("pay-bank-transfer").addEventListener("click", async () => {
    const fromId = document.getElementById("bank-from-player").value;
    const amount = parseInt(document.getElementById("bank-pay-amount").value);
    
    console.log("Pay bank transfer clicked:", {
        fromId,
        amount,
        currentPlayer,
        gameMode,
        playerId
    });
    
    if (!fromId || !amount) return showMessage("Select a player and amount", "error");
    
    // Frontend validation - check if user has permission
    if (!currentPlayer) {
        showMessage("You don't have permission to pay the bank", "error");
        return;
    }
    
    // In admin banker mode, non-admins can only pay for their own account
    if (!gameMode.everyone_banker && !currentPlayer.is_admin && fromId !== playerId) {
        showMessage("You can only pay the bank from your own account", "error");
        return;
    }

    const requestBody = {
        session_code: sessionCode,
        from_id: fromId,
        to_id: "BANK",
        amount,
        type: "player_to_bank",
        initiator_id: playerId
    };
    
    console.log("Sending pay bank request:", requestBody);

    const res = await fetch("/api/transfer", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(requestBody)
    });
    
    console.log("Pay bank response status:", res.status);
    const data = await res.json();
    console.log("Pay bank response data:", data);
    
    if (!res.ok) {
        showMessage(data.error, "error");
    } else {
        showMessage("Payment to bank completed!", "success");
        document.getElementById("bank-pay-amount").value = "";
    }
});

function updatePlayers(updatedPlayers) {
    const container = document.getElementById("players-container");
    container.innerHTML = "";
    
    for (const [id, p] of Object.entries(updatedPlayers)) {
        const adminIcon = p.is_admin ? "👑" : "";
        const connectedIcon = p.connected ? "🟢" : "🔴";
        const isCurrentPlayer = id === playerId;
        
        // In unseen mode, only show current player's balance (only if we have game mode)
        let balanceDisplay = "$" + p.balance;
        if (gameMode && !gameMode.seen_mode && !isCurrentPlayer) {
            balanceDisplay = "???";
        }
        
        const playerClass = isCurrentPlayer ? "player-list-item current-player" : "player-list-item";
        container.innerHTML += `
            <div class="${playerClass}">
                <span class="player-name">${p.name} ${adminIcon}</span>
                <span class="player-balance">${balanceDisplay}</span>
                <span class="player-status">${connectedIcon}</span>
            </div>
        `;
    }
}

function updateDropdowns(updatedPlayers) {
    const playerSelect = document.getElementById("to-player");
    const bankSelect = document.getElementById("bank-to-player");
    const bankFromSelect = document.getElementById("bank-from-player");
    
    playerSelect.innerHTML = '<option value="">Select player</option>';
    bankSelect.innerHTML = '<option value="">Select player</option>';
    
    for (const [id, p] of Object.entries(updatedPlayers)) {
        // For player-to-player transfers, exclude current player
        if (id !== playerId) {
            playerSelect.innerHTML += `<option value="${id}">${p.name}</option>`;
        }
        // For bank transfers, include all players
        bankSelect.innerHTML += `<option value="${id}">${p.name}</option>`;
    }
    
    // Update bank from dropdown based on current permissions (if game mode is available)
    if (gameMode && currentPlayer) {
        if (gameMode.everyone_banker || currentPlayer.is_admin) {
            updateBankFromDropdown();
        } else {
            // Admin banker mode, non-admin - can only pay for own account
            bankFromSelect.innerHTML = `<option value="${playerId}">${currentPlayer.name} (You)</option>`;
        }
    }
}

function updateBankTransferControls() {
    // Don't update controls if we don't have game mode yet
    if (!gameMode || !currentPlayer) {
        return;
    }
    
    const bankSection = document.querySelector('.section:nth-child(3)'); // Bank transfer section
    const bankButton = document.getElementById("send-bank-transfer");
    const bankSelect = document.getElementById("bank-to-player");
    const bankAmount = document.getElementById("bank-amount");
    const payBankButton = document.getElementById("pay-bank-transfer");
    const bankFromSelect = document.getElementById("bank-from-player");
    const bankPayAmount = document.getElementById("bank-pay-amount");
    const bankNote = document.getElementById("bank-transfer-note");
    const bankPayNote = document.getElementById("bank-pay-note");
    
    const canAddFromBank = currentPlayer && (currentPlayer.is_admin || gameMode.everyone_banker);
    const canPayToBank = currentPlayer; // All players can pay to bank
    
    if (canAddFromBank) {
        bankButton.disabled = false;
        bankSelect.disabled = false;
        bankAmount.disabled = false;
        bankButton.textContent = "Add Money from Bank";
        bankNote.style.display = "none";
    } else {
        bankButton.disabled = true;
        bankSelect.disabled = true;
        bankAmount.disabled = true;
        bankButton.textContent = "Bank Transfers Disabled";
        bankNote.style.display = "block";
        bankNote.innerHTML = '<small>Only the game admin can add money from the bank in this mode.</small>';
    }
    
    if (canPayToBank) {
        payBankButton.disabled = false;
        bankFromSelect.disabled = false;
        bankPayAmount.disabled = false;
        payBankButton.textContent = "Pay Money to Bank";
        
        // In admin banker mode, non-admins can only pay for their own account
        if (!gameMode.everyone_banker && !currentPlayer.is_admin) {
            // Set the dropdown to current player only
            bankFromSelect.innerHTML = `<option value="${playerId}">${currentPlayer.name} (You)</option>`;
            bankFromSelect.disabled = true; // Disable dropdown since it's fixed
            bankPayNote.style.display = "block";
        } else {
            // Everyone banker mode or admin - can pay for any account
            updateBankFromDropdown();
            bankPayNote.style.display = "none";
        }
    } else {
        payBankButton.disabled = true;
        bankFromSelect.disabled = true;
        bankPayAmount.disabled = true;
        payBankButton.textContent = "Bank Transfers Disabled";
        bankPayNote.style.display = "none";
    }
}

function updateBankFromDropdown() {
    const bankFromSelect = document.getElementById("bank-from-player");
    bankFromSelect.innerHTML = '<option value="">Select player</option>';
    
    for (const [id, p] of Object.entries(players)) {
        bankFromSelect.innerHTML += `<option value="${id}">${p.name}</option>`;
    }
}

function addTransaction(tx, pending = false) {
    const container = document.getElementById("transactions-container");
    const status = pending ? "⏳ Pending" : tx.status === "rejected" ? "❌ Rejected" : "✅ Completed";
    const fromName = players[tx.from]?.name || (tx.from === "BANK" ? "BANK" : "Unknown");
    const toName = players[tx.to]?.name || "Unknown";
    
    const transactionDiv = document.createElement('div');
    transactionDiv.className = 'transaction-item';
    transactionDiv.innerHTML = `
        <div class="transaction-info">
            <span class="transaction-direction">${fromName} → ${toName}</span>
            <span class="transaction-amount">$${tx.amount}</span>
            <span class="transaction-status">${status}</span>
        </div>
    `;
    
    container.insertBefore(transactionDiv, container.firstChild);
    
    // Keep only last 100 transactions
    const transactions = container.children;
    if (transactions.length > 100) {
        container.removeChild(transactions[transactions.length - 1]);
    }
}

function showTransferModal(tx) {
    const fromName = players[tx.from]?.name || "Unknown";
    const modal = document.getElementById("transfer-modal");
    const message = document.getElementById("transfer-message");
    const acceptBtn = document.getElementById("accept-transfer");
    const rejectBtn = document.getElementById("reject-transfer");
    
    message.textContent = `${fromName} wants to send you $${tx.amount}. Do you want to accept this transfer?`;
    
    // Remove any existing event listeners
    acceptBtn.onclick = null;
    rejectBtn.onclick = null;
    
    // Add new event listeners
    acceptBtn.onclick = () => {
        approveTransfer(tx.id, true);
        closeTransferModal();
    };
    
    rejectBtn.onclick = () => {
        approveTransfer(tx.id, false);
        closeTransferModal();
    };
    
    modal.style.display = "flex";
}

function closeTransferModal() {
    const modal = document.getElementById("transfer-modal");
    modal.style.display = "none";
}

// Close modal when clicking outside
document.addEventListener('click', (event) => {
    const transferModal = document.getElementById("transfer-modal");
    const errorModal = document.getElementById("error-modal");
    if (event.target === transferModal) {
        closeTransferModal();
    }
    if (event.target === errorModal) {
        closeErrorModal();
    }
});

async function approveTransfer(txId, approved) {
    const res = await fetch("/api/approve_transfer", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
            session_code: sessionCode,
            transfer_id: txId,
            approved: approved
        })
    });
    
    if (!res.ok) {
        const data = await res.json();
        showMessage(data.error, "error");
    } else {
        showMessage(approved ? "Transfer approved!" : "Transfer rejected!", "success");
    }
}

function copySessionCode() {
    navigator.clipboard.writeText(sessionCode).then(() => {
        showMessage("Code copied!", "success");
    });
}

function leaveGame() {
    if (confirm("Are you sure you want to leave the game?")) {
        fetch("/api/leave_game", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({
                session_code: sessionCode,
                player_id: playerId
            })
        }).then(response => response.json())
        .then(data => {
            if (data.ok) {
                if (data.game_ended) {
                    showMessage("Game ended. Redirecting...", "info");
                    setTimeout(() => {
                        window.location.href = "/";
                    }, 2000);
                } else {
                    window.location.href = "/";
                }
            } else {
                showMessage(data.error || "Error leaving game", "error");
            }
        }).catch(error => {
            console.error("Error leaving game:", error);
            showMessage("Error leaving game", "error");
        });
    }
}

function showMessage(msg, type) {
    if (type === 'error') {
        // Show error in modal
        const errorModal = document.getElementById("error-modal");
        const errorMessage = document.getElementById("error-message");
        errorMessage.textContent = msg;
        errorModal.style.display = "flex";
    } else {
        // Show success/info messages in banner
        const el = document.getElementById("message");
        
        // Clear any existing timeout
        if (el.timeoutId) {
            clearTimeout(el.timeoutId);
        }
        
        el.textContent = msg;
        el.className = `message ${type}`;
        el.style.display = 'block';
        
        // Auto-hide after 3 seconds for success/info messages
        el.onclick = null;
        el.style.cursor = 'default';
        el.title = '';
        el.timeoutId = setTimeout(() => {
            el.style.display = 'none';
        }, 3000);
    }
}

function closeErrorModal() {
    const errorModal = document.getElementById("error-modal");
    errorModal.style.display = "none";
}



function updateModeDisplay(mode) {
    const seenModeBadge = document.getElementById("seen-mode-badge");
    const bankerModeBadge = document.getElementById("banker-mode-badge");
    
    // Update seen mode badge
    if (mode.seen_mode) {
        seenModeBadge.textContent = "Seen Mode";
        seenModeBadge.className = "mode-indicator";
    } else {
        seenModeBadge.textContent = "Unseen Mode";
        seenModeBadge.className = "mode-indicator unseen";
    }
    
    // Update banker mode badge
    if (mode.everyone_banker) {
        bankerModeBadge.textContent = "Everyone Banker";
        bankerModeBadge.className = "mode-indicator everyone-banker";
    } else {
        bankerModeBadge.textContent = "Admin Banker";
        bankerModeBadge.className = "mode-indicator admin-banker";
    }
}
