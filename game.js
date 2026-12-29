const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const levelCompleteOverlay = document.getElementById("levelCompleteOverlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlaySubtitle = document.getElementById("overlaySubtitle");
const finalScoreEl = document.getElementById("finalScore");
const nextLevelBtn = document.getElementById("nextLevelBtn");
const replayLevelBtn = document.getElementById("replayLevelBtn");
const hudRestartBtn = document.getElementById("hudRestartBtn");
const muteBtn = document.getElementById("muteBtn");

let audioCtx = null;
let soundEnabled = true;

function unlockAudio() {
  if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioCtx();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
}

function playSound(type) {
  if (!soundEnabled) return;
  unlockAudio();
  if (!audioCtx) return;

  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);

  if (type === "jump") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.11);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.start(now);
    osc.stop(now + 0.12);
  } else if (type === "dash") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.13);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.start(now);
    osc.stop(now + 0.14);
  } else if (type === "defeat") {
    osc.type = "square";
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.start(now);
    osc.stop(now + 0.15);
  } else if (type === "hit") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.18);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.start(now);
    osc.stop(now + 0.2);
  } else if (type === "win") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(523, now);
    osc.frequency.setValueAtTime(659, now + 0.09);
    osc.frequency.setValueAtTime(784, now + 0.18);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.start(now);
    osc.stop(now + 0.35);
  } else if (type === "lose") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.35);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.start(now);
    osc.stop(now + 0.38);
  }
}

muteBtn.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  muteBtn.textContent = soundEnabled ? "🔊 Sound" : "🔇 Muted";
  muteBtn.blur();
});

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

const GRAVITY = 1500;

const keys = new Set();
let jumpBufferTimer = 0;
let jumpHeld = false;
let lastDirPressed = 0; // -1 left, 1 right

const JUMP_BUFFER_TIME = 0.12;
const COYOTE_TIME = 0.1;

function isJumpKey(key) {
  return key === "arrowup" || key === "w";
}

function triggerDash() {
  if (player.dashTimer > 0 || player.dashCooldownTimer > 0) return;

  const moveLeft = keys.has("arrowleft") || keys.has("a");
  const moveRight = keys.has("arrowright") || keys.has("d");
  let dir = player.facing;
  if (moveLeft && moveRight) {
    dir = lastDirPressed || player.facing;
  } else if (moveLeft) {
    dir = -1;
  } else if (moveRight) {
    dir = 1;
  }

  player.facing = dir;
  player.dashDir = dir;
  player.dashTimer = player.dashDuration;
  player.dashAttackTimer = player.dashAttackDuration;
  player.dashCooldownTimer = player.dashCooldown;
  player.dashHitCount = 0;
  player.vy = 0;
  player.vx = dir * player.dashSpeed;
  playSound("dash");
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }

  if (key === "arrowleft" || key === "a") lastDirPressed = -1;
  if (key === "arrowright" || key === "d") lastDirPressed = 1;

  if (isJumpKey(key) && !keys.has(key)) {
    jumpBufferTimer = JUMP_BUFFER_TIME;
  }

  if (key === " " && !keys.has(" ")) {
    triggerDash();
  }

  if (key === "r" && gameState.status !== "playing") {
    startLevel(gameState.level);
  }

  keys.add(key);
  if (isJumpKey(key)) jumpHeld = true;
});

window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key);

  if (isJumpKey(key)) {
    jumpHeld = keys.has("arrowup") || keys.has("w");
    // Variable jump height: release early for a shorter hop
    if (!jumpHeld && player.vy < -220) {
      player.vy *= 0.55;
    }
  }
});

window.addEventListener("blur", () => {
  keys.clear();
  jumpHeld = false;
  jumpBufferTimer = 0;
});

const player = {
  width: 30,
  height: 44,
  x: GAME_WIDTH / 2 - 15,
  y: GAME_HEIGHT - GROUND_HEIGHT - 44,
  vx: 0,
  vy: 0,
  speed: 310,
  groundAccel: 2600,
  groundDecel: 2400,
  airAccel: 1700,
  airDecel: 900,
  jumpForce: 630,
  facing: 1, // 1 = right, -1 = left
  onGround: true,
  coyoteTimer: 0,
  dropThroughTimer: 0,
  invulnTimer: 0,
  dashSpeed: 820,
  dashDuration: 0.18,
  dashAttackDuration: 0.14,
  dashCooldown: 0.45,
  dashTimer: 0,
  dashAttackTimer: 0,
  dashCooldownTimer: 0,
  dashHitCount: 0,
  dashDir: 1,
  dashTrail: [],
  lives: 3,
  maxLives: 3,
  animTime: 0,
};

const particles = [];
const rings = [];

function createLevel1Enemies() {
  return [
    // Ground patrol bot (left side — easy first dash target)
    {
      type: "walker",
      width: 32,
      height: 30,
      x: 190,
      y: GAME_HEIGHT - GROUND_HEIGHT - 30,
      vx: 95,
      minX: WALL_THICKNESS + 36,
      maxX: 370,
      animTime: 0,
    },
    // Ground patrol bot (right side)
    {
      type: "walker",
      width: 32,
      height: 30,
      x: 690,
      y: GAME_HEIGHT - GROUND_HEIGHT - 30,
      vx: -95,
      minX: 590,
      maxX: GAME_WIDTH - WALL_THICKNESS - 36,
      animTime: 1.4,
    },
    // Left lower platform patrol bot (teaches jump + dash)
    {
      type: "walker",
      width: 28,
      height: 26,
      x: 150,
      y: 382 - 26,
      vx: 75,
      minX: 102,
      maxX: 102 + 184,
      animTime: 2.1,
    },
    // Center platform hover drone (teaches timed aerial dash)
    {
      type: "drone",
      width: 30,
      height: 26,
      x: (GAME_WIDTH - 30) / 2,
      y: 286 - 52,
      baseY: 286 - 52,
      vx: 85,
      minX: (GAME_WIDTH - 240) / 2 + 8,
      maxX: (GAME_WIDTH + 240) / 2 - 8,
      animTime: 0.7,
    },
  ];
}

const enemies = createLevel1Enemies();

function createLevel2Blockers() {
  return [
    // Left vertical moving blocker
    {
      x: 312,
      y: 230,
      width: 22,
      height: 86,
      vx: 0,
      vy: 95,
      minX: 312,
      maxX: 312,
      minY: 165,
      maxY: GAME_HEIGHT - GROUND_HEIGHT - 86 - 16,
    },
    // Right vertical moving blocker
    {
      x: GAME_WIDTH - 312 - 22,
      y: 340,
      width: 22,
      height: 86,
      vx: 0,
      vy: -95,
      minX: GAME_WIDTH - 312 - 22,
      maxX: GAME_WIDTH - 312 - 22,
      minY: 165,
      maxY: GAME_HEIGHT - GROUND_HEIGHT - 86 - 16,
    },
    // Upper center horizontal moving blocker
    {
      x: GAME_WIDTH / 2 - 48,
      y: 120,
      width: 96,
      height: 18,
      vx: 115,
      vy: 0,
      minX: 250,
      maxX: GAME_WIDTH - 250 - 96,
      minY: 120,
      maxY: 120,
    },
  ];
}

const blockers = [];

function createLevel2Enemies() {
  return [
    // Burst-patrol walker on the left ground lane
    {
      type: "walker",
      pattern: "burst",
      width: 32,
      height: 30,
      x: 110,
      y: GAME_HEIGHT - GROUND_HEIGHT - 30,
      vx: 115,
      baseSpeed: 115,
      minX: WALL_THICKNESS + 24,
      maxX: 296,
      animTime: 0,
    },
    // Burst-patrol walker on the right ground lane
    {
      type: "walker",
      pattern: "burst",
      width: 32,
      height: 30,
      x: 740,
      y: GAME_HEIGHT - GROUND_HEIGHT - 30,
      vx: -115,
      baseSpeed: 115,
      minX: 664,
      maxX: GAME_WIDTH - WALL_THICKNESS - 24,
      animTime: 1.5,
    },
    // Steady guard walker on the center elevated platform
    {
      type: "walker",
      pattern: "patrol",
      width: 28,
      height: 26,
      x: (GAME_WIDTH - 28) / 2,
      y: 286 - 26,
      vx: 135,
      minX: (GAME_WIDTH - 240) / 2 + 8,
      maxX: (GAME_WIDTH + 240) / 2 - 8,
      animTime: 1.8,
    },
    // Center drone gliding in a figure-8 wave pattern
    {
      type: "drone",
      pattern: "figure8",
      width: 30,
      height: 26,
      x: GAME_WIDTH / 2 - 15,
      y: 215,
      baseX: GAME_WIDTH / 2 - 15,
      baseY: 215,
      ampX: 95,
      ampY: 28,
      vx: 120,
      minX: 350,
      maxX: GAME_WIDTH - 350,
      animTime: 0.4,
    },
    // Left upper swooping drone
    {
      type: "drone",
      pattern: "swoop",
      width: 28,
      height: 24,
      x: 155,
      y: 196 - 50,
      baseY: 196 - 50,
      vx: 115,
      minX: 110,
      maxX: 290,
      animTime: 2.0,
    },
    // Right upper swooping drone
    {
      type: "drone",
      pattern: "swoop",
      width: 28,
      height: 24,
      x: GAME_WIDTH - 132 - 90,
      y: 196 - 50,
      baseY: 196 - 50,
      vx: -115,
      minX: GAME_WIDTH - 290,
      maxX: GAME_WIDTH - 110,
      animTime: 2.8,
    },
  ];
}

const ENEMY_DEFEAT_DURATION = 0.28;

function updateEnemies(dt) {
  for (let i = enemies.length - 1; i >= 0; i--) {
    const enemy = enemies[i];
    enemy.animTime += dt;

    if (enemy.defeated) {
      enemy.defeatTimer -= dt;
      if (enemy.defeatTimer <= 0) {
        enemies.splice(i, 1);
      }
      continue;
    }

    if (enemy.pattern === "figure8") {
      const prevX = enemy.x;
      enemy.x = enemy.baseX + Math.sin(enemy.animTime * 1.9) * enemy.ampX;
      enemy.y = enemy.baseY + Math.sin(enemy.animTime * 3.8) * enemy.ampY;
      enemy.vx = enemy.x >= prevX ? Math.abs(enemy.vx || 1) : -Math.abs(enemy.vx || 1);
      enemy.x = Math.max(arena.bounds.left, Math.min(arena.bounds.right - enemy.width, enemy.x));
      enemy.y = Math.max(arena.bounds.top, Math.min(arena.bounds.bottom - enemy.height, enemy.y));
      continue;
    }

    // Burst-patrol walkers alternate between a brief pause and a fast surge
    let speedMultiplier = 1;
    if (enemy.pattern === "burst") {
      const phase = enemy.animTime % 2.4;
      if (phase < 0.55) {
        speedMultiplier = 0.15;
      } else if (phase < 1.25) {
        speedMultiplier = 1.95;
      }
    }

    enemy.x += enemy.vx * speedMultiplier * dt;

    // Clamp to patrol range and arena playable bounds
    const leftLimit = Math.max(arena.bounds.left, enemy.minX);
    const rightLimit = Math.min(arena.bounds.right, enemy.maxX) - enemy.width;

    if (enemy.x <= leftLimit) {
      enemy.x = leftLimit;
      enemy.vx = Math.abs(enemy.vx);
    } else if (enemy.x >= rightLimit) {
      enemy.x = rightLimit;
      enemy.vx = -Math.abs(enemy.vx);
    }

    if (enemy.type === "drone") {
      const amp = enemy.pattern === "swoop" ? 24 : 6;
      const freq = enemy.pattern === "swoop" ? 4.2 : 3.5;
      enemy.y = enemy.baseY + Math.sin(enemy.animTime * freq) * amp;
      if (enemy.y < arena.bounds.top) enemy.y = arena.bounds.top;
      if (enemy.y + enemy.height > arena.bounds.bottom) {
        enemy.y = arena.bounds.bottom - enemy.height;
      }
    }
  }
}

const gameState = {
  lastTime: 0,
  elapsedTime: 0,
  running: true,
  level: 1,
  status: "playing", // "playing" | "win" | "lose"
  totalEnemies: enemies.length,
  defeatedCount: 0,
  score: 0,
  levelCleared: false,
  levelTime: 0,
  timeLimit: 0, // 0 = no time limit (Level 1)
  feedbackText: "Move with WASD / Arrows • Press SPACE to Dash through enemies",
  feedbackColor: "#cbd5e1",
  feedbackTimer: 0,
};

function setFeedback(text, color = "#cbd5e1", duration = 2.0) {
  gameState.feedbackText = text;
  gameState.feedbackColor = color;
  gameState.feedbackTimer = duration;
}

function showLevelCompleteOverlay() {
  playSound("win");
  gameState.status = "win";
  overlayTitle.style.color = "#4ade80";
  if (gameState.level === 1) {
    overlayTitle.textContent = "Level 1 Complete!";
    overlaySubtitle.textContent = "All training enemies defeated.";
    nextLevelBtn.textContent = "Continue to Level 2";
    nextLevelBtn.style.display = "inline-block";
    replayLevelBtn.textContent = "Restart Level 1";
  } else {
    overlayTitle.textContent = `Level ${gameState.level} Victory!`;
    overlaySubtitle.textContent = "Arena cleared — nice dashing!";
    nextLevelBtn.textContent = "Play Again (Level 1)";
    nextLevelBtn.style.display = "inline-block";
    replayLevelBtn.textContent = "Replay Level 2";
  }
  finalScoreEl.textContent = String(gameState.score);
  levelCompleteOverlay.classList.remove("hidden");
}

function showGameOverOverlay(reason) {
  playSound("lose");
  gameState.status = "lose";
  gameState.levelCleared = false;
  overlayTitle.style.color = "#fb7185";
  overlayTitle.textContent = "Game Over";
  overlaySubtitle.textContent = reason;
  nextLevelBtn.style.display = "none";
  replayLevelBtn.textContent = `Restart Level ${gameState.level}`;
  finalScoreEl.textContent = String(gameState.score);
  levelCompleteOverlay.classList.remove("hidden");
}

function startLevel(levelNum) {
  gameState.level = levelNum;
  gameState.status = "playing";
  enemies.length = 0;
  enemies.push(...(levelNum === 1 ? createLevel1Enemies() : createLevel2Enemies()));
  blockers.length = 0;
  if (levelNum >= 2) {
    blockers.push(...createLevel2Blockers());
  }
  particles.length = 0;
  rings.length = 0;
  scorePopups.length = 0;
  player.x = GAME_WIDTH / 2 - player.width / 2;
  player.y = GAME_HEIGHT - GROUND_HEIGHT - player.height;
  player.vx = 0;
  player.vy = 0;
  player.facing = 1;
  player.onGround = true;
  player.coyoteTimer = 0;
  player.dropThroughTimer = 0;
  player.invulnTimer = 0;
  player.dashTimer = 0;
  player.dashAttackTimer = 0;
  player.dashCooldownTimer = 0;
  player.dashTrail.length = 0;
  player.lives = player.maxLives;
  // Level 2 shortens the effective dash window for more precise timing
  if (levelNum === 1) {
    player.dashAttackDuration = 0.14;
    player.dashCooldown = 0.45;
    gameState.timeLimit = 0;
  } else {
    player.dashAttackDuration = 0.085;
    player.dashCooldown = 0.55;
    gameState.timeLimit = 60;
  }
  gameState.totalEnemies = enemies.length;
  gameState.defeatedCount = 0;
  if (levelNum === 1) {
    gameState.score = 0;
  }
  gameState.levelCleared = false;
  gameState.levelTime = 0;
  keys.clear();
  jumpHeld = false;
  jumpBufferTimer = 0;
  levelCompleteOverlay.classList.add("hidden");
  setFeedback(
    levelNum === 1
      ? "Move with WASD / Arrows • Press SPACE to Dash through enemies"
      : "Level 2: Clear all enemies before time runs out!",
    "#cbd5e1",
    0
  );
}

function resetLevel1() {
  startLevel(gameState.level);
}

nextLevelBtn.addEventListener("click", () => {
  if (gameState.level === 1) {
    startLevel(2);
  } else {
    startLevel(1);
  }
});

replayLevelBtn.addEventListener("click", () => {
  startLevel(gameState.level);
});

hudRestartBtn.addEventListener("click", () => {
  // Always perform a full reset back to Level 1 with score 0
  startLevel(1);
  hudRestartBtn.blur();
});

const scorePopups = [];

function approach(current, target, maxDelta) {
  if (current < target) return Math.min(current + maxDelta, target);
  if (current > target) return Math.max(current - maxDelta, target);
  return target;
}

function updatePlayer(dt) {
  player.animTime += dt;

  if (jumpBufferTimer > 0) jumpBufferTimer = Math.max(0, jumpBufferTimer - dt);
  if (player.dropThroughTimer > 0) player.dropThroughTimer = Math.max(0, player.dropThroughTimer - dt);
  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  if (player.dashAttackTimer > 0) {
    player.dashAttackTimer = Math.max(0, player.dashAttackTimer - dt);
  }
  if (player.dashCooldownTimer > 0) {
    player.dashCooldownTimer = Math.max(0, player.dashCooldownTimer - dt);
  }

  // Fade out existing dash afterimages
  for (let i = player.dashTrail.length - 1; i >= 0; i--) {
    player.dashTrail[i].alpha -= dt * 5.2;
    if (player.dashTrail[i].alpha <= 0) {
      player.dashTrail.splice(i, 1);
    }
  }

  // Active dash state: high-speed horizontal burst with afterimages
  if (player.dashTimer > 0) {
    player.dashTimer = Math.max(0, player.dashTimer - dt);
    player.dashTrail.push({
      x: player.x,
      y: player.y,
      facing: player.facing,
      alpha: 0.72,
    });
    if (player.dashTrail.length > 7) {
      player.dashTrail.shift();
    }

    player.vx = player.dashDir * player.dashSpeed;
    player.vy = 0;

    player.x += player.vx * dt;
    if (player.x < arena.bounds.left) {
      player.x = arena.bounds.left;
      player.dashTimer = 0;
    }
    if (player.x + player.width > arena.bounds.right) {
      player.x = arena.bounds.right - player.width;
      player.dashTimer = 0;
    }

    // Carry slight momentum out of the dash when it finishes
    if (player.dashTimer === 0) {
      player.vx = player.dashDir * player.speed * 0.8;
      // Show brief whiff ring on unsuccessful dash attempts
      if (player.dashHitCount === 0) {
        rings.push({
          x: player.x + player.width / 2,
          y: player.y + player.height / 2,
          radius: 10,
          maxRadius: 34,
          color: "#94a3b8",
          life: 0.22,
          maxLife: 0.22,
        });
      }
    }
    return;
  }

  if (player.onGround) {
    player.coyoteTimer = COYOTE_TIME;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  const moveLeft = keys.has("arrowleft") || keys.has("a");
  const moveRight = keys.has("arrowright") || keys.has("d");
  const dropPressed = keys.has("arrowdown") || keys.has("s");

  // Responsive directional control: prefer most recently pressed key if both are held
  let dirX = 0;
  if (moveLeft && moveRight) {
    dirX = lastDirPressed;
  } else if (moveLeft) {
    dirX = -1;
  } else if (moveRight) {
    dirX = 1;
  }

  // Smooth horizontal acceleration & deceleration (snappier on ground, floatier in air)
  const targetVx = dirX * player.speed;
  const accel = player.onGround
    ? dirX !== 0
      ? player.groundAccel
      : player.groundDecel
    : dirX !== 0
    ? player.airAccel
    : player.airDecel;

  player.vx = approach(player.vx, targetVx, accel * dt);

  if (dirX !== 0) {
    player.facing = dirX;
  }

  // Jump with coyote time & jump buffering
  if (jumpBufferTimer > 0 && player.coyoteTimer > 0) {
    player.vy = -player.jumpForce;
    player.onGround = false;
    player.coyoteTimer = 0;
    jumpBufferTimer = 0;
    playSound("jump");
  }

  // Allow dropping through elevated one-way platforms
  if (dropPressed && player.onGround && player.y + player.height < arena.bounds.bottom - 2) {
    player.dropThroughTimer = 0.22;
    player.onGround = false;
    player.y += 4;
    player.vy = Math.max(player.vy, 120);
  }

  // Horizontal movement and arena boundary clamp
  player.x += player.vx * dt;
  if (player.x < arena.bounds.left) {
    player.x = arena.bounds.left;
    if (player.vx < 0) player.vx = 0;
  }
  if (player.x + player.width > arena.bounds.right) {
    player.x = arena.bounds.right - player.width;
    if (player.vx > 0) player.vx = 0;
  }

  // Vertical movement with gravity
  const prevBottom = player.y + player.height;
  player.vy += GRAVITY * dt;
  player.y += player.vy * dt;
  player.onGround = false;

  // One-way collision with elevated platforms + solid ground
  if (player.vy >= 0) {
    const newBottom = player.y + player.height;
    for (const plat of arena.platforms) {
      if (plat.type === "platform" && player.dropThroughTimer > 0) {
        continue;
      }
      const overlapsX =
        player.x + player.width > plat.x && player.x < plat.x + plat.width;
      if (overlapsX && prevBottom <= plat.y + 8 && newBottom >= plat.y) {
        player.y = plat.y - player.height;
        player.vy = 0;
        player.onGround = true;
        break;
      }
    }
  }

  // Top & bottom arena boundary clamp
  if (player.y < arena.bounds.top) {
    player.y = arena.bounds.top;
    if (player.vy < 0) player.vy = 0;
  }
  if (player.y + player.height > arena.bounds.bottom) {
    player.y = arena.bounds.bottom - player.height;
    player.vy = 0;
    player.onGround = true;
  }
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function spawnDefeatBurst(x, y, color) {
  for (let i = 0; i < 12; i++) {
    const angle = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.4;
    const speed = 120 + Math.random() * 190;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 3 + Math.random() * 4,
      color,
      life: 0.35 + Math.random() * 0.15,
      maxLife: 0.5,
    });
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
  }

  for (let i = scorePopups.length - 1; i >= 0; i--) {
    const pop = scorePopups[i];
    pop.life -= dt;
    if (pop.life <= 0) {
      scorePopups.splice(i, 1);
      continue;
    }
    pop.y -= 42 * dt;
  }

  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.life -= dt;
    if (r.life <= 0) {
      rings.splice(i, 1);
      continue;
    }
    const progress = 1 - r.life / r.maxLife;
    r.radius = 10 + (r.maxRadius - 10) * progress;
  }
}

function getPlayerHitbox() {
  // Trim slightly so collision matches the visible hunter sprite
  return {
    x: player.x + 4,
    y: player.y + 2,
    width: player.width - 8,
    height: player.height - 2,
  };
}

function getEnemyHitbox(enemy) {
  return {
    x: enemy.x + 3,
    y: enemy.y + 3,
    width: enemy.width - 6,
    height: enemy.height - 4,
  };
}

function defeatEnemy(enemy) {
  // Guard ensures each enemy is defeated and counted strictly once
  if (enemy.defeated) return;

  enemy.defeated = true;
  enemy.defeatTimer = ENEMY_DEFEAT_DURATION;
  enemy.vx = 0;
  gameState.defeatedCount += 1;

  const points = enemy.type === "drone" ? 150 : 100;
  gameState.score += points;

  if (gameState.defeatedCount >= gameState.totalEnemies) {
    gameState.levelCleared = true;
    setFeedback("All enemies defeated!", "#4ade80", 0);
    showLevelCompleteOverlay();
  } else {
    setFeedback(`Nice dash! +${points} points`, "#4ade80", 1.4);
  }

  const cx = enemy.x + enemy.width / 2;
  const cy = enemy.y + enemy.height / 2;
  const burstColor = enemy.type === "walker" ? "#fb7185" : "#fb923c";
  spawnDefeatBurst(cx, cy, burstColor);
  playSound("defeat");
  player.dashHitCount += 1;
  rings.push({
    x: cx,
    y: cy,
    radius: 12,
    maxRadius: 56,
    color: "#facc15",
    life: 0.3,
    maxLife: 0.3,
  });
  scorePopups.push({
    x: cx,
    y: cy - 8,
    text: `+${points}`,
    color: "#facc15",
    life: 0.7,
    maxLife: 0.7,
  });
}

function handleEnemyInteractions() {
  const playerBox = getPlayerHitbox();
  const dashAttackActive = player.dashAttackTimer > 0;

  if (dashAttackActive) {
    // Only during the active dash window can the player defeat enemies
    for (const enemy of enemies) {
      if (enemy.defeated) continue;
      if (rectsOverlap(playerBox, getEnemyHitbox(enemy))) {
        defeatEnemy(enemy);
      }
    }
    return;
  }

  // Outside the active dash window, normal contact applies knockback
  if (player.invulnTimer > 0 || player.dashTimer > 0) return;

  for (const enemy of enemies) {
    if (enemy.defeated) continue;
    if (rectsOverlap(playerBox, getEnemyHitbox(enemy))) {
      const playerCenterX = player.x + player.width / 2;
      const enemyCenterX = enemy.x + enemy.width / 2;
      const knockDir = playerCenterX >= enemyCenterX ? 1 : -1;

      player.vx = knockDir * 360;
      player.vy = -340;
      player.onGround = false;
      player.coyoteTimer = 0;
      player.invulnTimer = 0.85;
      player.lives = Math.max(0, player.lives - 1);
      playSound("hit");
      if (player.lives <= 0) {
        setFeedback("Out of lives!", "#fb7185", 0);
        showGameOverOverlay("You ran out of lives!");
      } else {
        setFeedback(`Ouch! ${player.lives} ${player.lives === 1 ? "life" : "lives"} left — dash with SPACE!`, "#fb7185", 1.6);
      }
      break;
    }
  }
}

function updateBlockers(dt) {
  for (const b of blockers) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (b.x <= b.minX) {
      b.x = b.minX;
      b.vx = Math.abs(b.vx);
    } else if (b.x >= b.maxX) {
      b.x = b.maxX;
      b.vx = -Math.abs(b.vx);
    }

    if (b.y <= b.minY) {
      b.y = b.minY;
      b.vy = Math.abs(b.vy);
    } else if (b.y >= b.maxY) {
      b.y = b.maxY;
      b.vy = -Math.abs(b.vy);
    }
  }
}

function handleBlockerCollisions() {
  const playerBox = getPlayerHitbox();
  for (const b of blockers) {
    if (!rectsOverlap(playerBox, b)) continue;

    const overlapLeft = playerBox.x + playerBox.width - b.x;
    const overlapRight = b.x + b.width - playerBox.x;
    const overlapTop = playerBox.y + playerBox.height - b.y;
    const overlapBottom = b.y + b.height - playerBox.y;
    const minOverlap = Math.min(overlapLeft, overlapRight, overlapTop, overlapBottom);

    if (minOverlap === overlapLeft) {
      player.x -= overlapLeft;
      player.vx = player.dashTimer > 0 ? -180 : Math.min(0, player.vx);
      player.dashTimer = 0;
    } else if (minOverlap === overlapRight) {
      player.x += overlapRight;
      player.vx = player.dashTimer > 0 ? 180 : Math.max(0, player.vx);
      player.dashTimer = 0;
    } else if (minOverlap === overlapTop) {
      player.y -= overlapTop;
      if (player.vy > 0) player.vy = 0;
      player.onGround = true;
    } else {
      player.y += overlapBottom;
      if (player.vy < 0) player.vy = 0;
    }
    playerBox.x = player.x + 4;
    playerBox.y = player.y + 2;
  }
}

function update(dt) {
  gameState.elapsedTime += dt;
  if (gameState.feedbackTimer > 0) {
    gameState.feedbackTimer = Math.max(0, gameState.feedbackTimer - dt);
    if (gameState.feedbackTimer === 0 && !gameState.levelCleared) {
      const remaining = Math.max(0, gameState.totalEnemies - gameState.defeatedCount);
      gameState.feedbackText = `Defeat ${remaining} remaining ${remaining === 1 ? "enemy" : "enemies"} using SPACE dash`;
      gameState.feedbackColor = "#cbd5e1";
    }
  }
  updateBlockers(dt);
  if (gameState.status !== "playing") {
    updateParticles(dt);
    updateEnemies(dt);
    return;
  }
  gameState.levelTime += dt;
  if (gameState.timeLimit > 0 && gameState.levelTime >= gameState.timeLimit) {
    gameState.levelTime = gameState.timeLimit;
    setFeedback("Time's up!", "#fb7185", 0);
    showGameOverOverlay("Time's up! Try dashing faster.");
    return;
  }
  updatePlayer(dt);
  handleBlockerCollisions();
  updateEnemies(dt);
  handleEnemyInteractions();
  updateParticles(dt);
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

function drawPlayer() {
  const isDashing = player.dashTimer > 0;
  const isMoving = Math.abs(player.vx) > 5;
  const idleBob = !isMoving && player.onGround ? Math.sin(player.animTime * 4) * 2.2 : 0;
  const runStride = isMoving && player.onGround ? Math.sin(player.animTime * 14) * 5 : 0;
  const scarfWave = Math.sin(player.animTime * (isMoving ? 14 : 4)) * (isMoving ? 6 : 3);

  // Draw glowing dash afterimages behind the player
  for (const ghost of player.dashTrail) {
    ctx.save();
    ctx.globalAlpha = ghost.alpha * 0.65;
    ctx.translate(ghost.x + player.width / 2, ghost.y);
    ctx.scale(ghost.facing, 1);
    ctx.transform(1, 0, -0.22, 1, 0, 0);
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.roundRect(-11, 2, 22, 38, 6);
    ctx.fill();
    ctx.restore();
  }

  const cx = player.x + player.width / 2;
  const top = player.y + (isDashing ? 0 : idleBob);

  ctx.save();
  if (!isDashing && player.invulnTimer > 0 && Math.floor(player.invulnTimer * 18) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }
  ctx.translate(cx, top);
  ctx.scale(player.facing, 1);

  if (isDashing) {
    const attackActive = player.dashAttackTimer > 0;
    // Forward skew and subtle speed streaks during dash
    ctx.transform(1, 0, -0.22, 1, 0, 0);
    ctx.shadowColor = attackActive ? "#facc15" : "#38bdf8";
    ctx.shadowBlur = attackActive ? 22 : 12;
    ctx.strokeStyle = attackActive
      ? "rgba(250, 204, 21, 0.95)"
      : "rgba(56, 189, 248, 0.7)";
    ctx.lineWidth = attackActive ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(-38, 10);
    ctx.lineTo(-14, 10);
    ctx.moveTo(-44, 22);
    ctx.lineTo(-16, 22);
    ctx.moveTo(-34, 34);
    ctx.lineTo(-12, 34);
    ctx.stroke();

    // Bright slash arc in front of the player ONLY during the active dash window
    if (attackActive) {
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(8, 22, 26, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  }

  // Flowing scarf behind the hunter
  ctx.fillStyle = "#0ea5e9";
  ctx.beginPath();
  ctx.moveTo(-4, 15);
  ctx.quadraticCurveTo(-18, 17 + scarfWave * 0.5, -24, 24 + scarfWave);
  ctx.lineTo(-19, 28 + scarfWave * 0.7);
  ctx.quadraticCurveTo(-12, 22, -4, 21);
  ctx.closePath();
  ctx.fill();

  // Legs
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(-9 + runStride, 30 - idleBob * 0.3, 7, 14);
  ctx.fillRect(2 - runStride, 30 - idleBob * 0.3, 7, 14);

  // Boots highlight
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(-9 + runStride, 41 - idleBob * 0.3, 8, 3);
  ctx.fillRect(2 - runStride, 41 - idleBob * 0.3, 8, 3);

  // Torso / armor
  ctx.fillStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.roundRect(-11, 16, 22, 16, 4);
  ctx.fill();

  // Chest core accent
  ctx.fillStyle = "#38bdf8";
  ctx.fillRect(-2, 21, 8, 4);

  // Scarf collar
  ctx.fillStyle = "#0284c7";
  ctx.beginPath();
  ctx.roundRect(-12, 13, 24, 6, 3);
  ctx.fill();

  // Head / hood
  ctx.fillStyle = "#0f172a";
  ctx.beginPath();
  ctx.roundRect(-11, 0, 22, 15, 6);
  ctx.fill();

  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Glowing visor eye
  const visorGlow = 0.8 + 0.2 * Math.sin(player.animTime * 5);
  ctx.fillStyle = `rgba(56, 189, 248, ${visorGlow.toFixed(2)})`;
  ctx.shadowColor = "#38bdf8";
  ctx.shadowBlur = 8;
  ctx.fillRect(0, 5, 10, 4);

  ctx.restore();
}

function drawParticles() {
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    ctx.restore();
  }

  for (const r of rings) {
    const alpha = Math.max(0, r.life / r.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.color === "#facc15" ? 3.5 : 2;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const pop of scorePopups) {
    const alpha = Math.max(0, pop.life / pop.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = pop.color;
    ctx.font = "700 15px system-ui, -apple-system, sans-serif";
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }
}

function formatTime(seconds) {
  const totalSec = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function drawArenaLabel() {
  const pulse = 0.65 + 0.35 * Math.sin(gameState.elapsedTime * 2.5);
  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = `rgba(148, 163, 184, ${pulse.toFixed(2)})`;
  ctx.font = "600 12px system-ui, -apple-system, sans-serif";
  const title =
    gameState.level === 1 ? "LEVEL 1 • TRAINING ARENA" : `LEVEL ${gameState.level} • COMBAT ARENA`;
  ctx.fillText(title, WALL_THICKNESS + 14, WALL_THICKNESS + 12);

  const remaining = Math.max(0, gameState.totalEnemies - gameState.defeatedCount);
  ctx.fillStyle = remaining === 0 ? "#4ade80" : "#f8fafc";
  ctx.font = "700 13px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `ENEMIES: ${remaining} / ${gameState.totalEnemies}`,
    WALL_THICKNESS + 14,
    WALL_THICKNESS + 30
  );

  // Dash cooldown indicator (top-left under enemy count)
  const cdRatio =
    player.dashCooldown > 0
      ? 1 - Math.min(1, player.dashCooldownTimer / player.dashCooldown)
      : 1;
  const cdBarX = WALL_THICKNESS + 14;
  const cdBarY = WALL_THICKNESS + 52;
  const cdBarW = 110;
  const cdReady = player.dashCooldownTimer <= 0;
  ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
  ctx.fillRect(cdBarX, cdBarY, cdBarW, 7);
  ctx.fillStyle = cdReady ? "#38bdf8" : "#64748b";
  ctx.fillRect(cdBarX, cdBarY, cdBarW * cdRatio, 7);
  ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
  ctx.lineWidth = 1;
  ctx.strokeRect(cdBarX, cdBarY, cdBarW, 7);
  ctx.fillStyle = cdReady ? "#38bdf8" : "#94a3b8";
  ctx.font = "600 11px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    cdReady ? "DASH READY" : `DASH ${player.dashCooldownTimer.toFixed(1)}s`,
    cdBarX + cdBarW + 8,
    cdBarY - 2
  );

  // Center timer (countdown on Level 2) + active dash timing bar
  ctx.textAlign = "center";
  if (gameState.timeLimit > 0) {
    const left = Math.max(0, gameState.timeLimit - gameState.levelTime);
    ctx.fillStyle = left <= 10 ? "#fb7185" : "#e2e8f0";
    ctx.font = "700 14px system-ui, -apple-system, sans-serif";
    ctx.fillText(`TIME ${formatTime(left)}`, GAME_WIDTH / 2, WALL_THICKNESS + 12);
  } else {
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 14px system-ui, -apple-system, sans-serif";
    ctx.fillText(`TIME ${formatTime(gameState.levelTime)}`, GAME_WIDTH / 2, WALL_THICKNESS + 12);
  }

  if (player.dashAttackTimer > 0) {
    ctx.fillStyle = "#facc15";
    ctx.font = "700 12px system-ui, -apple-system, sans-serif";
    ctx.fillText("DASH ACTIVE", GAME_WIDTH / 2, WALL_THICKNESS + 30);

    // Real-time shrinking bar showing exact remaining dash attack window
    const ratio = Math.max(0, player.dashAttackTimer / player.dashAttackDuration);
    const barW = 120;
    const barX = GAME_WIDTH / 2 - barW / 2;
    const barY = WALL_THICKNESS + 46;
    ctx.fillStyle = "rgba(15, 23, 42, 0.7)";
    ctx.fillRect(barX, barY, barW, 5);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(barX, barY, barW * ratio, 5);
  }

  ctx.textAlign = "right";
  ctx.fillStyle = "#facc15";
  ctx.font = "700 14px system-ui, -apple-system, sans-serif";
  ctx.fillText(`SCORE: ${gameState.score}`, GAME_WIDTH - WALL_THICKNESS - 14, WALL_THICKNESS + 30);

  // Lives indicator (top-right below score)
  const livesText = "♥ ".repeat(player.lives) + "♡ ".repeat(Math.max(0, player.maxLives - player.lives));
  ctx.fillStyle = player.lives <= 1 ? "#fb7185" : "#f43f5e";
  ctx.font = "700 13px system-ui, -apple-system, sans-serif";
  ctx.fillText(livesText.trim(), GAME_WIDTH - WALL_THICKNESS - 14, WALL_THICKNESS + 50);

  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(148, 163, 184, 0.7)";
  ctx.font = "600 12px system-ui, -apple-system, sans-serif";
  ctx.fillText("WASD / ARROWS MOVE • SPACE DASH", GAME_WIDTH - WALL_THICKNESS - 14, WALL_THICKNESS + 12);

  // Bottom instruction & live feedback strip on the ground bar
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = gameState.feedbackColor;
  ctx.font = "600 13px system-ui, -apple-system, sans-serif";
  ctx.fillText(gameState.feedbackText, GAME_WIDTH / 2, GAME_HEIGHT - GROUND_HEIGHT / 2);
  ctx.restore();
}

function drawEnemies() {
  for (const enemy of enemies) {
    const facing = enemy.vx >= 0 ? 1 : -1;
    const cx = enemy.x + enemy.width / 2;
    const cy = enemy.y + enemy.height / 2;
    const eyePulse = 0.75 + 0.25 * Math.sin(enemy.animTime * 6);

    ctx.save();
    ctx.translate(cx, cy);
    if (enemy.defeated) {
      const progress = Math.max(0, enemy.defeatTimer / ENEMY_DEFEAT_DURATION);
      ctx.globalAlpha = progress;
      ctx.rotate((1 - progress) * Math.PI * 1.2 * facing);
      const scale = 0.25 + progress * 0.85;
      ctx.scale(facing * scale, scale);
    } else {
      ctx.scale(facing, 1);
    }

    if (enemy.type === "walker") {
      const bob = Math.abs(Math.sin(enemy.animTime * 8)) * 2.5;
      const step = Math.sin(enemy.animTime * 10) * 4;

      // Legs / treads
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(-10 + step, enemy.height / 2 - 7, 7, 7);
      ctx.fillRect(3 - step, enemy.height / 2 - 7, 7, 7);

      // Chassis body
      ctx.fillStyle = "#3f1d2e";
      ctx.beginPath();
      ctx.roundRect(
        -enemy.width / 2,
        -enemy.height / 2 - bob,
        enemy.width,
        enemy.height - 5,
        6
      );
      ctx.fill();

      ctx.strokeStyle = "#f43f5e";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Top vent bar
      ctx.fillStyle = "#fb7185";
      ctx.fillRect(-8, -enemy.height / 2 + 4 - bob, 16, 2.5);

      // Glowing scanner eye
      ctx.fillStyle = `rgba(251, 113, 133, ${eyePulse.toFixed(2)})`;
      ctx.shadowColor = "#f43f5e";
      ctx.shadowBlur = 8;
      ctx.fillRect(2, -5 - bob, 9, 5);
    } else {
      // Hover drone thruster glow
      const thrust = 5 + Math.sin(enemy.animTime * 18) * 3;
      ctx.fillStyle = "rgba(249, 115, 22, 0.55)";
      ctx.beginPath();
      ctx.moveTo(-6, enemy.height / 2 - 3);
      ctx.lineTo(0, enemy.height / 2 + thrust);
      ctx.lineTo(6, enemy.height / 2 - 3);
      ctx.closePath();
      ctx.fill();

      // Side wing fins
      const wingFlap = Math.sin(enemy.animTime * 10) * 2;
      ctx.fillStyle = "#475569";
      ctx.fillRect(-enemy.width / 2 - 4, -3 + wingFlap, 6, 6);
      ctx.fillRect(enemy.width / 2 - 2, -3 - wingFlap, 6, 6);

      // Drone body
      ctx.fillStyle = "#27272a";
      ctx.beginPath();
      ctx.roundRect(
        -enemy.width / 2,
        -enemy.height / 2,
        enemy.width,
        enemy.height - 2,
        8
      );
      ctx.fill();

      ctx.strokeStyle = "#f97316";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Glowing core eye
      ctx.fillStyle = `rgba(251, 146, 60, ${eyePulse.toFixed(2)})`;
      ctx.shadowColor = "#f97316";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(5, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawBlockers() {
  for (const b of blockers) {
    ctx.save();
    // Draw subtle predefined path rail behind each moving blocker
    ctx.strokeStyle = "rgba(245, 158, 11, 0.25)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    if (b.height > b.width) {
      const cx = b.x + b.width / 2;
      ctx.moveTo(cx, b.minY + b.height / 2);
      ctx.lineTo(cx, b.maxY + b.height / 2);
    } else {
      const cy = b.y + b.height / 2;
      ctx.moveTo(b.minX + b.width / 2, cy);
      ctx.lineTo(b.maxX + b.width / 2, cy);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.fillRect(b.x + 3, b.y + 4, b.width, b.height);

    ctx.fillStyle = "#334155";
    ctx.fillRect(b.x, b.y, b.width, b.height);

    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y, b.width, b.height);

    // Hazard stripe accents
    ctx.fillStyle = "rgba(245, 158, 11, 0.7)";
    if (b.height > b.width) {
      for (let y = b.y + 10; y < b.y + b.height - 10; y += 16) {
        ctx.fillRect(b.x + 4, y, b.width - 8, 5);
      }
    } else {
      for (let x = b.x + 10; x < b.x + b.width - 10; x += 18) {
        ctx.fillRect(x, b.y + 4, 6, b.height - 8);
      }
    }
    ctx.restore();
  }
}

function render() {
  drawBackground();
  drawPlatforms();
  drawBlockers();
  drawEnemies();
  drawPlayer();
  drawParticles();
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
