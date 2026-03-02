/**
 * Snake Game Core Logic
 */

(function () {
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');
    const scoreElement = document.getElementById('score');
    const levelElement = document.getElementById('level');

    const gridSize = 20; // Size of each cell
    const tileCount = 20; // 400x400 canvas (tileCount * gridSize)

    let score = 0;
    let dx = 0;
    let dy = 0;
    let snake = [{ x: 10, y: 10 }];
    let food = { x: 5, y: 5 };
    let gameOver = false;
    let gameRunning = false;
    let isPaused = false;
    let speed = 150;
    let gameLoopTimeout;

    // Synthetic Audio (Reuse or separate - let's make it independent)
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    function playSound(type) {
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        const now = audioCtx.currentTime;

        if (type === 'eat') {
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.1);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
            osc.start(now);
            osc.stop(now + 0.2);
        } else if (type === 'gameover') {
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.exponentialRampToValueAtTime(55, now + 0.5);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.linearRampToValueAtTime(0, now + 0.5);
            osc.start(now);
            osc.stop(now + 0.5);
        }
    }

    function main() {
        if (gameOver || isPaused || !gameRunning) return;

        gameLoopTimeout = setTimeout(function onTick() {
            clearCanvas();
            drawFood();
            advanceSnake();
            drawSnake();
            main();
        }, speed);
    }

    function clearCanvas() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        // Draw grid lines subtly
        ctx.strokeStyle = "rgba(255, 255, 255, 0.02)";
        for (let i = 0; i <= canvas.width; i += gridSize) {
            ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, canvas.height); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(canvas.width, i); ctx.stroke();
        }
    }

    function drawSnake() {
        snake.forEach((part, index) => {
            ctx.fillStyle = index === 0 ? "#10b981" : "#059669";
            ctx.fillRect(part.x * gridSize, part.y * gridSize, gridSize - 2, gridSize - 2);
            // Glow effect for head
            if (index === 0) {
                ctx.shadowBlur = 15;
                ctx.shadowColor = "#10b981";
                ctx.strokeRect(part.x * gridSize, part.y * gridSize, gridSize - 2, gridSize - 2);
                ctx.shadowBlur = 0;
            }
        });
    }

    function advanceSnake() {
        if (dx === 0 && dy === 0) return; // Don't move if no direction set

        const head = { x: snake[0].x + dx, y: snake[0].y + dy };
        snake.unshift(head);

        const didEatFood = snake[0].x === food.x && snake[0].y === food.y;
        if (didEatFood) {
            score += 10;
            scoreElement.innerHTML = score;
            speed = Math.max(50, 150 - Math.floor(score / 50) * 10);
            levelElement.innerHTML = Math.floor(score / 100) + 1;
            playSound('eat');
            createFood();
        } else {
            snake.pop();
        }

        // Walls and Self-collision
        if (head.x < 0 || head.x >= tileCount || head.y < 0 || head.y >= tileCount || didSnakeCollide()) {
            triggerGameOver();
        }
    }

    function didSnakeCollide() {
        for (let i = 4; i < snake.length; i++) {
            if (snake[i].x === snake[0].x && snake[i].y === snake[0].y) return true;
        }
        return false;
    }

    function createFood() {
        food.x = Math.floor(Math.random() * tileCount);
        food.y = Math.floor(Math.random() * tileCount);
        // Ensure food not on snake
        snake.forEach(part => {
            if (part.x === food.x && part.y === food.y) createFood();
        });
    }

    function drawFood() {
        ctx.fillStyle = "#f43f5e";
        ctx.shadowBlur = 20;
        ctx.shadowColor = "#f43f5e";
        ctx.beginPath();
        ctx.arc(food.x * gridSize + gridSize / 2, food.y * gridSize + gridSize / 2, gridSize / 2 - 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
    }

    function triggerGameOver() {
        gameOver = true;
        playSound('gameover');
        if (window.ScoreManager && score > 0) window.ScoreManager.saveScore('snake', score);
        const overlay = document.getElementById('game-overlay');
        overlay.classList.remove('hidden');
        document.getElementById('overlay-title').innerText = "Game Over";
    }

    function handleKeyDown(e) {
        if (!gameRunning || gameOver || isPaused) return;
        const LEFT_KEY = 37;
        const RIGHT_KEY = 39;
        const UP_KEY = 38;
        const DOWN_KEY = 40;

        const keyPressed = e.keyCode;
        const goingUp = dy === -1;
        const goingDown = dy === 1;
        const goingRight = dx === 1;
        const goingLeft = dx === -1;

        if (keyPressed === LEFT_KEY && !goingRight) { dx = -1; dy = 0; }
        if (keyPressed === UP_KEY && !goingDown) { dx = 0; dy = -1; }
        if (keyPressed === RIGHT_KEY && !goingLeft) { dx = 1; dy = 0; }
        if (keyPressed === DOWN_KEY && !goingUp) { dx = 0; dy = 1; }
    }

    function togglePause() {
        isPaused = !isPaused;
        const overlay = document.getElementById('game-overlay');
        overlay.classList.toggle('hidden', !isPaused);
        document.getElementById('overlay-title').innerText = "Paused";
        if (!isPaused) main();
    }

    window.startSnake = function () {
        canvas.width = tileCount * gridSize;
        canvas.height = tileCount * gridSize;

        score = 0; scoreElement.innerHTML = score;
        levelElement.innerHTML = 1;
        dx = 0; dy = 0;
        snake = [{ x: 10, y: 10 }];
        gameOver = false; gameRunning = true; isPaused = false;
        speed = 150;
        document.getElementById('game-overlay').classList.add('hidden');
        createFood();
        clearCanvas();
        drawSnake();
        drawFood();
        document.addEventListener('keydown', handleKeyDown);
        main();
    }

    window.stopSnake = function () {
        gameRunning = false;
        clearTimeout(gameLoopTimeout);
        document.removeEventListener('keydown', handleKeyDown);
    }

    window.togglePauseSnake = togglePause;
})();
