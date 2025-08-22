(() => {
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  // DOM elements
  const scoreEl = document.getElementById("score");
  const bestEl = document.getElementById("best");
  const startBtn = document.getElementById("startBtn");
  const restartBtn = document.getElementById("restartBtn");

  // Logical game size (kept fixed for consistency)
  const W = canvas.width;
  const H = canvas.height;

  // Game state
  let running = false;
  let player, enemies, score, spawnTimer, speed, lastTime;

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  function reset() {
    player = {
      w: 48,
      h: 14,
      x: (W - 48) / 2,
      y: H - 60,
      speed: 360, // px/s for keyboard movement
      vx: 0
    };
    enemies = [];
    score = 0;
    spawnTimer = 0;
    speed = 140; // base falling speed (px/s)
    lastTime = performance.now();
    scoreEl.textContent = "0";
  }

  function startGame() {
    reset();
    running = true;
    startBtn.disabled = true;
    restartBtn.disabled = true;
    requestAnimationFrame(loop);
  }

  function endGame() {
    running = false;
    startBtn.disabled = false;
    restartBtn.disabled = false;
    // Save best score
    const best = Math.max(Number(localStorage.getItem("best-dodge") || 0), Math.floor(score));
    localStorage.setItem("best-dodge", best);
    bestEl.textContent = String(best);
    // Brief flash effect
    flash(280);
  }

  // Visual flash on game over
  let flashUntil = 0;
  function flash(ms) {
    flashUntil = performance.now() + ms;
  }

  function spawnEnemy() {
    // Random size & position
    const size = 18 + Math.random() * 30;
    const x = Math.random() * (W - size);
    const y = -size - 10;
    const vx = (Math.random() - 0.5) * 40; // slight horizontal drift
    const vy = speed + Math.random() * 60;
    enemies.push({ x, y, w: size, h: size, vx, vy });
  }

  function update(dt) {
    // Keyboard move
    player.x += player.vx * dt;
    player.x = clamp(player.x, 0, W - player.w);

    // Spawn rate increases over time
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnEnemy();
      const rate = Math.max(0.25, 1.0 - score / 300); // faster spawns later
      spawnTimer = rate;
    }

    // Increase difficulty
    speed += 4 * dt;

    // Move enemies
    for (const e of enemies) {
      e.x += e.vx * dt;
      e.y += e.vy * dt;
    }

    // Remove off-screen enemies & add score
    enemies = enemies.filter(e => {
      if (e.y > H + 40) {
        score += 1;
        scoreEl.textContent = String(Math.floor(score));
        return false;
      }
      return true;
    });

    // Collision detection (AABB)
    for (const e of enemies) {
      if (
        e.x < player.x + player.w &&
        e.x + e.w > player.x &&
        e.y < player.y + player.h &&
        e.y + e.h > player.y
      ) {
        endGame();
        break;
      }
    }
  }

  function drawBackgroundGrid() {
    ctx.save();
    ctx.globalAlpha = 0.08;
    const step = 20;
    for (let x = 0; x < W; x += step) {
      ctx.fillRect(x, 0, 1, H);
    }
    for (let y = 0; y < H; y += step) {
      ctx.fillRect(0, y, W, 1);
    }
    ctx.restore();
  }

  function render() {
    // Clear
    ctx.clearRect(0, 0, W, H);

    // Subtle vignette
    const g = ctx.createRadialGradient(W/2, H*0.2, 80, W/2, H*0.2, H);
    g.addColorStop(0, "rgba(255,255,255,0.02)");
    g.addColorStop(1, "rgba(0,0,0,0.5)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,255,255,0.2)";
    drawBackgroundGrid();

    // Player
    ctx.fillStyle = "#4fc3f7";
    roundRect(ctx, player.x, player.y, player.w, player.h, 6);

    // Enemies
    ctx.fillStyle = "#ef5350";
    for (const e of enemies) {
      roundRect(ctx, e.x, e.y, e.w, e.h, 6);
    }

    // Flash overlay
    if (performance.now() < flashUntil) {
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillRect(0, 0, W, H);
    }

    // Shadowed score on canvas (nice touch)
    ctx.font = "700 24px ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto";
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillText(`Score ${Math.floor(score)}`, 21, 35);
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.fillText(`Score ${Math.floor(score)}`, 20, 34);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fill();
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.033, (now - lastTime) / 1000); // clamp dt for stability
    lastTime = now;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Input: keyboard
  const keys = new Set();
  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a") keys.add("left");
    if (e.key === "ArrowRight" || e.key === "d") keys.add("right");
    updateVelocity();
  });
  window.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a") keys.delete("left");
    if (e.key === "ArrowRight" || e.key === "d") keys.delete("right");
    updateVelocity();
  });

  function updateVelocity() {
    if (keys.has("left") && !keys.has("right")) {
      player.vx = -player.speed;
    } else if (keys.has("right") && !keys.has("left")) {
      player.vx = player.speed;
    } else {
      player.vx = 0;
    }
  }

  // Input: pointer/touch (drag or tap to move under finger)
  let pointerActive = false;
  function pointerToX(evt) {
    const rect = canvas.getBoundingClientRect();
    const cx = (evt.touches ? evt.touches[0].clientX : evt.clientX) - rect.left;
    // map to canvas scale
    const scaleX = W / rect.width;
    return clamp(cx * scaleX - player.w / 2, 0, W - player.w);
  }
  function onPointerDown(evt) {
    pointerActive = true;
    player.x = pointerToX(evt);
    evt.preventDefault();
  }
  function onPointerMove(evt) {
    if (!pointerActive) return;
    player.x = pointerToX(evt);
    evt.preventDefault();
  }
  function onPointerUp() { pointerActive = false; }

  canvas.addEventListener("mousedown", onPointerDown);
  canvas.addEventListener("mousemove", onPointerMove);
  window.addEventListener("mouseup", onPointerUp);
  canvas.addEventListener("touchstart", onPointerDown, { passive: false });
  canvas.addEventListener("touchmove", onPointerMove, { passive: false });
  window.addEventListener("touchend", onPointerUp);

  // Buttons
  startBtn.addEventListener("click", () => {
    if (!running) startGame();
  });
  restartBtn.addEventListener("click", () => {
    startGame();
  });

  // Load best score on boot
  bestEl.textContent = String(Number(localStorage.getItem("best-dodge") || 0));

  // Idle attract screen
  reset();
  render(); // draw initial scene
})();
