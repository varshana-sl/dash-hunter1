const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const GAME_WIDTH = canvas.width;
const GAME_HEIGHT = canvas.height;

const WALL_THICKNESS = 18;
const GROUND_HEIGHT = 48;

const arena = {
  bounds: {
    left: WALL_THICKNESS,
    right: GAME_WIDTH - WALL_THICKNESS,
    top: WALL_THICKNESS,
    bottom: GAME_HEIGHT - GROUND_HEIGHT,
  },
  platforms: [
    // Main ground floor
    {
      x: 0,
      y: GAME_HEIGHT - GROUND_HEIGHT,
      width: GAME_WIDTH,
      height: GROUND_HEIGHT,
      type: "ground",
    },
    // Left lower platform
    {
      x: 96,
      y: 382,
      width: 196,
      height: 18,
      type: "platform",
    },
    // Right lower platform
    {
      x: GAME_WIDTH - 96 - 196,
      y: 382,
      width: 196,
      height: 18,
      type: "platform",
    },
    // Center elevated platform
    {
      x: (GAME_WIDTH - 240) / 2,
      y: 286,
      width: 240,
      height: 18,
      type: "platform",
    },
    // Left upper ledge
    {
      x: 132,
      y: 196,
      width: 150,
      height: 16,
      type: "platform",
    },
    // Right upper ledge
    {
      x: GAME_WIDTH - 132 - 150,
      y: 196,
      width: 150,
      height: 16,
      type: "platform",
    },
  ],
};

const gameState = {
  lastTime: 0,
  elapsedTime: 0,
  running: true,
};

function update(dt) {
  gameState.elapsedTime += dt;
}

function drawBackground() {
  // Sky / facility backdrop gradient
  const bgGradient = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
  bgGradient.addColorStop(0, "#0f172a");
  bgGradient.addColorStop(0.55, "#162033");
  bgGradient.addColorStop(1, "#0b1220");
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // Subtle ambient glow from the center ceiling
  const centerGlow = ctx.createRadialGradient(
    GAME_WIDTH / 2,
    120,
    20,
    GAME_WIDTH / 2,
    180,
    380
  );
  centerGlow.addColorStop(0, "rgba(56, 189, 248, 0.12)");
  centerGlow.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  // Distant structural pillars for depth
  ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
  const pillarPositions = [180, 360, 560, 740];
  for (const x of pillarPositions) {
    ctx.fillRect(x, WALL_THICKNESS, 40, GAME_HEIGHT - GROUND_HEIGHT - WALL_THICKNESS);
  }

  // Training grid overlay
  const tileSize = 48;
  ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
  ctx.lineWidth = 1;

  for (let x = tileSize; x < GAME_WIDTH; x += tileSize) {
    ctx.beginPath();
    ctx.moveTo(x, WALL_THICKNESS);
    ctx.lineTo(x, GAME_HEIGHT - GROUND_HEIGHT);
    ctx.stroke();
  }

  for (let y = tileSize; y < GAME_HEIGHT - GROUND_HEIGHT; y += tileSize) {
    ctx.beginPath();
    ctx.moveTo(WALL_THICKNESS, y);
    ctx.lineTo(GAME_WIDTH - WALL_THICKNESS, y);
    ctx.stroke();
  }

  // Subtle center target ring on the backdrop
  ctx.save();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.09)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(GAME_WIDTH / 2, 235, 110, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPlatforms() {
  for (const plat of arena.platforms) {
    if (plat.type === "ground") {
      // Main ground body
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(plat.x, plat.y, plat.width, plat.height);

      // Top playable surface strip
      ctx.fillStyle = "#334155";
      ctx.fillRect(plat.x, plat.y, plat.width, 8);

      // Accent top line
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(plat.x, plat.y, plat.width, 2);

      // Subtle floor panel seams
      ctx.strokeStyle = "rgba(15, 23, 42, 0.65)";
      ctx.lineWidth = 2;
      for (let x = 96; x < GAME_WIDTH; x += 96) {
        ctx.beginPath();
        ctx.moveTo(x, plat.y + 8);
        ctx.lineTo(x, plat.y + plat.height);
        ctx.stroke();
      }
    } else {
      // Soft shadow beneath floating platform
      ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
      ctx.fillRect(plat.x + 4, plat.y + 6, plat.width, plat.height);

      // Platform body
      ctx.fillStyle = "#263349";
      ctx.fillRect(plat.x, plat.y, plat.width, plat.height);

      // Platform border
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(plat.x, plat.y, plat.width, plat.height);

      // Crisp top highlight strip
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(plat.x, plat.y, plat.width, 3);
    }
  }
}

function drawBoundaries() {
  // Left, right, and top walls
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, WALL_THICKNESS, GAME_HEIGHT);
  ctx.fillRect(GAME_WIDTH - WALL_THICKNESS, 0, WALL_THICKNESS, GAME_HEIGHT);
  ctx.fillRect(0, 0, GAME_WIDTH, WALL_THICKNESS);

  // Inner boundary outline
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(WALL_THICKNESS, GAME_HEIGHT - GROUND_HEIGHT);
  ctx.lineTo(WALL_THICKNESS, WALL_THICKNESS);
  ctx.lineTo(GAME_WIDTH - WALL_THICKNESS, WALL_THICKNESS);
  ctx.lineTo(GAME_WIDTH - WALL_THICKNESS, GAME_HEIGHT - GROUND_HEIGHT);
  ctx.stroke();

  // Corner accent brackets
  const len = 28;
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2;

  // Top-left
  ctx.beginPath();
  ctx.moveTo(WALL_THICKNESS, WALL_THICKNESS + len);
  ctx.lineTo(WALL_THICKNESS, WALL_THICKNESS);
  ctx.lineTo(WALL_THICKNESS + len, WALL_THICKNESS);
  ctx.stroke();

  // Top-right
  ctx.beginPath();
  ctx.moveTo(GAME_WIDTH - WALL_THICKNESS - len, WALL_THICKNESS);
  ctx.lineTo(GAME_WIDTH - WALL_THICKNESS, WALL_THICKNESS);
  ctx.lineTo(GAME_WIDTH - WALL_THICKNESS, WALL_THICKNESS + len);
  ctx.stroke();
}

function drawArenaLabel() {
  const pulse = 0.65 + 0.35 * Math.sin(gameState.elapsedTime * 2.5);
  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = `rgba(148, 163, 184, ${pulse.toFixed(2)})`;
  ctx.font = "600 12px system-ui, -apple-system, sans-serif";
  ctx.fillText("TRAINING ARENA", WALL_THICKNESS + 14, WALL_THICKNESS + 12);
  ctx.restore();
}

function render() {
  drawBackground();
  drawPlatforms();
  drawBoundaries();
  drawArenaLabel();
}

function gameLoop(timestamp) {
  if (!gameState.running) return;

  if (gameState.lastTime === 0) {
    gameState.lastTime = timestamp;
  }

  const dt = Math.min((timestamp - gameState.lastTime) / 1000, 0.1);
  gameState.lastTime = timestamp;

  update(dt);
  render();

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
