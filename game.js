/**
 * ================================================================
 *  SURYAVANSHI BIRD – Flappy Bird Clone
 *  Engine: HTML5 Canvas + Vanilla JavaScript (ES Modules)
 * ================================================================
 *
 *  HOW TO RUN:
 *    1. Open index.html in a browser (use Live Server or any
 *       local HTTP server – NOT file:// due to module loading).
 *    2. Place your asset files in the SAME folder as this script.
 *    3. Update the ASSET CONFIG section below with your filenames.
 *
 *  SCREEN SIZE: 480 × 720 (logical units, scales to fill window)
 *
 *  CONTROLS:
 *    Keyboard – Spacebar
 *    Mouse    – Left Click
 *    Touch    – Tap anywhere
 * ================================================================
 */

// ================================================================
// ► SECTION 1 – ASSET CONFIGURATION
//   Replace these filenames with your actual asset filenames.
//   Set USE_PLACEHOLDER_GRAPHICS = false once you add real assets.
// ================================================================

const ASSETS = {
  // Graphics
  BIRD:       'bird.png',
  BACKGROUND: 'insert_background_filename.png',
  PIPE:       'insert_pipe_filename.png',

  // Audio
  FLAP:       'insert_flap_sound.wav',
  SCORE:      'insert_score_sound.wav',
  CRASH:      'insert_crash_sound.wav',
  BGM:        'insert_bgm.wav',
};

/**
 * Set to TRUE to use built-in procedural graphics
 * (colourful shapes) so the game is fully playable
 * without real image files yet.
 */
const USE_PLACEHOLDER_GRAPHICS = false;

// ================================================================
// ► SECTION 2 – GAME CONSTANTS
// ================================================================

const CANVAS = {
  WIDTH:  480,   // Logical width of the game world
  HEIGHT: 720,   // Logical height of the game world
};

const PHYSICS = {
  GRAVITY:        0.55,   // Pixels per frame², downward
  FLAP_FORCE:    -10.5,   // Pixels per frame, upward on flap
  MAX_FALL_SPEED: 12,     // Terminal velocity (positive = down)
  MAX_RISE_SPEED:-12,     // Max upward speed
};

const PLAYER = {
  START_X:        120,    // Fixed horizontal position
  START_Y:        240,    // Starting Y
  WIDTH:           56,    // Hitbox / sprite width  (square for face)
  HEIGHT:          56,    // Hitbox / sprite height (square for face)
  ROT_UP_DEG:     -20,    // Rotation when flapping (degrees)
  ROT_DOWN_DEG:    35,    // Rotation when falling fast (degrees)
  ROT_SPEED:        4,    // Degrees per frame rotation change
};

const PIPE = {
  WIDTH:            70,
  GAP:             175,    // Gap between top & bottom pipe
  SPEED:             3.2,  // Pixels per frame moving left
  SPAWN_INTERVAL:  1600,   // Milliseconds between spawns
  MIN_TOP_HEIGHT:    80,   // Min pixels for the top pipe cap
  MAX_TOP_HEIGHT:   390,   // Max pixels for top pipe (controls gap range)
  COLOR_BODY:     '#38c175',
  COLOR_CAP:      '#27ae60',
  CAP_HEIGHT:       28,    // Height of pipe cap visual
};

const BG = {
  SCROLL_SPEED: 1.2,       // Background parallax scroll speed
  COLOR_SKY:    '#1a1a3e',
  COLOR_GROUND: '#2d5a1b',
  GROUND_H:      70,       // Ground strip height in pixels
};

const STAR_COUNT = 80;     // Number of background stars

// ================================================================
// ► SECTION 3 – STATE MANAGEMENT
// ================================================================

/**
 * Game can be in one of three states:
 *   'START'    – shows start screen, bird hovers
 *   'PLAYING'  – active gameplay loop
 *   'GAMEOVER' – game over screen, everything frozen
 */
let gameState = 'START';

// ----------------------------------------------------------------
// Bird state
// ----------------------------------------------------------------
const bird = {
  x:        PLAYER.START_X,
  y:        PLAYER.START_Y,
  vy:       0,             // Vertical velocity
  rotation: 0,             // Current rotation in degrees
  frame:    0,             // Animation frame index (for sprites)
  frameTimer: 0,           // Counts up to flip animation frame
  FRAME_RATE: 8,           // Frames between animation flips
  alive:    true,
};

// ----------------------------------------------------------------
// Pipes array  –  each entry: { x, topH, scored }
// ----------------------------------------------------------------
let pipes = [];

// ----------------------------------------------------------------
// Score
// ----------------------------------------------------------------
let score     = 0;
let bestScore = 0;

// ----------------------------------------------------------------
// Background scroll offset
// ----------------------------------------------------------------
let bgX = 0;

// ----------------------------------------------------------------
// Pipe spawn timer
// ----------------------------------------------------------------
let lastPipeTime = 0;

// ----------------------------------------------------------------
// Stars (generated once for the placeholder sky)
// ----------------------------------------------------------------
let stars = [];

// ----------------------------------------------------------------
// DOM references
// ----------------------------------------------------------------
const canvas  = document.getElementById('gameCanvas');
const ctx     = canvas.getContext('2d');

const screenStart    = document.getElementById('screen-start');
const screenHUD      = document.getElementById('screen-hud');
const screenGameover = document.getElementById('screen-gameover');
const scoreValue     = document.getElementById('score-value');
const finalScore     = document.getElementById('final-score');
const bestScoreEl    = document.getElementById('best-score');

// ================================================================
// ► SECTION 4 – ASSET LOADER
// ================================================================

const Images = {};   // Loaded HTMLImageElement objects
const Sounds = {};   // Loaded AudioBuffer / HTMLAudioElement objects

/**
 * Loads all images defined in ASSETS.
 * If USE_PLACEHOLDER_GRAPHICS is true, images are skipped
 * and we fall through to procedural drawing.
 */
function loadImages() {
  if (USE_PLACEHOLDER_GRAPHICS) return Promise.resolve();

  const promises = Object.entries(ASSETS)
    .filter(([key]) => ['BIRD', 'BACKGROUND', 'PIPE'].includes(key))
    .map(([key, src]) => new Promise((resolve) => {
      const img = new Image();
      img.src = src;
      img.onload = () => { Images[key] = img; resolve(); };
      img.onerror = () => {
        console.warn(`[Asset] Could not load image: ${src}. Using placeholder.`);
        resolve(); // Gracefully fall back
      };
    }));

  return Promise.all(promises);
}

/**
 * Loads all sounds. Uses HTMLAudioElement for simplicity
 * (works with both .wav and .mp3 without needing AudioContext).
 */
function loadSounds() {
  const soundKeys = ['FLAP', 'SCORE', 'CRASH', 'BGM'];

  soundKeys.forEach((key) => {
    try {
      const audio = new Audio(ASSETS[key]);
      audio.preload = 'auto';
      if (key === 'BGM') {
        audio.loop   = true;
        audio.volume = 0.45;
      } else {
        audio.volume = 0.75;
      }
      Sounds[key] = audio;
    } catch (e) {
      console.warn(`[Sound] Could not set up sound: ${ASSETS[key]}`);
    }
  });
}

/** Play a sound effect (cloned so overlapping is possible). */
function playSound(key) {
  const snd = Sounds[key];
  if (!snd) return;

  if (key === 'BGM') {
    // BGM: just play/pause, no cloning
    if (snd.paused) snd.play().catch(() => {});
  } else {
    // SFX: clone so they can overlap
    try {
      const clone = snd.cloneNode();
      clone.volume = snd.volume;
      clone.play().catch(() => {});
    } catch(e) {}
  }
}

/** Stop a sound (used mainly for BGM). */
function stopSound(key) {
  const snd = Sounds[key];
  if (snd && !snd.paused) {
    snd.pause();
    snd.currentTime = 0;
  }
}

// ================================================================
// ► SECTION 5 – CANVAS RESIZE HANDLER
// ================================================================

/**
 * Keeps the canvas pixel dimensions matching the window,
 * using a transform scale to maintain the logical 480×720 world.
 */
let scale = 1;
let offsetX = 0;
let offsetY = 0;

function resizeCanvas() {
  const ww = window.innerWidth;
  const wh = window.innerHeight;

  // Scale to fit, maintaining aspect ratio
  const scaleX = ww / CANVAS.WIDTH;
  const scaleY = wh / CANVAS.HEIGHT;
  scale   = Math.min(scaleX, scaleY);

  canvas.width  = ww;
  canvas.height = wh;

  // Centre offsets if pillarboxed / letterboxed
  offsetX = (ww - CANVAS.WIDTH  * scale) / 2;
  offsetY = (wh - CANVAS.HEIGHT * scale) / 2;
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ================================================================
// ► SECTION 6 – STAR GENERATOR (placeholder background detail)
// ================================================================

function generateStars() {
  stars = [];
  for (let i = 0; i < STAR_COUNT; i++) {
    stars.push({
      x:    Math.random() * CANVAS.WIDTH,
      y:    Math.random() * (CANVAS.HEIGHT - BG.GROUND_H - 50),
      r:    Math.random() * 1.5 + 0.4,
      a:    Math.random() * 0.8 + 0.2,  // opacity
      twinkleSpeed: Math.random() * 0.04 + 0.01,
      twinklePhase: Math.random() * Math.PI * 2,
    });
  }
}

// ================================================================
// ► SECTION 7 – DRAWING FUNCTIONS
// ================================================================

/**
 * Renders the background.
 * Uses real image if loaded, else draws a gradient sky + ground.
 */
function drawBackground() {
  if (!USE_PLACEHOLDER_GRAPHICS && Images.BACKGROUND) {
    // Tile / scroll the background image
    const imgW = Images.BACKGROUND.naturalWidth || CANVAS.WIDTH;
    let drawX  = bgX % imgW;
    if (drawX > 0) drawX -= imgW;
    while (drawX < CANVAS.WIDTH) {
      ctx.drawImage(Images.BACKGROUND, drawX, 0, imgW, CANVAS.HEIGHT);
      drawX += imgW;
    }
    return;
  }

  // ---- Placeholder: gradient sky ----
  const skyGrad = ctx.createLinearGradient(0, 0, 0, CANVAS.HEIGHT - BG.GROUND_H);
  skyGrad.addColorStop(0,    '#080820');
  skyGrad.addColorStop(0.45, '#1a1a4e');
  skyGrad.addColorStop(1,    '#2c2c80');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, CANVAS.WIDTH, CANVAS.HEIGHT - BG.GROUND_H);

  // Stars
  const t = performance.now() / 1000;
  stars.forEach(s => {
    const alpha = s.a * (0.6 + 0.4 * Math.sin(t * s.twinkleSpeed + s.twinklePhase));
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.fill();
  });

  // Horizon glow
  const horizGrad = ctx.createLinearGradient(0, CANVAS.HEIGHT - BG.GROUND_H - 80, 0, CANVAS.HEIGHT - BG.GROUND_H);
  horizGrad.addColorStop(0, 'rgba(80,180,255,0)');
  horizGrad.addColorStop(1, 'rgba(80,220,180,0.18)');
  ctx.fillStyle = horizGrad;
  ctx.fillRect(0, CANVAS.HEIGHT - BG.GROUND_H - 80, CANVAS.WIDTH, 80);

  // Ground strip
  const groundGrad = ctx.createLinearGradient(0, CANVAS.HEIGHT - BG.GROUND_H, 0, CANVAS.HEIGHT);
  groundGrad.addColorStop(0, '#2a7a1f');
  groundGrad.addColorStop(1, '#163d0e');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, CANVAS.HEIGHT - BG.GROUND_H, CANVAS.WIDTH, BG.GROUND_H);

  // Ground highlight line
  ctx.fillStyle = 'rgba(80,220,80,0.25)';
  ctx.fillRect(0, CANVAS.HEIGHT - BG.GROUND_H, CANVAS.WIDTH, 3);
}

/**
 * Draws a single pipe (top or bottom).
 * @param {number} x      - Left edge x
 * @param {number} y      - Top edge y
 * @param {number} height - Height of the pipe body
 * @param {boolean} isTop - True = top pipe (cap faces downward)
 */
function drawPipe(x, y, height, isTop) {
  if (!USE_PLACEHOLDER_GRAPHICS && Images.PIPE) {
    ctx.save();
    if (isTop) {
      // Flip the image vertically for the top pipe
      ctx.translate(x + PIPE.WIDTH / 2, y + height / 2);
      ctx.scale(1, -1);
      ctx.drawImage(Images.PIPE, -PIPE.WIDTH / 2, -height / 2, PIPE.WIDTH, height);
    } else {
      ctx.drawImage(Images.PIPE, x, y, PIPE.WIDTH, height);
    }
    ctx.restore();
    return;
  }

  // ---- Placeholder pipe drawing ----
  const capY = isTop ? y + height - PIPE.CAP_HEIGHT : y;

  // Pipe body gradient
  const bodyGrad = ctx.createLinearGradient(x, 0, x + PIPE.WIDTH, 0);
  bodyGrad.addColorStop(0,    '#1a7a3a');
  bodyGrad.addColorStop(0.3,  '#38c175');
  bodyGrad.addColorStop(0.7,  '#2ecc71');
  bodyGrad.addColorStop(1,    '#148a3a');
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(x, y, PIPE.WIDTH, height);

  // Pipe cap
  const capGrad = ctx.createLinearGradient(x - 6, 0, x + PIPE.WIDTH + 6, 0);
  capGrad.addColorStop(0,   '#1a6a30');
  capGrad.addColorStop(0.3, '#27ae60');
  capGrad.addColorStop(0.7, '#2ecc71');
  capGrad.addColorStop(1,   '#1a6a30');
  ctx.fillStyle = capGrad;
  ctx.fillRect(x - 6, capY, PIPE.WIDTH + 12, PIPE.CAP_HEIGHT);

  // Highlight stripe
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x + 8, y, 10, height);
  ctx.fillRect(x + 2, capY, 8, PIPE.CAP_HEIGHT);

  // Outline
  ctx.strokeStyle = 'rgba(0,0,0,0.4)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 6, capY, PIPE.WIDTH + 12, PIPE.CAP_HEIGHT);
  ctx.strokeRect(x, y, PIPE.WIDTH, height);
}

/**
 * Draws all pipes in the pipes array.
 */
function drawPipes() {
  pipes.forEach(pipe => {
    // Top pipe:  from 0 down to pipe.topH
    drawPipe(pipe.x, 0, pipe.topH, true);

    // Bottom pipe: from (topH + gap) down to the ground
    const bottomY = pipe.topH + PIPE.GAP;
    const bottomH = CANVAS.HEIGHT - BG.GROUND_H - bottomY;
    drawPipe(pipe.x, bottomY, bottomH, false);
  });
}

/**
 * Draws the ground on top of everything else (so pipes
 * that go off the bottom look natural).
 */
function drawGround() {
  // Thin decorative grass tufts via scrolling offset
  const grassX = (bgX * 1.5) % 60;

  ctx.fillStyle = '#163d0e';
  ctx.fillRect(0, CANVAS.HEIGHT - BG.GROUND_H + 3, CANVAS.WIDTH, BG.GROUND_H);

  // Simple repeating grass silhouette
  ctx.fillStyle = '#2a7a1f';
  for (let gx = -grassX; gx < CANVAS.WIDTH + 60; gx += 60) {
    ctx.beginPath();
    ctx.moveTo(gx, CANVAS.HEIGHT - BG.GROUND_H + 3);
    ctx.quadraticCurveTo(gx + 10, CANVAS.HEIGHT - BG.GROUND_H - 8, gx + 20, CANVAS.HEIGHT - BG.GROUND_H + 3);
    ctx.quadraticCurveTo(gx + 30, CANVAS.HEIGHT - BG.GROUND_H - 12, gx + 40, CANVAS.HEIGHT - BG.GROUND_H + 3);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Draws the bird (player sprite).
 * Applies rotation and animation frame.
 */
function drawBird() {
  ctx.save();

  // Move origin to bird centre
  const cx = bird.x + PLAYER.WIDTH  / 2;
  const cy = bird.y + PLAYER.HEIGHT / 2;
  ctx.translate(cx, cy);
  ctx.rotate((bird.rotation * Math.PI) / 180);

  if (!USE_PLACEHOLDER_GRAPHICS && Images.BIRD) {
    // ---- PREMIUM FACE SPRITE (Circular Clip) ----
    const r = PLAYER.WIDTH / 2;

    // 1. Draw a soft outer glow
    const glow = ctx.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 1.25);
    glow.addColorStop(0, 'rgba(255, 205, 60, 0.4)');
    glow.addColorStop(1, 'rgba(255, 205, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2);
    ctx.fill();

    // 2. Create the circular clip path for the face
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();

    // 3. Draw the face image scaled to fill the circle
    // We assume the face is roughly centered in the user's photo
    ctx.drawImage(
      Images.BIRD,
      -r, -r, PLAYER.WIDTH, PLAYER.HEIGHT
    );

    // 4. Draw a nice gold border/ring
    ctx.restore(); // Undo clip for the border
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((bird.rotation * Math.PI) / 180);
    ctx.strokeStyle = '#ffcd3c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // ---- Placeholder bird (fallback) ----
    const hw = PLAYER.WIDTH  / 2;
    const hh = PLAYER.HEIGHT / 2;

    // Body glow
    const glowGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, hw * 1.4);
    glowGrad.addColorStop(0,   'rgba(255,200,60,0.35)');
    glowGrad.addColorStop(1,   'rgba(255,100,0,0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, hw * 1.4, hh * 1.4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body
    const bodyGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, hw);
    bodyGrad.addColorStop(0,   '#ffe06b');
    bodyGrad.addColorStop(0.5, '#ffaa00');
    bodyGrad.addColorStop(1,   '#cc6600');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wing
    const wingOffsets = [-8, -2, 6];
    const wingY = wingOffsets[bird.frame % 3];
    ctx.fillStyle = '#ff8c00';
    ctx.beginPath();
    ctx.ellipse(-4, wingY, 10, 7, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // Face details for placeholder
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(hw * 0.4, -hh * 0.25, 7, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a2e';
    ctx.beginPath();
    ctx.ellipse(hw * 0.4 + 1.5, -hh * 0.25, 3.5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5500';
    ctx.beginPath();
    ctx.moveTo(hw * 0.85, 0); ctx.lineTo(hw + 10, -3); ctx.lineTo(hw + 10, 5);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws the score on the HUD via the DOM element (updated each frame).
 * Also draws tiny score popup on the canvas when points are scored.
 */
function updateScoreDisplay() {
  scoreValue.textContent = score;
}

// Score popup particles
let scorePopups = [];

function spawnScorePopup() {
  scorePopups.push({
    x:     CANVAS.WIDTH / 2,
    y:     80,
    vy:   -2,
    alpha: 1,
    life:  1,
  });
}

function drawScorePopups() {
  scorePopups = scorePopups.filter(p => p.life > 0);
  scorePopups.forEach(p => {
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = '#ffcd3c';
    ctx.font = 'bold 28px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('+1', p.x, p.y);
    ctx.restore();

    p.y    += p.vy;
    p.alpha -= 0.025;
    p.life  -= 0.025;
  });
}

// ================================================================
// ► SECTION 8 – PHYSICS & GAME LOGIC
// ================================================================

/**
 * Called every frame. Updates bird position and rotation.
 */
function updateBird(dt) {
  if (gameState !== 'PLAYING') {
    // Hovering idle animation on start screen
    if (gameState === 'START') {
      bird.y = PLAYER.START_Y + Math.sin(performance.now() / 500) * 8;
      bird.rotation = 0;
      animateBirdWings();
    }
    return;
  }

  // Apply gravity
  bird.vy += PHYSICS.GRAVITY;

  // Clamp vertical velocity
  bird.vy = Math.max(PHYSICS.MAX_RISE_SPEED,
            Math.min(PHYSICS.MAX_FALL_SPEED, bird.vy));

  bird.y += bird.vy;

  // Rotation: lerp toward target based on vy
  const targetRot = bird.vy < 0
    ? PLAYER.ROT_UP_DEG
    : Math.min(PLAYER.ROT_DOWN_DEG, bird.vy * 4);

  bird.rotation += (targetRot - bird.rotation) * 0.12;

  // Wing animation
  animateBirdWings();
}

function animateBirdWings() {
  bird.frameTimer++;
  if (bird.frameTimer >= bird.FRAME_RATE) {
    bird.frameTimer = 0;
    bird.frame = (bird.frame + 1) % 3;
  }
}

/**
 * Spawns a new pipe pair at the right edge of the screen.
 */
function spawnPipe() {
  const topH = PIPE.MIN_TOP_HEIGHT +
    Math.random() * (PIPE.MAX_TOP_HEIGHT - PIPE.MIN_TOP_HEIGHT);

  pipes.push({
    x:      CANVAS.WIDTH + 10,  // Just off-screen right
    topH:   topH,
    scored: false,              // Prevent double-scoring
  });
}

/**
 * Moves all pipes to the left, checks scoring, and despawns.
 */
function updatePipes(now) {
  if (gameState !== 'PLAYING') return;

  // Spawn new pipes on interval
  if (now - lastPipeTime > PIPE.SPAWN_INTERVAL) {
    spawnPipe();
    lastPipeTime = now;
  }

  pipes.forEach(pipe => {
    pipe.x -= PIPE.SPEED;

    // Score: player's right edge passed the pipe's right edge
    if (!pipe.scored && pipe.x + PIPE.WIDTH < bird.x) {
      pipe.scored = true;
      score++;
      updateScoreDisplay();
      spawnScorePopup();
      playSound('SCORE');
    }
  });

  // Remove pipes that have gone off the left side
  pipes = pipes.filter(pipe => pipe.x + PIPE.WIDTH + 10 > 0);
}

/**
 * Scrolls the background (parallax).
 */
function updateBackground() {
  if (gameState === 'PLAYING') {
    bgX -= BG.SCROLL_SPEED;
  }
}

// ================================================================
// ► SECTION 9 – COLLISION DETECTION
// ================================================================

/**
 * Returns true if the bird is colliding with anything lethal.
 * Uses AABB (axis-aligned bounding box) with small inset margin.
 */
function checkCollisions() {
  const MARGIN = 5;  // Pixels of forgiveness on each side
  const bLeft   = bird.x + MARGIN;
  const bRight  = bird.x + PLAYER.WIDTH  - MARGIN;
  const bTop    = bird.y + MARGIN;
  const bBottom = bird.y + PLAYER.HEIGHT - MARGIN;

  // Ground collision
  if (bBottom >= CANVAS.HEIGHT - BG.GROUND_H) return true;

  // Ceiling collision
  if (bTop <= 0) return true;

  // Pipe collision
  for (const pipe of pipes) {
    const pLeft   = pipe.x;
    const pRight  = pipe.x + PIPE.WIDTH;

    // Check horizontal overlap first (cheaper)
    if (bRight <= pLeft || bLeft >= pRight) continue;

    // Top pipe collision (0 to pipe.topH)
    if (bTop <= pipe.topH) return true;

    // Bottom pipe collision
    const bottomPipeTop = pipe.topH + PIPE.GAP;
    if (bBottom >= bottomPipeTop) return true;
  }

  return false;
}

// ================================================================
// ► SECTION 10 – INPUT HANDLING
// ================================================================

/**
 * Handles flap: applies upward velocity.
 * Works for any game state trigger.
 */
function handleFlap() {
  if (gameState === 'START') {
    startGame();
    return;
  }

  if (gameState === 'GAMEOVER') {
    restartGame();
    return;
  }

  if (gameState === 'PLAYING' && bird.alive) {
    bird.vy = PHYSICS.FLAP_FORCE;
    playSound('FLAP');
  }
}

// Keyboard
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    e.preventDefault();
    handleFlap();
  }
});

// Mouse
canvas.addEventListener('mousedown', (e) => {
  if (e.button === 0) handleFlap();
});

// Touch (mobile)
canvas.addEventListener('touchstart', (e) => {
  e.preventDefault();
  handleFlap();
}, { passive: false });

// ================================================================
// ► SECTION 11 – GAME STATE TRANSITIONS
// ================================================================

/**
 * Transitions from START → PLAYING.
 */
function startGame() {
  gameState = 'PLAYING';

  // Reset bird
  bird.x        = PLAYER.START_X;
  bird.y        = PLAYER.START_Y;
  bird.vy       = 0;
  bird.rotation = 0;
  bird.alive    = true;

  // Give the very first flap immediately
  bird.vy = PHYSICS.FLAP_FORCE;
  playSound('FLAP');

  // Reset environment
  pipes        = [];
  score        = 0;
  bgX          = 0;
  lastPipeTime = performance.now() - PIPE.SPAWN_INTERVAL + 800; // spawn first pipe soon
  scorePopups  = [];

  updateScoreDisplay();
  playSound('BGM');

  // Show HUD
  showScreen('HUD');
}

/**
 * Transitions PLAYING → GAMEOVER.
 */
function triggerGameOver() {
  if (gameState !== 'PLAYING') return;

  gameState  = 'GAMEOVER';
  bird.alive = false;

  stopSound('BGM');
  playSound('CRASH');

  // Update best score
  if (score > bestScore) bestScore = score;

  finalScore.textContent = score;
  bestScoreEl.textContent = bestScore;

  // Short delay before showing game over screen (feels more dramatic)
  setTimeout(() => {
    showScreen('GAMEOVER');
  }, 600);
}

/**
 * Restarts the game from the GAMEOVER state.
 */
function restartGame() {
  // Reset everything
  gameState    = 'PLAYING';
  bird.x       = PLAYER.START_X;
  bird.y       = PLAYER.START_Y;
  bird.vy      = PHYSICS.FLAP_FORCE;
  bird.rotation= 0;
  bird.alive   = true;

  pipes        = [];
  score        = 0;
  bgX          = 0;
  lastPipeTime = performance.now() - PIPE.SPAWN_INTERVAL + 800;
  scorePopups  = [];

  updateScoreDisplay();
  playSound('FLAP');
  playSound('BGM');

  showScreen('HUD');
}

// ================================================================
// ► SECTION 12 – SCREEN / UI MANAGEMENT
// ================================================================

/**
 * Shows one screen (START | HUD | GAMEOVER) and hides others.
 * @param {'START'|'HUD'|'GAMEOVER'} which
 */
function showScreen(which) {
  screenStart   .classList.toggle('active', which === 'START');
  screenHUD     .classList.toggle('active', which === 'HUD');
  screenGameover.classList.toggle('active', which === 'GAMEOVER');
}

// ================================================================
// ► SECTION 13 – MAIN GAME LOOP
// ================================================================

let lastTimestamp = 0;

/**
 * The main animation loop.  Called every frame by requestAnimationFrame.
 * @param {number} timestamp - milliseconds from page load
 */
function gameLoop(timestamp) {
  // Delta time (capped at 50ms to avoid spiral-of-death after tab switch)
  const dt = Math.min(timestamp - lastTimestamp, 50);
  lastTimestamp = timestamp;

  // ---- Clear canvas ----
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);

  // ---- Update logic ----
  updateBackground();
  updateBird(dt);
  updatePipes(timestamp);

  // ---- Collision check (only during play) ----
  if (gameState === 'PLAYING' && bird.alive) {
    if (checkCollisions()) {
      triggerGameOver();
    }
  }

  // ---- Render ----
  drawBackground();
  drawPipes();
  drawGround();
  drawBird();
  drawScorePopups();

  ctx.restore();

  // ---- Continue loop ----
  requestAnimationFrame(gameLoop);
}

// ================================================================
// ► SECTION 14 – INITIALISATION
// ================================================================

async function init() {
  generateStars();
  loadSounds();

  await loadImages();

  // Start on the START screen
  showScreen('START');
  gameState = 'START';

  // Set bird to hovering position
  bird.x = PLAYER.START_X;
  bird.y = PLAYER.START_Y;
  bird.vy = 0;
  bird.rotation = 0;

  // Kick off the loop
  requestAnimationFrame(gameLoop);
}

init();
