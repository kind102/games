/**
 * Tetris Core Logic
 */

(function () {
    // Tetromino Shapes
    const I = [
        [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
        [[0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0]],
        [[0, 0, 0, 0], [0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0]],
        [[0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0]]
    ];
    const J = [
        [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
        [[0, 1, 1], [0, 1, 0], [0, 1, 0]],
        [[0, 0, 0], [1, 1, 1], [0, 0, 1]],
        [[0, 1, 0], [0, 1, 0], [1, 1, 0]]
    ];
    const L = [
        [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
        [[0, 1, 0], [0, 1, 0], [0, 1, 1]],
        [[0, 0, 0], [1, 1, 1], [1, 0, 0]],
        [[1, 1, 0], [0, 1, 0], [0, 1, 0]]
    ];
    const O = [
        [[0, 0, 0, 0], [0, 1, 1, 0], [0, 1, 1, 0], [0, 0, 0, 0]]
    ];
    const S = [
        [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
        [[0, 1, 0], [0, 1, 1], [0, 0, 1]],
        [[0, 0, 0], [0, 1, 1], [1, 1, 0]],
        [[1, 0, 0], [1, 1, 0], [0, 1, 0]]
    ];
    const T = [
        [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
        [[0, 1, 0], [0, 1, 1], [0, 1, 0]],
        [[0, 0, 0], [1, 1, 1], [0, 1, 0]],
        [[0, 1, 0], [1, 1, 0], [0, 1, 0]]
    ];
    const Z = [
        [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
        [[0, 0, 1], [0, 1, 1], [0, 1, 0]],
        [[0, 0, 0], [1, 1, 0], [0, 1, 1]],
        [[0, 1, 0], [1, 1, 0], [1, 0, 0]]
    ];

    const PIECES = [
        [Z, "#f43f5e"],
        [S, "#10b981"],
        [T, "#a855f7"],
        [O, "#fbbf24"],
        [L, "#f97316"],
        [I, "#22d3ee"],
        [J, "#3b82f6"]
    ];

    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');
    const scoreElement = document.getElementById('score');
    const levelElement = document.getElementById('level');

    const ROW = 20;
    const COL = 10;
    const SQ = 30;
    const VACANT = "rgba(0, 0, 0, 0.1)";

    let board = [];
    let score = 0;
    let p = null;
    let gameOver = false;
    let gameRunning = false;
    let isPaused = false;
    let dropStart;

    // Web Audio API for synthetic sounds
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    function playSound(type) {
        if (audioCtx.state === 'suspended') audioCtx.resume();

        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        const now = audioCtx.currentTime;

        if (type === 'clear') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(880, now);
            osc.frequency.exponentialRampToValueAtTime(1760, now + 0.1);
            gain.gain.setValueAtTime(0.3, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
            osc.start(now);
            osc.stop(now + 0.3);
        } else if (type === 'lock') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(150, now);
            osc.frequency.exponentialRampToValueAtTime(70, now + 0.1);
            gain.gain.setValueAtTime(0.3, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
            osc.start(now);
            osc.stop(now + 0.1);
        } else if (type === 'gameover') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.exponentialRampToValueAtTime(110, now + 0.5);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.linearRampToValueAtTime(0, now + 0.5);
            osc.start(now);
            osc.stop(now + 0.5);
        }
    }

    function drawSquare(x, y, color) {
        ctx.fillStyle = color;
        ctx.fillRect(x * SQ, y * SQ, SQ, SQ);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
        ctx.strokeRect(x * SQ, y * SQ, SQ, SQ);
    }

    function clearCanvas() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    function drawBoard() {
        for (let r = 0; r < ROW; r++) {
            for (let c = 0; c < COL; c++) {
                drawSquare(c, r, board[r][c]);
            }
        }
    }

    function render() {
        clearCanvas();
        drawBoard();
        if (p) p.draw();
    }

    function randomPiece() {
        let r = Math.floor(Math.random() * PIECES.length);
        return new Piece(PIECES[r][0], PIECES[r][1]);
    }

    function Piece(tetromino, color) {
        this.tetromino = tetromino;
        this.color = color;
        this.tetrominoN = 0;
        this.activeTetromino = this.tetromino[this.tetrominoN];
        this.x = 3;
        this.y = 0;
    }

    Piece.prototype.fill = function (color) {
        for (let r = 0; r < this.activeTetromino.length; r++) {
            for (let c = 0; c < this.activeTetromino.length; c++) {
                if (this.activeTetromino[r][c]) {
                    drawSquare(this.x + c, this.y + r, color);
                }
            }
        }
    }

    Piece.prototype.draw = function () { this.fill(this.color); }

    Piece.prototype.moveDown = function () {
        if (!this.collision(0, 1, this.activeTetromino)) {
            this.y++;
        } else {
            this.lock();
            if (gameOver) return;
            p = randomPiece();
            if (p.collision(0, 0, p.activeTetromino)) {
                triggerGameOver();
                return;
            }
            const currentLevel = Math.floor(score / 100) + 1;
            const dropInterval = Math.max(100, 1000 - (currentLevel - 1) * 100);
            dropStart = Date.now() - (dropInterval / 2);
        }
        render();
    }

    Piece.prototype.moveRight = function () {
        if (!this.collision(1, 0, this.activeTetromino)) {
            this.x++;
        }
        render();
    }

    Piece.prototype.moveLeft = function () {
        if (!this.collision(-1, 0, this.activeTetromino)) {
            this.x--;
        }
        render();
    }

    Piece.prototype.rotate = function () {
        let nextPattern = this.tetromino[(this.tetrominoN + 1) % this.tetromino.length];
        let kick = 0;
        if (this.collision(0, 0, nextPattern)) {
            kick = (this.x > COL / 2) ? -1 : 1;
        }
        if (!this.collision(kick, 0, nextPattern)) {
            this.x += kick;
            this.tetrominoN = (this.tetrominoN + 1) % this.tetromino.length;
            this.activeTetromino = this.tetromino[this.tetrominoN];
        }
        render();
    }

    Piece.prototype.lock = function () {
        for (let r = 0; r < this.activeTetromino.length; r++) {
            for (let c = 0; c < this.activeTetromino.length; c++) {
                if (!this.activeTetromino[r][c]) continue;
                if (this.y + r >= 0) {
                    board[this.y + r][this.x + c] = this.color;
                }
            }
        }
        let linesCleared = 0;
        for (let r = 0; r < ROW; r++) {
            let isRowFull = board[r].every(sq => sq !== VACANT);
            if (isRowFull) {
                for (let y = r; y > 1; y--) board[y] = [...board[y - 1]];
                board[0] = Array(COL).fill(VACANT);
                score += 10;
                linesCleared++;
            }
        }

        if (linesCleared > 0) {
            playSound('clear');
        } else {
            playSound('lock');
        }

        let currentLevel = Math.floor(score / 100) + 1;
        levelElement.innerHTML = currentLevel;

        drawBoard();
        scoreElement.innerHTML = score;
    }

    Piece.prototype.collision = function (x, y, piece) {
        for (let r = 0; r < piece.length; r++) {
            for (let c = 0; c < piece.length; c++) {
                if (!piece[r][c]) continue;
                let nX = this.x + c + x, nY = this.y + r + y;
                if (nX < 0 || nX >= COL || nY >= ROW) return true;
                if (nY < 0) continue;
                if (board[nY][nX] !== VACANT) return true;
            }
        }
        return false;
    }

    function handleKeyDown(e) {
        if (!gameRunning || gameOver || isPaused) return;
        if (e.keyCode == 37) p.moveLeft();
        else if (e.keyCode == 38) p.rotate();
        else if (e.keyCode == 39) p.moveRight();
        else if (e.keyCode == 40) p.moveDown();
        else if (e.keyCode == 80) togglePause();
        else if (e.keyCode == 32) { while (!p.collision(0, 1, p.activeTetromino)) p.moveDown(); p.moveDown(); }
    }

    function drop() {
        if (isPaused || !gameRunning || gameOver) return;
        let now = Date.now();
        let currentLevel = Math.floor(score / 100) + 1;
        let dropInterval = Math.max(100, 1000 - (currentLevel - 1) * 100);

        if (now - dropStart > dropInterval) {
            p.moveDown();
            dropStart = now;
        }
        requestAnimationFrame(drop);
    }

    function togglePause() {
        isPaused = !isPaused;
        const overlay = document.getElementById('game-overlay');
        overlay.classList.toggle('hidden', !isPaused);
        document.getElementById('overlay-title').innerText = "Paused";
        if (!isPaused) { dropStart = Date.now(); drop(); }
    }

    function triggerGameOver() {
        gameOver = true;
        playSound('gameover');
        if (window.ScoreManager && score > 0) window.ScoreManager.saveScore('tetris', score);
        const overlay = document.getElementById('game-overlay');
        overlay.classList.remove('hidden');
        document.getElementById('overlay-title').innerText = "Game Over";
    }

    window.startTetris = function () {
        canvas.width = COL * SQ;
        canvas.height = ROW * SQ;
        score = 0; scoreElement.innerHTML = score;
        levelElement.innerHTML = 1;
        board = Array.from({ length: ROW }, () => Array(COL).fill(VACANT));
        p = randomPiece();
        gameOver = false; gameRunning = true; isPaused = false;
        document.getElementById('game-overlay').classList.add('hidden');
        document.addEventListener("keydown", handleKeyDown);
        drawBoard();

        if (p.collision(0, 0, p.activeTetromino)) {
            triggerGameOver();
            return;
        }
        dropStart = Date.now();
        drop();
    }

    window.stopTetris = function () {
        gameRunning = false;
        document.removeEventListener("keydown", handleKeyDown);
    }

    window.togglePauseTetris = togglePause;
})();
