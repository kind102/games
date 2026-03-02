/**
 * Block Puzzle Game - Blocky Blast Style (Mouse Drag & Drop)
 * 8x8 grid, 3 candidate blocks, no rotation, combo scoring
 */

(function () {
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');
    const scoreElement = document.getElementById('score');
    const levelElement = document.getElementById('level');

    const GRID = 8;
    const CELL = 44;
    const GAP = 4;
    const BOARD_PAD = 8;
    const BOARD_SIZE = GRID * (CELL + GAP) + GAP + BOARD_PAD * 2;
    const PANEL_H = 130;
    const CANVAS_W = BOARD_SIZE;
    const CANVAS_H = BOARD_SIZE + PANEL_H + 20;

    let board = [];
    let score = 0;
    let combo = 0;
    let gameOver = false;
    let gameRunning = false;
    let isPaused = false;

    let candidates = [];

    // Drag state
    let dragging = false;
    let dragIdx = -1;         // Which candidate is being dragged
    let dragMouseX = 0;       // Mouse position on canvas
    let dragMouseY = 0;
    let dragOffsetX = 0;      // Offset from block origin to mouse grab point
    let dragOffsetY = 0;
    let hoverGridX = -1;      // Grid cell the block would snap to
    let hoverGridY = -1;

    // Vibrant color palette
    const COLORS = [
        "#f43f5e", "#6366f1", "#22d3ee", "#10b981", "#f97316",
        "#a855f7", "#fbbf24", "#ec4899", "#3b82f6",
    ];

    // Block shapes
    const SHAPES = [
        [[1]],
        [[1, 1]], [[1], [1]],
        [[1, 1, 1]], [[1], [1], [1]],
        [[1, 1], [1, 0]], [[1, 1], [0, 1]], [[1, 0], [1, 1]], [[0, 1], [1, 1]],
        [[1, 1, 1, 1]], [[1], [1], [1], [1]],
        [[1, 1], [1, 1]],
        [[1, 1, 1], [0, 1, 0]], [[0, 1, 0], [1, 1, 1]],
        [[1, 0], [1, 1], [1, 0]], [[0, 1], [1, 1], [0, 1]],
        [[1, 1, 0], [0, 1, 1]], [[0, 1, 1], [1, 1, 0]],
        [[1, 1, 1, 1, 1]], [[1], [1], [1], [1], [1]],
        [[0, 1, 0], [1, 1, 1], [0, 1, 0]],
        [[1, 1, 1], [1, 0, 0], [1, 0, 0]], [[1, 1, 1], [0, 0, 1], [0, 0, 1]],
        [[1, 0, 0], [1, 0, 0], [1, 1, 1]], [[0, 0, 1], [0, 0, 1], [1, 1, 1]],
        [[1, 1, 1], [1, 1, 1], [1, 1, 1]],
    ];

    // Audio
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    function playSound(type) {
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        const now = audioCtx.currentTime;

        if (type === 'place') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(400, now);
            osc.frequency.exponentialRampToValueAtTime(600, now + 0.06);
            gain.gain.setValueAtTime(0.12, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
            osc.start(now); osc.stop(now + 0.08);
        } else if (type === 'clear') {
            const baseFreq = 500 + combo * 100;
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(baseFreq, now);
            osc.frequency.exponentialRampToValueAtTime(baseFreq * 2, now + 0.15);
            gain.gain.setValueAtTime(0.25, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
            osc.start(now); osc.stop(now + 0.3);
        } else if (type === 'gameover') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(200, now);
            osc.frequency.exponentialRampToValueAtTime(60, now + 0.6);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.linearRampToValueAtTime(0, now + 0.6);
            osc.start(now); osc.stop(now + 0.6);
        }
    }

    function initBoard() {
        board = Array.from({ length: GRID }, () => Array(GRID).fill(null));
    }

    function randomCandidate() {
        const shapeIdx = Math.floor(Math.random() * SHAPES.length);
        const colorIdx = Math.floor(Math.random() * COLORS.length);
        return { shape: SHAPES[shapeIdx].map(r => [...r]), color: COLORS[colorIdx], used: false };
    }

    function newCandidates() {
        candidates = [randomCandidate(), randomCandidate(), randomCandidate()];
    }

    function canPlace(shape, gx, gy) {
        for (let r = 0; r < shape.length; r++) {
            for (let c = 0; c < shape[r].length; c++) {
                if (shape[r][c]) {
                    const nx = gx + c, ny = gy + r;
                    if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID) return false;
                    if (board[ny][nx] !== null) return false;
                }
            }
        }
        return true;
    }

    function placeBlockAtGrid(cand, gx, gy) {
        if (!canPlace(cand.shape, gx, gy)) return false;
        for (let r = 0; r < cand.shape.length; r++) {
            for (let c = 0; c < cand.shape[r].length; c++) {
                if (cand.shape[r][c]) {
                    board[gy + r][gx + c] = cand.color;
                }
            }
        }
        const blockCells = cand.shape.flat().filter(v => v).length;
        score += blockCells;
        cand.used = true;
        playSound('place');
        clearLines();
        scoreElement.innerHTML = score;
        levelElement.innerHTML = Math.floor(score / 100) + 1;

        // Deal new set if all used
        if (candidates.every(c => c.used)) newCandidates();

        // Check game over
        if (!anyPlaceable()) triggerGameOver();

        return true;
    }

    function clearLines() {
        let rowsToClear = [];
        let colsToClear = [];
        for (let r = 0; r < GRID; r++) {
            if (board[r].every(cell => cell !== null)) rowsToClear.push(r);
        }
        for (let c = 0; c < GRID; c++) {
            if (board.every(row => row[c] !== null)) colsToClear.push(c);
        }
        const linesCleared = rowsToClear.length + colsToClear.length;
        if (linesCleared > 0) {
            combo++;
            score += linesCleared * 10 + (combo > 1 ? combo * 5 : 0);
            playSound('clear');
        } else {
            combo = 0;
        }
        for (const r of rowsToClear) board[r] = Array(GRID).fill(null);
        for (const c of colsToClear) {
            for (let r = 0; r < GRID; r++) board[r][c] = null;
        }
    }

    function anyPlaceable() {
        for (const cand of candidates) {
            if (cand.used) continue;
            for (let gy = 0; gy < GRID; gy++) {
                for (let gx = 0; gx < GRID; gx++) {
                    if (canPlace(cand.shape, gx, gy)) return true;
                }
            }
        }
        return false;
    }

    // ─── Coordinate helpers ──────────────────────────────────────

    function cellPos(col, row) {
        return {
            x: BOARD_PAD + col * (CELL + GAP) + GAP,
            y: BOARD_PAD + row * (CELL + GAP) + GAP
        };
    }

    function gridFromPixel(px, py) {
        const col = Math.floor((px - BOARD_PAD - GAP) / (CELL + GAP));
        const row = Math.floor((py - BOARD_PAD - GAP) / (CELL + GAP));
        return { col: Math.max(0, Math.min(GRID - 1, col)), row: Math.max(0, Math.min(GRID - 1, row)) };
    }

    // Candidate slot layout
    const MINI_CELL = 16;
    const MINI_GAP = 3;

    function getCandidateSlotRect(i) {
        const panelY = BOARD_SIZE + 12;
        const slotW = CANVAS_W / 3;
        return { x: i * slotW, y: panelY, w: slotW, h: PANEL_H };
    }

    function getCandidateShapeOrigin(i) {
        const cand = candidates[i];
        if (!cand) return { x: 0, y: 0 };
        const slot = getCandidateSlotRect(i);
        const shapeW = cand.shape[0].length * (MINI_CELL + MINI_GAP);
        const shapeH = cand.shape.length * (MINI_CELL + MINI_GAP);
        return {
            x: slot.x + (slot.w - shapeW) / 2,
            y: slot.y + (slot.h - shapeH) / 2 - 6
        };
    }

    // ─── Mouse / Touch → Canvas coords ───────────────────────────

    function getCanvasPos(e) {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        return {
            x: (clientX - rect.left) * scaleX,
            y: (clientY - rect.top) * scaleY
        };
    }

    // ─── Event Handlers ──────────────────────────────────────────

    function onPointerDown(e) {
        if (!gameRunning || gameOver || isPaused) return;
        e.preventDefault();
        const pos = getCanvasPos(e);

        // Check if clicking on a candidate
        for (let i = 0; i < 3; i++) {
            const cand = candidates[i];
            if (!cand || cand.used) continue;
            const slot = getCandidateSlotRect(i);
            if (pos.x >= slot.x && pos.x <= slot.x + slot.w &&
                pos.y >= slot.y && pos.y <= slot.y + slot.h) {
                dragging = true;
                dragIdx = i;
                dragMouseX = pos.x;
                dragMouseY = pos.y;
                // Offset so block follows smoothly from grab point
                const origin = getCandidateShapeOrigin(i);
                dragOffsetX = pos.x - origin.x;
                dragOffsetY = pos.y - origin.y;
                render();
                return;
            }
        }
    }

    function onPointerMove(e) {
        if (!dragging) return;
        e.preventDefault();
        const pos = getCanvasPos(e);
        dragMouseX = pos.x;
        dragMouseY = pos.y;

        // Calculate where the block top-left would be in board coords
        const cand = candidates[dragIdx];
        const blockPxX = dragMouseX - dragOffsetX;
        const blockPxY = dragMouseY - dragOffsetY;

        // Snap to nearest grid cell (use center of first filled cell)
        const g = gridFromPixel(blockPxX + CELL / 2, blockPxY + CELL / 2);
        hoverGridX = g.col;
        hoverGridY = g.row;

        render();
    }

    function onPointerUp(e) {
        if (!dragging) return;
        e.preventDefault();
        const cand = candidates[dragIdx];

        if (hoverGridX >= 0 && hoverGridY >= 0 && canPlace(cand.shape, hoverGridX, hoverGridY)) {
            placeBlockAtGrid(cand, hoverGridX, hoverGridY);
        }

        dragging = false;
        dragIdx = -1;
        hoverGridX = -1;
        hoverGridY = -1;
        render();
    }

    function onPointerCancel(e) {
        dragging = false;
        dragIdx = -1;
        hoverGridX = -1;
        hoverGridY = -1;
        render();
    }

    function handleKeyDown(e) {
        if (!gameRunning || gameOver) return;
        if (e.keyCode === 80) { togglePause(); render(); }
    }

    // ─── Drawing ─────────────────────────────────────────────────

    function render() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Board background
        ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
        ctx.beginPath();
        ctx.roundRect(0, 0, BOARD_SIZE, BOARD_SIZE, 16);
        ctx.fill();

        // Draw cells
        for (let r = 0; r < GRID; r++) {
            for (let c = 0; c < GRID; c++) {
                const { x, y } = cellPos(c, r);
                if (board[r][c]) {
                    ctx.fillStyle = board[r][c];
                    ctx.beginPath();
                    ctx.roundRect(x, y, CELL, CELL, 6);
                    ctx.fill();
                    // Shine
                    ctx.fillStyle = "rgba(255, 255, 255, 0.15)";
                    ctx.beginPath();
                    ctx.roundRect(x + 2, y + 2, CELL - 4, CELL / 3, 4);
                    ctx.fill();
                } else {
                    ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
                    ctx.beginPath();
                    ctx.roundRect(x, y, CELL, CELL, 6);
                    ctx.fill();
                }
            }
        }

        // Draw ghost preview on grid while dragging
        if (dragging && hoverGridX >= 0 && hoverGridY >= 0) {
            const cand = candidates[dragIdx];
            const valid = canPlace(cand.shape, hoverGridX, hoverGridY);
            for (let r = 0; r < cand.shape.length; r++) {
                for (let c = 0; c < cand.shape[r].length; c++) {
                    if (cand.shape[r][c]) {
                        const gx = hoverGridX + c, gy = hoverGridY + r;
                        if (gx >= 0 && gx < GRID && gy >= 0 && gy < GRID) {
                            const { x, y } = cellPos(gx, gy);
                            ctx.globalAlpha = valid ? 0.4 : 0.2;
                            ctx.fillStyle = valid ? cand.color : "#ff4444";
                            ctx.beginPath();
                            ctx.roundRect(x, y, CELL, CELL, 6);
                            ctx.fill();
                            ctx.strokeStyle = valid ? "rgba(255,255,255,0.5)" : "rgba(255,80,80,0.5)";
                            ctx.lineWidth = 2;
                            ctx.stroke();
                            ctx.globalAlpha = 1.0;
                        }
                    }
                }
            }
        }

        // ─── Candidate Panel ──────────────────────────────
        const panelY = BOARD_SIZE + 12;
        ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
        ctx.beginPath();
        ctx.roundRect(0, panelY, CANVAS_W, PANEL_H, 12);
        ctx.fill();

        for (let i = 0; i < 3; i++) {
            const cand = candidates[i];
            if (!cand) continue;

            const slot = getCandidateSlotRect(i);

            if (cand.used) {
                ctx.fillStyle = "rgba(255, 255, 255, 0.02)";
                ctx.beginPath();
                ctx.roundRect(slot.x + 6, slot.y + 6, slot.w - 12, slot.h - 12, 10);
                ctx.fill();
                ctx.fillStyle = "rgba(255, 255, 255, 0.15)";
                ctx.font = "bold 24px Outfit";
                ctx.textAlign = "center"; ctx.textBaseline = "middle";
                ctx.fillText("✓", slot.x + slot.w / 2, slot.y + slot.h / 2);
                continue;
            }

            // Skip drawing in panel if being dragged
            if (dragging && dragIdx === i) {
                // Draw the block following the mouse instead
                const ox = dragMouseX - dragOffsetX;
                const oy = dragMouseY - dragOffsetY;
                ctx.globalAlpha = 0.85;
                for (let r = 0; r < cand.shape.length; r++) {
                    for (let c = 0; c < cand.shape[r].length; c++) {
                        if (cand.shape[r][c]) {
                            const bx = ox + c * (CELL + GAP);
                            const by = oy + r * (CELL + GAP);
                            ctx.fillStyle = cand.color;
                            ctx.beginPath();
                            ctx.roundRect(bx, by, CELL, CELL, 6);
                            ctx.fill();
                            ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
                            ctx.beginPath();
                            ctx.roundRect(bx + 2, by + 2, CELL - 4, CELL / 3, 4);
                            ctx.fill();
                        }
                    }
                }
                ctx.globalAlpha = 1.0;
                continue;
            }

            // Draw mini shape in panel
            const origin = getCandidateShapeOrigin(i);
            for (let r = 0; r < cand.shape.length; r++) {
                for (let c = 0; c < cand.shape[r].length; c++) {
                    if (cand.shape[r][c]) {
                        const bx = origin.x + c * (MINI_CELL + MINI_GAP);
                        const by = origin.y + r * (MINI_CELL + MINI_GAP);
                        ctx.fillStyle = cand.color;
                        ctx.beginPath();
                        ctx.roundRect(bx, by, MINI_CELL, MINI_CELL, 3);
                        ctx.fill();
                        ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
                        ctx.beginPath();
                        ctx.roundRect(bx + 1, by + 1, MINI_CELL - 2, MINI_CELL / 3, 2);
                        ctx.fill();
                    }
                }
            }
        }

        // Combo display
        if (combo > 1 && !gameOver) {
            ctx.fillStyle = "#fbbf24";
            ctx.font = "bold 16px Outfit";
            ctx.textAlign = "center";
            ctx.fillText("COMBO x" + combo + "!", CANVAS_W / 2, BOARD_SIZE + 8);
        }
    }

    function triggerGameOver() {
        gameOver = true;
        playSound('gameover');
        if (window.ScoreManager && score > 0) window.ScoreManager.saveScore('blockpuzzle', score);
        const overlay = document.getElementById('game-overlay');
        overlay.classList.remove('hidden');
        document.getElementById('overlay-title').innerText = "Game Over";
    }

    function togglePause() {
        isPaused = !isPaused;
        const overlay = document.getElementById('game-overlay');
        overlay.classList.toggle('hidden', !isPaused);
        document.getElementById('overlay-title').innerText = "Paused";
        if (!isPaused) render();
    }

    // ─── Lifecycle ───────────────────────────────────────────────

    function attachEvents() {
        canvas.addEventListener('mousedown', onPointerDown);
        canvas.addEventListener('mousemove', onPointerMove);
        canvas.addEventListener('mouseup', onPointerUp);
        canvas.addEventListener('mouseleave', onPointerCancel);
        canvas.addEventListener('touchstart', onPointerDown, { passive: false });
        canvas.addEventListener('touchmove', onPointerMove, { passive: false });
        canvas.addEventListener('touchend', onPointerUp, { passive: false });
        canvas.addEventListener('touchcancel', onPointerCancel);
        document.addEventListener('keydown', handleKeyDown);
    }

    function detachEvents() {
        canvas.removeEventListener('mousedown', onPointerDown);
        canvas.removeEventListener('mousemove', onPointerMove);
        canvas.removeEventListener('mouseup', onPointerUp);
        canvas.removeEventListener('mouseleave', onPointerCancel);
        canvas.removeEventListener('touchstart', onPointerDown);
        canvas.removeEventListener('touchmove', onPointerMove);
        canvas.removeEventListener('touchend', onPointerUp);
        canvas.removeEventListener('touchcancel', onPointerCancel);
        document.removeEventListener('keydown', handleKeyDown);
    }

    window.startBlockPuzzle = function () {
        canvas.width = CANVAS_W;
        canvas.height = CANVAS_H;
        canvas.style.cursor = "grab";
        score = 0; combo = 0;
        scoreElement.innerHTML = score;
        levelElement.innerHTML = 1;
        gameOver = false; gameRunning = true; isPaused = false;
        dragging = false; dragIdx = -1;
        document.getElementById('game-overlay').classList.add('hidden');
        initBoard();
        newCandidates();
        render();
        attachEvents();
    };

    window.stopBlockPuzzle = function () {
        gameRunning = false;
        detachEvents();
        canvas.style.cursor = "";
    };

    window.togglePauseBlockPuzzle = togglePause;
})();
