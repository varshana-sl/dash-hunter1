const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const GAME_WIDTH = canvas.width;
const GAME_HEIGHT = canvas.height;

const gameState = {
  lastTime: 0,
  elapsedTime: 0,
  running: true,
};

function update(dt) {
  gameState.elapsedTime += dt;
}

function drawGrid() {
  const tileSize = 48;
  ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
  ctx.lineWidth = 1;

  for (let x = tileSize; x < GAME_WIDTH; x += tileSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, GAME_HEIGHT);
    ctx.stroke();
  }

  for (let y = tileSize; y < GAME_HEIGHT; y += tileSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(GAME_WIDTH, y);
    ctx.stroke();
  }
}

function render() {
  ctx.fillStyle = "#111827";
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

  drawGrid();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 44px system-ui, -apple-system, sans-serif";
  ctx.fillText("DASH HUNTER", GAME_WIDTH / 2, GAME_HEIGHT / 2 - 20);

  const pulse = 0.6 + 0.4 * Math.sin(gameState.elapsedTime * 3);
  ctx.fillStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
  ctx.font = "500 18px system-ui, -apple-system, sans-serif";
  ctx.fillText("Game loop active", GAME_WIDTH / 2, GAME_HEIGHT / 2 + 28);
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
