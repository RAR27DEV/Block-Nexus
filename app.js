// STATE UNTUK GAMBLING
let gambleMultiplier = 1;     // Pengali biasa (x2, x5)
let gambleExponent = 1;       // Pangkat biasa (^2)
let isJackpotActive = false;  // Penanda Jackpot (7-7-7)
let isBonusRound = false;     // Penanda sedang di ronde bonus
let bonusRoundScore = 0;      // Skor khusus ronde bonus
let preBonusScore = 0;        // Skor sebelum masuk ronde bonus

/* =========================================================
   USER SETUP (DENGAN POPUP KEREN)
========================================================= */
let playerName = localStorage.getItem("player_name");
const welcome = document.getElementById("welcome-text");

function initPlayer() {
    if (!playerName) {
        showPopup(
            "SELAMAT DATANG!", 
            "Halo Challenger! Siapa namamu?", 
            (name) => {
                playerName = name;
                localStorage.setItem("player_name", playerName);
                
                // --- CHEAT GOJO (BARU) ---
                checkGojoCheat(playerName);
                // -------------------------

                if (welcome) welcome.textContent = `Selamat bermain, ${playerName} 👋`;
                updateCoinUI();
            }, 
            null, true 
        );
    } else {
        // Cek juga saat load ulang (jaga-jaga)
        checkGojoCheat(playerName);
        if (welcome) welcome.textContent = `Selamat bermain, ${playerName} 👋`;
    }
}

// FUNGSI CHEAT GOJO (UPDATED)
function checkGojoCheat(name) {
    if (name && name.toLowerCase().includes("gojo")) {
        
        // 1. FITUR PASIF: SELALU BUKA SEMUA SKILL & SLOT (Tiap login)
        // Ambil semua ID skill dari database kartu
        ownedSkills = SKILL_CARDS.map(card => card.id);
        unlockedSlots = 2; // Paksa slot maksimal

        // Simpan update ini diam-diam agar sinkron jika ada skill baru
        localStorage.setItem("owned_skills", JSON.stringify(ownedSkills));
        localStorage.setItem("unlocked_slots", 2);

        // 2. FITUR SEKALI PAKAI: BONUS KOIN (Hanya sekali seumur hidup)
        if(!localStorage.getItem("gojo_redeemed")) {
            playerCoins = 1000000;
            localStorage.setItem("player_coins", playerCoins);
            localStorage.setItem("gojo_redeemed", "true");
            
            showPopup("🤞 DOMAIN EXPANSION", "Selamat datang, Yang Terkuat!\n+1.000.000 Koin\n+Limitless Skill Unlocked");
            updateCoinUI();
        }
    }
}

// Panggil Tutorial Dulu!
setTimeout(initTutorial, 500);

/* =========================================================
   SCREEN
========================================================= */
function showScreen(id){
    document.querySelectorAll(".screen")
        .forEach(s=>s.classList.remove("active"));
    document.getElementById(id).classList.add("active");
    if (typeof animateScreenEnter === "function") {
        animateScreenEnter(id); // 🔹 ANIMATION HOOK
    }
}
function backToMenu(){
    // 1. Reset Timer & Musik
    clearInterval(timerInterval);
    if (typeof quizTimeout !== 'undefined' && quizTimeout) clearTimeout(quizTimeout);
    
    const gameBGM = document.getElementById("bgm-game");
    if(gameBGM) { gameBGM.pause(); gameBGM.currentTime = 0; }
    if (typeof playBGM === "function") playBGM("menu"); 

    // 2. Reset Mode Multiplayer
    if (typeof isMultiplayer !== 'undefined' && isMultiplayer) {
        isMultiplayer = false;
        // PENTING: Putus koneksi room agar server tau kita keluar
        if (typeof socket !== 'undefined') socket.emit('leave_room');
    }

    // 3. Sembunyikan SEMUA Screen & Modal
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    document.querySelectorAll(".quiz-modal").forEach(m => m.classList.remove("show"));
    
    // 4. Tampilkan Menu
    document.getElementById("menu").classList.add("active");
    
    // Reset UI Tambahan
    const oppPanel = document.getElementById('opponent-panel');
    if (oppPanel) oppPanel.style.display = 'none';
}
function openLeaderboard(){
    renderLeaderboard();
    showScreen("leaderboard");
}

/* =========================================================
   GLOBAL STATE
========================================================= */
const BOARD_SIZE = 10;
let currentSkillFilter = "ALL"; // Pilihan: "ALL", "ACTIVE", "PASSIVE"
let boardState = [];
let score = 0;
let phoenixUsed = false; // Penanda apakah Phoenix sudah dipakai
let currentMode = null;
let trashMode = false; // <--- TAMBAHKAN INI
const TRASH_COST = 10; // Biaya buang blok
let equippedSkills = [];
// DATA KOLEKSI VIDEO
let ownedVideos = JSON.parse(localStorage.getItem("owned_videos")) || [];

// Daftar Video yang bisa didapat (Bisa kamu tambah file mp4 lain nanti)
const VIDEO_LIST = [
    { id: "vid_yee", name: "Dino Yee", src: "video/yee.mp4", rarity: "COMMON" },
    { id: "vid_rare", name: "Rare Moment", src: "video/yee.mp4", rarity: "RARE" }, // Contoh placeholder, file sama dulu
    { id: "vid_epic", name: "Epic Win", src: "video/yee.mp4", rarity: "EPIC" }
];
try {
    // Coba ambil data array
    let saved = localStorage.getItem("equipped_skills");
    if (saved) {
        equippedSkills = JSON.parse(saved);
        // Jaga-jaga kalau data lama masih string (migrasi)
        if (!Array.isArray(equippedSkills)) equippedSkills = [saved]; 
    }
} catch (e) { 
    equippedSkills = []; 
}
let activeSkillInterval = null; // Simpan timer skill pasif

/* =========================================================
   TIMER
========================================================= */
let timeLeft = 0;
let timerInterval = null;
let quizTimeout = null;

function startTimer(){
    clearInterval(timerInterval);
    updateTimer();
    timerInterval = setInterval(()=>{
        timeLeft--;
        updateTimer();
        if(timeLeft<=0) gameOver();
    },1000);
}
function pauseTimer(){ clearInterval(timerInterval); }
function updateTimer(){
    const m=String(Math.floor(timeLeft/60)).padStart(2,"0");
    const s=String(timeLeft%60).padStart(2,"0");
    document.getElementById("timer").textContent=`⏱️ ${m}:${s}`;
}

/* =========================================================
   SCORE + PRAISE
========================================================= */
const PRAISES=["GG😁!","MANTAP👍!","UUUIH MENGERIKAN😱!","NT🤭!","HOKI GAK SI TU😏!"];
function setScore(value) {
    score = Math.max(0, value);
    updateScore();      // update UI
    updateBombUI();     // update bomb (PAKSA)
}

function updateScore(){
    document.getElementById("score").textContent=score;
    updateBombUI();
    if (typeof animateScore === "function") {
        animateScore(); // 🔹 ANIMATION HOOK
    }
    updateBombUI();
}
function showPraise(){
    const p=document.getElementById("praise");
    if(!p) return;
    p.textContent=PRAISES[Math.floor(Math.random()*PRAISES.length)];
    p.style.animation="none";
    void p.offsetWidth;
    p.style.animation="praisePop 1.2s ease forwards";
}

/* =========================================================
   SHAPES (VARIASI LENGKAP: LAMA + BARU)
========================================================= */
const SHAPES = [
    // --- 1. DASAR (Basic) ---
    [[1]],                          // Titik
    [[1,1]],                        // Garis 2
    [[1],[1]],                      // Garis 2 Vertikal
    [[1,1,1]],                      // Garis 3
    [[1],[1],[1]],                  // Garis 3 Vertikal
    
    // --- 2. KOTAK (Square) ---
    [[1,1],[1,1]],                  // Kotak 2x2
    [[1,1,1],[1,1,1],[1,1,1]],      // Kotak 3x3 (Hard)

    // --- 3. GARIS PANJANG (Long) ---
    [[1,1,1,1]],                    // Garis 4
    [[1],[1],[1],[1]],              // Garis 4 Vertikal
    [[1,1,1,1,1]],                  // Garis 5 (Extra Hard)
    [[1],[1],[1],[1],[1]],          // Garis 5 Vertikal

    // --- 4. BENTUK L & J ---
    [[1,0],[1,0],[1,1]],            // L Besar
    [[0,1],[0,1],[1,1]],            // J Besar
    [[1,1,1],[1,0,0]],              // L Tidur
    [[1,1,1],[0,0,1]],              // J Tidur
    [[1,1],[1,0]],                  // L Kecil
    [[1,1],[0,1]],                  // J Kecil

    // --- 5. BENTUK T ---
    [[1,1,1],[0,1,0]],              // T Standar
    [[0,1,0],[1,1,1]],              // T Terbalik
    [[1,0],[1,1],[1,0]],            // T Kiri
    [[0,1],[1,1],[0,1]],            // T Kanan

    // --- 6. BENTUK Z & S (Zigzag) ---
    [[1,1,0],[0,1,1]],              // Z Horizontal
    [[0,1,1],[1,1,0]],              // S Horizontal
    [[1,0],[1,1],[0,1]],            // Z Vertikal
    [[0,1],[1,1],[1,0]],            // S Vertikal

    // --- 7. BENTUK UNIK (File Lama Kamu) ---
    [[0,1,0],[1,1,1],[0,1,0]],      // Tanda Tambah (+)
    [[1,0,1],[1,1,1]],              // Bentuk U
    [[1,1,1],[1,0,1]],              // Bentuk U Terbalik
    [[1,0,0],[1,1,1],[0,0,1]],      // Tangga (Steps)
    [[0,0,1],[1,1,1],[1,0,0]],      // Tangga Terbalik
    [[1,0,1],[1,1,1],[1,0,1]],      // Bentuk H
    [[1,1],[0,1],[0,1]],            // Pistol
    [[1,1,0],[0,1,0],[0,1,1]],      // Petir Besar

    // --- 8. TAMBAHAN BARU (Extra) ---
    [[1,0],[0,1]],                  // Diagonal 2
    [[0,1],[1,0]],                  // Diagonal 2 Balik
    [[1,1,1],[1,0,0],[1,0,0]],      // Sudut Besar (Big Corner)
    [[1,1,1],[0,0,1],[0,0,1]],      // Sudut Besar Balik
    [[0,1,0],[1,1,1],[0,1,0]]       // Wajik Kecil (Diamond)
];
const COLORS=["cyan","blue","pink","yellow","green"];

/* =========================================================
   NEXT BLOCK PREVIEW (UPDATE BONUS ROUND)
========================================================= */
function generateNext(){
    // JIKA SEDANG BONUS ROUND (JACKPOT):
    // Hanya muncul Garis (biar cepat hancur) DAN Balok 1x1 (biar gampang tambal)
    if (isBonusRound) {
        
        const BONUS_SHAPES = [
            [[1]],                          // <--- BALOK 1x1 (TITIK)
            [[1]],                          // (Duplikat biar sering muncul)
            
            // Garis-garis Penghancur
            [[1,1]], [[1],[1]],             
            [[1,1,1]], [[1],[1],[1]],       
            [[1,1,1,1]], [[1],[1],[1],[1]],
            [[1,1,1,1,1]], [[1],[1],[1],[1],[1]] 
        ];
        
        nextShape = BONUS_SHAPES[Math.floor(Math.random() * BONUS_SHAPES.length)];
        nextColor = "gold"; // Warna Emas Spesial
    } 
    
    // JIKA MODE NORMAL:
    else {
        // Logika Skill "Bentuk Hoki" (Peluang 20% dapat 1x1)
        if (equippedSkills.includes("lucky_shape") && Math.random() < 0.2) {
            nextShape = [[1]]; 
            nextColor = COLORS[Math.floor(Math.random()*COLORS.length)];
        } else {
            // Ambil acak dari daftar SHAPES yang LENGKAP (Lama + Baru)
            nextShape = SHAPES[Math.floor(Math.random()*SHAPES.length)];
            nextColor = COLORS[Math.floor(Math.random()*COLORS.length)];
        }
    }
    
    renderNextPreview();
}
function renderNextPreview(){
    const box=document.getElementById("next-block");
    if(!box) return;
    box.innerHTML="";
    box.style.display="grid";
    box.style.gridTemplateColumns=`repeat(${nextShape[0].length},22px)`;
    box.style.gap="4px";
    nextShape.forEach(r=>{
        r.forEach(v=>{
            const c=document.createElement("div");
            c.className="cell";
            c.style.width="22px";
            c.style.height="22px";
            if(v){
                c.classList.add("filled");
                c.dataset.color=nextColor;
            }
            box.appendChild(c);
        });
    });
}

/* =========================================================
   BLOCK SLOTS (SELALU 3)
========================================================= */
function ensureThreeBlocks(){
    const box=document.getElementById("blocks");
    while(box.children.length<3){
        const s=nextShape, c=nextColor;
        generateNext();
        const block=createBlock(s,c);
        box.appendChild(block);
        if (typeof animateBlockSpawn === "function") {
            animateBlockSpawn(block); // 🔹 ANIMATION HOOK
        }
    }
}

/* =========================================================
   START GAME
========================================================= */
function startGame(mode){
    currentMode = mode;
    score = 0;
    undoStack = [];
    phoenixUsed = false;
    blackFlashCount = 0;

    // ========================================================
    // 🔥 PERBAIKAN: LOAD SKILL SESUAI MODE (CLASSIC / ARENA) 🔥
    // ========================================================
    if (typeof isMultiplayer !== 'undefined' && isMultiplayer) {
        // Jika mode Mabar/Arena, ambil dari storage Arena
        let saved = localStorage.getItem("equipped_skills_arena");
        equippedSkills = saved ? JSON.parse(saved) : [];
        console.log("⚔️ LOAD DECK ARENA");
    } else {
        // Jika mode biasa, ambil dari storage Classic
        let saved = localStorage.getItem("equipped_skills_classic");
        equippedSkills = saved ? JSON.parse(saved) : [];
        console.log("🛡️ LOAD DECK CLASSIC");
    }
    // ========================================================

    initUltimateUI(); // Update tombol ULT sesuai skill yang baru di-load
    updateScore();

    // 1. Starter Pack (Modal Awal)
    if (equippedSkills.includes("starter_pack")) {
        score = 500;
        showPraise("START: 500 POIN!");
    }

    // 2. Bomb Gift (Paket Bom)
    // Saya geser ke sini agar urutannya benar dan tidak tertimpa
    bombCount = 3; // Default
    if (equippedSkills.includes("bomb_gift")) {
        bombCount = 5; // Ubah jadi 5 jika punya skill
        showPraise("START: 5 BOM!");
    }

    // RESET STATUS JUDI
    gambleMultiplier = 1;
    gambleExponent = 1;
    isJackpotActive = false;
    isBonusRound = false;
    bonusRoundScore = 0;

    // --- RESET SKILL LOOP ---
    if (activeSkillInterval) clearInterval(activeSkillInterval);

    // --- LOGIKA SKILL: EFEK AWAL GAME ---
    if (equippedSkills.includes("time_wizard")) {
        timeLeft = (mode === "quiz" ? 120 : 150) + 60; // Tambah 60 detik
        showPraise("SKILL AKTIF: +60s!");
    } else {
        timeLeft = mode === "quiz" ? 120 : 150;
    }
    
    // --- LOGIKA SKILL: EFEK BERULANG (INTERVAL) ---
    if (equippedSkills.includes("art_explosion")) {
        // Tiap 30 detik dapat bom
        activeSkillInterval = setInterval(() => {
            bombCount++;
            updateBombUI();
            showPraise("SKILL: +1 BOM!");
            playSound("place"); // Sound effect dikit
        }, 30000); // 30000 ms = 30 detik
    }

    // 🎵 NYALAKAN MUSIK GAME DISINI 🎵
    if (typeof playBGM === "function") {
        playBGM("game"); 
    }

    // Update UI Bom (Jangan reset bombCount jadi 3 lagi disini, cukup reset modenya)
    bombMode = false;
    updateBombUI();

    startTimer();

    generateNext();
    createBoard();
    document.getElementById("blocks").innerHTML = "";
    ensureThreeBlocks();

    if(mode === "quiz") scheduleQuiz();
    renderGameMissions();
    showScreen("game");
}

function openMabarHub() {
    showScreen('mabar-screen'); // Pindah ke halaman Mabar Hub
}

function selectMabarGame(gameType) {
    if (gameType === 'nexus') {
        // Jika pilih Block Nexus, buka Modal Room yang sudah kita buat kemarin
        openMultiplayerModal(); 
    } else if (gameType === 'blackjack') {
        showPopup("COMING SOON", "Game Blackjack 21 sedang dalam pengembangan!");
    } else {
        showPopup("TERKUNCI", "Game ini belum tersedia.");
    }
}

/* =========================================================
   BOARD
========================================================= */
function createBoard(){
    const board=document.getElementById("board");
    board.innerHTML="";
    boardState=[];
    for(let i=0;i<BOARD_SIZE*BOARD_SIZE;i++){
        const cell=document.createElement("div");
        cell.className="cell";
        cell.addEventListener("mouseenter",()=>previewBomb(i));
        cell.addEventListener("mouseleave",clearBombPreview);
        cell.addEventListener("click",()=>onBoardClick(i));
        board.appendChild(cell);
        boardState.push(null);
    }
    if (typeof animateBoard === "function") {
        animateBoard(); // 🔹 ANIMATION HOOK
    }
}

/* =========================================================
   BLOCK ELEMENT
========================================================= */
function createBlock(shape,color){
    const block=document.createElement("div");
    block.className="block";
    block.dataset.shape=JSON.stringify(shape);
    block.dataset.color=color;
    block.style.gridTemplateColumns=
        `repeat(${shape[0].length},1fr)`;
    shape.forEach(r=>{
        r.forEach(v=>{
            const c=document.createElement("div");
            c.className="cell";
            if(v){
                c.classList.add("filled");
                c.dataset.color=color;
            }
            block.appendChild(c);
        });
    });
    block.addEventListener("pointerdown",e=>startDrag(block,e));
    return block;
}

/* =========================================================
   DRAG + GHOST
========================================================= */
let draggingBlock=null,draggingShape=null,draggingColor=null;
const TOUCH_OFFSET_Y = 100;
const ghost=document.getElementById("ghost");
const trash=document.getElementById("trash");

// Fungsi saat tombol sampah diklik
trash.onclick = () => {

    
    // --- LOGIKA SKILL: PEMULUNG HANDAL ---
    let currentCost = TRASH_COST;
    if (equippedSkills.includes("trash_master")) {
        currentCost = 0; // Gratis jika skill aktif
    } else if (equippedSkills.includes("cheap_trash")) {
        currentCost = 5; // Diskon Sampah
    }
    // -------------------------------------

    // Cek apakah poin cukup
    if (score < currentCost) {
        showPopup(`Poin tidak cukup! Butuh ${currentCost} poin untuk membuang blok.`);
        return;
    }

    // Hidupkan/Matikan Mode Sampah
    trashMode = !trashMode;
    updateTrashUI();
};

// Fungsi mengatur tampilan saat mode sampah aktif
function updateTrashUI() {
    const body = document.body;
    
    if (trashMode) {
        trash.classList.add("active-mode"); // Tambah class CSS merah
        body.classList.add("trash-active"); // Ubah kursor jadi dilarang
        trash.innerHTML = "❌ Batal"; 
    } else {
        trash.classList.remove("active-mode");
        body.classList.remove("trash-active");
        trash.innerHTML = "🗑️"; 
    }
}

function startDrag(block, e) {
    e.preventDefault(); // Cegah error touch di HP

    // --- LOGIKA BARU: JIKA MODE SAMPAH AKTIF ---
    if (trashMode) {
        // --- LOGIKA SKILL: PEMULUNG HANDAL ---
        let currentCost = TRASH_COST;
        if (equippedSkills.includes("trash_master")) {
            currentCost = 0; // Gratis!
        }
        // -------------------------------------

        // 1. Cek Poin Lagi
        if (score >= currentCost) {
            // 2. Kurangi Poin (Pakai biaya yang sudah dihitung skill)
            setScore(score - currentCost); 
            
            // 3. Hapus Blok dengan animasi
            block.style.transform = "scale(0)";
            setTimeout(() => {
                block.remove();       
                ensureThreeBlocks(); 
            }, 200);

            // 4. Reset Mode Sampah
            trashMode = false;
            updateTrashUI();
            
            // 5. Feedback Visual
            playSound("clear");
            
            // Ubah pesan pujian jika pakai skill
            if (currentCost === 0) {
                showPraise("GRATIS! 🗑️");
            } else {
                showPraise(); 
            }

        } else {
            showPopup("Poin tidak cukup!");
            trashMode = false;
            updateTrashUI();
        }
        return; 
    }
    // -------------------------------------------

    // --- LOGIKA DRAG BARU (OFFSET JEMPOL) ---
    draggingBlock = block;
    draggingShape = JSON.parse(block.dataset.shape);
    draggingColor = block.dataset.color;
    
    createGhost(draggingShape, draggingColor);
    
    ghost.style.position = "fixed"; 
    ghost.style.zIndex = "1000";
    ghost.style.display = "grid";
    
    // Panggil onDragMove sekali agar posisi langsung pas (dengan offset)
    onDragMove(e);

    document.addEventListener("pointermove", onDragMove);
    document.addEventListener("pointerup", onDragEnd);
}
function onDragMove(e){
    const board = document.getElementById("board");
    const r = board.getBoundingClientRect();
    const size = r.width / BOARD_SIZE;

    // 1. Hitung Ukuran Blok (dalam pixel)
    const blockWidthPx = draggingShape[0].length * size;
    const blockHeightPx = draggingShape.length * size;

    // 2. Hitung Posisi Pointer dengan OFFSET
    // X: Geser ke kiri setengah lebar blok (supaya jari di tengah)
    // Y: Geser ke atas sejauh TOUCH_OFFSET_Y (supaya blok di atas jari)
    const targetX = e.clientX - (blockWidthPx / 2);
    const targetY = e.clientY - TOUCH_OFFSET_Y - (blockHeightPx / 2);

    // 3. Konversi ke Kolom & Baris Grid
    // Kita pakai Math.round agar snapping-nya lebih enak (magnet ke tengah kotak)
    const col = Math.round((targetX - r.left) / size);
    const row = Math.round((targetY - r.top) / size);

    // 4. Set Posisi Visual Ghost
    ghost.style.left = (r.left + col * size) + "px";
    ghost.style.top = (r.top + row * size) + "px";

    // 5. Cek Validasi (Merah/Putih)
    ghost.className = canPlace(draggingShape, row, col) ? "valid" : "invalid";
}
function onDragEnd(e){
    document.removeEventListener("pointermove", onDragMove);
    document.removeEventListener("pointerup", onDragEnd);

    // Cek Sampah (Pakai posisi jari asli, bukan offset)
    const t = trash.getBoundingClientRect();
    if(e.clientX >= t.left && e.clientX <= t.right &&
       e.clientY >= t.top && e.clientY <= t.bottom){
        if(score >= 10){
            score -= 10;
            draggingBlock.remove();
            ensureThreeBlocks();
        }
        cleanupDrag();
        return;
    }

    // Kalkulasi ulang posisi drop (harus sama persis dengan onDragMove)
    const board = document.getElementById("board");
    const r = board.getBoundingClientRect();
    const size = r.width / BOARD_SIZE;

    const blockWidthPx = draggingShape[0].length * size;
    const blockHeightPx = draggingShape.length * size;
    
    // Gunakan rumus offset yang sama
    const targetX = e.clientX - (blockWidthPx / 2);
    const targetY = e.clientY - TOUCH_OFFSET_Y - (blockHeightPx / 2);

    const col = Math.round((targetX - r.left) / size);
    const row = Math.round((targetY - r.top) / size);

    if(canPlace(draggingShape, row, col)){
        saveUndoState();
        placeBlock(draggingShape, row, col, draggingColor);
        draggingBlock.remove();
        ensureThreeBlocks();
        playSound("place");
    }
    cleanupDrag();
}
function cleanupDrag(){
    ghost.style.display="none";
    ghost.innerHTML="";
    draggingBlock=null;
}
function createGhost(shape,color){
    ghost.innerHTML="";
    const size=document.getElementById("board")
        .getBoundingClientRect().width/BOARD_SIZE;
    ghost.style.gridTemplateColumns=
        `repeat(${shape[0].length},${size}px)`;
    shape.forEach(r=>{
        r.forEach(v=>{
            const c=document.createElement("div");
            c.className="cell";
            c.style.width=size+"px";
            c.style.height=size+"px";
            if(v){
                c.classList.add("filled");
                c.dataset.color=color;
            }
            ghost.appendChild(c);
        });
    });
}

/* =========================================================
   DATA & STATE (SKILLS, COINS, INVENTORY)
========================================================= */
let playerCoins = parseInt(localStorage.getItem("player_coins")) || 0;
let ownedSkills = JSON.parse(localStorage.getItem("owned_skills")) || [];
let unlockedSlots = parseInt(localStorage.getItem("unlocked_slots")) || 1; // Slot default 1

// Update UI Koin saat start
function updateCoinUI() {
    const el = document.getElementById("player-coins");
    if(el) el.textContent = playerCoins.toLocaleString();
}
// Panggil sekali saat load
updateCoinUI();

/* =========================================================
   DATA SKILL (DESKRIPSI LEBIH DETAIL)
========================================================= */

// Kita pisahkan penyimpanan skill yang dipakai
let equippedSkillsClassic = JSON.parse(localStorage.getItem("equipped_skills_classic")) || [];
let equippedSkillsArena = JSON.parse(localStorage.getItem("equipped_skills_arena")) || [];

// Helper untuk tahu kita sedang edit yang mana
let currentSkillContext = "CLASSIC"; // Bisa 'CLASSIC' atau 'ARENA'

const SKILL_CARDS = [
    // ==========================================
    // 🛡️ SKILL CLASSIC (MODE BIASA)
    // ==========================================
    { 
        id: "time_wizard", category: "CLASSIC", name: "Penyihir Waktu", tier: "B", price: 3000, icon: "⏳", 
        desc: "Bonus waktu +60 detik.",
        longDesc: "Menambahkan 60 detik ekstra ke timer awal permainan."
    },
    { 
        id: "reverse_infinity", category: "CLASSIC", name: "Reverse", tier: "B", price: 3000, icon: "⏪", 
        desc: "Undo tanpa batas.",
        longDesc: "Memungkinkan kamu menggunakan tombol Undo berkali-kali tanpa batasan history."
    },
    { 
        id: "starter_pack", category: "CLASSIC", name: "Modal Awal", tier: "B", price: 4000, icon: "🎒", 
        desc: "Mulai game dengan 500 Poin.",
        longDesc: "Pasif: Kamu langsung memulai permainan dengan skor 500."
    },
    { 
        id: "yellow_boost", category: "CLASSIC", name: "Kuning Hoki", tier: "B", price: 4500, icon: "🍋", 
        desc: "Blok KUNING +10 Poin.",
        longDesc: "Pasif: Setiap kali kamu menaruh blok berwarna KUNING, kamu mendapat tambahan 10 poin bonus."
    },
    { 
        id: "green_boost", category: "CLASSIC", name: "Hijau Subur", tier: "B", price: 4500, icon: "🌿", 
        desc: "Blok HIJAU +10 Poin.",
        longDesc: "Pasif: Setiap kali kamu menaruh blok berwarna HIJAU, kamu mendapat tambahan 10 poin bonus."
    },
    { 
        id: "bomb_gift", category: "CLASSIC", name: "Paket Bom", tier: "B", price: 5000, icon: "🧨", 
        desc: "Start dengan 5 Bom.",
        longDesc: "Pasif: Menambah stok bom awal kamu dari 3 menjadi 5."
    },
    { 
        id: "point_miner", category: "CLASSIC", name: "Penambang Poin", tier: "B", price: 5500, icon: "⛏️", 
        desc: "Dapat +15 Poin tiap taruh.",
        longDesc: "Pasif: Setiap kali kamu berhasil meletakkan blok di papan, kamu mendapatkan bonus 15 poin tambahan."
    },
    { 
        id: "cheap_trash", category: "CLASSIC", name: "Diskon Sampah", tier: "B", price: 6000, icon: "🏷️", 
        desc: "Biaya buang blok 5 Poin.",
        longDesc: "Pasif: Mengurangi biaya membuang blok ke tong sampah menjadi 5 poin (setengah harga)."
    },
    { 
        id: "lucky_shape", category: "CLASSIC", name: "Bentuk Hoki", tier: "B", price: 6000, icon: "🍀", 
        desc: "20% peluang blok 1x1.",
        longDesc: "Pasif: Saat blok baru muncul, ada kemungkinan 20% salah satunya adalah blok 1x1 (titik)."
    },
    { 
        id: "virus_plague", category: "CLASSIC", name: "Wabah", tier: "A", price: 12000, icon: "🦠", 
        desc: "Hancurkan 10 blok acak.",
        longDesc: "Aktif (ULT): Menginfeksi 10 blok acak di papan dan menghancurkannya seketika."
    },
    { 
        id: "art_explosion", category: "CLASSIC", name: "Seni Ledakan", tier: "A", price: 13000, icon: "💥", 
        desc: "Dapat Bom tiap 30dtk.",
        longDesc: "Skill Pasif: Setiap 30 detik, stok Bom kamu akan bertambah 1 otomatis."
    },
    { 
        id: "cross_laser", category: "CLASSIC", name: "Laser Salib", tier: "A", price: 14000, icon: "✝️", 
        desc: "Hancurkan area Tengah (+).",
        longDesc: "Aktif (ULT): Menembakkan laser berbentuk tanda tambah (+) yang menghancurkan seluruh Baris & Kolom tengah."
    },
    { 
        id: "meteor_shower", category: "CLASSIC", name: "Hujan Meteor", tier: "A", price: 15000, icon: "☄️", 
        desc: "Hancurkan 3 Baris Acak.",
        longDesc: "Aktif (ULT): Menjatuhkan meteor yang menghancurkan 3 baris horizontal secara acak."
    },
    { 
        id: "thunder_storm", category: "CLASSIC", name: "Badai Petir", tier: "A", price: 15000, icon: "⚡", 
        desc: "Hancurkan 3 Kolom Acak.",
        longDesc: "Aktif (ULT): Memanggil petir yang menyambar dan menghancurkan 3 kolom vertikal secara acak."
    },
    { 
        id: "azure_glow", category: "CLASSIC", name: "Azure Glow", tier: "A", price: 16000, icon: "🔵", 
        desc: "Hancurkan semua blok BIRU.",
        longDesc: "Skill Aktif (ULT): Menghancurkan SELURUH blok berwarna BIRU di papan."
    },
    { 
        id: "technique_red", category: "CLASSIC", name: "Teknik Red", tier: "A", price: 16000, icon: "🔴", 
        desc: "Hancurkan blok PINK.",
        longDesc: "Skill Aktif (ULT): Menghancurkan semua blok PINK beserta area 3x3 di sekitarnya."
    },
    { 
        id: "trash_master", category: "CLASSIC", name: "Pemulung Handal", tier: "A", price: 18000, icon: "🗑️", 
        desc: "Buang blok GRATIS.",
        longDesc: "Menghapus biaya poin (10 poin) saat membuang blok. Sangat menghemat poin di jangka panjang!"
    },
    { 
        id: "time_leech", category: "CLASSIC", name: "Lintah Waktu", tier: "A", price: 20000, icon: "🧛", 
        desc: "Hancur baris = +2 Detik.",
        longDesc: "Pasif: Setiap kali kamu berhasil menghancurkan baris, waktumu akan bertambah 2 detik."
    },
    { 
        id: "checker_wipe", category: "CLASSIC", name: "Pola Catur", tier: "S", price: 45000, icon: "🏁", 
        desc: "Hapus 50% blok (Pola X).",
        longDesc: "Aktif (ULT): Menghancurkan blok dengan pola papan catur (selang-seling)."
    },
    { 
        id: "chrono_stasis", category: "CLASSIC", name: "Chrono Stasis", tier: "S", price: 55000, icon: "❄️", 
        desc: "Waktu berhenti 15 detik.",
        longDesc: "Aktif (ULT): Membekukan waktu selama 15 detik."
    },
    { 
        id: "unlimited_hollow", category: "CLASSIC", name: "Unlimited Hollow", tier: "S", price: 150000, icon: "🟣", 
        desc: "Isi Ungu -> Hancur Semua.",
        longDesc: "Teknik Terlarang: Menggabungkan Biru & Merah. Membersihkan SELURUH PAPAN + 100k Poin (Waktu -50%)."
    },
    { 
        id: "phoenix_soul", category: "CLASSIC", name: "Jiwa Phoenix", tier: "S", price: 80000, icon: "🔥", 
        desc: "Mati? Hidup lagi 1x!",
        longDesc: "Pasif Legendaris: Jika kamu Game Over, kamu akan bangkit kembali dengan papan bersih."
    },
    { 
        id: "lets_go_gambling", category: "CLASSIC", name: "Let's Go Gambling", tier: "L", price: 500000, icon: "🎰", 
        desc: "Jackpot 777 = Bonus Round!",
        longDesc: "Judi Maut: Putar mesin slot! Jika dapat Jackpot 777, skor akan dipangkatkan 10."
    },
    // ==========================================
    // ⚔️ SKILL ARENA (Khusus PvP / Mabar)
    // ==========================================
    { 
        id: "ice_formation", category: "ARENA", name: "Ice Formation", tier: "S", price: 25000, icon: "❄️", 
        desc: "Bekukan layar lawan 15s.",
        longDesc: "🧊 **URAIUME'S FROST**\n\nMembuat layar lawan tertutup es biru. Lawan **TIDAK BISA BERGERAK** atau menaruh blok selama **15 detik**."
    },
    { 
        id: "time_stone", category: "ARENA", name: "Time Stone", tier: "S", price: 30000, icon: "🟢", 
        desc: "Paksa lawan Undo 14 langkah.",
        longDesc: "🟢 **AGAMOTTO'S EYE**\n\nMemaksa lawan kembali ke **14 langkah sebelumnya**. Poin yang didapat dari langkah tersebut akan **HILANG**."
    },
    { 
        id: "iam_inevitable", category: "ARENA", name: "I Am Inevitable", tier: "S", price: 45000, icon: "🧤", 
        desc: "Hapus papan lawan & Potong 50%.",
        longDesc: "🧤 **SNAP!**\n\nSyarat: Harus ada 5 warna blok berbeda di papanmu.\n\nEfek ke Lawan:\n1. Papan lawan dikosongkan (Reset).\n2. Waktu lawan dipotong **50%**.\n3. Skor lawan dipotong **50%**."
    },
    { 
        id: "black_flash", category: "ARENA", name: "Black Flash", tier: "L", price: 100000, icon: "⚡", 
        desc: "Stun 5s + Chain Combo.",
        longDesc: "⚡ **KOKUSEN!**\n\nEfek:\n1. Stun lawan selama 5 detik.\n2. **ZONE**: Ada peluang skill ini bisa dipakai lagi langsung (Max 4x).\n3. Tiap hit melipatgandakan poin akhirmu (Max 8x)."
    },

    // ==========================================
    // ⚔️ SKILL ARENA TIER B (GANGGUAN RINGAN)
    // ==========================================
    { 
        id: "arena_pebble", category: "ARENA", name: "Lempar Batu", tier: "B", price: 5000, icon: "🪨", 
        desc: "Kirim 1 Blok Sampah.",
        longDesc: "Mengirimkan 1 blok sampah (abu-abu) ke papan lawan untuk sedikit mengganggu."
    },
    { 
        id: "arena_flash", category: "ARENA", name: "Flashbang", tier: "B", price: 5500, icon: "📸", 
        desc: "Butakan layar lawan 2s.",
        longDesc: "Membuat layar lawan menjadi putih terang (silau) selama 2 detik. Mengganggu konsentrasi!"
    },
    { 
        id: "arena_fog", category: "ARENA", name: "Kabut Asap", tier: "B", price: 6000, icon: "🌫️", 
        desc: "Blur papan lawan 5s.",
        longDesc: "Menutupi papan lawan dengan efek kabut (blur), sehingga sulit melihat posisi blok yang pas."
    },
    { 
        id: "arena_scramble", category: "ARENA", name: "Pengacak", tier: "B", price: 6500, icon: "🎲", 
        desc: "Ganti Next Block lawan.",
        longDesc: "Memaksa 'Next Block' lawan berubah secara acak. Merusak rencana mereka jika sedang menunggu blok tertentu."
    },
    { 
        id: "arena_drain", category: "ARENA", name: "Copet Poin", tier: "B", price: 7000, icon: "💰", 
        desc: "Curi 300 Poin lawan.",
        longDesc: "Mengambil 300 skor dari lawan dan menambahkannya ke skormu. Kecil tapi menyebalkan."
    },

    // ==========================================
    // ⚔️ SKILL ARENA TIER A (GANGGUAN SEDANG)
    // ==========================================
    { 
        id: "arena_boulder", category: "ARENA", name: "Longsor", tier: "A", price: 12000, icon: "🏔️", 
        desc: "Kirim 3 Blok Sampah.",
        longDesc: "Mengirimkan 3 blok sampah sekaligus ke papan lawan. Cukup untuk menutup peluang baris."
    },
    { 
        id: "arena_darkness", category: "ARENA", name: "Gerhana", tier: "A", price: 13000, icon: "🌑", 
        desc: "Gelapkan layar lawan 3s.",
        longDesc: "Mematikan lampu di layar lawan! Layar menjadi gelap total selama 3 detik."
    },
    { 
        id: "arena_confuse", category: "ARENA", name: "Pusing", tier: "A", price: 14000, icon: "💫", 
        desc: "Putar papan lawan 5s.",
        longDesc: "Memutar tampilan papan lawan 180 derajat (terbalik) selama 5 detik. Sangat membingungkan kontrol!"
    },
    { 
        id: "arena_silence", category: "ARENA", name: "Bisu", tier: "A", price: 15000, icon: "🤐", 
        desc: "Kunci Skill/Bom lawan 8s.",
        longDesc: "Mematikan tombol Bom, Undo, dan Skill lawan selama 8 detik. Mereka harus bertahan manual."
    },
    { 
        id: "arena_greyscale", category: "ARENA", name: "Buta Warna", tier: "A", price: 16000, icon: "👁️", 
        desc: "Layar Hitam Putih 10s.",
        longDesc: "Mengubah tampilan lawan menjadi Hitam Putih. Mereka tidak bisa membedakan warna blok untuk bonus poin."
    }

    
];

// Helper: Cek Tier Class CSS
function getTierClass(tier) {
    if (tier === "B") return "card-tier-b";
    if (tier === "A") return "card-tier-a";
    if (tier === "S") return "card-tier-s";
    if (tier === "L") return "card-tier-l";
    return "";
}

/* =========================================================
   SKILL CARD UI LOGIC (WITH FILTER & LIMIT & SPLIT MODE)
========================================================= */
function openSkillModal(context = 'CLASSIC') {
    currentSkillContext = context; // Set global context agar sinkron
    const container = document.getElementById("skill-list-container");
    container.innerHTML = "";

    // 1. TENTUKAN DATA YANG DIPAKAI (CLASSIC vs ARENA)
    // Kita gunakan variabel lokal agar tidak salah simpan
    let currentEquipped = [];
    let storageKey = "";

    if (context === 'CLASSIC') {
        currentEquipped = equippedSkillsClassic;
        storageKey = "equipped_skills_classic";
    } else {
        currentEquipped = equippedSkillsArena;
        storageKey = "equipped_skills_arena";
    }

    // 2. DAFTAR ID SKILL AKTIF (ULTIMATE)
    // (Ditambah skill arena baru agar terdeteksi sebagai skill aktif)
    const ACTIVE_SKILLS = [
        "azure_glow", "technique_red", "cross_laser", "virus_plague",
        "thunder_storm", "meteor_shower", "chrono_stasis", "checker_wipe",
        "unlimited_hollow", "lets_go_gambling",
        "ice_formation", "time_stone", "iam_inevitable", "black_flash",
        // 3. Skill Arena BARU (Tier B & A) <--- INI YANG KEMARIN KURANG
        "arena_pebble", "arena_flash", "arena_fog", "arena_scramble", "arena_drain",
        "arena_boulder", "arena_darkness", "arena_confuse", "arena_silence", "arena_greyscale" // Tambahan Arena
    ];

    // --- FITUR BARU: TAB NAVIGASI (CLASSIC / ARENA) ---
    // Agar player bisa pindah edit deck tanpa tutup modal
    const tabBar = document.createElement("div");
    tabBar.style.display = "flex";
    tabBar.style.justifyContent = "center";
    tabBar.style.marginBottom = "15px";
    tabBar.style.gap = "10px";

    const btnTabClassic = document.createElement("button");
    btnTabClassic.innerText = "🛡️ DECK CLASSIC";
    btnTabClassic.className = `filter-btn ${context === 'CLASSIC' ? 'active' : ''}`;
    btnTabClassic.onclick = () => openSkillModal('CLASSIC');

    const btnTabArena = document.createElement("button");
    btnTabArena.innerText = "⚔️ DECK ARENA";
    btnTabArena.className = `filter-btn ${context === 'ARENA' ? 'active' : ''}`;
    btnTabArena.onclick = () => openSkillModal('ARENA');

    tabBar.appendChild(btnTabClassic);
    tabBar.appendChild(btnTabArena);
    container.appendChild(tabBar);
    // --------------------------------------------------

    // --- RENDER TOMBOL FILTER (ALL/ACTIVE/PASSIVE) ---
    const filterBar = document.createElement("div");
    filterBar.className = "skill-filter-bar";
    
    // Tombol SEMUA
    const btnAll = document.createElement("button");
    btnAll.className = `filter-btn ${currentSkillFilter === 'ALL' ? 'active' : ''}`;
    btnAll.innerHTML = "♾️ SEMUA";
    btnAll.onclick = () => { currentSkillFilter = "ALL"; openSkillModal(context); }; // Pass context

    // Tombol AKTIF
    const btnActive = document.createElement("button");
    btnActive.className = `filter-btn ${currentSkillFilter === 'ACTIVE' ? 'active' : ''}`;
    btnActive.innerHTML = "⚡ AKTIF";
    btnActive.onclick = () => { currentSkillFilter = "ACTIVE"; openSkillModal(context); }; // Pass context

    // Tombol PASIF
    const btnPassive = document.createElement("button");
    btnPassive.className = `filter-btn ${currentSkillFilter === 'PASSIVE' ? 'active' : ''}`;
    btnPassive.innerHTML = "✨ PASIF";
    btnPassive.onclick = () => { currentSkillFilter = "PASSIVE"; openSkillModal(context); }; // Pass context

    filterBar.appendChild(btnAll);
    filterBar.appendChild(btnActive);
    filterBar.appendChild(btnPassive);
    container.appendChild(filterBar);
    // ----------------------------------------

    // 3. Tampilkan Info Slot
    const slotInfo = document.createElement("div");
    slotInfo.style.marginBottom = "15px";
    slotInfo.style.padding = "10px";
    slotInfo.style.background = "rgba(0,0,0,0.3)";
    slotInfo.style.borderRadius = "8px";
    slotInfo.innerHTML = `
        <span style="color:#aaa;">Slot ${context} Terpakai:</span> 
        <strong style="color:#facc15; font-size:1.2rem;">${currentEquipped.length} / ${unlockedSlots}</strong>
    `;
    container.appendChild(slotInfo);

    // 4. Definisi Urutan Tier
    const tiers = ['L', 'S', 'A', 'B'];
    const tierNames = {
        'L': '🔥 LEGENDARY',
        'S': '👑 TIER S (EPIC)',
        'A': '💎 TIER A (RARE)',
        'B': '🛡️ TIER B (COMMON)'
    };

    // 5. Loop Tier & Render
    tiers.forEach(tier => {
        // Ambil kartu sesuai Tier DAN Kategori (Context)
        let tierCards = SKILL_CARDS.filter(c => c.tier === tier && c.category === context);
        
        // --- LOGIKA PENYARINGAN (FILTERING) ---
        if (currentSkillFilter === "ACTIVE") {
            // Hanya ambil jika ID-nya ada di daftar ACTIVE_SKILLS
            tierCards = tierCards.filter(c => ACTIVE_SKILLS.includes(c.id));
        } else if (currentSkillFilter === "PASSIVE") {
            // Hanya ambil jika ID-nya TIDAK ada di daftar ACTIVE_SKILLS
            tierCards = tierCards.filter(c => !ACTIVE_SKILLS.includes(c.id));
        }
        // --------------------------------------

        // Hanya render jika ada kartu di tier ini setelah difilter
        if (tierCards.length > 0) {
            const title = document.createElement("h3");
            title.textContent = tierNames[tier];
            title.className = `tier-title title-${tier}`;
            container.appendChild(title);

            const grid = document.createElement("div");
            grid.className = "tier-grid";

            tierCards.forEach(card => {
                const isOwned = ownedSkills.includes(card.id);
                // Cek status equipped dari array yang sesuai context
                const isEquipped = currentEquipped.includes(card.id);
                const isActiveType = ACTIVE_SKILLS.includes(card.id); 

                const div = document.createElement("div");
                div.className = "skill-card " + getTierClass(card.tier);
                
                if (!isOwned) {
                    div.style.opacity = "0.5";
                    div.style.filter = "grayscale(100%)";
                }
                if (isEquipped) div.classList.add("equipped");

                const typeLabel = isActiveType 
                    ? `<span style="color:#facc15; font-size:0.6rem; border:1px solid #facc15; padding:1px 4px; border-radius:4px;">⚡ AKTIF</span>` 
                    : `<span style="color:#22d3ee; font-size:0.6rem; border:1px solid #22d3ee; padding:1px 4px; border-radius:4px;">✨ PASIF</span>`;

                div.innerHTML = `
                    <div class="info-btn" onclick="event.stopPropagation(); showCardDetail('${card.id}')">i</div>
                    <span class="skill-icon">${card.icon}</span>
                    <span class="skill-name">${card.name}</span>
                    <div style="margin-bottom:5px;">${typeLabel}</div>
                    <div class="skill-desc">${card.desc}</div>
                    ${!isOwned ? '<div class="lock-overlay">🔒</div>' : ''}
                `;

                div.onclick = () => {
                    if (!isOwned) {
                        showPopup("TERKUNCI", "Kamu belum punya kartu ini! Beli di Shop atau Gacha.");
                        return;
                    }

                    if (isEquipped) {
                        // LOGIKA UNEQUIP (LEPAS)
                        if (context === 'CLASSIC') {
                            equippedSkillsClassic = equippedSkillsClassic.filter(id => id !== card.id);
                            localStorage.setItem(storageKey, JSON.stringify(equippedSkillsClassic));
                        } else {
                            equippedSkillsArena = equippedSkillsArena.filter(id => id !== card.id);
                            localStorage.setItem(storageKey, JSON.stringify(equippedSkillsArena));
                        }
                    } else {
                        // LOGIKA EQUIP (PASANG)
                        if (currentEquipped.length >= unlockedSlots) {
                            showPopup("SLOT PENUH", `Maksimal ${unlockedSlots} kartu.\nLepas salah satu kartu dulu.`);
                            return; 
                        }
                        
                        // Cek Batas 1 Skill Aktif
                        if (isActiveType) {
                            const hasActiveEquipped = currentEquipped.some(id => ACTIVE_SKILLS.includes(id));
                            if (hasActiveEquipped) {
                                showPopup("BATAS TERCAPAI", "Kamu hanya boleh membawa\n1 SKILL AKTIF (ULT)!\n\nLepas skill aktif yang lama dulu, atau pilih skill Pasif.");
                                return;
                            }
                        }
                        
                        if (context === 'CLASSIC') {
                            equippedSkillsClassic.push(card.id);
                            localStorage.setItem(storageKey, JSON.stringify(equippedSkillsClassic));
                        } else {
                            equippedSkillsArena.push(card.id);
                            localStorage.setItem(storageKey, JSON.stringify(equippedSkillsArena));
                        }
                    }
                    // Refresh modal agar tampilan terupdate
                    openSkillModal(context); 
                };

                grid.appendChild(div);
            });
            container.appendChild(grid);
        }
    });

    document.getElementById("skill-modal").classList.add("show");
}
function closeSkillModal() {
    // 1. Tutup Modal
    document.getElementById("skill-modal").classList.remove("show");
    // SEMBUNYIKAN KOIN LAGI
    document.getElementById("coin-display").style.display = "none";
    
    // 2. Refresh Tampilan Tombol ULT (Jika pemain mengganti skill aktif)
    initUltimateUI(); 
}
/* =========================================================
   FUNGSI TUTUP SHOP & SEMBUNYIKAN KOIN
========================================================= */
function closeShopModal() {
    // 1. Tutup Modal Shop
    document.getElementById("shop-modal").classList.remove("show");
    
    // 2. SEMBUNYIKAN KOIN (PENTING!)
    document.getElementById("coin-display").style.display = "none";
}

/* =========================================================
   PLACE + CLEAR
========================================================= */
function canPlace(shape,row,col){
    for(let r=0;r<shape.length;r++){
        for(let c=0;c<shape[r].length;c++){
            if(shape[r][c]){
                if(row+r<0||col+c<0||
                   row+r>=BOARD_SIZE||col+c>=BOARD_SIZE) return false;
                if(boardState[(row+r)*BOARD_SIZE+(col+c)]) return false;
            }
        }
    }
    return true;
}
function placeBlock(shape,row,col,color){
    const cells=document.querySelectorAll("#board .cell");
    for(let r=0;r<shape.length;r++){
        for(let c=0;c<shape[r].length;c++){
            if(shape[r][c]){
                const idx=(row+r)*BOARD_SIZE+(col+c);
                boardState[idx]=color;
                cells[idx].classList.add("filled");
                cells[idx].dataset.color=color;
                if (typeof animateBlockPlace === "function") {
                    animateBlockPlace(cells[idx]); // 🔹 ANIMATION HOOK
                }
            }
        }
    }
    // --- SKILL PASIF WARNA ---
    if (color === "yellow" && equippedSkills.includes("yellow_boost")) {
        setScore(score + 10);
    }
    if (color === "green" && equippedSkills.includes("green_boost")) {
        setScore(score + 10);
    }
    if (equippedSkills.includes("point_miner")) {
        setScore(score + 15);
    }
    checkAndClearLines();
    updateMissionProgress('blocks', 1);
}
function checkAndClearLines() {
    let lines = 0;
    const toClear = new Set();

    // Horizontal
    for (let r = 0; r < BOARD_SIZE; r++) {
        let full = true;
        for (let c = 0; c < BOARD_SIZE; c++) {
            if (!boardState[r * BOARD_SIZE + c]) {
                full = false;
                break;
            }
        }
        if (full) {
            lines++;
            for (let c = 0; c < BOARD_SIZE; c++) {
                toClear.add(r * BOARD_SIZE + c);
            }
        }
    }

    // Vertical
    for (let c = 0; c < BOARD_SIZE; c++) {
        let full = true;
        for (let r = 0; r < BOARD_SIZE; r++) {
            if (!boardState[r * BOARD_SIZE + c]) {
                full = false;
                break;
            }
        }
        if (full) {
            lines++;
            for (let r = 0; r < BOARD_SIZE; r++) {
                toClear.add(r * BOARD_SIZE + c);
            }
        }
    }

    // Diagonal ↘
    let diag1 = true;
    for (let i = 0; i < BOARD_SIZE; i++) {
        if (!boardState[i * BOARD_SIZE + i]) {
            diag1 = false;
            break;
        }
    }
    if (diag1) {
        lines++;
        for (let i = 0; i < BOARD_SIZE; i++) {
            toClear.add(i * BOARD_SIZE + i);
        }
    }

    // Diagonal ↙
    let diag2 = true;
    for (let i = 0; i < BOARD_SIZE; i++) {
        if (!boardState[i * BOARD_SIZE + (BOARD_SIZE - 1 - i)]) {
            diag2 = false;
            break;
        }
    }
    if (diag2) {
        lines++;
        for (let i = 0; i < BOARD_SIZE; i++) {
            toClear.add(i * BOARD_SIZE + (BOARD_SIZE - 1 - i));
        }
    }

    // 🔥 JIKA ADA CLEAR
    if (lines > 0) {
        updateAchievement("lines", lines);

        let earned = lines * 100;
        // --- SKILL: LINTAH WAKTU ---
        if (equippedSkills.includes("time_leech")) {
            timeLeft += lines * 2; // +2 detik per baris
            updateTimer();
            // Efek visual kecil
            const timerEl = document.getElementById("timer");
            timerEl.style.color = "#22c55e"; // Hijau sebentar
            setTimeout(()=> timerEl.style.color = "#facc15", 500);
        }

        if (isBonusRound) {
            bonusRoundScore += earned; // Simpan ke kantong bonus
            score = bonusRoundScore;   // Tampilkan skor bonus di layar
        } else {
            setScore(score + earned);  // Skor biasa
        }

        if (typeof isMultiplayer !== 'undefined' && isMultiplayer && lines >= 1) {
            // Panggil socket dari global scope
            if (typeof socket !== 'undefined') {
                socket.emit('send_attack', lines);
            }
        }

        // 1️⃣ TAMBAH SCORE DULU
        setScore(score + lines * 100);
        updateMissionProgress('lines', lines); 
        updateMissionProgress('score', lines * 100);

        // 2️⃣ ANIMASI + HAPUS
        const cells = document.querySelectorAll("#board .cell");
        if (typeof animateClear === "function") {
            animateClear([...toClear].map(i => cells[i]));
        }

        toClear.forEach(i => {
            boardState[i] = null;
            cells[i].classList.remove("filled");
            delete cells[i].dataset.color;
        });

        showPraise();
        playSound("clear");
    }
}


/* =========================================================
   ADVANCED UNDO SYSTEM (STACK)
========================================================= */
let undoStack = []; // Menyimpan riwayat langkah

function saveUndoState() {
    // Simpan state saat ini ke tumpukan paling atas
    undoStack.push({ 
        board: [...boardState], 
        score: score,
        bombCount: bombCount 
    });

    // Batas undo
    let limit = 10;
    // Jika ada skill Time Stone di game (baik kita atau lawan), history harus panjang
    // Tapi karena kita tidak tau skill lawan, amannya di mode Arena kita panjangkan
    if (typeof isMultiplayer !== 'undefined' && isMultiplayer) {
        limit = 20; // Cukup untuk mundur 14 langkah
    }

    // Batasi memori (misal cuma ingat 10 langkah terakhir)
    // Kecuali kalau mau benar-benar infinity, angka 10 bisa diperbesar
    if (undoStack.length > 10) {
        undoStack.shift(); // Buang riwayat paling lama
    }
}

document.getElementById("undo-btn").onclick = () => {
    if (undoStack.length === 0) {
        showPraise("GAK BISA MUNDUR LAGI!");
        return;
    }

    // Ambil state terakhir
    const lastState = undoStack.pop();

    // Restore Data
    boardState = [...lastState.board];
    setScore(lastState.score); // Pakai setScore biar UI update
    bombCount = lastState.bombCount;
    updateBombUI();

    // Render Ulang Papan
    const cells = document.querySelectorAll("#board .cell");
    cells.forEach((c, i) => {
        c.className = "cell"; // Reset class
        delete c.dataset.color;
        if (boardState[i]) {
            c.classList.add("filled");
            c.dataset.color = boardState[i];
        }
    });

    // LOGIKA SKILL: REVERSE
    // Jika TIDAK pakai skill Reverse, Undo cuma boleh sekali (Hapus sisa history)
    if (!equippedSkills.includes("reverse_infinity")) {
        undoStack = []; // Hapus semua riwayat biar gak bisa undo lagi
    }
    
    playSound("place"); // Efek suara
};

/* =========================================================
   BOMB SYSTEM (FIXED)
========================================================= */
let bombCount = 3;
let bombMode = false;

function updateBombUI() {
    const btn = document.getElementById("bomb-btn");
    const scoreEl = document.getElementById("score");

    // Kita tidak mengambil 'bomb-count' di sini karena elemen itu dinamis (bisa dibuat ulang)
    if (!btn || !scoreEl) return;

    const currentScore = Number(scoreEl.textContent) || 0;
    const need = Math.max(0, 300 - currentScore);

    // Reset class active jika mode bom mati
    if (!bombMode) btn.classList.remove("active");

    // KONDISI 1: Skor Belum Cukup (Locked)
    if (need > 0) {
        btn.disabled = true;
        // Gunakan innerHTML agar tidak merusak struktur jika nanti kita butuh icon
        btn.innerHTML = `🔒 Kurang ${need}`; 
        return;
    }

    // KONDISI 2: Bom Habis (Empty)
    if (bombCount <= 0) {
        btn.disabled = true;
        btn.innerHTML = `💣 Habis`;
        return;
    }

    // KONDISI 3: Siap Digunakan (Ready)
    btn.disabled = false;
    
    // Jika sedang mode aktif, ubah teks jadi "Cancel" atau biarkan menyala
    if (bombMode) {
        btn.innerHTML = `❌ Batal`;
        btn.classList.add("active");
    } else {
        // PENTING: Kita buat ulang span id="bomb-count" di sini agar selalu ada
        btn.innerHTML = `💣 Bomb (<span id="bomb-count">${bombCount}</span>)`;
    }
}

// Logic Klik Tombol Bom
document.getElementById("bomb-btn").onclick = () => {
    // Cek validasi dasar
    if (score < 300 || bombCount <= 0) return;

    // Toggle Mode (Aktif/Nonaktif)
    if (bombMode) {
        bombMode = false; // Matikan jika diklik lagi (Cancel)
    } else {
        bombMode = true;  // Aktifkan
        
        // Panggil animasi countdown jika ada
        if (typeof startBombCountdown === "function") {
            startBombCountdown();
        }
    }
    
    updateBombUI(); // Update tampilan tombol
};

// Update Bomb Preview (Efek Visual di Papan)
function previewBomb(index) {
    if (!bombMode) return;
    const cells = document.querySelectorAll("#board .cell");
    const r0 = Math.floor(index / BOARD_SIZE);
    const c0 = index % BOARD_SIZE;

    // Highlight area 5x5
    for (let r = r0 - 2; r <= r0 + 2; r++) {
        for (let c = c0 - 2; c <= c0 + 2; c++) {
            if (r >= 0 && c >= 0 && r < BOARD_SIZE && c < BOARD_SIZE) {
                const cell = cells[r * BOARD_SIZE + c];
                // Beri efek merah transparan + border kuning
                cell.style.backgroundColor = "rgba(239, 68, 68, 0.5)";
                cell.style.boxShadow = "inset 0 0 0 2px #facc15";
            }
        }
    }
}

function clearBombPreview() {
    // Hapus efek saat mouse pergi
    const cells = document.querySelectorAll("#board .cell");
    cells.forEach(c => {
        c.style.backgroundColor = "";
        c.style.boxShadow = "";
        
        // Kembalikan warna asli jika ada isinya
        if (c.classList.contains("filled") && c.dataset.color) {
            // Biarkan CSS menangani background berdasarkan atribut data-color
             c.style.backgroundColor = ""; 
        }
    });
}

function onBoardClick(index) {
    if (!bombMode) return;
    
    clearBombPreview();
    const cells = document.querySelectorAll("#board .cell");
    const r0 = Math.floor(index / BOARD_SIZE);
    const c0 = index % BOARD_SIZE;

    // Ledakkan area 5x5
    let hit = false;
    for (let r = r0 - 2; r <= r0 + 2; r++) {
        for (let c = c0 - 2; c <= c0 + 2; c++) {
            if (r >= 0 && c >= 0 && r < BOARD_SIZE && c < BOARD_SIZE) {
                const idx = r * BOARD_SIZE + c;
                
                // Cek apakah ada blok yang hancur
                if (boardState[idx]) { // Jika ada blok
                    
                    // --- LOGIKA SKILL: SENI ADALAH LEDAKAN ---
                    if (equippedSkills.includes("art_explosion")) {
                        // 30% Kemungkinan
                        if (Math.random() < 0.3) {
                            setScore(score + 50); // Tambah 50 poin
                            // Opsional: Bisa tambah efek visual angka terbang disini
                        }
                    }
                    // ------------------------------------------

                    boardState[idx] = null;
                    cells[idx].classList.remove("filled");
                    delete cells[idx].dataset.color;
                    cells[idx].classList.add("clear-flash");
                    setTimeout(() => cells[idx].classList.remove("clear-flash"), 300);
                    hit = true;
                }
            }
        }
    }  

    if (hit) {
        playSound("bomb");
        bombCount--;     // Kurangi stok bom
        bombMode = false; // Matikan mode bom setelah dipakai
        updateBombUI();   // Refresh tombol
    }
}

/* =========================================================
   QUIZ BANK (SOAL LEBIH BANYAK)
========================================================= */
const QUIZZES = [
    // --- MATEMATIKA ---
    {q: "2 + 3 × 4 = ?", a: ["20", "14", "24", "10"], c: 1},
    {q: "Akar dari 144?", a: ["10", "11", "12", "14"], c: 2},
    {q: "15% dari 200?", a: ["20", "25", "30", "35"], c: 2},
    {q: "Sudut siku-siku brp derajat?", a: ["90°", "45°", "180°", "60°"], c: 0},
    {q: "Bilangan prima terkecil?", a: ["1", "2", "3", "0"], c: 1},
    
    // --- PENGETAHUAN UMUM ---
    {q: "Ibukota Jawa Barat?", a: ["Bogor", "Depok", "Bekasi", "Bandung"], c: 3},
    {q: "Mata uang Jepang?", a: ["Won", "Yuan", "Yen", "Baht"], c: 2},
    {q: "Benua terbesar?", a: ["Afrika", "Amerika", "Asia", "Eropa"], c: 2},
    {q: "Pencipta lampu pijar?", a: ["Einstein", "Edison", "Tesla", "Bell"], c: 1},
    {q: "Negara kincir angin?", a: ["Jerman", "Belanda", "Spanyol", "Swiss"], c: 1},
    
    // --- IPA (SAINS) ---
    {q: "Lambang kimia Emas?", a: ["Ag", "Au", "Fe", "Cu"], c: 1},
    {q: "Planet terdekat Matahari?", a: ["Venus", "Mars", "Merkurius", "Bumi"], c: 2},
    {q: "Hewan pemakan daging?", a: ["Herbivora", "Karnivora", "Omnivora", "Insectivora"], c: 1},
    {q: "Hukum Newton ke-2?", a: ["F=ma", "F=m/a", "W=mg", "P=mv"], c: 0},
    {q: "Gas untuk bernapas?", a: ["Nitrogen", "Oksigen", "Hidrogen", "Helium"], c: 1},

    // --- TEKNOLOGI & LOGIKA ---
    {q: "Otak komputer adalah?", a: ["RAM", "HDD", "CPU", "Monitor"], c: 2},
    {q: "Short key 'Copy'?", a: ["Ctrl+C", "Ctrl+V", "Ctrl+X", "Ctrl+Z"], c: 0},
    {q: "1 Byte berapa bit?", a: ["4", "8", "16", "32"], c: 1},
    {q: "Apa kepanjangan HTML?", a: ["HyperText Markup", "HighText Machine", "HyperTool Mode", "Home Tool Mark"], c: 0},
    
    // --- INDONESIA ---
    {q: "Tanggal kemerdekaan RI?", a: ["16 Agus", "17 Agus", "18 Agus", "19 Agus"], c: 1},
    {q: "Rumah adat Padang?", a: ["Joglo", "Gadang", "Honai", "Panggung"], c: 1},
    {q: "Gunung tertinggi di Jawa?", a: ["Bromo", "Semeru", "Rinjani", "Merapi"], c: 1},

    // --- SEJARAH KOMPUTER & IT ---
    {q: "Siapa bapak komputer?", a: ["Alan Turing", "Charles Babbage", "Bill Gates", "Steve Jobs"], c: 1},
    {q: "Programmer pertama dunia?", a: ["Ada Lovelace", "Grace Hopper", "Hedy Lamarr", "Marie Curie"], c: 0},
    {q: "Komputer elektronik pertama?", a: ["ENIAC", "UNIVAC", "IBM PC", "Apple I"], c: 0},
    {q: "Pendiri Microsoft?", a: ["Jobs & Woz", "Page & Brin", "Bill Gates", "Zuckerberg"], c: 2},
    {q: "Penemu World Wide Web?", a: ["Tim Berners-Lee", "Elon Musk", "Jeff Bezos", "Jack Ma"], c: 0},
    {q: "Mouse pertama dibuat dari?", a: ["Plastik", "Besi", "Kaca", "Kayu"], c: 3},
    {q: "Kepanjangan CPU?", a: ["Central Process Unit", "Central Program Unit", "Computer Personal Unit", "Control Panel Unit"], c: 0},
    {q: "Bahasa biner terdiri dari?", a: ["1 & 2", "0 & 1", "A & B", "Yes & No"], c: 1},

    // --- SISTEM INFORMASI (SI) ---
    {q: "Apa itu ERP?", a: ["Enterprise Resource Planning", "Electronic Role Play", "Engine Room Power", "Error Recovery Point"], c: 0},
    {q: "Data yang telah diolah disebut?", a: ["Fakta", "Database", "Informasi", "Knowledge"], c: 2},
    {q: "Kunci unik di database?", a: ["Foreign Key", "Primary Key", "Master Key", "Public Key"], c: 1},
    {q: "SQL digunakan untuk?", a: ["Desain Grafis", "Database", "Edit Video", "Networking"], c: 1},
    {q: "Siklus hidup software?", a: ["SDLC", "HTML", "HTTP", "TCP/IP"], c: 0},
    {q: "Cloud Computing artinya?", a: ["Komputasi Awan", "Komputasi Air", "Komputasi Kabel", "Harddisk"], c: 0},

    // --- PERANG DUNIA I & II ---
    {q: "Perang Dunia I dimulai tahun?", a: ["1914", "1918", "1939", "1945"], c: 0},
    {q: "Perang Dunia II dimulai tahun?", a: ["1920", "1939", "1940", "1945"], c: 1},
    {q: "Bom atom dijatuhkan di?", a: ["Tokyo & Osaka", "Hiroshima & Nagasaki", "Kyoto & Nara", "Sapporo & Kobe"], c: 1},
    {q: "Pemimpin Nazi Jerman?", a: ["Stalin", "Mussolini", "Hitler", "Churchill"], c: 2},
    {q: "Negara Blok Poros (Axis)?", a: ["Jerman, Italia, Jepang", "AS, Inggris, Rusia", "Jerman, Prancis, AS", "China, Korea, Jepang"], c: 0},
    {q: "Serangan Pearl Harbor oleh?", a: ["Jerman", "Italia", "Jepang", "Rusia"], c: 2},
    {q: "Kapan Indonesia merdeka?", a: ["1942", "1944", "1945", "1948"], c: 2},
    
    // --- UMUM & LOGIKA ---
    {q: "1 Byte berapa bit?", a: ["4", "8", "16", "32"], c: 1},
    {q: "Ibukota Rusia?", a: ["Moscow", "Berlin", "Kiev", "Paris"], c: 0},
    {q: "Benua terbesar?", a: ["Afrika", "Amerika", "Asia", "Eropa"], c: 2}
];
function scheduleQuiz(){
    if(currentMode!=="quiz") return;
    quizTimeout=setTimeout(showQuiz,
        Math.random()*15000+20000);
}
function showQuiz(){
    pauseTimer();
    
    // 1. Pilih soal acak
    const q = QUIZZES[Math.floor(Math.random() * QUIZZES.length)];
    document.getElementById("quiz-question").textContent = q.q;

    // 2. Siapkan jawaban dengan status benar/salah
    // Kita gabungkan teks jawaban dengan info apakah itu jawaban benar (true/false)
    let answers = q.a.map((text, index) => {
        return { 
            text: text, 
            isCorrect: index === q.c // Cek apakah index ini adalah kunci jawaban
        };
    });

    // 3. Acak (Shuffle) posisi jawaban
    // Teknik acak sederhana:
    answers.sort(() => Math.random() - 0.5);

    // 4. Tampilkan ke tombol
    const buttons = document.querySelectorAll(".quiz-option");
    buttons.forEach((btn, i) => {
        if (answers[i]) {
            btn.textContent = answers[i].text;
            btn.style.display = "block"; // Pastikan tombol terlihat
            
            // Hapus event listener lama agar tidak menumpuk (optional tapi good practice)
            btn.onclick = null; 
            
            // Pasang event klik baru: Kirim status benar/salah dari jawaban yang sudah diacak
            btn.onclick = () => answerQuiz(answers[i].isCorrect);
        } else {
            // Sembunyikan tombol jika opsi kurang dari 4 (jaga-jaga)
            btn.style.display = "none";
        }
    });

    document.getElementById("quiz-modal").classList.add("show");
    
    if (typeof animateQuiz === "function") {
        animateQuiz();
    }
}
function answerQuiz(correct){
    document.getElementById("quiz-modal")
        .classList.remove("show");
    if(!correct){
        timeLeft=Math.max(0,timeLeft-15);
        playSound("quizFalse");
    }else playSound("quizTrue");
    startTimer();
    scheduleQuiz();
}

/* =========================================================
   LEADERBOARD SYSTEM (UPDATED)
========================================================= */

// Fungsi Ganti Tab Leaderboard
function switchLbTab(mode, btnElement) {
    // 1. Sembunyikan semua konten tab
    document.getElementById('lb-tab-classic').style.display = 'none';
    document.getElementById('lb-tab-quiz').style.display = 'none';
    document.getElementById('lb-tab-arena').style.display = 'none';

    // 2. Tampilkan yang dipilih
    document.getElementById(`lb-tab-${mode}`).style.display = 'block';

    // 3. Update status tombol
    const btns = document.querySelectorAll('.leaderboard-box .filter-btn');
    btns.forEach(b => b.classList.remove('active'));
    btnElement.classList.add('active');
}

// Fungsi Simpan Skor (Update agar lebih aman)
function saveLB() {
    // Tentukan Mode: Apakah Classic, Quiz, atau Arena?
    let modeToSave = currentMode;
    
    // Cek variabel global dari multiplayer.js
    if (typeof window.isMultiplayer !== 'undefined' && window.isMultiplayer) {
        modeToSave = 'arena'; // Paksa jadi mode Arena
    }

    console.log(`Menyimpan skor ${score} ke Leaderboard (${modeToSave})...`);

    const payload = {
        name: playerName || "Anonim",
        score: score,
        mode: modeToSave 
    };

    fetch('/api/leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(res => res.json())
    .then(data => console.log("Status Save:", data))
    .catch(err => console.error("Gagal simpan:", err));
}

// Fungsi Render Leaderboard (Update support 3 mode)
async function renderLeaderboard() {
    const listClassic = document.getElementById("leaderboard-classic");
    const listQuiz = document.getElementById("leaderboard-quiz");
    const listArena = document.getElementById("leaderboard-arena"); // Baru

    // Helper fetch
    const fetchAndRender = async (mode, element) => {
        if(!element) return;
        element.innerHTML = "<li style='text-align:center'>Memuat...</li>";
        
        try {
            const res = await fetch(`/api/leaderboard/${mode}`);
            const data = await res.json();
            
            element.innerHTML = ""; // Bersihkan loading

            if (data.length === 0) {
                element.innerHTML = "<div style='opacity:0.5; text-align:center;'>Belum ada data.</div>";
                return;
            }

            data.forEach((e, i) => {
                const li = document.createElement("li");
                li.className = `lb-item lb-rank-${i+1}`;

                // Format Angka Raksasa
                let displayScore = e.score;
                // Jika angka sangat besar (lebih dari 1 triliun), pakai notasi pendek
                if (Number(e.score) > 1000000000000) {
                    displayScore = Number(e.score).toExponential(2); // Contoh: 2.66e+33
                } else {
                    displayScore = Number(e.score).toLocaleString(); // Contoh: 1,500,000
                }
                
                let medal = `<span class="rank-icon">#${i+1}</span>`;
                if(i===0) medal = `<span class="rank-icon">🥇</span>`;
                if(i===1) medal = `<span class="rank-icon">🥈</span>`;
                if(i===2) medal = `<span class="rank-icon">🥉</span>`;

                li.innerHTML = `
                    <div class="lb-name">${medal} ${e.name}</div>
                    <div class="lb-score">${parseInt(e.score).toLocaleString()}</div>
                `;
                element.appendChild(li);
            });
        } catch (err) {
            console.error(err);
            element.innerHTML = "<li style='color:red'>Gagal memuat.</li>";
        }
    };

    // Load ketiga-tiganya
    await fetchAndRender('classic', listClassic);
    await fetchAndRender('quiz', listQuiz);
    await fetchAndRender('arena', listArena); // Load Arena
}

/* =========================================================
   LEADERBOARD RENDERER (ANIMATED)
========================================================= */
// Ganti fungsi renderLeaderboard() yang lama dengan ini:
async function renderLeaderboard() {
    const listClassic = document.getElementById("leaderboard-classic");
    const listQuiz = document.getElementById("leaderboard-quiz");
    const listArena = document.getElementById("leaderboard-arena"); // 1. Ambil elemen Arena

    // Tampilkan Loading
    if(listClassic) listClassic.innerHTML = "<li style='text-align:center'>Memuat data global...</li>";
    if(listQuiz) listQuiz.innerHTML = "<li style='text-align:center'>Memuat data global...</li>";
    if(listArena) listArena.innerHTML = "<li style='text-align:center'>Memuat data Arena...</li>";

    // Fungsi helper fetch
    const fetchAndRender = async (mode, element) => {
        if (!element) return; // Cek agar tidak error jika elemen hilang
        try {
            const res = await fetch(`/api/leaderboard/${mode}`);
            const data = await res.json();
            
            element.innerHTML = ""; // Bersihkan loading

            if (data.length === 0) {
                element.innerHTML = "<div style='text-align:center; opacity:0.5; padding:10px;'>Belum ada juara.</div>";
                return;
            }

            data.forEach((e, i) => {
                const li = document.createElement("li");
                li.className = `lb-item lb-rank-${i+1}`;
                li.style.animationDelay = `${i * 0.05}s`;

                let medal = `<span style="opacity:0.5; width:20px; display:inline-block; text-align:center;">#${i+1}</span>`;
                if(i===0) medal = "🥇";
                if(i===1) medal = "🥈";
                if(i===2) medal = "🥉";

                // Format angka besar
                let scoreText = e.score.toLocaleString();
                if (e.score > 1000000000000) scoreText = Number(e.score).toExponential(2);

                li.innerHTML = `
                    <div class="lb-name">${medal} ${e.name}</div>
                    <div class="lb-score">${scoreText}</div>
                `;
                element.appendChild(li);
            });
        } catch (err) {
            element.innerHTML = "<li style='color:red; text-align:center'>Gagal memuat server :(</li>";
            console.error(err);
        }
    };

    // 2. Load KETIGA mode (Jangan lupa Arena!)
    await fetchAndRender('classic', listClassic);
    await fetchAndRender('quiz', listQuiz);
    await fetchAndRender('arena', listArena); 
}

/* =========================================================
   SOUND SYSTEM UPDATE
========================================================= */
const sounds = {
    // SFX Dasar
    place: new Audio("sounds/place.mp3"),
    clear: new Audio("sounds/clear.mp3"),
    bomb: new Audio("sounds/bomb.mp3"),
    quizTrue: new Audio("sounds/correct.mp3"),
    quizFalse: new Audio("sounds/wrong.mp3"),
    
    // SFX Skill Aktif (Pastikan kamu punya file-nya atau ganti nama filenya)
    skill_thunder: new Audio("sounds/thunder.mp3"),       // Suara Petir
    skill_meteor: new Audio("sounds/meteor.mp3"),         // Suara Ledakan/Meteor
    skill_laser: new Audio("sounds/laser.mp3"),           // Suara Laser Pew Pew
    skill_freeze: new Audio("sounds/freeze.mp3"),         // Suara Es Membeku
    skill_checker: new Audio("sounds/magic.mp3"),         // Suara Sihir
    skill_virus: new Audio("sounds/virus.mp3"),           // Suara Glitch/Error
    skill_hollow: new Audio("sounds/hollow_purple.mp3"),  // Suara Hollow Purple Anime
    
    // SFX Gambling
    slot_spin: new Audio("sounds/slot_spin.mp3"),         // Suara mesin slot muter (looping)
    jackpot_win: new Audio("sounds/jackpot_win.mp3")      // Suara koin tumpah/menang
};

// Setup Audio
Object.values(sounds).forEach(a => { a.preload = "auto"; });
sounds.slot_spin.loop = true; // Agar suara putaran tidak putus

// -- FUNGSI SFX (Efek Suara dengan Batas 5 Detik) --
function playSound(name) {
    if (!audioUnlocked) return;
    const s = sounds[name];
    if (!s) return;

    try {
        // 1. Reset suara jika sedang main (biar bisa dispam)
        s.pause();
        s.currentTime = 0;

        // 2. Hapus timer stop sebelumnya (penting agar suara baru tidak terpotong)
        if (s.autoStopTimer) clearTimeout(s.autoStopTimer);

        // 3. Mainkan Suara
        s.play().catch(() => {});

        // 4. ATURAN 5 DETIK: Matikan otomatis setelah 5000ms
        s.autoStopTimer = setTimeout(() => {
            s.pause();
            s.currentTime = 0;
        }, 5000); // 5 Detik

    } catch (e) {
        console.log("Audio error:", e);
    }
}

// -- FUNGSI BGM (Musik Latar) --
function playBGM(type) {
    const menuBGM = document.getElementById("bgm-menu");
    const gameBGM = document.getElementById("bgm-game");
    
    // STOP SEMUA DULU BIAR GAK TABRAKAN
    if(menuBGM) { menuBGM.pause(); menuBGM.currentTime = 0; }
    if(gameBGM) { gameBGM.pause(); } // Jangan reset time kalau game biasa, tapi pause dulu

    if (type === "menu") {
        if(menuBGM) { menuBGM.volume = 0.4; menuBGM.play().catch(()=>{}); }
    } 
    else if (type === "game") {
        // Musik Game Biasa (Tenang/Fokus)
        if(gameBGM) { 
            gameBGM.src = "sounds/game.mp3"; // Pastikan file ini
            gameBGM.volume = 0.3; 
            gameBGM.play().catch(()=>{}); 
        }
    }
    else if (type === "jackpot") {
        // MUSIK KHUSUS JACKPOT/BONUS ROUND (Hype/Disco/Casino)
        if(gameBGM) {
            gameBGM.src = "sounds/jackpot_bgm.mp3"; // <--- FILE MUSIK BARU
            gameBGM.volume = 0.6; // Lebih keras dikit biar seru
            gameBGM.play().catch(()=>{});
        }
    }
}

// -- UNLOCK AUDIO (Browser butuh klik pertama user) --
let audioUnlocked = false;
function unlockAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;

    // 1. Unlock SFX
    Object.values(sounds).forEach(a => {
        a.volume = 0.8;
        a.muted = false;
        a.play().then(() => {
            a.pause();
            a.currentTime = 0;
        }).catch(() => {});
    });

    // 2. Unlock & Mulai BGM Menu (Karena kita start di menu)
    playBGM("menu");

    document.removeEventListener("pointerdown", unlockAudio);
}
// Dengarkan klik pertama di mana saja
document.addEventListener("pointerdown", unlockAudio, { once: true });

/* =========================================================
   GAME OVER SYSTEM (POP-UP VERSION)
========================================================= */

function gameOver() {

    document.body.classList.remove("bonus-theme");
    // 1. CEK PHOENIX (Revive)
    if (equippedSkills.includes("phoenix_soul") && !phoenixUsed) {
        phoenixUsed = true;
        
        // EFEK REVIVE
        playSound("quizTrue");
        showPopup("🔥 PHOENIX REBIRTH!", "Kamu bangkit dari kematian!\nPapan dibersihkan & Waktu +30s.");
        
        // Bersihkan Papan
        boardState.fill(null);
        const cells = document.querySelectorAll("#board .cell");
        cells.forEach(c => {
            c.className = "cell";
            delete c.dataset.color;
            c.classList.add("clear-flash");
            setTimeout(() => c.classList.remove("clear-flash"), 500);
        });

        // Tambah Waktu
        timeLeft = 30;
        startTimer(); // Pastikan timer jalan lagi
        return; // JANGAN LANJUT KE GAME OVER
    }

    // --- STOP SEMUA TIMER ---
    clearInterval(timerInterval);
    if (typeof quizTimeout !== 'undefined' && quizTimeout) clearTimeout(quizTimeout);

    // 2. HITUNG SKOR AKHIR
    let finalCalculatedScore = score;

    if (isBonusRound) {
        let normalScore = preBonusScore || 0; 
        let bonusScoreRaw = bonusRoundScore * 2; 
        let bonusPower = Math.pow(bonusScoreRaw, 10);
        finalCalculatedScore = normalScore + bonusPower;
    } 
    else {
        finalCalculatedScore = Math.pow(finalCalculatedScore, gambleExponent);
        finalCalculatedScore = finalCalculatedScore * gambleMultiplier;
    }

    score = finalCalculatedScore;
    // Kita simpan ke database sebelum mengurus logika multiplayer/popup
    try { saveLB(); } catch (e) { console.error(e); }

    // ============================================================
    // 🔥 BAGIAN BARU: CEK MULTIPLAYER 🔥
    // ============================================================
    // Cek apakah variabel global isMultiplayer aktif?
    if (typeof window.isMultiplayer !== 'undefined' && window.isMultiplayer) {
        console.log("Game Over Duel! Mengirim skor ke server...");
        
        // Kirim skor ke server
        if (typeof socket !== 'undefined') {
            socket.emit('player_game_over', score);
        }
        
        // HENTIKAN DISINI! Jangan jalankan kode di bawah (Popup Single Player)
        return; 
    }

    // --- KONDISI A: SELESAI BONUS ROUND ---
    if (isBonusRound) {
        // RUMUS BARU: (Skor Normal) + (Skor Bonus ^ 10)
        
        // Ambil Skor Normal (yang disimpan sebelum masuk bonus round)
        let normalScore = preBonusScore || 0; 

        // Ambil Skor Bonus (yang didapat selama bonus round)
        // Kita kali 2 dulu sesuai aturan "Ronde bonus dikali 2"
        let bonusScoreRaw = bonusRoundScore * 2; 

        // Pangkatkan 10 Skor Bonus-nya
        let bonusPower = Math.pow(bonusScoreRaw, 10);

        // Gabungkan
        finalCalculatedScore = normalScore + bonusPower;

        // Debugging: Cek di Console Browser (F12) untuk lihat angkanya
        console.log("=== PERHITUNGAN SKOR AKHIR ===");
        console.log("Skor Normal (Awal):", normalScore);
        console.log("Skor Bonus (x2):", bonusScoreRaw);
        console.log("Skor Bonus ^ 10:", bonusPower);
        console.log("TOTAL AKHIR:", finalCalculatedScore);
    } 
    // --- KONDISI B: JUDI BIASA (NON-JACKPOT) ---
    else {
        // Pangkatkan dulu sesuai hasil slot (misal ^2)
        finalCalculatedScore = Math.pow(finalCalculatedScore, gambleExponent);
        // Lalu dikali (misal x5)
        finalCalculatedScore = finalCalculatedScore * gambleMultiplier;
    }

    // 3. UPDATE TAMPILAN & SIMPAN
    score = finalCalculatedScore;
    try { saveLB(); } catch (e) {}
    
    const modal = document.getElementById("game-over-modal");
    const scoreText = document.getElementById("final-score");
    if (modal && scoreText) {
        // Format angka jika terlalu besar (Scientific Notation)
        if (score > 1000000000000) {
            scoreText.textContent = score.toExponential(2); 
            scoreText.style.fontSize = "2.5rem"; 
        } else {
            scoreText.textContent = Math.floor(score).toLocaleString(); // Pakai koma biar rapi
        }
        modal.classList.add("show");
        playSound("bomb"); 
        
        // Reset musik ke normal
        const gameBGM = document.getElementById("bgm-game");
        if(gameBGM) gameBGM.playbackRate = 1.0; 
    }
    clearInterval(activeSkillInterval);
    // Reward Koin Kecil
    let coinReward = 0;
    if (score > 10000) coinReward = 50000;
    else if (score > 1000) coinReward = 5000;
    else coinReward = 2000; // < 1000
    addCoins(coinReward);

    updateAchievement("score", score, true); // Update High Score (Absolute)
    updateAchievement("coins", playerCoins, true); // Update Total Koin
    updateAchievement("skills", ownedSkills.length, true); // Update Koleksi Skill
}

// Fungsi Tombol "Main Lagi"
function restartGame() {
    // Sembunyikan modal
    document.getElementById("game-over-modal").classList.remove("show");
    
    // Mulai ulang game dengan mode yang sama
    startGame(currentMode); 
}

// Fungsi Tombol "Menu Utama"
function backToMenuFromGameOver() {
    // Sembunyikan modal
    document.getElementById("game-over-modal").classList.remove("show");
    
    // Kembali ke menu
    backToMenu();
}


/* =========================================================
   DAILY MISSION SYSTEM
========================================================= */
// Definisi Misi (Selera: Skor, Garis, Jumlah Blok)
const DEFAULT_MISSIONS = [
    { id: 'score', desc: "Raih Skor 2000", target: 2000, current: 0, completed: false },
    { id: 'lines', desc: "Hancurkan 10 Baris", target: 10, current: 0, completed: false },
    { id: 'blocks', desc: "Pasang 30 Blok", target: 30, current: 0, completed: false }
];

let dailyMissions = [];

// 1. Inisialisasi Misi (Cek tanggal agar reset tiap hari)
function initDailyMissions() {
    const today = new Date().toDateString();
    const savedDate = localStorage.getItem('mission_date');
    const savedData = localStorage.getItem('mission_data');

    if (savedDate !== today) {
        // Reset Misi jika hari baru
        dailyMissions = JSON.parse(JSON.stringify(DEFAULT_MISSIONS));
        localStorage.setItem('mission_date', today);
        saveMissions();
    } else {
        // Load progress hari ini
        dailyMissions = savedData ? JSON.parse(savedData) : JSON.parse(JSON.stringify(DEFAULT_MISSIONS));
    }
    checkMissionNotification();
}

function saveMissions() {
    localStorage.setItem('mission_data', JSON.stringify(dailyMissions));
    checkMissionNotification();
}

// 2. Fungsi Update Progress (Dipanggil saat main)
function updateMissionProgress(type, amount) {
    let changed = false;
    dailyMissions.forEach(m => {
        if (m.id === type && !m.completed) {
            m.current += amount;
            if (m.current >= m.target) {
                m.current = m.target;
                m.completed = true;
                // Notifikasi kecil saat in-game (Opsional)
                // showPopup(`Misi Selesai: ${m.desc}`); 
            }
            changed = true;
        }
    });
    
    if (changed) {
        saveMissions();
        renderGameMissions(); // Update tampilan in-game
    }
}

// 3. Render Modal UI
function openMissionModal() {
    const container = document.getElementById('mission-list-container');
    const btn = document.getElementById('claim-btn');
    container.innerHTML = '';

    let allDone = true;

    dailyMissions.forEach(m => {
        if (!m.completed) allDone = false;
        const pct = Math.min(100, (m.current / m.target) * 100);
        
        container.innerHTML += `
            <div class="mission-item">
                <div class="mission-info">
                    <div class="mission-title">${m.desc} (${m.current}/${m.target})</div>
                    <div class="mission-progress-bg">
                        <div class="mission-progress-fill" style="width: ${pct}%"></div>
                    </div>
                </div>
                <div class="mission-status">${m.completed ? '✅' : '⏳'}</div>
            </div>
        `;
    });

    if (allDone) {
        btn.disabled = false;
        btn.textContent = "🎁 AMBIL HADIAH CARD";
        btn.style.animation = "pulseBtn 1s infinite";
    } else {
        btn.disabled = true;
        btn.textContent = "🔒 Selesaikan Semua Misi";
        btn.style.animation = "none";
    }

    document.getElementById('mission-modal').classList.add('show');
}

function closeMissionModal() {
    document.getElementById('mission-modal').classList.remove('show');
}

// 4. Render In-Game Tracker
function renderGameMissions() {
    const list = document.getElementById('game-mission-list');
    if (!list) return;
    list.innerHTML = '';
    
    dailyMissions.forEach(m => {
        const li = document.createElement('li');
        li.textContent = `${m.desc}: ${m.current}/${m.target}`;
        if (m.completed) {
            li.classList.add('completed');
            li.textContent = `${m.desc}: SELESAI`;
        }
        list.appendChild(li);
    });
}

function checkMissionNotification() {
    const notif = document.getElementById('chest-notification');
    const allDone = dailyMissions.every(m => m.completed);
    if (allDone) notif.classList.remove('hidden');
    else notif.classList.add('hidden');
}

/* =========================================================
   FIX: CLAIM REWARD (DAILY LIMIT)
========================================================= */
function claimReward() {
    // 1. Cek Tanggal Hari Ini
    const today = new Date().toDateString();
    const lastClaim = localStorage.getItem("last_claim_date");

    if (lastClaim === today) {
        showPopup("🚫 GAGAL", "Kamu sudah mengambil hadiah hari ini!\nKembali lagi besok ya.");
        return;
    }

    closeMissionModal();
    
    // 2. Simpan Tanggal Klaim
    localStorage.setItem("last_claim_date", today);

    // 3. Buka Gacha
    document.getElementById("gacha-modal").classList.add("show");
    const container = document.getElementById("gacha-results");
    container.innerHTML = "";

    // Generate 10 Kartu
    for (let i = 0; i < 10; i++) {
        setTimeout(() => {
            const item = rollGacha(); // Panggil fungsi rollGacha yang sudah diupdate (di bawah)
            renderGachaCard(item, container);
            
            // Simpan Hadiah
            if (item.type === "coin") {
                addCoins(item.amount);
            } else if (item.type === "skill") {
                unlockSkill(item.id);
            } else if (item.type === "slot") {
                unlockExtraSlot();
            } else if (item.type === "video") {
                // LOGIKA BARU: Simpan Video
                unlockVideo(item.id);
            }
        }, i * 200); 
    }
}

function rollGacha() {
    const rng = Math.random() * 100; // 0 - 100

    // 1. KOIN (40%) -> 0 - 40
    if (rng < 40) {
        const amounts = [500, 2000, 5000];
        const val = amounts[Math.floor(Math.random() * amounts.length)];
        return { type: "coin", amount: val, tier: "COIN" };
    }
    // 2. KARTU VIDEO (20%) -> 40 - 60
    else if (rng >= 40 && rng < 60) {
        // Pilih video acak dari daftar
        const vid = VIDEO_LIST[Math.floor(Math.random() * VIDEO_LIST.length)];
        
        // Cek apakah sudah punya?
        const isDuplicate = ownedVideos.includes(vid.id);
        
        // Jika duplikat, dapat koin kompensasi. Jika baru, simpan video.
        return { 
            type: "video", 
            id: vid.id,
            name: vid.name,
            amount: isDuplicate ? 2000 : 0, // Bonus koin jika duplikat
            isDuplicate: isDuplicate,
            tier: "VIDEO" 
        };
    }
    // 3. TIER B (20%) -> 60 - 80
    else if (rng < 80) {
        const pool = SKILL_CARDS.filter(s => s.tier === "B");
        return { type: "skill", ...pool[Math.floor(Math.random() * pool.length)] };
    }
    // 4. TIER A (10%) -> 80 - 90
    else if (rng < 90) {
        const pool = SKILL_CARDS.filter(s => s.tier === "A");
        return { type: "skill", ...pool[Math.floor(Math.random() * pool.length)] };
    }
    // 5. TIER S (5%) -> 90 - 95
    else if (rng < 95) {
        const pool = SKILL_CARDS.filter(s => s.tier === "S");
        return { type: "skill", ...pool[Math.floor(Math.random() * pool.length)] };
    }
    // 6. 2 SLOT KARTU (4%) -> 95 - 99
    else if (rng < 99) {
        return { type: "slot", name: "Expansion Slot", tier: "SLOT" };
    }
    // 7. TIER L (1%) -> 99 - 100
    else {
        // Hanya ada 1 Tier L sekarang
        const card = SKILL_CARDS.find(s => s.tier === "L");
        return { type: "skill", ...card };
    }
}

function renderGachaCard(item, container) {
    const div = document.createElement("div");
    div.className = "skill-card gacha-item";
    
    // LOGIKA TAMPILAN VIDEO
    if (item.type === "video") {
        div.classList.add("card-video");
        if (item.isDuplicate) {
            // Tampilan Duplikat (Dapat Koin)
            div.innerHTML = `
                <div style="font-size:1.5rem">💿</div>
                <div style="font-size:0.7rem; font-weight:bold;">${item.name}</div>
                <div style="font-size:0.6rem; color:#facc15;">DUPLIKAT</div>
                <div style="font-size:0.8rem; font-weight:bold;">+${item.amount} 💰</div>
            `;
            addCoins(item.amount); // Tambah koin langsung
        } else {
            // Tampilan Video Baru
            div.innerHTML = `
                <div style="font-size:2rem">🎬</div>
                <div style="font-size:0.7rem; font-weight:bold;">${item.name}</div>
                <div style="font-size:0.6rem; background:#22c55e; color:black; padding:2px; border-radius:4px; margin-top:2px;">BARU!</div>
            `;
        }
    } 
    // ... (Sisa logika Koin, Slot, Skill biarkan sama seperti file lama) ...
    else if (item.type === "coin") {
        div.classList.add("card-coin");
        div.innerHTML = `
            <div style="font-size:2rem">💰</div>
            <div style="font-size:0.8rem; font-weight:bold;">${item.amount}</div>
        `;
    } else if (item.type === "slot") {
        div.classList.add("card-tier-s");
        div.innerHTML = `
            <div style="font-size:2rem">🔓</div>
            <div style="font-size:0.7rem; font-weight:bold;">SLOT +1</div>
        `;
    } else {
        div.classList.add(getTierClass(item.tier));
        div.innerHTML = `
            <div style="font-size:1.5rem">${item.icon}</div>
            <div style="font-size:0.6rem; font-weight:bold;">${item.name}</div>
            <div style="font-size:0.5rem; position:absolute; top:2px; right:2px; background:black; padding:1px 3px; border-radius:3px;">${item.tier}</div>
        `;
    }
    container.appendChild(div);
}

function closeGachaModal() {
    document.getElementById("gacha-modal").classList.remove("show");
    showPopup("🎁 INFO", "Semua hadiah telah masuk ke inventory/koin!");
}

// Helper: Tambah Koin
function addCoins(amount) {
    playerCoins += amount;
    localStorage.setItem("player_coins", playerCoins);
    updateCoinUI();
}

// Helper: Unlock Skill
function unlockSkill(id) {
    if (!ownedSkills.includes(id)) {
        ownedSkills.push(id);
        localStorage.setItem("owned_skills", JSON.stringify(ownedSkills));
    } else {
        // Jika duplikat, kasih kompensasi koin dikit
        addCoins(500); 
    }
}

// Helper: Unlock Slot
function unlockExtraSlot() {
    if (unlockedSlots < 2) {
        unlockedSlots = 2;
        localStorage.setItem("unlocked_slots", 2);
    } else {
        addCoins(5000); // Kompensasi mahal
    }
}

function closeVideo() {
    const overlay = document.getElementById('video-reward-overlay');
    const video = document.getElementById('reward-video');
    
    if(video) {
        video.pause();
        video.currentTime = 0;
    }
    if(overlay) {
        overlay.classList.remove('show');
    }

    // 🎵 2. NYALAKAN KEMBALI MUSIK MENU 🎵
    const menuBGM = document.getElementById("bgm-menu");
    if(menuBGM) {
        menuBGM.play().catch(e => console.log("Resume BGM error:", e));
    }

    showPopup("🎉 SUKSES", "Hadiah video telah diklaim!");
}

// JALANKAN SAAT LOAD
initDailyMissions();

/* =========================================================
   MENU BACKGROUND ANIMATION JS (Falling Blocks)
========================================================= */
(function() {
    const canvas = document.getElementById('falling-blocks-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    let width, height;
    let blocks = [];
    const colors = ['#22d3ee', '#3b82f6', '#ec4899', '#eab308', '#22c55e'];

    // Setup ukuran canvas
    function resize() {
        width = canvas.width = window.innerWidth;
        height = canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resize);
    resize();

    // Class untuk Blok yang jatuh
    class FallingBlock {
        constructor() {
            this.size = Math.random() * 20 + 15; // Ukuran acak 15-35px
            this.x = Math.random() * width;
            this.y = -this.size * 5; // Mulai dari atas layar
            this.speed = Math.random() * 1.5 + 0.5; // Kecepatan acak
            this.color = colors[Math.floor(Math.random() * colors.length)];
            this.rotation = Math.random() * Math.PI * 2;
            this.rotationSpeed = (Math.random() - 0.5) * 0.02;
            // Bentuk sederhana (bisa dikembangkan jadi bentuk tetris asli tapi lebih berat)
            this.type = Math.random() > 0.5 ? 'square' : 'rect'; 
        }

        update() {
            this.y += this.speed;
            this.rotation += this.rotationSpeed;
        }

        draw() {
            ctx.save();
            ctx.translate(this.x, this.y);
            ctx.rotate(this.rotation);
            ctx.fillStyle = this.color;
            ctx.globalAlpha = 0.6; // Semi transparan
            ctx.shadowColor = this.color;
            ctx.shadowBlur = 10;

            if (this.type === 'square') {
                ctx.fillRect(-this.size/2, -this.size/2, this.size, this.size);
                // Efek border pixel
                ctx.lineWidth = 2;
                ctx.strokeStyle = "rgba(255,255,255,0.3)";
                ctx.strokeRect(-this.size/2, -this.size/2, this.size, this.size);
            } else {
                 // Bentuk persegi panjang (mirip blok I)
                ctx.fillRect(-this.size/2, -this.size, this.size, this.size*2);
                ctx.lineWidth = 2;
                ctx.strokeStyle = "rgba(255,255,255,0.3)";
                ctx.strokeRect(-this.size/2, -this.size, this.size, this.size*2);
            }
            ctx.restore();
        }
    }

    // Loop Animasi Utama
    function animate() {
        // Hanya jalankan jika di menu utama agar hemat performa
        const menuScreen = document.getElementById('menu');
        if (!menuScreen.classList.contains('active')) {
             requestAnimationFrame(animate);
             return;
        }

        ctx.clearRect(0, 0, width, height);

        // Tambah blok baru secara acak (makin kecil angkanya, makin sering muncul)
        if (Math.random() < 0.02) {
            blocks.push(new FallingBlock());
        }

        // Update & Draw semua blok
        for (let i = blocks.length - 1; i >= 0; i--) {
            blocks[i].update();
            blocks[i].draw();

            // Hapus blok yang sudah lewat bawah layar
            if (blocks[i].y > height + 100) {
                blocks.splice(i, 1);
            }
        }

        requestAnimationFrame(animate);
    }

    // Mulai animasi
    animate();
})();

/* =========================================================
   ULTIMATE SKILL SYSTEM
========================================================= */
let ultUsed = false; // Penanda apakah ulti sudah dipakai

function initUltimateUI() {
    const btn = document.getElementById("ult-btn");
    if (!btn) return;

    // Reset status
    ultUsed = false;
    btn.disabled = false;
    btn.style.display = "none"; // Sembunyikan default

    // Cek apakah pemain bawa skill Aktif
    if (equippedSkills.includes("azure_glow") || 
        equippedSkills.includes("technique_red") || 
        equippedSkills.includes("lets_go_gambling") || 
        equippedSkills.includes("unlimited_hollow")|| 
        equippedSkills.includes("thunder_storm") || 
        equippedSkills.includes("meteor_shower") || 
        equippedSkills.includes("chrono_stasis") || 
        equippedSkills.includes("cross_laser") ||
        equippedSkills.includes("virus_plague") ||
        equippedSkills.includes("checker_wipe") ||

        equippedSkills.includes("arena_pebble") ||
        equippedSkills.includes("arena_flash") ||
        equippedSkills.includes("arena_fog") ||
        equippedSkills.includes("arena_drain") ||
        equippedSkills.includes("arena_boulder") ||
        equippedSkills.includes("arena_darkness") ||
        equippedSkills.includes("arena_confuse") ||
        equippedSkills.includes("arena_silence") ||
        equippedSkills.includes("arena_greyscale") ||
        equippedSkills.includes("arena_scramble") ||

        equippedSkills.includes("ice_formation") ||
        equippedSkills.includes("time_stone") ||
        equippedSkills.includes("iam_inevitable") ||
        equippedSkills.includes("black_flash")) {
        
        btn.style.display = "flex"; 
        btn.innerHTML = "⚡ AKTIFKAN";
    }
}

// Pasang fungsi ini di dalam startGame() agar tombol reset tiap main baru!
// Cari function startGame(mode) dan tambahkan initUltimateUI() di dalamnya.

// LOGIKA KLIK TOMBOL ULTIMATE
let blackFlashMultiplier = 1;
document.getElementById("ult-btn").onclick = () => {
    if (ultUsed) return;
    if (ultUsed && !equippedSkills.includes("black_flash")) return; // Black flash punya pengecualian
    const btn = document.getElementById("ult-btn");
    let cellsToClear = new Set(); 

    // ==========================================
    // ⚔️ SKILL ARENA LOGIC
    // ==========================================
    
    // 1. ICE FORMATION
    if (equippedSkills.includes("ice_formation")) {
        if (typeof socket !== 'undefined') {
            socket.emit('use_skill_attack', { type: 'freeze', duration: 15 });
            showPraise("URAIUME! ❄️");
            ultUsed = true;
            btn.innerHTML = "❌ HABIS";
            btn.disabled = true;
        }
        return; // <--- PENTING: BERHENTI DISINI AGAR TIDAK MUNCUL ERROR "GAGAL"
    }

    // 2. TIME STONE
    else if (equippedSkills.includes("time_stone")) {
        if (typeof socket !== 'undefined') {
            socket.emit('use_skill_attack', { type: 'time_revert', steps: 14 });
            showPraise("TIME REVERT! 🟢");
            ultUsed = true;
            btn.innerHTML = "❌ HABIS";
            btn.disabled = true;
        }
        return; // <--- BERHENTI DISINI
    }

    // 3. I AM INEVITABLE
    else if (equippedSkills.includes("iam_inevitable")) {
        const uniqueColors = new Set(boardState.filter(c => c && c !== "gray" && c !== "frozen"));
        if (uniqueColors.size < 5) {
            showPopup("SYARAT GAGAL", "Kumpulkan 5 warna blok berbeda di papan dulu!");
            return;
        }

        if (typeof socket !== 'undefined') {
            socket.emit('use_skill_attack', { type: 'snap' });
            showPraise("I AM INEVITABLE! 🧤");
            playSound("bomb"); 
            ultUsed = true;
            btn.innerHTML = "❌ HABIS";
            btn.disabled = true;
        }
        return; // <--- BERHENTI DISINI
    }

    // 4. BLACK FLASH
    else if (equippedSkills.includes("black_flash")) {
        if (typeof socket !== 'undefined') {
            socket.emit('use_skill_attack', { type: 'stun', duration: 5 });
        }

        playSound("skill_thunder"); 
        showPraise("KOKUSEN! ⚡");
        
        // Logic Gojo / Reuse
        blackFlashCount++;
        let canReuse = false;
        const isGojo = playerName && playerName.toLowerCase().includes("gojo");

        if (isGojo) {
            canReuse = blackFlashCount < 4;
        } else {
            canReuse = (Math.random() < 0.3) && (blackFlashCount < 4);
        }
        
        if (canReuse) {
            btn.innerHTML = `⚡ LAGI! (${blackFlashCount}/4)`;
            btn.classList.add("active");
        } else {
            ultUsed = true;
            btn.innerHTML = "❌ ZONE HABIS";
            btn.classList.remove("active");
            btn.disabled = true;
            blackFlashCount = 0;
        }
        return; // <--- BERHENTI DISINI
    }

    // --- TIER B ARENA ---
    else if (equippedSkills.includes("arena_pebble")) {
        socket.emit('use_skill_attack', { type: 'garbage', amount: 1 });
        showPraise("LEMPAR BATU! 🪨");
        ultUsed = true; btn.innerHTML = "❌ HABIS"; btn.disabled = true;
        return;
    }
    else if (equippedSkills.includes("arena_flash")) {
        socket.emit('use_skill_attack', { type: 'flash' });
        showPraise("FLASHBANG! 📸");
        ultUsed = true; btn.innerHTML = "❌ HABIS"; btn.disabled = true;
        return;
    }
    else if (equippedSkills.includes("arena_fog")) {
        socket.emit('use_skill_attack', { type: 'blur', duration: 5 });
        showPraise("KABUT ASAP! 🌫️");
        ultUsed = true; btn.innerHTML = "❌ HABIS"; btn.disabled = true;
        return;
    }
    else if (equippedSkills.includes("arena_scramble")) {
        socket.emit('use_skill_attack', { type: 'scramble' });
        showPraise("ACAK NEXT! 🎲");
        ultUsed = true; btn.innerHTML = "❌ HABIS"; btn.disabled = true;
        return;
    }
    else if (equippedSkills.includes("arena_drain")) {
        socket.emit('use_skill_attack', { type: 'drain', amount: 300 });
        setScore(score + 300); // Kita langsung dapat poinnya
        showPraise("NYOPET POIN! 💰");
        ultUsed = true; btn.innerHTML = "❌ HABIS"; btn.disabled = true;
        return;
    }

    // --- TIER A ARENA ---
    else if (equippedSkills.includes("arena_boulder")) {
        socket.emit('use_skill_attack', { type: 'garbage', amount: 3 });
        showPraise("LONGSOR! 🏔️");
        ultUsed = true; btn.innerHTML = "❌ HABIS"; btn.disabled = true;
        return;
    }
    else if (equippedSkills.includes("arena_darkness")) {
        socket.emit('use_skill_attack', { type: 'blind', duration: 3 });
        showPraise("GERHANA! 🌑");
        ultUsed = true; btn.innerHTML = "❌ HABIS"; btn.disabled = true;
        return;
    }
    else if (equippedSkills.includes("arena_confuse")) {
        socket.emit('use_skill_attack', { type: 'rotate', duration: 5 });
        showPraise("PUSING! 💫");
        ultUsed = true; btn.innerHTML = "❌ HABIS"; btn.disabled = true;
        return;
    }
    else if (equippedSkills.includes("arena_silence")) {
        socket.emit('use_skill_attack', { type: 'silence', duration: 8 });
        showPraise("DIAM! 🤐");
        ultUsed = true; btn.innerHTML = "❌ HABIS"; btn.disabled = true;
        return;
    }
    else if (equippedSkills.includes("arena_greyscale")) {
        socket.emit('use_skill_attack', { type: 'greyscale', duration: 10 });
        showPraise("BUTA WARNA! 👁️");
        ultUsed = true; btn.innerHTML = "❌ HABIS"; btn.disabled = true;
        return;
    }

    // 1. BADAI PETIR
    if (equippedSkills.includes("thunder_storm")) {
        playSound("skill_thunder"); // <--- PLAY SOUND KHUSUS
        // ... (Logika hapus kolom biarkan sama) ...
        // Copy logika penghancuran kolom dari kode lama
         let cols = []; for(let i=0; i<BOARD_SIZE; i++) cols.push(i); cols.sort(() => Math.random() - 0.5);
         for(let k=0; k<3; k++) { let col = cols[k]; for(let row=0; row<BOARD_SIZE; row++) { let idx = row * BOARD_SIZE + col; if(boardState[idx]) cellsToClear.add(idx); }}
        showPraise("THUNDER! ⚡");
    }

    // 2. HUJAN METEOR
    else if (equippedSkills.includes("meteor_shower")) {
        playSound("skill_meteor"); // <--- PLAY SOUND KHUSUS
        // ... (Logika hapus baris biarkan sama) ...
        let rows = []; for(let i=0; i<BOARD_SIZE; i++) rows.push(i); rows.sort(() => Math.random() - 0.5);
        for(let k=0; k<3; k++) { let row = rows[k]; for(let col=0; col<BOARD_SIZE; col++) { let idx = row * BOARD_SIZE + col; if(boardState[idx]) cellsToClear.add(idx); }}
        showPraise("METEOR! ☄️");
    }

    // 3. CHECKER WIPE
    else if (equippedSkills.includes("checker_wipe")) {
        playSound("skill_checker"); // <--- PLAY SOUND KHUSUS
        // ... (Logika catur biarkan sama) ...
        for(let i=0; i<BOARD_SIZE*BOARD_SIZE; i++) { let r = Math.floor(i / BOARD_SIZE); let c = i % BOARD_SIZE; if ((r + c) % 2 === 0 && boardState[i]) { cellsToClear.add(i); }}
        showPraise("CHECKMATE! 🏁");
    }
    
    // 4. CHRONO STASIS
    else if (equippedSkills.includes("chrono_stasis")) {
        playSound("skill_freeze"); // <--- PLAY SOUND KHUSUS
        clearInterval(timerInterval);
        document.body.style.filter = "grayscale(100%)"; 
        btn.innerHTML = "❄️ TIME STOP";
        btn.disabled = true;
        ultUsed = true;
        showPraise("TIME FREEZE! ❄️");
        
        setTimeout(() => {
            document.body.style.filter = "none"; 
            startTimer();
            btn.innerHTML = "❌ HABIS";
        }, 15000);
        return; 
    }

    // 5. CROSS LASER
    else if (equippedSkills.includes("cross_laser")) {
        playSound("skill_laser");
        const mid = Math.floor(BOARD_SIZE / 2);
        for (let i = 0; i < BOARD_SIZE; i++) {
            const colIdx = i * BOARD_SIZE + (mid - 1); if(boardState[colIdx]) cellsToClear.add(colIdx);
            const rowIdx = (mid - 1) * BOARD_SIZE + i; if(boardState[rowIdx]) cellsToClear.add(rowIdx);
        }
        showPraise("CROSS LASER! ✝️");
    }

    // 6. VIRUS PLAGUE
    else if (equippedSkills.includes("virus_plague")) {
        playSound("skill_virus");
        let filledIndices = []; boardState.forEach((val, idx) => { if (val) filledIndices.push(idx); });
        if (filledIndices.length === 0) return;
        filledIndices.sort(() => Math.random() - 0.5);
        const targets = filledIndices.slice(0, 10);
        targets.forEach(idx => cellsToClear.add(idx));
        showPraise("VIRUS SPREAD! 🦠");
    }

    // ===========================================
    // GAMBLING SYSTEM (UPDATE AUDIO & VISUAL)
    // ===========================================
    else if (equippedSkills.includes("lets_go_gambling")) {
        const slotModal = document.getElementById("slot-machine-overlay");
        const reels = [document.getElementById("reel-1"), document.getElementById("reel-2"), document.getElementById("reel-3")];
        const msg = document.getElementById("slot-msg");
        
        slotModal.classList.add("show");
        btn.disabled = true; 
        ultUsed = true;
        btn.innerHTML = "❌ HABIS";

        // 1. PLAY SOUND SPINNING (LOOP)
        sounds.slot_spin.currentTime = 0;
        sounds.slot_spin.play().catch(()=>{});

        // Animasi angka... (Logika interval sama)
        const intervals = [];
        reels.forEach((reel, i) => {
            reel.classList.add("spinning"); 
            intervals[i] = setInterval(() => { reel.textContent = Math.floor(Math.random() * 7) + 1; }, 50);
        });

        // Tentukan Hasil (Logika Gojo/Normal sama seperti sebelumnya...)
        let finalResults = [Math.floor(Math.random()*7)+1, Math.floor(Math.random()*7)+1, Math.floor(Math.random()*7)+1];
        if (playerName && playerName.toLowerCase().includes("gojo")) {
             if (Math.random() < 0.7) finalResults = [7,7,7]; 
             else if (Math.random() < 0.8) { const n = Math.floor(Math.random()*6)+1; finalResults = [n,n,n]; }
        }

        // STOP REEL BERTINGKAT
        setTimeout(() => { clearInterval(intervals[0]); reels[0].textContent = finalResults[0]; reels[0].classList.remove("spinning"); playSound("place"); }, 1000);
        setTimeout(() => { clearInterval(intervals[1]); reels[1].textContent = finalResults[1]; reels[1].classList.remove("spinning"); playSound("place"); }, 1800);
        
        // HASIL AKHIR (STOP REEL 3)
        setTimeout(() => {
            clearInterval(intervals[2]);
            reels[2].textContent = finalResults[2];
            reels[2].classList.remove("spinning");
            
            // STOP SOUND SPINNING
            sounds.slot_spin.pause(); 
            sounds.slot_spin.currentTime = 0;

            const r1 = finalResults[0], r2 = finalResults[1], r3 = finalResults[2];
            const isTriple = (r1 === r2 && r2 === r3);
            
            // --- LOGIKA MENANG ---
            
            // 1. JACKPOT 777 (LANGSUNG BONUS ROUND!)
            if (r1 === 7 && r2 === 7 && r3 === 7) {
                msg.textContent = "JACKPOT 777! BONUS ROUND START!";
                msg.style.color = "#facc15"; 
                
                playSound("jackpot_win");
                
                // Jeda 1.5 detik biar pemain sadar dapat 777, baru masuk bonus
                setTimeout(() => {
                    slotModal.classList.remove("show"); // Tutup Slot
                    startBonusRound(); // <--- LANGSUNG GAS KE BONUS ROUND
                }, 1500);
                
                return; // Stop di sini, jangan lanjut ke logika bawah
            } 
            
            // 2. TRIPLE LAIN (111 - 666)
            else if (isTriple) {
                // Mainkan suara menang
                playSound("jackpot_win");
                playBGM("jackpot"); // Musik ganti jadi seru
                
                msg.textContent = `TRIPLE ${r1}! BIG WIN!`;
                msg.style.color = "#22c55e";
                
                // Efek Multiplier Skor (Tetap jalan seperti biasa)
                if (r1 >= 4) gambleExponent = 2; // Pangkat 2
                else gambleMultiplier = 5;       // Kali 5
            } 
            
            // 3. DOUBLE
            else if (r1 === r2 || r2 === r3 || r1 === r3) {
                gambleMultiplier = 2;
                msg.textContent = "DOUBLE! WIN x2!";
                playSound("quizTrue");
            } 
            
            // 4. ZONK
            else {
                msg.textContent = "ZONK! 🤣";
                playSound("quizFalse");
            }

            // Tutup modal slot setelah 3 detik (Kecuali kalau Jackpot 777 sudah ditutup duluan di atas)
            setTimeout(() => { 
                slotModal.classList.remove("show"); 
            }, 3000);

        }, 2800);
        return;
    }
    
    // =========================================================
    // SKILL: LET'S GO GAMBLING (Logika Spesial)
    // =========================================================
    if (equippedSkills.includes("lets_go_gambling")) {
        
        // 1. Setup UI
        const slotModal = document.getElementById("slot-machine-overlay");
        const reels = [
            document.getElementById("reel-1"),
            document.getElementById("reel-2"),
            document.getElementById("reel-3")
        ];
        const msg = document.getElementById("slot-msg");
        
        slotModal.classList.add("show");
        btn.disabled = true; 
        ultUsed = true;
        btn.innerHTML = "❌ HABIS";

        msg.textContent = "MEMUTAR...";
        msg.style.color = "#fff";

        // 2. Fungsi Animasi Putar Cepat
        // Kita simpan ID interval untuk tiap reel biar bisa distop satu-satu
        const intervals = [];
        
        reels.forEach((reel, i) => {
            reel.classList.add("spinning"); // Efek blur (cek CSS)
            // Putar angka sangat cepat (tiap 50ms)
            intervals[i] = setInterval(() => {
                reel.textContent = Math.floor(Math.random() * 7) + 1;
            }, 50);
        });

        // 3. Tentukan Hasil Akhir DULUAN (Biar kita bisa atur berhentinya)
        // Kita pakai RNG murni:
        // 3. Tentukan Hasil Akhir DULUAN
        let finalResults = [];

        // --- CHEAT: GOJO SATORU MODE (DOMAIN EXPANSION: INFINITE LUCK) ---
        // Cek apakah nama pemain mengandung kata "gojo" (case insensitive)
        if (playerName && playerName.toLowerCase().includes("gojo")) {
            const rng = Math.random(); // Angka acak 0.0 sampai 1.0

            if (rng < 0.7) { 
                // 70% Peluang PASTI JACKPOT 777
                finalResults = [7, 7, 7];
                console.log("GOJO EFFECT: FORCED JACKPOT 777");
            } else if (rng < 0.8) {
                // 10% Peluang TRIPLE LAIN (Total 80% Triple)
                // Angka acak 1-6 (selain 7)
                const num = Math.floor(Math.random() * 6) + 1; 
                finalResults = [num, num, num];
                console.log("GOJO EFFECT: FORCED TRIPLE " + num);
            } else {
                // 20% Sisanya Random Normal (Masih bisa hoki, atau Zonk)
                finalResults = [
                    Math.floor(Math.random() * 7) + 1,
                    Math.floor(Math.random() * 7) + 1,
                    Math.floor(Math.random() * 7) + 1
                ];
            }
        } else {
            // MODE NORMAL (RNG MURNI BAGI YANG BUKAN GOJO)
            finalResults = [
                Math.floor(Math.random() * 7) + 1,
                Math.floor(Math.random() * 7) + 1,
                Math.floor(Math.random() * 7) + 1
            ];
        }

        // Opsional: Cheat dikit buat testing (Uncomment kalau mau tes Jackpot)
        // const finalResults = [7, 7, 7]; 

        // 4. Proses Berhenti Bertahap (Cascading Stop)
        
        // STOP REEL 1 (Setelah 1 detik)
        setTimeout(() => {
            clearInterval(intervals[0]);
            reels[0].textContent = finalResults[0];
            reels[0].classList.remove("spinning");
            playSound("place"); // Bunyi 'tak'
        }, 1000);

        // STOP REEL 2 (Setelah 1.5 detik)
        setTimeout(() => {
            clearInterval(intervals[1]);
            reels[1].textContent = finalResults[1];
            reels[1].classList.remove("spinning");
            playSound("place");
        }, 1800);

        // STOP REEL 3 (Setelah 2.5 detik) & HASIL
        setTimeout(() => {
            clearInterval(intervals[2]);
            reels[2].textContent = finalResults[2];
            reels[2].classList.remove("spinning");
            playSound("place");

            // --- EVALUASI HASIL ---
            const r1 = finalResults[0];
            const r2 = finalResults[1];
            const r3 = finalResults[2];

            let text = "";
            let color = "#fff";

            // KONDISI 4: JACKPOT 7-7-7
            if (r1 === 7 && r2 === 7 && r3 === 7) {
                isJackpotActive = true;
                text = "JACKPOT 777! SKOR ^10 + BONUS ROUND!";
                color = "#facc15"; 
                playSound("quizTrue");
            }
            // KONDISI 3: TRIPLE 4-6 (Pangkat 2)
            else if (r1 === r2 && r2 === r3 && r1 >= 4 && r1 <= 6) {
                gambleExponent = 2;
                text = `TRIPLE ${r1}! SKOR AKHIR DIPANGKATKAN 2!`;
                color = "#22d3ee"; 
                playSound("quizTrue");
            }
            // KONDISI 2: TRIPLE 1-3 (Kali 5)
            else if (r1 === r2 && r2 === r3 && r1 <= 3) {
                gambleMultiplier = 5;
                text = `TRIPLE ${r1}! SKOR AKHIR DIKALI 5!`;
                color = "#22c55e"; 
                playSound("quizTrue");
            }
            // KONDISI 1: DOUBLE (Dua angka sama) - Kali 2
            else if (r1 === r2 || r2 === r3 || r1 === r3) {
                gambleMultiplier = 2;
                text = "DOUBLE! SKOR AKHIR DIKALI 2!";
                color = "#ec4899"; 
                playSound("quizTrue");
            }
            // KONDISI 0: ZONK
            else {
                text = "AWKWKWK ZONK! 🤣";
                color = "#999"; 
                playSound("quizFalse");
            }

            msg.textContent = text;
            msg.style.color = color;

            // Tutup setelah 3 detik
            setTimeout(() => {
                slotModal.classList.remove("show");
            }, 3000);

        }, 2800);

        return; // <--- INI KUNCI AGAR TIDAK ERROR (BERHENTI DISINI)
    }

    // =========================================================
    // SKILL: PENGHANCUR (Azure Glow / Teknik Red)
    // =========================================================
    
    // --- SKILL 1: AZURE GLOW ---
    else if (equippedSkills.includes("azure_glow")) {
        boardState.forEach((color, idx) => {
            if (color === "blue") cellsToClear.add(idx);
        });
        showPraise("AZURE GLOW! 🔵");
    }

    // --- SKILL 2: TEKNIK RED ---
    else if (equippedSkills.includes("technique_red")) {
        boardState.forEach((color, idx) => {
            if (color === "pink") { 
                cellsToClear.add(idx);
                // Area 3x3
                const r0 = Math.floor(idx / BOARD_SIZE);
                const c0 = idx % BOARD_SIZE;
                for (let r = r0 - 1; r <= r0 + 1; r++) {
                    for (let c = c0 - 1; c <= c0 + 1; c++) {
                        if (r >= 0 && c >= 0 && r < BOARD_SIZE && c < BOARD_SIZE) {
                            const neighborIdx = r * BOARD_SIZE + c;
                            if (boardState[neighborIdx]) cellsToClear.add(neighborIdx);
                        }
                    }
                }
            }
        });
        showPraise("TEKNIK RED! 🔴");
    }

    // ... (Logika skill Lets Go Gambling, Azure Glow, dll di atasnya) ...

    // =========================================================
    // SKILL 4: UNLIMITED HOLLOW (KYOSHIKI: MURASAKI)
    // =========================================================
    else if (equippedSkills.includes("unlimited_hollow")) {
        
        // 1. CEK SYARAT (Harus ada Biru dan Pink/Merah)
        const hasBlue = boardState.includes("blue");
        const hasPink = boardState.includes("pink"); // Di game ini Merah = Pink

        if (!hasBlue || !hasPink) {
            showPopup("⚠️ SYARAT BELUM PENUH", "Harus ada minimal 1 blok BIRU dan 1 blok MERAH!");
            return;
        }

        // 2. AKTIFKAN FASE 1: ISI PAPAN DENGAN UNGU
        ultUsed = true;
        btn.disabled = true;
        btn.innerHTML = "🟣 KYOSHIKI..."; // "Teknik Pembalik..."
        
        playSound("place"); // Suara aktivasi

        const cells = document.querySelectorAll("#board .cell");
        
        // Loop isi semua papan jadi ungu
        for (let i = 0; i < BOARD_SIZE * BOARD_SIZE; i++) {
            boardState[i] = "purple"; // Ubah data jadi ungu
            cells[i].className = "cell filled"; // Reset class
            cells[i].dataset.color = "purple"; // Ganti warna visual
        }
        
        showPraise("KYOSHIKI... 🟣");

        // 3. JEDA 3 DETIK (SUSPENSE)
        setTimeout(() => {
            
            // 4. AKTIFKAN FASE 2: HANCURKAN SEMUANYA (MURASAKI!)
            playSound("skill_hollow");
            btn.innerHTML = "❌ HABIS";

            // Hitung Poin: Total Sel (100) * 1000 Poin = 100.000 Poin
            let totalDamagePoints = 0;
            const SCORE_PER_BLOCK = 100 * 10; // 1000 poin per blok

            for (let i = 0; i < BOARD_SIZE * BOARD_SIZE; i++) {
                // Hapus blok
                boardState[i] = null;
                cells[i].classList.remove("filled");
                delete cells[i].dataset.color;

                // Efek Visual Ledakan Besar
                cells[i].classList.add("clear-flash");
                setTimeout(() => cells[i].classList.remove("clear-flash"), 500);

                // Tambah Poin
                totalDamagePoints += SCORE_PER_BLOCK;
            }

            // Update Skor
            setScore(score + totalDamagePoints);

            // 5. POTONG WAKTU 50%
            timeLeft = Math.floor(timeLeft / 2);
            updateTimer(); // Update visual timer segera

            // Notifikasi Epik
            showPraise("🟣 HOLLOW PURPLE!");
            showPopup(`MURASAKI! 🟣\n\nSkor Bertambah: +${totalDamagePoints}\nWaktu Berkurang: -50%`);

        }, 3000); // Jeda 3000ms (3 detik)

        return; // Stop agar tidak lanjut ke logika standar di bawah
    }

    // ... (Logika penghancuran standar di bawahnya) ...

    // --- EKSEKUSI PENGHANCURAN ---
    if (cellsToClear.size > 0) {
        const cells = document.querySelectorAll("#board .cell");
        cellsToClear.forEach(idx => {
            boardState[idx] = null;
            cells[idx].classList.remove("filled");
            delete cells[idx].dataset.color;
            cells[idx].classList.add("clear-flash");
            setTimeout(() => cells[idx].classList.remove("clear-flash"), 300);
        });

        // Poin
        const points = cellsToClear.size * 20;
        setScore(score + points);
        
        // Disable Tombol
        ultUsed = true;
        btn.disabled = true;
        btn.innerHTML = "❌ HABIS";
    } else {
        // showPopup hanya muncul jika BUKAN skill gambling dan TIDAK ADA target
        showPopup("⚠️ GAGAL", "Tidak ada target skill yang ditemukan di papan!");
    }
    
    
};

function startBonusRound() {
    isBonusRound = true;
    preBonusScore = score; 
    bonusRoundScore = 0;   
    score = 0; 
    updateScore();

    // 1. AUDIO: GANTI MUSIK JACKPOT (Jika belum)
    playBGM("jackpot"); 
    document.body.classList.add("bonus-theme"); // <--- MENGUBAH TEMA

    // 2. VISUAL: GANTI TEMA
    document.body.classList.add("bonus-theme");

    // 2. TAMPILKAN POPUP INTRO
    showPopup(
        "🎰 JACKPOT 777!", 
        "BONUS ROUND DIMULAI!\n\nSkor x2 & Mode Garis Aktif!\nKumpulkan poin sebanyak-banyaknya!",
        () => {
            // Callback saat klik OKE
            
            // Reset Papan
            boardState.fill(null);
            const cells = document.querySelectorAll("#board .cell");
            cells.forEach(c => { 
                c.className = "cell"; 
                delete c.dataset.color;
                // Reset style inline biar bersih
                c.style.backgroundColor = "";
                c.style.boxShadow = "";
            });

            // Reset Waktu ke 60 detik
            timeLeft = 60; 
            startTimer(); 
            
            // Refresh Blok
            document.getElementById("blocks").innerHTML = "";
            ensureThreeBlocks();
            
            showPraise("🔥 BONUS TIME! 🔥");
        }
    );
    clearInterval(timerInterval);

    const gameBGM = document.getElementById("bgm-game");
    if (gameBGM) gameBGM.playbackRate = 1.5; 
    playSound("quizTrue");

    // GANTI showPopup DENGAN POPUP + CALLBACK
    showPopup(
        "🎰 JACKPOT 777!", 
        "MEMASUKI BONUS ROUND!\n\nAturan:\n1. Waktu: 60 Detik.\n2. Semua blok adalah GARIS.\n3. Poin x2.\n4. Digabung ke Poin Utama!",
        () => {
            // RESET SETELAH KLIK OKE
            boardState.fill(null);
            const cells = document.querySelectorAll("#board .cell");
            cells.forEach(c => {
                c.className = "cell";
                delete c.dataset.color;
                c.style.borderColor = "rgba(250, 204, 21, 0.3)"; 
                c.style.backgroundColor = "rgba(250, 204, 21, 0.05)";
            });

            timeLeft = 60; 
            startTimer(); 
            document.getElementById("blocks").innerHTML = "";
            ensureThreeBlocks();
            showPraise("🔥 BONUS MODE! 🔥");
        }
    );
    clearInterval(timerInterval); // Pause timer sampai user klik OK
}

/* =========================================================
   SHOP SYSTEM
========================================================= */
function openShopModal() {
    const modal = document.getElementById("shop-modal");
    const container = document.getElementById("shop-container");
    container.innerHTML = "";
    document.getElementById("coin-display").style.display = "flex"; 
    
    // 1. Render Kartu Skill
    SKILL_CARDS.forEach(card => {
        const isOwned = ownedSkills.includes(card.id);
        const div = document.createElement("div");
        div.className = "shop-item " + getTierClass(card.tier);
        
        div.innerHTML = `
            <div style="font-size:2rem">${card.icon}</div>
            <div style="font-weight:bold; font-size:0.9rem;">${card.name}</div>
            <div class="shop-price">💰 ${card.price.toLocaleString()}</div>
            <button class="buy-btn" onclick="buyItem('skill', '${card.id}', ${card.price})" ${isOwned ? "disabled" : ""}>
                ${isOwned ? "DIMILIKI" : "BELI"}
            </button>
        `;
        container.appendChild(div);
    });

    // 2. Render Item Slot
    const slotPrice = 200000; 
    const isSlotMax = unlockedSlots >= 2;
    const slotDiv = document.createElement("div");
    slotDiv.className = "shop-item card-tier-s";
    slotDiv.innerHTML = `
        <div style="font-size:2rem">🔓</div>
        <div style="font-weight:bold; font-size:0.9rem;">SLOT KARTU KE-2</div>
        <div class="shop-price">💰 ${slotPrice.toLocaleString()}</div>
        <button class="buy-btn" onclick="buyItem('slot', 'extra', ${slotPrice})" ${isSlotMax ? "disabled" : ""}>
            ${isSlotMax ? "MAX" : "BELI"}
        </button>
    `;
    container.appendChild(slotDiv);

    modal.classList.add("show");
    
}

function buyItem(type, id, price) {
    if (playerCoins < price) {
        showPopup("🚫 UANG KURANG", "Koin tidak cukup! Main lagi gih.");
        return;
    }

    // GANTI confirm DENGAN showPopup
    showPopup(
        "🛒 KONFIRMASI BELI",
        `Beli item ini seharga ${price.toLocaleString()} Koin?`,
        () => {
            // CALLBACK JIKA OKE
            addCoins(-price); 
            if (type === "skill") unlockSkill(id);
            else if (type === "slot") unlockExtraSlot();
            
            openShopModal(); 
            playSound("place");
            showPopup("✅ BERHASIL", "Item berhasil dibeli!");
        },
        () => {} // CALLBACK JIKA BATAL (KOSONG)
    );
}

// Fungsi Dummy untuk Achievement (Agar tidak error saat diklik)
function openAchievementModal() {
    document.getElementById("achievement-modal").classList.add("show");
    document.getElementById("achievement-list").innerHTML = "<p style='text-align:center'>Fitur Pencapaian akan segera hadir!</p>";
}

function showCardDetail(cardId) {
    const card = SKILL_CARDS.find(c => c.id === cardId);
    if (!card) return;

    // GANTI showPopup DENGAN showPopup
    showPopup(
        `📜 INFO SKILL: ${card.name}`, 
        `${card.longDesc}\n\n💰 Harga: ${card.price.toLocaleString()}`
    );
}

/* =========================================================
   CUSTOM POPUP SYSTEM (FINAL VERSION)
   Menggantikan showPopup, confirm, dan prompt
========================================================= */
function showPopup(title, message, onOk = null, onCancel = null, inputMode = false) {
    const modal = document.getElementById("custom-popup");
    const titleEl = document.getElementById("popup-title");
    const msgEl = document.getElementById("popup-message");
    const actionsEl = document.getElementById("popup-actions");
    const inputContainer = document.getElementById("popup-input-container");
    const inputField = document.getElementById("popup-input");
    
    // Set Konten
    titleEl.textContent = title;
    msgEl.textContent = message;
    
    // Reset Tampilan
    actionsEl.innerHTML = "";
    inputField.value = "";
    
    // Mode Input (Untuk Nama)
    if (inputMode) {
        inputContainer.style.display = "block";
        setTimeout(() => inputField.focus(), 100); // Fokus otomatis
    } else {
        inputContainer.style.display = "none";
    }

    // Tombol OKE
    const okBtn = document.createElement("button");
    okBtn.className = "close-modal-btn";
    okBtn.style.marginTop = "0";
    okBtn.style.width = "auto";
    okBtn.style.minWidth = "100px";
    okBtn.textContent = "OKE";
    
    okBtn.onclick = () => {
        // Jika mode input, validasi dulu
        if (inputMode) {
            const val = inputField.value.trim();
            if (!val) {
                inputField.style.borderColor = "red"; // Beri tanda merah jika kosong
                return;
            }
            if (onOk) onOk(val); // Kirim nilai input ke callback
        } else {
            if (onOk) onOk();
        }
        
        modal.classList.remove("show");
        playSound("place");
    };
    actionsEl.appendChild(okBtn);

    // Tombol BATAL (Jika ada callback cancel)
    if (onCancel) {
        const cancelBtn = document.createElement("button");
        cancelBtn.className = "cancel-btn";
        cancelBtn.textContent = "BATAL";
        cancelBtn.onclick = () => {
            modal.classList.remove("show");
            if (typeof onCancel === "function") onCancel();
        };
        actionsEl.insertBefore(cancelBtn, okBtn);
    }

    modal.classList.add("show");
    playSound("place");
}

/* =========================================================
   VIDEO COLLECTION LOGIC
========================================================= */
function unlockVideo(id) {
    if (!ownedVideos.includes(id)) {
        ownedVideos.push(id);
        localStorage.setItem("owned_videos", JSON.stringify(ownedVideos));
    }
}

function openCollectionModal() {
    const modal = document.getElementById("collection-modal");
    const container = document.getElementById("collection-grid");
    container.innerHTML = "";

    VIDEO_LIST.forEach(vid => {
        const isOwned = ownedVideos.includes(vid.id);
        const div = document.createElement("div");
        div.className = "video-card " + (isOwned ? "owned" : "locked");
        
        div.innerHTML = `
            <span class="vid-icon">${isOwned ? '▶️' : '🔒'}</span>
            <div class="vid-name">${vid.name}</div>
        `;

        if (isOwned) {
            div.onclick = () => playCollectionVideo(vid.src);
        } else {
            div.onclick = () => showPopup("TERKUNCI", "Dapatkan video ini dari Gacha Pack!");
        }

        container.appendChild(div);
    });

    modal.classList.add("show");
}

function playCollectionVideo(src) {
    // Gunakan kembali overlay video reward yang sudah ada
    const overlay = document.getElementById('video-reward-overlay');
    const video = document.getElementById('reward-video');
    
    // Ganti source video
    video.src = src;
    
    // Ubah tombol tutupnya agar tidak memicu reward koin lagi (Hanya nonton)
    const btn = overlay.querySelector('.close-video-btn');
    btn.textContent = "Tutup";
    btn.onclick = () => {
        video.pause();
        overlay.classList.remove('show');
        // Reset src agar berhenti buffer
        video.src = ""; 
    };

    overlay.classList.add('show');
    video.play();
}

/* =========================================================
   TUTORIAL SYSTEM (ONCE PER SESSION)
========================================================= */
const TUTORIAL_STEPS = [
    {
        title: "SELAMAT DATANG!",
        icon: "🎮",
        text: "Selamat datang di <b>BLOCK NEXUS</b>!<br>Game puzzle strategi di mana tujuanmu adalah menyusun blok dan menghancurkan baris untuk mendapatkan skor tertinggi."
    },
    {
        title: "CARA BERMAIN",
        icon: "🧩",
        text: "1. <b>Tarik & Lepas</b> blok ke papan permainan.<br>2. Isi baris secara <b>Horizontal</b> atau <b>Vertikal</b> sampai penuh.<br>3. Baris yang penuh akan hancur dan menjadi POIN!"
    },
    {
        title: "ALAT BANTU (TOOLS)",
        icon: "🛠️",
        text: "Gunakan alat di bawah layar jika terjebak:<br>💣 <b>BOM:</b> Hancurkan area 5x5 (Butuh 300 Skor).<br>🗑️ <b>SAMPAH:</b> Buang blok yang tidak diinginkan (Bayar Poin).<br>↩️ <b>UNDO:</b> Batalkan langkah terakhir."
    },
    {
        title: "SKILL & ULTIMATE",
        icon: "🃏",
        text: "Kumpulkan Koin & Beli Kartu Skill di Shop!<br>⚡ <b>SKILL AKTIF (ULT):</b> Tombol ungu akan muncul untuk serangan besar.<br>✨ <b>SKILL PASIF:</b> Memberikan efek otomatis sepanjang game."
    },
    {
        title: "MODE JACKPOT",
        icon: "🎰",
        text: "Gunakan skill <b>'Let's Go Gambling'</b>.<br>Jika dapat <b>7-7-7</b>, kamu masuk BONUS ROUND!<br>Tema berubah emas, skor x2, dan blok jadi lebih mudah!"
    },
    {
        title: "SIAP?",
        icon: "🚀",
        text: "Skor tertinggi akan masuk ke Leaderboard.<br>Jangan lupa selesaikan <b>Misi Harian</b> untuk dapat hadiah video & koin!<br><br><b>Selamat Bermain!</b>"
    }
];

let currentTutIndex = 0;

function initTutorial() {
    // Cek apakah user sudah melihat tutorial di sesi ini?
    const hasSeen = sessionStorage.getItem("tutorial_seen");
    
    if (!hasSeen) {
        // Jika belum, tampilkan tutorial dulu
        document.getElementById("tutorial-modal").classList.add("show");
        showTutorialSlide(0);
    } else {
        // Jika sudah, langsung masuk ke logika input nama
        initPlayer();
    }
}

function showTutorialSlide(index) {
    const data = TUTORIAL_STEPS[index];
    document.getElementById("tut-title").innerHTML = data.title;
    document.getElementById("tut-body").innerHTML = `
        <div class="tut-icon">${data.icon}</div>
        <p>${data.text}</p>
    `;

    // Update Dots
    const dotsContainer = document.getElementById("tut-dots");
    dotsContainer.innerHTML = "";
    TUTORIAL_STEPS.forEach((_, i) => {
        const dot = document.createElement("div");
        dot.className = `tut-dot ${i === index ? "active" : ""}`;
        dotsContainer.appendChild(dot);
    });

    // Update Tombol
    const prevBtn = document.getElementById("tut-prev-btn");
    const nextBtn = document.getElementById("tut-next-btn");

    // Tombol Back
    if (index === 0) {
        prevBtn.style.visibility = "hidden"; // Sembunyikan di slide 1
    } else {
        prevBtn.style.visibility = "visible";
    }

    // Tombol Next / Finish
    if (index === TUTORIAL_STEPS.length - 1) {
        nextBtn.innerHTML = "GAS MAIN! 🔥";
        nextBtn.classList.remove("menu-btn");
        nextBtn.classList.add("restart-btn");
    } else {
        nextBtn.innerHTML = "Lanjut ➡️";
        nextBtn.classList.add("menu-btn"); // Pakai style biru biasa
        nextBtn.classList.remove("restart-btn");
    }
}

function nextTutorial() {
    if (currentTutIndex < TUTORIAL_STEPS.length - 1) {
        currentTutIndex++;
        showTutorialSlide(currentTutIndex);
        playSound("place");
    } else {
        // SELESAI TUTORIAL
        finishTutorial();
    }
}

function prevTutorial() {
    if (currentTutIndex > 0) {
        currentTutIndex--;
        showTutorialSlide(currentTutIndex);
        playSound("place");
    }
}

function finishTutorial() {
    document.getElementById("tutorial-modal").classList.remove("show");
    sessionStorage.setItem("tutorial_seen", "true"); 
    playSound("quizTrue");
    
    // Panggil fungsi asli input nama
    initPlayer(); 
}

// --- TAMBAHAN DI APP.JS UNTUK MULTIPLAYER ---

function addGarbageBlocks(amount) {
    // 1. Cari semua sel yang masih kosong
    let emptyIndices = [];
    boardState.forEach((val, idx) => {
        if (!val) emptyIndices.push(idx);
    });

    // 2. Acak posisi sel kosong tersebut
    emptyIndices.sort(() => Math.random() - 0.5);

    // 3. Tentukan berapa banyak yang akan diisi (Maksimal sisa tempat kosong)
    let count = Math.min(amount, emptyIndices.length);
    const cells = document.querySelectorAll("#board .cell");

    // 4. Isi dengan blok sampah (Abu-abu)
    for(let i=0; i<count; i++) {
        let idx = emptyIndices[i];
        
        // Update data logika
        boardState[idx] = "gray"; 
        
        // Update visual
        if (cells[idx]) {
            cells[idx].classList.add("filled");
            cells[idx].dataset.color = "gray"; 
            
            // Override style biar kelihatan beda (Sampah susah dihancurkan)
            cells[idx].style.backgroundColor = "#64748b"; // Abu-abu gelap
            cells[idx].style.borderColor = "#94a3b8";     // Abu-abu terang
            cells[idx].style.boxShadow = "inset 0 0 5px rgba(0,0,0,0.5)";
            
            // Efek jatuh/muncul
            cells[idx].classList.add("place-pop");
            setTimeout(() => cells[idx].classList.remove("place-pop"), 150);
        }
    }
    
    // Cek Game Over jika papan penuh gara-gara sampah
    // (Opsional, karena game loop biasanya akan mengecek ini saat user mau taruh blok)
}

/* =========================================================
   LOGIKA MABAR HUB (ARENA)
   Tambahkan kode ini di bagian bawah app.js
========================================================= */

// 1. Fungsi Membuka Halaman Arena Mabar
function openMabarHub() {
    // Sembunyikan semua layar lain
    document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
    
    // Tampilkan layar Mabar
    const mabarScreen = document.getElementById('mabar-screen');
    if (mabarScreen) {
        mabarScreen.classList.add('active');
    } else {
        console.error("Element #mabar-screen tidak ditemukan di HTML!");
    }
}

// 2. Fungsi Memilih Game di Arena
function selectMabarGame(gameType) {
    if (gameType === 'nexus') {
        // Jika memilih Block Nexus, buka modal room (dari multiplayer.js)
        if (typeof openMultiplayerModal === 'function') {
            openMultiplayerModal();
        } else {
            console.error("Fungsi openMultiplayerModal belum ada. Cek multiplayer.js!");
        }
    } 
    else if (gameType === 'blackjack') {
        showPopup("COMING SOON", "Game Blackjack 21 sedang dibuat!\nTunggu update selanjutnya.");
    } 
    else {
        showPopup("TERKUNCI", "Game ini belum tersedia.");
    }
}

/* =========================================================
   MECHANIC: FROZEN OBSTACLE (MULTIPLAYER)
   Blok es yang menghalangi selama 3 detik lalu hilang.
========================================================= */
function addFrozenObstacle(amount) {
    // 1. Cari sel kosong
    let emptyIndices = [];
    boardState.forEach((val, idx) => {
        if (!val) emptyIndices.push(idx);
    });

    // 2. Acak posisi
    emptyIndices.sort(() => Math.random() - 0.5);

    // 3. Tentukan jumlah (Misal: 1 baris lawan = 3 blok es)
    let count = Math.min(amount * 3, emptyIndices.length);
    const cells = document.querySelectorAll("#board .cell");
    let frozenIndices = [];

    // 4. Pasang Blok Es
    for(let i=0; i<count; i++) {
        let idx = emptyIndices[i];
        
        // Update Data Logika (PENTING: Biar gak bisa ditimpa)
        boardState[idx] = "frozen"; 
        frozenIndices.push(idx);

        // Update Visual
        if (cells[idx]) {
            cells[idx].classList.add("filled");
            cells[idx].classList.add("frozen-block"); // Class CSS baru
            cells[idx].dataset.color = "frozen";
            
            // Efek muncul
            cells[idx].style.animation = "placePop 0.3s ease";
        }
    }

    // 5. SET TIMER 3 DETIK UNTUK MENGHAPUS
    setTimeout(() => {
        frozenIndices.forEach(idx => {
            // Cek apakah masih frozen (jaga-jaga kalau game reset)
            if (boardState[idx] === "frozen") {
                boardState[idx] = null; // Kosongkan logika
                
                if (cells[idx]) {
                    cells[idx].classList.remove("filled");
                    cells[idx].classList.remove("frozen-block");
                    delete cells[idx].dataset.color;
                    
                    // Efek hancur (Flash)
                    cells[idx].classList.add("clear-flash");
                    setTimeout(() => cells[idx].classList.remove("clear-flash"), 500);
                }
            }
        });
        playSound("clear"); // Suara es pecah
    }, 3000); // 3000 ms = 3 Detik
}

/* =========================================================
   SISTEM PENCAPAIAN (ACHIEVEMENTS)
========================================================= */
const ACHIEVEMENTS = [
    { id: "novice_scorer", title: "Pemula", desc: "Raih skor 2.000", target: 2000, type: "score", reward: 1000 },
    { id: "pro_scorer", title: "Sepuh", desc: "Raih skor 10.000", target: 10000, type: "score", reward: 5000 },
    { id: "god_scorer", title: "Dewa Block", desc: "Raih skor 50.000", target: 50000, type: "score", reward: 20000 },
    
    { id: "rich_kid", title: "Sultan", desc: "Miliki 20.000 Koin", target: 20000, type: "coins", reward: 5000 },
    { id: "collector", title: "Kolektor", desc: "Miliki 5 Skill Card", target: 5, type: "skills", reward: 3000 },
    
    { id: "destroyer_1", title: "Penghancur I", desc: "Hancurkan 50 Baris (Total)", target: 50, type: "lines", reward: 2000 },
    { id: "destroyer_2", title: "Penghancur II", desc: "Hancurkan 200 Baris (Total)", target: 200, type: "lines", reward: 10000 },
    
    { id: "gacha_addict", title: "Gacha Addict", desc: "Lakukan 10x Spin", target: 10, type: "spin", reward: 5000 }
];

// Load Progress dari LocalStorage
let userAchievements = JSON.parse(localStorage.getItem("user_achievements")) || {};

// Fungsi Update Progress (Dipanggil di berbagai tempat game)
function updateAchievement(type, amount, setAbsolute = false) {
    let changed = false;
    
    ACHIEVEMENTS.forEach(ach => {
        if (ach.type === type) {
            // Inisialisasi jika belum ada
            if (!userAchievements[ach.id]) {
                userAchievements[ach.id] = { current: 0, claimed: false };
            }

            // Jika belum diklaim, update progress
            if (!userAchievements[ach.id].claimed) {
                if (setAbsolute) {
                    // Untuk tipe seperti "Total Koin", kita set nilainya langsung
                    if (amount > userAchievements[ach.id].current) {
                        userAchievements[ach.id].current = amount;
                        changed = true;
                    }
                } else {
                    // Untuk tipe akumulasi (baris, spin), kita tambah
                    userAchievements[ach.id].current += amount;
                    changed = true;
                }
            }
        }
    });

    if (changed) {
        localStorage.setItem("user_achievements", JSON.stringify(userAchievements));
    }
}

// Buka Modal Achievement
function openAchievementModal() {
    const list = document.getElementById("achievement-list");
    list.innerHTML = "";

    ACHIEVEMENTS.forEach(ach => {
        const data = userAchievements[ach.id] || { current: 0, claimed: false };
        const isDone = data.current >= ach.target;
        const btnText = data.claimed ? "✅ SELESAI" : (isDone ? "🎁 KLAIM" : "🔒");
        const btnClass = isDone && !data.claimed ? "active-claim" : "";
        const progressPct = Math.min(100, (data.current / ach.target) * 100);

        const div = document.createElement("div");
        div.className = "ach-item";
        div.innerHTML = `
            <div style="flex:1;">
                <div style="font-weight:bold; color:#facc15;">${ach.title}</div>
                <div style="font-size:0.8rem; color:#ccc;">${ach.desc}</div>
                <div style="background:#333; height:5px; width:90%; margin-top:5px; border-radius:3px;">
                    <div style="background:#22c55e; height:100%; width:${progressPct}%"></div>
                </div>
                <div style="font-size:0.7rem; color:#aaa;">${Math.floor(data.current)} / ${ach.target}</div>
            </div>
            <div style="text-align:right;">
                <div style="font-size:0.8rem; color:#facc15; margin-bottom:5px;">+${ach.reward.toLocaleString()} 💰</div>
                <button class="ach-btn ${btnClass}" onclick="claimAchievement('${ach.id}')" ${!isDone || data.claimed ? "disabled" : ""}>
                    ${btnText}
                </button>
            </div>
        `;
        list.appendChild(div);
    });

    document.getElementById("achievement-modal").classList.add("show");
}

// Klaim Hadiah
function claimAchievement(id) {
    const ach = ACHIEVEMENTS.find(a => a.id === id);
    if (!ach || userAchievements[id].claimed) return;

    userAchievements[id].claimed = true;
    localStorage.setItem("user_achievements", JSON.stringify(userAchievements));
    
    addCoins(ach.reward);
    playSound("jackpot_win");
    showPopup("PENCAPAIAN!", `Selamat! Kamu mendapatkan ${ach.reward} Koin!`);
    
    openAchievementModal(); // Refresh list
}

/* =========================================================
   GACHA SPIN SYSTEM (DENGAN PERSENTASE)
========================================================= */
const SPIN_COST_1 = 500;   // Saya ubah ke 500 biar 10x=5000 masuk akal
const SPIN_COST_10 = 5000;

function openGachaSystem() {
    // Ganti fungsi openAchievementModal sebelumnya (karena tombolnya sama di HTML lama)
    // Sekarang kita punya tombol khusus di menu atau ganti tombol "Pack Opening" lama
    document.getElementById("gacha-modal").classList.remove("show"); // Tutup gacha lama
    document.getElementById("spin-gacha-modal").classList.add("show");
    
    // Tampilkan Koin
    document.getElementById("coin-display").style.display = "flex";
}

// Override tombol menu "Pack Opening" (Gacha Lama) ke Gacha Baru
// Cari di HTML: onclick="claimReward()" -> Ganti jadi onclick="openGachaSystem()"
// Atau biarkan claimReward untuk daily, dan buat tombol baru untuk Spin.
// Untuk sekarang, kita panggil openGachaSystem() dari tombol baru atau console.

function spinGacha(times) {
    const cost = times === 1 ? SPIN_COST_1 : SPIN_COST_10;
    
    if (playerCoins < cost) {
        showPopup("MISKIN!", `Koin tidak cukup! Butuh ${cost} koin.`);
        return;
    }

    addCoins(-cost); // Bayar
    updateAchievement("spin", times); // Update Misi Spin

    const resultsDiv = document.getElementById("gacha-reward-list");
    resultsDiv.innerHTML = ""; // Bersihkan hasil lama
    const messageEl = document.getElementById("gacha-message");
    messageEl.innerText = "MEMUTAR...";
    
    const reel = document.getElementById("gacha-reel");
    reel.innerHTML = '<div style="font-size:3rem; animation: spinAnim 0.5s infinite;">🌀</div>'; // Efek muter

    // Proses RNG (Logic di Server lebih aman, tapi ini Client Side)
    setTimeout(() => {
        let results = [];
        
        for (let i = 0; i < times; i++) {
            results.push(calculateSpinDrop());
        }

        // Tampilkan Hasil
        reel.innerHTML = "";
        messageEl.innerText = "HASIL GACHA:";
        
        results.forEach((item, index) => {
            setTimeout(() => {
                renderSpinResult(item, resultsDiv);
                
                // Proses Hadiah
                if (item.type === "skill") unlockSkill(item.id);
                else if (item.type === "coins") addCoins(item.amount);
                
                playSound("place");
            }, index * 200); // Delay muncul satu-satu
        });

    }, 1500); // Durasi spin
}

// LOGIKA PERSENTASE (DROP RATE)
function calculateSpinDrop() {
    const rng = Math.random() * 100; // 0 - 100

    // 1. TIER L (0.1%) - Skill: Let's Go Gambling
    if (rng <= 0.1) {
        return { type: "skill", id: "lets_go_gambling", name: "🎰 GAMBLING (L)", tier: "L" };
    }
    // 2. TIER S (4%) - Termasuk Unlimited Hollow & Phoenix
    else if (rng <= 4.1) {
        // Pilih acak skill S
        const pool = SKILL_CARDS.filter(s => s.tier === "S");
        const card = pool[Math.floor(Math.random() * pool.length)];
        return { type: "skill", id: card.id, name: card.name, tier: "S" };
    }
    // 3. TIER A (15%)
    else if (rng <= 19.1) {
        const pool = SKILL_CARDS.filter(s => s.tier === "A");
        const card = pool[Math.floor(Math.random() * pool.length)];
        return { type: "skill", id: card.id, name: card.name, tier: "A" };
    }
    // 4. TIER B (30%)
    else if (rng <= 49.1) {
        const pool = SKILL_CARDS.filter(s => s.tier === "B");
        const card = pool[Math.floor(Math.random() * pool.length)];
        return { type: "skill", id: card.id, name: card.name, tier: "B" };
    }
    // 5. ZONK / KOIN (Sisanya ~50%)
    else {
        const coinDrops = [100, 200, 500];
        const val = coinDrops[Math.floor(Math.random() * coinDrops.length)];
        return { type: "coins", amount: val, name: `${val} Koin`, tier: "C" };
    }
}

function renderSpinResult(item, container) {
    const div = document.createElement("div");
    div.className = "skill-card";
    div.style.width = "80px";
    div.style.height = "100px";
    div.style.fontSize = "0.7rem";
    
    // Warna Border Sesuai Tier
    let borderColor = "#ccc";
    if (item.tier === "L") borderColor = "red";
    if (item.tier === "S") borderColor = "gold";
    if (item.tier === "A") borderColor = "purple";
    if (item.tier === "B") borderColor = "blue";
    
    div.style.border = `2px solid ${borderColor}`;
    div.style.background = "rgba(0,0,0,0.5)";

    if (item.tier === "L" || item.tier === "S") {
        div.style.boxShadow = `0 0 10px ${borderColor}`;
        playSound("jackpot_win");
    }

    div.innerHTML = `
        <div style="font-weight:bold; margin-top:20px;">${item.tier}</div>
        <div>${item.name}</div>
    `;
    container.appendChild(div);
}

function closeSpinModal() {
    document.getElementById("spin-gacha-modal").classList.remove("show");
    document.getElementById("coin-display").style.display = "none";
}

/* =========================================================
   REDEEM CODE SYSTEM
========================================================= */

// 1. Data Kode & Hadiahnya
const REDEEM_DATA = {
    "YUJI": "black_flash",       // Code: YUJI -> Skill: Black Flash
    "THANOS": "iam_inevitable",  // Code: THANOS -> Skill: I Am Inevitable
    "URAUME": "ice_formation",   // Code: URAUME -> Skill: Ice Formation
    "STIPEN": "time_stone"       // Code: STIPEN -> Skill: Time Stone
};

// 2. Load History Kode yang sudah dipakai
let redeemedCodes = JSON.parse(localStorage.getItem("redeemed_history")) || [];

// Fungsi Buka Modal
function openRedeemModal() {
    const modal = document.getElementById("redeem-modal");
    const input = document.getElementById("redeem-input");
    input.value = ""; // Reset input
    modal.classList.add("show");
    setTimeout(() => input.focus(), 100); // Auto focus
}

// Fungsi Submit Kode
function submitRedeemCode() {
    const input = document.getElementById("redeem-input");
    const code = input.value.trim().toUpperCase(); // Paksa Kapital

    if (!code) {
        showPopup("⚠️ EITS...", "Kodenya jangan kosong dong!");
        return;
    }

    // A. Cek Apakah Kode Valid?
    if (!REDEEM_DATA[code]) {
        playSound("quizFalse");
        showPopup("❌ INVALID", "Kode tidak ditemukan atau salah ketik!");
        return;
    }

    // B. Cek Apakah Sudah Pernah Dipakai?
    if (redeemedCodes.includes(code)) {
        playSound("quizFalse");
        showPopup("🚫 GAGAL", "Kamu sudah pernah menggunakan kode ini!\n(Maksimal 1x per akun)");
        return;
    }

    // C. Proses Hadiah
    const skillId = REDEEM_DATA[code];
    const skillData = SKILL_CARDS.find(s => s.id === skillId);

    if (!skillData) {
        showPopup("ERROR", "Data skill tidak ditemukan di database.");
        return;
    }

    // Tutup modal redeem dulu
    document.getElementById("redeem-modal").classList.remove("show");

    // Simpan history pemakaian
    redeemedCodes.push(code);
    localStorage.setItem("redeemed_history", JSON.stringify(redeemedCodes));

    // D. Logika Hadiah (Skill vs Koin)
    if (ownedSkills.includes(skillId)) {
        // --- JIKA SUDAH PUNYA SKILL -> KONVERSI JADI KOIN ---
        addCoins(skillData.price);
        playSound("jackpot_win");
        showPopup(
            "💰 KOMPENSASI", 
            `Kamu sudah punya skill: ${skillData.name}\n\nKode ditukar menjadi uang tunai:\n+${skillData.price.toLocaleString()} Koin!`
        );
    } else {
        // --- JIKA BELUM PUNYA -> KASIH SKILL ---
        unlockSkill(skillId);
        playSound("jackpot_win"); // Suara menang
        showPopup(
            "🎉 REDEEM SUKSES!", 
            `Selamat! Kamu mendapatkan skill langka:\n\n✨ ${skillData.name} ✨\n(${skillData.tier === 'L' ? 'LEGENDARY' : 'EPIC'})`
        );
    }
}

// Event Listener agar bisa tekan Enter di input
document.getElementById("redeem-input").addEventListener("keypress", function(event) {
    if (event.key === "Enter") {
        submitRedeemCode();
    }
});