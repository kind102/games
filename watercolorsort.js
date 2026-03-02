/**
 * Water Color Sort Game
 * Sort colored water into separate tubes!
 */

(function () {
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');
    const scoreElement = document.getElementById('score');
    const levelElement = document.getElementById('level');

    const TUBE_CAPACITY = 4;
    const TUBE_W = 50;
    const TUBE_H = 160;
    const TUBE_GAP = 14;
    const TUBE_RADIUS = 12;
    const LAYER_H = 32;
    const LAYER_PAD = 4;

    let tubes = [];
    let level = 1;
    let moves = 0;
    let gameOver = false;
    let gameRunning = false;
    let isPaused = false;
    let selectedTube = -1;   // Index of tube being poured from (-1 = none)

    // 10 vivid colors
    const COLORS = [
        "#f43f5e", // Rose
        "#3b82f6", // Blue
        "#10b981", // Emerald
        "#fbbf24", // Amber
        "#a855f7", // Purple
        "#f97316", // Orange
        "#22d3ee", // Cyan
        "#ec4899", // Pink
        "#84cc16", // Lime
        "#6366f1", // Indigo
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

        if (type === 'pour') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(300, now);
            osc.frequency.linearRampToValueAtTime(500, now + 0.12);
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
            osc.start(now); osc.stop(now + 0.15);
        } else if (type === 'complete') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(523, now);
            osc.frequency.exponentialRampToValueAtTime(1047, now + 0.2);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
            osc.start(now); osc.stop(now + 0.3);
        } else if (type === 'win') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(523, now);
            osc.frequency.setValueAtTime(659, now + 0.15);
            osc.frequency.setValueAtTime(784, now + 0.3);
            osc.frequency.setValueAtTime(1047, now + 0.45);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.linearRampToValueAtTime(0, now + 0.6);
            osc.start(now); osc.stop(now + 0.6);
        } else if (type === 'error') {
            osc.type = 'square';
            osc.frequency.setValueAtTime(150, now);
            gain.gain.setValueAtTime(0.08, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
            osc.start(now); osc.stop(now + 0.1);
        }
    }

    // ─── Level Generation ────────────────────────────────────────

    function generateLevel(lvl) {
        // Number of colors increases with level
        const numColors = Math.min(3 + Math.floor((lvl - 1) / 2), COLORS.length);
        const numFilledTubes = numColors;
        const numEmptyTubes = 2;
        const totalTubes = numFilledTubes + numEmptyTubes;

        // Create all color layers
        let allLayers = [];
        for (let i = 0; i < numColors; i++) {
            for (let j = 0; j < TUBE_CAPACITY; j++) {
                allLayers.push(COLORS[i]);
            }
        }

        // Shuffle
        for (let i = allLayers.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [allLayers[i], allLayers[j]] = [allLayers[j], allLayers[i]];
        }

        // Distribute into tubes
        tubes = [];
        for (let t = 0; t < numFilledTubes; t++) {
            const tube = [];
            for (let l = 0; l < TUBE_CAPACITY; l++) {
                tube.push(allLayers[t * TUBE_CAPACITY + l]);
            }
            tubes.push(tube);
        }
        // Add empty tubes
        for (let t = 0; t < numEmptyTubes; t++) {
            tubes.push([]);
        }
    }

    // ─── Game Logic ──────────────────────────────────────────────

    function canPour(fromIdx, toIdx) {
        if (fromIdx === toIdx) return false;
        const from = tubes[fromIdx];
        const to = tubes[toIdx];
        if (from.length === 0) return false;
        if (to.length >= TUBE_CAPACITY) return false;
        if (to.length === 0) return true;
        return from[from.length - 1] === to[to.length - 1];
    }

    function pour(fromIdx, toIdx) {
        const from = tubes[fromIdx];
        const to = tubes[toIdx];
        const color = from[from.length - 1];
        let poured = 0;

        // Pour all matching top layers
        while (from.length > 0 && to.length < TUBE_CAPACITY &&
            from[from.length - 1] === color) {
            to.push(from.pop());
            poured++;
        }

        if (poured > 0) {
            moves++;
            playSound('pour');

            // Check if destination tube is now complete (4 same colors)
            if (to.length === TUBE_CAPACITY && to.every(c => c === to[0])) {
                playSound('complete');
            }
        }

        return poured > 0;
    }

    function checkWin() {
        return tubes.every(tube => {
            if (tube.length === 0) return true;
            if (tube.length === TUBE_CAPACITY && tube.every(c => c === tube[0])) return true;
            return false;
        });
    }

    // ─── Layout helpers ──────────────────────────────────────────

    function getCanvasSize() {
        const totalTubes = tubes.length;
        const maxPerRow = Math.min(totalTubes, 7);
        const rows = Math.ceil(totalTubes / maxPerRow);
        const w = maxPerRow * (TUBE_W + TUBE_GAP) + TUBE_GAP + 20;
        const h = rows * (TUBE_H + 50) + 80;
        return { w: Math.max(w, 300), h: Math.max(h, 300) };
    }

    function getTubeRect(idx) {
        const totalTubes = tubes.length;
        const maxPerRow = Math.min(totalTubes, 7);
        const row = Math.floor(idx / maxPerRow);
        const col = idx % maxPerRow;
        const tubesInThisRow = Math.min(maxPerRow, totalTubes - row * maxPerRow);
        const rowW = tubesInThisRow * (TUBE_W + TUBE_GAP) - TUBE_GAP;
        const startX = (canvas.width - rowW) / 2;
        const startY = 60 + row * (TUBE_H + 50);
        return {
            x: startX + col * (TUBE_W + TUBE_GAP),
            y: startY,
            w: TUBE_W,
            h: TUBE_H
        };
    }

    // ─── Drawing ─────────────────────────────────────────────────

    function render() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Level & Moves header
        ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
        ctx.font = "bold 14px Outfit";
        ctx.textAlign = "center";
        ctx.fillText("Level " + level + "  •  Moves: " + moves, canvas.width / 2, 30);

        // Draw tubes
        for (let i = 0; i < tubes.length; i++) {
            const r = getTubeRect(i);
            const tube = tubes[i];
            const isSelected = (i === selectedTube);
            const yOffset = isSelected ? -12 : 0;

            // Tube outline / glass effect
            ctx.save();
            ctx.translate(0, yOffset);

            // Tube body (rounded bottom)
            ctx.fillStyle = isSelected ? "rgba(255, 255, 255, 0.12)" : "rgba(255, 255, 255, 0.05)";
            ctx.beginPath();
            ctx.moveTo(r.x, r.y);
            ctx.lineTo(r.x, r.y + r.h - TUBE_RADIUS);
            ctx.arcTo(r.x, r.y + r.h, r.x + TUBE_RADIUS, r.y + r.h, TUBE_RADIUS);
            ctx.lineTo(r.x + r.w - TUBE_RADIUS, r.y + r.h);
            ctx.arcTo(r.x + r.w, r.y + r.h, r.x + r.w, r.y + r.h - TUBE_RADIUS, TUBE_RADIUS);
            ctx.lineTo(r.x + r.w, r.y);
            ctx.closePath();
            ctx.fill();

            // Tube border
            ctx.strokeStyle = isSelected ? "rgba(255, 255, 255, 0.5)" : "rgba(255, 255, 255, 0.15)";
            ctx.lineWidth = isSelected ? 2.5 : 1.5;
            ctx.stroke();

            // Draw water layers (from bottom)
            for (let j = 0; j < tube.length; j++) {
                const layerY = r.y + r.h - (j + 1) * LAYER_H - LAYER_PAD;
                const layerW = TUBE_W - LAYER_PAD * 2;
                const layerX = r.x + LAYER_PAD;

                ctx.fillStyle = tube[j];
                if (j === 0) {
                    // Bottom layer with rounded bottom corners
                    ctx.beginPath();
                    ctx.moveTo(layerX, layerY);
                    ctx.lineTo(layerX, layerY + LAYER_H - (TUBE_RADIUS - LAYER_PAD));
                    ctx.arcTo(layerX, layerY + LAYER_H, layerX + (TUBE_RADIUS - LAYER_PAD), layerY + LAYER_H, TUBE_RADIUS - LAYER_PAD);
                    ctx.lineTo(layerX + layerW - (TUBE_RADIUS - LAYER_PAD), layerY + LAYER_H);
                    ctx.arcTo(layerX + layerW, layerY + LAYER_H, layerX + layerW, layerY + LAYER_H - (TUBE_RADIUS - LAYER_PAD), TUBE_RADIUS - LAYER_PAD);
                    ctx.lineTo(layerX + layerW, layerY);
                    ctx.closePath();
                    ctx.fill();
                } else {
                    ctx.beginPath();
                    ctx.roundRect(layerX, layerY, layerW, LAYER_H, 2);
                    ctx.fill();
                }

                // Water shine
                ctx.fillStyle = "rgba(255, 255, 255, 0.15)";
                ctx.beginPath();
                ctx.roundRect(layerX + 2, layerY + 2, layerW / 3, LAYER_H - 4, 3);
                ctx.fill();
            }

            // Complete tube indicator (checkmark glow)
            if (tube.length === TUBE_CAPACITY && tube.every(c => c === tube[0])) {
                ctx.fillStyle = "rgba(16, 185, 129, 0.3)";
                ctx.beginPath();
                ctx.arc(r.x + r.w / 2, r.y + r.h + 15, 10, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = "#10b981";
                ctx.font = "bold 14px Outfit";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText("✓", r.x + r.w / 2, r.y + r.h + 15);
            }

            ctx.restore();
        }

        // Instruction
        if (!gameOver) {
            ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
            ctx.font = "13px Outfit";
            ctx.textAlign = "center";
            ctx.fillText(
                selectedTube >= 0 ? "Click a tube to pour into, or same tube to cancel" : "Click a tube to select",
                canvas.width / 2, canvas.height - 15
            );
        }
    }

    // ─── Click Handler ───────────────────────────────────────────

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

    function hitTestTube(px, py) {
        for (let i = 0; i < tubes.length; i++) {
            const r = getTubeRect(i);
            const yOff = (i === selectedTube) ? -12 : 0;
            if (px >= r.x && px <= r.x + r.w &&
                py >= r.y + yOff && py <= r.y + r.h + yOff) {
                return i;
            }
        }
        return -1;
    }

    function onClick(e) {
        if (!gameRunning || gameOver || isPaused) return;
        e.preventDefault();
        const pos = getCanvasPos(e);
        const clickedIdx = hitTestTube(pos.x, pos.y);

        if (clickedIdx < 0) {
            // Clicked outside tubes → deselect
            selectedTube = -1;
            render();
            return;
        }

        if (selectedTube < 0) {
            // No tube selected yet → select this one (if it has water)
            if (tubes[clickedIdx].length > 0) {
                selectedTube = clickedIdx;
            }
        } else if (selectedTube === clickedIdx) {
            // Deselect
            selectedTube = -1;
        } else {
            // Try to pour
            if (canPour(selectedTube, clickedIdx)) {
                pour(selectedTube, clickedIdx);
                selectedTube = -1;
                scoreElement.innerHTML = moves;

                if (checkWin()) {
                    playSound('win');
                    gameOver = true;
                    // Auto next level after short delay
                    setTimeout(() => {
                        level++;
                        startLevel();
                    }, 1500);
                }
            } else {
                playSound('error');
                // If clicking another filled tube, switch selection
                if (tubes[clickedIdx].length > 0) {
                    selectedTube = clickedIdx;
                } else {
                    selectedTube = -1;
                }
            }
        }

        render();
    }

    function handleKeyDown(e) {
        if (!gameRunning || gameOver) return;
        if (e.keyCode === 80) { togglePause(); render(); }
        if (e.keyCode === 82) { startLevel(); render(); } // R to restart level
    }

    // ─── Game State ──────────────────────────────────────────────

    function togglePause() {
        isPaused = !isPaused;
        const overlay = document.getElementById('game-overlay');
        overlay.classList.toggle('hidden', !isPaused);
        document.getElementById('overlay-title').innerText = "Paused";
    }

    function startLevel() {
        generateLevel(level);
        moves = 0;
        gameOver = false;
        selectedTube = -1;
        scoreElement.innerHTML = moves;
        levelElement.innerHTML = level;
        document.getElementById('game-overlay').classList.add('hidden');

        const size = getCanvasSize();
        canvas.width = size.w;
        canvas.height = size.h;

        render();
    }

    // ─── Lifecycle ───────────────────────────────────────────────

    function attachEvents() {
        canvas.addEventListener('click', onClick);
        canvas.addEventListener('touchend', onClick, { passive: false });
        document.addEventListener('keydown', handleKeyDown);
    }

    function detachEvents() {
        canvas.removeEventListener('click', onClick);
        canvas.removeEventListener('touchend', onClick);
        document.removeEventListener('keydown', handleKeyDown);
    }

    window.startWaterSort = function () {
        level = 1;
        canvas.style.cursor = "pointer";
        gameRunning = true; isPaused = false;
        startLevel();
        attachEvents();
    };

    window.stopWaterSort = function () {
        gameRunning = false;
        detachEvents();
        canvas.style.cursor = "";
    };

    window.togglePauseWaterSort = togglePause;
})();
