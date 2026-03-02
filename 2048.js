/**
 * 2048 Game Core Logic
 */

(function () {
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');
    const scoreElement = document.getElementById('score');
    const levelElement = document.getElementById('level');

    const SIZE = 4;
    const GRID_SIZE = 400;
    const CELL_SIZE = 90;
    const GAP = 10;

    let grid = [];
    let score = 0;
    let gameOver = false;
    let gameRunning = false;
    let isPaused = false;

    // Colors for different tile values
    const TILE_COLORS = {
        2: "#eee4da",
        4: "#ede0c8",
        8: "#f2b179",
        16: "#f59563",
        32: "#f67c5f",
        64: "#f65e3b",
        128: "#edcf72",
        256: "#edcc61",
        512: "#edc850",
        1024: "#edc53f",
        2048: "#edc22e"
    };

    const TEXT_COLORS = {
        2: "#776e65",
        4: "#776e65",
        "default": "#f9f6f2"
    };

    // Audio Context for sound effects
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    function playSound(type) {
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        const now = audioCtx.currentTime;

        if (type === 'merge') {
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.exponentialRampToValueAtTime(660, now + 0.05);
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
            osc.start(now);
            osc.stop(now + 0.1);
        } else if (type === 'move') {
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.linearRampToValueAtTime(110, now + 0.05);
            gain.gain.setValueAtTime(0.05, now);
            gain.gain.linearRampToValueAtTime(0, now + 0.05);
            osc.start(now);
            osc.stop(now + 0.05);
        }
    }

    function initGrid() {
        grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
        addRandomTile();
        addRandomTile();
    }

    function addRandomTile() {
        const emptyCells = [];
        for (let r = 0; r < SIZE; r++) {
            for (let c = 0; c < SIZE; c++) {
                if (grid[r][c] === 0) emptyCells.push({ r, c });
            }
        }
        if (emptyCells.length > 0) {
            const { r, c } = emptyCells[Math.floor(Math.random() * emptyCells.length)];
            grid[r][c] = Math.random() < 0.9 ? 2 : 4;
        }
    }

    function drawTile(r, c, value) {
        const x = c * (CELL_SIZE + GAP) + GAP;
        const y = r * (CELL_SIZE + GAP) + GAP;

        // Background cell
        ctx.fillStyle = value === 0 ? "rgba(255, 255, 255, 0.05)" : (TILE_COLORS[value] || "#3c3a32");
        ctx.beginPath();
        ctx.roundRect(x, y, CELL_SIZE, CELL_SIZE, 8);
        ctx.fill();

        if (value !== 0) {
            // Text
            ctx.fillStyle = TEXT_COLORS[value] || TEXT_COLORS["default"];
            ctx.font = `bold ${value > 100 ? 30 : 40}px Outfit`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(value, x + CELL_SIZE / 2, y + CELL_SIZE / 2);

            // Subtle Glow for high values
            if (value >= 128) {
                ctx.shadowBlur = 15;
                ctx.shadowColor = TILE_COLORS[value];
                ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
                ctx.lineWidth = 2;
                ctx.strokeRect(x, y, CELL_SIZE, CELL_SIZE);
                ctx.shadowBlur = 0;
            }
        }
    }

    function render() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let r = 0; r < SIZE; r++) {
            for (let c = 0; c < SIZE; c++) {
                drawTile(r, c, grid[r][c]);
            }
        }
    }

    function slide(row) {
        const arr = row.filter(val => val !== 0);
        let merged = false;
        for (let i = 0; i < arr.length - 1; i++) {
            if (arr[i] === arr[i + 1]) {
                arr[i] *= 2;
                score += arr[i];
                arr[i + 1] = 0;
                merged = true;
                playSound('merge');
            }
        }
        const result = arr.filter(val => val !== 0);
        while (result.length < SIZE) result.push(0);
        return { result, merged };
    }

    function move(direction) {
        if (gameOver || isPaused || !gameRunning) return;
        const oldGrid = JSON.stringify(grid);
        let anyMerged = false;

        if (direction === 'LEFT' || direction === 'RIGHT') {
            for (let r = 0; r < SIZE; r++) {
                let row = grid[r];
                if (direction === 'RIGHT') row.reverse();
                const { result, merged } = slide(row);
                if (direction === 'RIGHT') result.reverse();
                grid[r] = result;
                if (merged) anyMerged = true;
            }
        } else {
            for (let c = 0; c < SIZE; c++) {
                let row = grid.map(r => r[c]);
                if (direction === 'DOWN') row.reverse();
                const { result, merged } = slide(row);
                if (direction === 'DOWN') result.reverse();
                for (let r = 0; r < SIZE; r++) grid[r][c] = result[r];
                if (merged) anyMerged = true;
            }
        }

        if (JSON.stringify(grid) !== oldGrid) {
            if (!anyMerged) playSound('move');
            addRandomTile();
            scoreElement.innerHTML = score;
            const targetScore = Math.floor(score / 500) + 1;
            levelElement.innerHTML = targetScore;
            render();
            checkGameOver();
        }
    }

    function checkGameOver() {
        // Check for empty cells
        for (let r = 0; r < SIZE; r++) {
            for (let c = 0; c < SIZE; c++) {
                if (grid[r][c] === 0) return;
            }
        }
        // Check for possible merges
        for (let r = 0; r < SIZE; r++) {
            for (let c = 0; c < SIZE; c++) {
                if (c < SIZE - 1 && grid[r][c] === grid[r][c + 1]) return;
                if (r < SIZE - 1 && grid[r][c] === grid[r + 1][c]) return;
            }
        }
        // If no empty cells and no merges possible...
        gameOver = true;
        if (window.ScoreManager && score > 0) window.ScoreManager.saveScore('2048', score);
        const overlay = document.getElementById('game-overlay');
        overlay.classList.remove('hidden');
        document.getElementById('overlay-title').innerText = "Game Over";
    }

    function handleKeyDown(e) {
        if (e.keyCode === 37) move('LEFT');
        else if (e.keyCode === 38) move('UP');
        else if (e.keyCode === 39) move('RIGHT');
        else if (e.keyCode === 40) move('DOWN');
        else if (e.keyCode === 80) togglePause();
    }

    function togglePause() {
        isPaused = !isPaused;
        const overlay = document.getElementById('game-overlay');
        overlay.classList.toggle('hidden', !isPaused);
        document.getElementById('overlay-title').innerText = "Paused";
    }

    window.start2048 = function () {
        canvas.width = GRID_SIZE;
        canvas.height = GRID_SIZE;
        score = 0; scoreElement.innerHTML = score;
        levelElement.innerHTML = 1;
        gameOver = false; gameRunning = true; isPaused = false;
        document.getElementById('game-overlay').classList.add('hidden');
        initGrid();
        render();
        document.addEventListener('keydown', handleKeyDown);
    };

    window.stop2048 = function () {
        gameRunning = false;
        document.removeEventListener('keydown', handleKeyDown);
    };

    window.togglePause2048 = togglePause;
})();
