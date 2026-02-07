const socket = io({
    transports: ['websocket', 'polling'],
    path: '/socket.io/'
});

window.isMultiplayer = false;
let waitingForOpponent = false;

// --- FUNGSI UI LOBI ---

function openMultiplayerModal() {
    const modal = document.getElementById('multiplayer-modal');
    // Tampilkan bagian Lobi, sembunyikan Status
    document.getElementById('mp-lobby-section').style.display = 'block';
    document.getElementById('mp-status-section').style.display = 'none';
    modal.classList.add('show');
}

function exitMultiplayer() {
    document.getElementById('multiplayer-modal').classList.remove('show');
    // Jika sudah di dalam room, keluar (opsional: emit leave_room)
    location.reload(); // Cara paling aman reset state
}

// 1. TERIMA DAFTAR ROOM DARI SERVER
socket.on('room_list', (rooms) => {
    const container = document.getElementById('room-list-container');
    container.innerHTML = ""; // Bersihkan list lama

    if (rooms.length === 0) {
        container.innerHTML = "<p style='color:#777; margin-top:50px;'>Belum ada room. Buat baru!</p>";
        return;
    }

    rooms.forEach(room => {
        const div = document.createElement("div");
        div.className = "room-item";
        div.style.cssText = "display:flex; justify-content:space-between; background:rgba(255,255,255,0.1); padding:10px; margin-bottom:5px; border-radius:5px; cursor:pointer;";
        
        // Status Penuh/Kosong
        const isFull = room.count >= 2;
        const statusText = isFull ? "<span style='color:red'>PENUH</span>" : "<span style='color:#22c55e'>MASUK ➡️</span>";
        
        div.innerHTML = `
            <span style="font-weight:bold; color:white;">${room.id}</span>
            <span>${room.count}/2 ${statusText}</span>
        `;

        if (!isFull) {
            div.onclick = () => joinSpecificRoom(room.id);
        } else {
            div.style.opacity = "0.5";
            div.style.cursor = "not-allowed";
        }
        container.appendChild(div);
    });
});

// 2. FUNGSI GABUNG & BUAT
function createRoom() {
    const input = document.getElementById('new-room-input');
    const roomId = input.value.trim().toUpperCase();
    if (!roomId) return showPopup("ERROR", "Isi nama room dulu!");
    joinSpecificRoom(roomId);
}

function joinSpecificRoom(roomId) {
    document.getElementById('mp-lobby-section').style.display = 'none';
    document.getElementById('mp-status-section').style.display = 'block';
    document.getElementById('current-room-name').innerText = "ROOM: " + roomId;
    document.getElementById('lobby-status').innerText = "Menghubungkan...";
    
    // Reset Tombol Siap
    const btn = document.getElementById('mp-ready-btn');
    btn.style.display = 'none';
    btn.disabled = false;
    btn.innerText = "SIAP BERMAIN!";

    const name = localStorage.getItem("player_name") || "Player";
    socket.emit('join_room', roomId, name);
}

function sendReady() {
    const btn = document.getElementById('mp-ready-btn');
    btn.disabled = true;
    btn.innerText = "MENUNGGU LAWAN...";
    btn.style.background = "#555";
    socket.emit('player_ready');
}

// --- SOCKET EVENTS ---

// 1. MENANGANI SAAT KITA MATI DULUAN
socket.on('wait_for_opponent', () => {
    waitingForOpponent = true;
    
    // Tampilkan Modal "Menunggu" (Gunakan modal hasil tapi ubah teks)
    const modal = document.getElementById("duel-result-modal");
    const title = document.getElementById("duel-title");
    const sub = document.getElementById("duel-subtitle");
    
    // Set Tampilan
    title.innerText = "GAME OVER";
    title.style.color = "#aaa";
    sub.innerText = "Lawan masih bermain! Menunggu hasil akhir...";
    
    // Isi skor kita
    document.getElementById("duel-my-score").innerText = score.toLocaleString();
    
    // Sembunyikan tombol dulu (karena belum boleh keluar/rematch sebelum hasil keluar)
    document.getElementById("btn-rematch").style.display = "none"; 
    // Tombol menu boleh ada kalau mau nyerah total, tapi lebih baik disembunyikan biar adil
    // Atau biarkan tombol menu ada tapi beri peringatan.
    
    modal.classList.add("show");
});

// 2. JIKA LAWAN MATI DULUAN (Kita masih main)
socket.on('opponent_finished', (finalScore) => {
    // Tampilkan notifikasi kecil bahwa lawan sudah mati
    showPraise("LAWAN GAME OVER! 💀");
    playSound("quizTrue"); // Suara positif karena kita bertahan lebih lama
    
    // Update panel status lawan jadi final
    document.getElementById('opp-status').innerText = "SELESAI";
    document.getElementById('opp-score').innerText = finalScore;
});

// 3. SKOR LAWAN UPDATE (Penting saat kita menunggu)
socket.on('opponent_score', (s) => { 
    if(document.getElementById('opp-score')) {
        document.getElementById('opp-score').innerText = s;
    }
    // Jika sedang menunggu, update juga di modal popup
    if (waitingForOpponent) {
        document.getElementById("duel-opp-score").innerText = s;
    }
});

// 4. HASIL AKHIR (KEDUANYA SELESAI)
// 4. HASIL AKHIR (KEDUANYA SELESAI)
socket.on('duel_final_results', (results) => {
    waitingForOpponent = false;
    clearInterval(timerInterval);
    
    const myId = socket.id;
    let myFinalScore = 0;
    let oppFinalScore = 0;
    
    for (const [id, sc] of Object.entries(results)) {
        if (id === myId) myFinalScore = sc;
        else oppFinalScore = sc;
    }

    // 1. SIMPAN SKOR ARENA (PENTING)
    if (typeof saveArenaScore === "function") {
        saveArenaScore(myFinalScore);
    }

    // 2. HITUNG & BERIKAN KOIN (DILAKUKAN LEBIH AWAL)
    let rewardCoins = 0;
    let resultTitle = "DRAW 🤝";
    let resultColor = "#fff";
    let resultSub = "Skor Seri!";
    let soundEffect = "quizFalse";

    if (myFinalScore > oppFinalScore) {
        // MENANG
        rewardCoins = 5000; 
        resultTitle = "VICTORY 🏆";
        resultColor = "#facc15";
        resultSub = "Kamu Menang!";
        soundEffect = "jackpot_win";
    } else if (myFinalScore < oppFinalScore) {
        // KALAH
        rewardCoins = 1000; 
        resultTitle = "DEFEAT 💀";
        resultColor = "#ef4444";
        resultSub = "Jangan menyerah!";
    } else {
        // SERI
        rewardCoins = 2000;
        resultSub = "Skor Seri!";
    }

    // Eksekusi pemberian koin
    if (typeof addCoins === "function") {
        addCoins(rewardCoins);
        console.log(`Hadiah Duel: +${rewardCoins} Koin`);
    }

    // 3. UPDATE TAMPILAN (DENGAN PENGECEKAN AMAN)
    const modal = document.getElementById("duel-result-modal");
    
    if (modal) {
        const titleEl = document.getElementById("duel-title");
        const subEl = document.getElementById("duel-subtitle");
        const myScoreEl = document.getElementById("duel-my-score");
        const oppScoreEl = document.getElementById("duel-opp-score");
        const btnRematch = document.getElementById("btn-rematch");
        const statusRematch = document.getElementById("rematch-status");

        // Update Teks (Cek dulu elemennya ada atau tidak)
        if (titleEl) {
            titleEl.innerText = resultTitle;
            titleEl.style.color = resultColor;
        }
        if (subEl) subEl.innerText = `${resultSub} (+${rewardCoins} Koin)`;
        
        if (myScoreEl) myScoreEl.innerText = myFinalScore.toLocaleString();
        if (oppScoreEl) oppScoreEl.innerText = oppFinalScore.toLocaleString();

        if (btnRematch) {
            btnRematch.style.display = "block";
            btnRematch.innerText = "🔄 DUEL LAGI"; 
            btnRematch.disabled = false;
        }
        if (statusRematch) statusRematch.style.display = "none";

        // Tampilkan Modal & Mainkan Suara
        modal.classList.add("show");
        if (typeof playSound === "function") playSound(soundEffect);
    } else {
        console.error("EROR: Modal 'duel-result-modal' tidak ditemukan di HTML!");
        // Fallback jika modal hilang: Pakai popup biasa
        if (typeof showPopup === "function") {
            showPopup(resultTitle, `${resultSub}\nSkor Kamu: ${myFinalScore}\nLawan: ${oppFinalScore}\n\n(+${rewardCoins} Koin)`);
        }
    }
});

socket.on('joined_success', () => {
    document.getElementById('lobby-status').innerText = "Menunggu Lawan Masuk...";
});

socket.on('room_filled', () => {
    document.getElementById('lobby-status').innerText = "Lawan Ditemukan!";
    document.getElementById('mp-ready-btn').style.display = 'inline-block';
    playSound("place");
});

socket.on('opponent_ready', () => {
    document.getElementById('lobby-status').innerText = "Lawan SUDAH SIAP! Giliranmu!";
    document.getElementById('lobby-status').style.color = "#facc15";
    playSound("quizTrue");
});

socket.on('game_start', () => {
    window.isMultiplayer = true;
    document.getElementById('multiplayer-modal').classList.remove('show');
    
    // Tampilkan UI Lawan
    const oppPanel = document.getElementById('opponent-panel');
    if (oppPanel) {
        oppPanel.style.display = 'block';
        document.getElementById('opp-score').innerText = "0";
        document.getElementById('opp-status').innerText = "LIVE";
    }
    startGame('classic'); 
    showPraise("DUEL DIMULAI! ⚔️");
});

// --- FITUR BARU: SERANGAN ES ---
socket.on('receive_attack', (lines) => {
    // lines = jumlah baris yg dihancurkan lawan
    // Kita panggil fungsi efek beku di app.js
    if (typeof addFrozenObstacle === "function") {
        showPraise(`SERANGAN ES! ❄️`);
        playSound("bomb"); 
        addFrozenObstacle(lines); // Panggil fungsi baru
    }
});

// Event Lain
socket.on('opponent_score', (s) => { 
    // Tambahkan pengecekan if (...)
    const el = document.getElementById('opp-score');
    if(el) {
        el.innerText = s;
    }
    
    if (waitingForOpponent) {
        const elDuel = document.getElementById("duel-opp-score");
        if(elDuel) elDuel.innerText = s;
    }
});
socket.on('opponent_game_over', (f) => { showPopup("MENANG!", `Lawan Kalah!\nSkor Akhir: ${f}`); });
socket.on('opponent_left', () => { 
    if(isMultiplayer) { showPopup("MENANG", "Lawan Kabur!"); backToMenu(); }
    else { location.reload(); }
});

// ... (bagian atas join room sama) ...

// FUNGSI REMATCH (Dipanggil tombol)
function requestRematch() {
    const btn = document.getElementById("btn-rematch");
    btn.disabled = true;
    btn.innerText = "⏳ Menunggu...";
    document.getElementById("rematch-status").style.display = "block";
    
    socket.emit("request_rematch");
}

// --- SOCKET EVENTS UPDATE ---

// GANTI event 'opponent_game_over' yang lama dengan ini:
socket.on('duel_finished', (data) => {
    // data = { loserId, loserScore }
    const myId = socket.id;
    const isILost = (data.loserId === myId);
    
    // Stop game loop
    clearInterval(timerInterval); 
    
    const modal = document.getElementById("duel-result-modal");
    const title = document.getElementById("duel-title");
    const myScoreEl = document.getElementById("duel-my-score");
    const oppScoreEl = document.getElementById("duel-opp-score");
    const sub = document.getElementById("duel-subtitle");

    // Reset tombol rematch
    document.getElementById("btn-rematch").disabled = false;
    document.getElementById("btn-rematch").innerText = "🔄 DUEL LAGI";
    document.getElementById("rematch-status").style.display = "none";

    if (isILost) {
        // KITA KALAH
        title.innerText = "DEFEAT 💀";
        title.style.color = "#ef4444";
        sub.innerText = "Jangan menyerah!";
        playSound("quizFalse");
        
        myScoreEl.innerText = data.loserScore;
        // Skor lawan nanti diupdate via event 'update_winner_score'
        oppScoreEl.innerText = "Menghitung..."; 
    } else {
        // KITA MENANG
        title.innerText = "VICTORY 🏆";
        title.style.color = "#facc15";
        sub.innerText = "Kamu memenangkan duel!";
        playSound("jackpot_win");
        
        // Kirim skor akhir kita ke server (karena kita masih hidup saat lawan mati)
        socket.emit('submit_winner_score', score);
        
        myScoreEl.innerText = score;
        oppScoreEl.innerText = data.loserScore;
    }

    modal.classList.add("show");
});

// Update skor pemenang di layar yang kalah
socket.on('update_winner_score', (winnerScore) => {
    // Jika kita kalah, ini skor lawan
    // Jika kita menang, ini skor kita sendiri (tidak perlu update lagi gpp)
    const title = document.getElementById("duel-title");
    if (title.innerText.includes("DEFEAT")) {
        document.getElementById("duel-opp-score").innerText = winnerScore;
    }
});

// Info lawan minta rematch
socket.on('opponent_rematch_req', () => {
    document.getElementById("rematch-status").style.display = "block";
    document.getElementById("rematch-status").innerText = "Lawan mengajak main lagi!";
    playSound("place");
});

// Game Mulai Lagi (Rematch sukses)
socket.on('game_start', () => {
    // Tutup semua modal hasil
    document.getElementById("duel-result-modal").classList.remove("show");
    
    // Reset status UI
    document.getElementById('opp-score').innerText = "0";
    document.getElementById('opp-status').innerText = "LIVE";
    
    // Mulai
    startGame('classic'); 
    showPraise("ROUND 2! FIGHT! ⚔️");
});

// Lawan kabur
socket.on('opponent_left', () => {
    if(isMultiplayer) { 
        showPopup("INFO", "Lawan telah keluar dari room."); 
        backToMenu(); 
    }
});

function exitDuelRoom() {
    // Putuskan koneksi dari room
    socket.emit('leave_room');
    
    // Tutup modal
    document.getElementById("duel-result-modal").classList.remove("show");
    
    // Kembali ke menu utama atau lobi
    backToMenu(); 
}

function saveArenaScore(finalScore) {
    if (finalScore <= 0) return; // Jangan simpan skor 0

    const playerName = localStorage.getItem("player_name") || "Player";
    
    fetch('/api/leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            name: playerName,
            score: finalScore,
            mode: 'arena' // PENTING: Mode khusus Arena
        })
    })
    .then(res => res.json())
    .then(data => console.log("Skor Arena tersimpan"))
    .catch(err => console.error("Gagal simpan Arena:", err));
}

// 🔥 TAMBAHAN BARU: MENERIMA EFEK SKILL DARI LAWAN 🔥
socket.on('receive_skill_attack', (data) => {
    console.log("Kena Skill:", data);
    playSound("bomb"); // Suara kena hit

    // 1. EFEK ICE FORMATION (BEKU)
    if (data.type === 'freeze') {
        const overlay = document.createElement("div");
        overlay.style.position = "absolute";
        overlay.style.inset = "0";
        overlay.style.background = "rgba(0, 150, 255, 0.3)";
        overlay.style.zIndex = "9999";
        overlay.style.display = "flex";
        overlay.style.alignItems = "center";
        overlay.style.justifyContent = "center";
        overlay.innerHTML = "<h1 style='font-size:5rem; text-shadow:0 0 20px blue;'>❄️ BEKU!</h1>";
        
        document.getElementById("game-area").appendChild(overlay);
        document.getElementById("game-area").style.pointerEvents = "none"; // Matikan sentuhan

        showPraise("DIBEKUKAN LAWAN! 🥶");

        setTimeout(() => {
            overlay.remove();
            document.getElementById("game-area").style.pointerEvents = "auto"; // Hidupkan lagi
        }, data.duration * 1000);
    }

    // 2. EFEK STUN (BLACK FLASH)
    else if (data.type === 'stun') {
        const overlay = document.createElement("div");
        overlay.style.position = "absolute";
        overlay.style.inset = "0";
        overlay.style.background = "rgba(0, 0, 0, 0.8)"; // Gelap total
        overlay.style.zIndex = "9999";
        overlay.style.display = "flex";
        overlay.style.alignItems = "center";
        overlay.style.justifyContent = "center";
        overlay.innerHTML = "<h1 style='color:red; font-size:3rem; transform:rotate(-10deg); border:5px solid red; padding:20px;'>⚡ STUNNED!</h1>";
        
        document.body.appendChild(overlay); // Tutup satu layar full
        
        setTimeout(() => {
            overlay.remove();
        }, data.duration * 1000);
    }

    // 3. EFEK TIME STONE (TIME REVERT / UNDO PAKSA)
    else if (data.type === 'time_revert') {
        showPraise("TIME REVERTED! 😱");
        
        // Loop Undo sebanyak steps (14x)
        let stepsToDo = data.steps;
        
        // Cek apakah undoStack ada (dari app.js)
        if (typeof undoStack === 'undefined' || undoStack.length === 0) {
            showPopup("INFO", "Lawan mencoba memundurkan waktumu,\ntapi kamu belum punya langkah!");
            return;
        }

        const undoInterval = setInterval(() => {
            if (undoStack.length > 0 && stepsToDo > 0) {
                // AMBIL STATE TERAKHIR
                const lastState = undoStack.pop();

                // KEMBALIKAN PAPAN & SKOR
                boardState = [...lastState.board];
                setScore(lastState.score); 
                bombCount = lastState.bombCount;
                
                // Rerender Board Visual
                const cells = document.querySelectorAll("#board .cell");
                cells.forEach((c, i) => {
                    c.className = "cell"; 
                    delete c.dataset.color;
                    if (boardState[i]) {
                        c.classList.add("filled");
                        c.dataset.color = boardState[i];
                    }
                });
                
                updateBombUI();
                stepsToDo--;
            } else {
                clearInterval(undoInterval);
            }
        }, 100); // Mundur cepat tiap 0.1 detik
    }

    // 4. EFEK SNAP (THANOS / INEITABLE)
    else if (data.type === 'snap') {
        // Hapus Semua Blok Visual & Logika
        boardState.fill(null);
        const cells = document.querySelectorAll("#board .cell");
        cells.forEach(c => {
            c.className = "cell";
            delete c.dataset.color;
            // Efek debu
            c.style.transition = "all 2s";
            c.style.opacity = "0";
            setTimeout(() => c.style.opacity = "1", 2000);
        });

        // Potong Waktu & Skor
        if (typeof timeLeft !== 'undefined') timeLeft = Math.floor(timeLeft / 2);
        if (typeof score !== 'undefined') setScore(Math.floor(score / 2));
        
        showPopup("⚠️ THANOS SNAP!", "Lawan menggunakan Infinity Stones!\nPapan Reset, Waktu & Skor -50%.");
    }

    // ==========================================
    // 2. EFEK SKILL TIER B & A (BARU)
    // ==========================================

    // GARBAGE (Pebble & Boulder)
    else if (data.type === 'garbage') {
        showPraise(`SERANGAN SAMPAH (${data.amount})! 🪨`);
        if (typeof addGarbageBlocks === 'function') {
            addGarbageBlocks(data.amount); 
        }
    }

    // FLASH (Layar Putih)
    else if (data.type === 'flash') {
        const flash = document.createElement("div");
        flash.style.cssText = "position:fixed; inset:0; background:white; z-index:99999; transition:opacity 1s;";
        document.body.appendChild(flash);
        setTimeout(() => { 
            flash.style.opacity = "0"; 
            setTimeout(() => flash.remove(), 1000); 
        }, 200);
        showPraise("SILAU! 📸");
    }

    // BLUR (Kabut)
    else if (data.type === 'blur') {
        document.getElementById("board").style.filter = "blur(8px)";
        showPraise("KABUT! 🌫️");
        setTimeout(() => document.getElementById("board").style.filter = "none", data.duration * 1000);
    }

    // SCRAMBLE (Acak Next)
    else if (data.type === 'scramble') {
        if (typeof generateNext === 'function') {
            generateNext(); // Paksa ganti blok
            showPraise("NEXT DIGANTI! 🎲");
        }
    }

    // DRAIN (Curi Poin)
    else if (data.type === 'drain') {
        if (typeof setScore === 'function' && typeof score !== 'undefined') {
            let newScore = Math.max(0, score - data.amount);
            setScore(newScore);
            showPraise(`DICOPET -${data.amount}! 💸`);
        }
    }

    // BLIND (Gelap Total)
    else if (data.type === 'blind') {
        const darkness = document.createElement("div");
        darkness.style.cssText = "position:fixed; inset:0; background:black; z-index:99999; display:flex; align-items:center; justify-content:center; color:red; font-size:3rem;";
        darkness.innerHTML = "🌑 GELAP GULITA";
        document.body.appendChild(darkness);
        setTimeout(() => darkness.remove(), data.duration * 1000);
    }

    // ROTATE (Pusing)
    else if (data.type === 'rotate') {
        document.getElementById("board").style.transition = "transform 1s";
        document.getElementById("board").style.transform = "rotate(180deg)";
        showPraise("PUSING! 💫");
        setTimeout(() => document.getElementById("board").style.transform = "rotate(0deg)", data.duration * 1000);
    }

    // SILENCE (Bisu/Kunci Tombol)
    else if (data.type === 'silence') {
        const tools = document.querySelector(".tools");
        if(tools) {
            tools.style.pointerEvents = "none";
            tools.style.opacity = "0.3";
            showPraise("TERKUNCI! 🤐");
            setTimeout(() => {
                tools.style.pointerEvents = "auto";
                tools.style.opacity = "1";
            }, data.duration * 1000);
        }
    }

    // GREYSCALE (Buta Warna)
    else if (data.type === 'greyscale') {
        document.body.style.filter = "grayscale(100%)";
        showPraise("BUTA WARNA! 👁️");
        setTimeout(() => document.body.style.filter = "none", data.duration * 1000);
    }
});