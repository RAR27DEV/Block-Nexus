/* =========================================================
   SCREEN TRANSITION
========================================================= */
function animateScreenEnter(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add("active");
}

/* =========================================================
   BOARD
========================================================= */
function animateBoard() {
    const board = document.getElementById("board");
    if (!board) return;
    board.classList.remove("board-pop");
    void board.offsetWidth;
    board.classList.add("board-pop");
}

/* =========================================================
   BLOCK
========================================================= */
function animateBlockSpawn(block) {
    block.classList.add("block-pop");
}

function animateBlockPlace(cell) {
    cell.classList.add("place-pop");
    setTimeout(() => cell.classList.remove("place-pop"), 150);
}

/* =========================================================
   CLEAR LINE
========================================================= */
function animateClear(cells) {
    cells.forEach(c => {
        c.classList.add("clear-flash");
        setTimeout(() => c.classList.remove("clear-flash"), 400);
    });
}

/* =========================================================
   SCORE
========================================================= */
function animateScore() {
    const s = document.getElementById("score");
    if (!s) return;
    s.classList.remove("score-pop");
    void s.offsetWidth;
    s.classList.add("score-pop");
}

/* =========================================================
   QUIZ
========================================================= */
function animateQuiz() {
    const modal = document.getElementById("quiz-modal");
    if (!modal) return;
    modal.classList.add("quiz-pop");
}

/* =========================================================
   BOMB COUNTDOWN (WAJIB ADA)
========================================================= */
function startBombCountdown() {
    const el = document.getElementById("bomb-countdown");
    if (!el) return;

    el.classList.remove("hidden");
    let count = 3;
    el.textContent = count;

    // Reset animasi agar bisa diputar ulang
    el.style.animation = 'none';
    void el.offsetWidth; // Trigger reflow
    el.style.animation = 'pop 0.5s ease';

    const interval = setInterval(() => {
        count--;
        if (count > 0) {
            el.textContent = count;
            el.style.animation = 'none';
            void el.offsetWidth;
            el.style.animation = 'pop 0.5s ease';
        } else {
            clearInterval(interval);
            el.classList.add("hidden");
        }
    }, 800);
}