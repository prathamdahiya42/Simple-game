/**
 * ================================================================
 *  RAVI THE MEME MASTER – Flappy Bird Clone (Reskin)
 *  Engine: HTML5 Canvas + Vanilla JavaScript (ES Modules)
 * ================================================================
 *
 *  HOW TO RUN:
 *    1. Open index.html in a browser (use Live Server or any
 *       local HTTP server – NOT file:// due to module loading).
 *    2. Place your asset files in the assets/ folder.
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
// ================================================================

const ASSETS = {
  // Graphics (bird is now a DOM <img>, not canvas-drawn)
  BIRD_GIF:   'assets/ravi-kishan-ravi-kishan-meme.gif',
  PIPE:       'insert_pipe_filename.png',

  // Background images (cycled randomly each game)
  BG_IMAGES: [
    'assets/Image1.png',
    'assets/Image2.png',
    'assets/Image3.png',
    'assets/Image4.png',
  ],

  // Banners
  BANNER_TOP_1: 'assets/kaam01.png',
  BANNER_TOP_2: 'assets/kaam02.png',
  BANNER_BOTTOM: 'assets/daam01.png',

  // Money trail SVGs
  NOTE_500:    'assets/500-note.svg',
  NOTE_DOLLAR: 'assets/dollar-note.svg',

  // Audio assets (exact case-sensitive filenames)
  BGM: 'assets/SOUND/BG.MP3',
  JUMP_SOUNDS: [
    'assets/SOUND/JUMP01.MP3',
    'assets/SOUND/JUMP02.MP3',
    'assets/SOUND/JUMP03.MP3',
    'assets/SOUND/JUMP04.MP3',
    'assets/SOUND/JUMP05.MP3',
    'assets/SOUND/JUMP06.MP3',
  ],
  OUT_SOUNDS: [
    'assets/SOUND/OUT01.MP3',
    'assets/SOUND/OUT02.MP3',
  ],
};

/**
 * Set to TRUE to use built-in procedural graphics
 * (colourful shapes) so the game is fully playable
 * without real image files yet.
 */
const USE_PLACEHOLDER_GRAPHICS = false;

// ================================================================
// ► SECTION 2 – GAME CONSTANTS (EASIER DIFFICULTY)
// ================================================================

const CANVAS = {
  WIDTH:  480,   // Logical width (adapts to viewport on resize)
  HEIGHT: 720,   // Logical height (fixed reference)
};

const PHYSICS = {
  GRAVITY:        0.42,   // Pixels per frame², downward  (was 0.55)
  FLAP_FORCE:    -9.2,    // Pixels per frame, upward     (was -10.5)
  MAX_FALL_SPEED: 10,     // Terminal velocity             (was 12)
  MAX_RISE_SPEED:-10,     // Max upward speed              (was -12)
};

const PLAYER = {
  START_X:        120,    // Fixed horizontal position
  START_Y:        240,    // Starting Y
  WIDTH:           56,    // Hitbox width  (collision only)
  HEIGHT:          56,    // Hitbox height (collision only)
  VISUAL_SIZE:     64,    // DOM GIF visual size (slightly bigger)
  ROT_UP_DEG:     -20,    // Rotation when flapping (degrees)
  ROT_DOWN_DEG:    35,    // Rotation when falling fast (degrees)
  ROT_SPEED:        4,    // Degrees per frame rotation change
};

const PIPE = {
  WIDTH:            70,
  GAP:             220,    // Gap between top & bottom pipe  (was 175)
  SPEED:             2.4,  // Pixels per frame moving left   (was 3.2)
  SPAWN_INTERVAL:  2000,   // Milliseconds between spawns    (was 1600)
  MIN_TOP_HEIGHT:    80,   // Min pixels for the top pipe cap
  MAX_TOP_HEIGHT:   340,   // Max pixels for top pipe (adjusted for bigger gap)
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

const BANNER_TOP_H  = 55;  // Height of the top banner strip
const BANNER_BOT_H  = 55;  // Height of the bottom banner strip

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
// Background scroll offset & current bg image index
// ----------------------------------------------------------------
let bgX = 0;
let currentBgIndex = 0;

// ----------------------------------------------------------------
// Pipe spawn timer
// ----------------------------------------------------------------
let lastPipeTime = 0;

// ----------------------------------------------------------------
// Stars (generated once for the placeholder sky)
// ----------------------------------------------------------------
let stars = [];

// ----------------------------------------------------------------
// Money trail state (two trailing note icons)
// ----------------------------------------------------------------
const moneyTrail = [
  { x: PLAYER.START_X, y: PLAYER.START_Y - 14, rot: 0, lagFactor: 0.08, yOffset: -14 },   // 500 note
  { x: PLAYER.START_X, y: PLAYER.START_Y + 16, rot: 0, lagFactor: 0.12, yOffset: 16 },     // dollar note
];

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

// Bird GIF DOM element
const birdGif = document.getElementById('bird-gif');
let birdGifLoaded = false;

// Check if GIF loaded successfully
if (birdGif) {
  if (birdGif.complete && birdGif.naturalWidth > 0) {
    birdGifLoaded = true;
    birdGif.style.display = 'block';
  } else {
    birdGif.onload = () => {
      birdGifLoaded = true;
      birdGif.style.display = 'block';
    };
    birdGif.onerror = () => {
      birdGifLoaded = false;
      birdGif.style.display = 'none';
      console.warn('[Asset] Bird GIF failed to load – using placeholder.');
    };
  }
}

// ================================================================
// ► SECTION 4 – ASSET LOADER
// ================================================================

const Images = {};   // Loaded HTMLImageElement objects
const Sounds = {};   // Loaded AudioBuffer / HTMLAudioElement objects

/**
 * Loads all images: background array, banners, money trail SVGs.
 * Bird is handled as a DOM element (not canvas), so not loaded here.
 */
function loadImages() {
  if (USE_PLACEHOLDER_GRAPHICS) return Promise.resolve();

  const promises = [];

  // --- Background images (array) ---
  Images.BG_LIST = [];
  ASSETS.BG_IMAGES.forEach((src, i) => {
    promises.push(new Promise((resolve) => {
      const img = new Image();
      img.src = src;
      img.onload = () => { Images.BG_LIST[i] = img; resolve(); };
      img.onerror = () => {
        console.warn(`[Asset] Could not load bg image: ${src}`);
        resolve();
      };
    }));
  });

  // --- Pipe image ---
  promises.push(new Promise((resolve) => {
    const img = new Image();
    img.src = ASSETS.PIPE;
    img.onload = () => { Images.PIPE = img; resolve(); };
    img.onerror = () => { resolve(); };
  }));

  // --- Banner images ---
  const bannerEntries = [
    ['BANNER_TOP_1', ASSETS.BANNER_TOP_1],
    ['BANNER_TOP_2', ASSETS.BANNER_TOP_2],
    ['BANNER_BOTTOM', ASSETS.BANNER_BOTTOM],
  ];
  bannerEntries.forEach(([key, src]) => {
    promises.push(new Promise((resolve) => {
      const img = new Image();
      img.src = src;
      img.onload = () => { Images[key] = img; resolve(); };
      img.onerror = () => {
        console.warn(`[Asset] Could not load banner: ${src}`);
        resolve();
      };
    }));
  });

  // --- Money trail SVGs ---
  const noteEntries = [
    ['NOTE_500', ASSETS.NOTE_500],
    ['NOTE_DOLLAR', ASSETS.NOTE_DOLLAR],
  ];
  noteEntries.forEach(([key, src]) => {
    promises.push(new Promise((resolve) => {
      const img = new Image();
      img.src = src;
      img.onload = () => { Images[key] = img; resolve(); };
      img.onerror = () => {
        console.warn(`[Asset] Could not load note SVG: ${src}`);
        resolve();
      };
    }));
  });

  return Promise.all(promises);
}

// ================================================================
// ► AUDIO CONTROLLER SYSTEM
// ================================================================

const bgAudio = new Audio(ASSETS.BGM);
bgAudio.loop = true;
bgAudio.volume = 0.55;

const JUMP_SOUNDS = ASSETS.JUMP_SOUNDS;
const jumpAudio = new Audio();
jumpAudio.volume = 0.75; // slightly under BGM so it doesn't compete

const OUT_SOUNDS = ASSETS.OUT_SOUNDS;
const outAudio = new Audio();
outAudio.volume = 0.85;

function loadSounds() {
  bgAudio.preload = 'auto';
  jumpAudio.preload = 'auto';
  outAudio.preload = 'auto';
}

function startBGM() {
  bgAudio.currentTime = 0;
  bgAudio.play().catch(() => {});
}

function stopBGM() {
  if (!bgAudio.paused) {
    bgAudio.pause();
    bgAudio.currentTime = 0;
  }
}

/**
 * Plays a random jump sound with single voice hard cut (no overlapping jump sounds).
 */
function playJump() {
  if (!jumpAudio.paused) {
    jumpAudio.pause();
    jumpAudio.currentTime = 0; // hard cut, no fade, no overlap
  }
  jumpAudio.src = JUMP_SOUNDS[Math.floor(Math.random() * JUMP_SOUNDS.length)];
  jumpAudio.currentTime = 0;
  jumpAudio.play().catch(() => {});
}

/**
 * Plays a random game-over sound and cuts off any remaining jump sound.
 */
function playGameOverSound() {
  if (!jumpAudio.paused) {
    jumpAudio.pause();
    jumpAudio.currentTime = 0;
  }
  if (!outAudio.paused) {
    outAudio.pause();
    outAudio.currentTime = 0;
  }
  outAudio.src = OUT_SOUNDS[Math.floor(Math.random() * OUT_SOUNDS.length)];
  outAudio.currentTime = 0;
  outAudio.play().catch(() => {});
}

// ================================================================
// ► SECTION 5 – CANVAS RESIZE HANDLER
// ================================================================

/**
 * Adapts the logical canvas width to match the viewport's aspect
 * ratio so the game fills the entire screen on ANY device —
 * desktop landscape, tablet, or phone portrait. No black bars.
 * Height stays fixed at 720; width stretches to match.
 */
let scale = 1;
let offsetX = 0;
let offsetY = 0;

function resizeCanvas() {
  const ww = window.innerWidth;
  const wh = window.innerHeight;

  // Adapt logical width to viewport aspect ratio (height stays 720)
  CANVAS.HEIGHT = 720;
  CANVAS.WIDTH  = Math.round((ww / wh) * CANVAS.HEIGHT);

  // Scale = pixels per logical unit (fills screen exactly)
  scale   = wh / CANVAS.HEIGHT;
  offsetX = 0;
  offsetY = 0;

  canvas.width  = ww;
  canvas.height = wh;

  // Regenerate stars for the new logical width
  generateStars();
}

window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', () => {
  setTimeout(resizeCanvas, 100);
});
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
 * Uses one of Image1–4 with cover-fit + dark overlay,
 * else draws a gradient sky + ground placeholder.
 */
function drawBackground() {
  const bgImg = Images.BG_LIST && Images.BG_LIST[currentBgIndex];

  if (!USE_PLACEHOLDER_GRAPHICS && bgImg) {
    // --- Cover-fit: center-crop the portrait image to fill 480×720 ---
    const imgW = bgImg.naturalWidth;
    const imgH = bgImg.naturalHeight;
    const canvasAR = CANVAS.WIDTH / CANVAS.HEIGHT;
    const imgAR    = imgW / imgH;

    let sx, sy, sw, sh;
    if (imgAR > canvasAR) {
      // Image is wider than canvas ratio → crop sides
      sh = imgH;
      sw = imgH * canvasAR;
      sx = (imgW - sw) / 2;
      sy = 0;
    } else {
      // Image is taller → crop top/bottom
      sw = imgW;
      sh = imgW / canvasAR;
      sx = 0;
      sy = (imgH - sh) / 2;
    }

    ctx.drawImage(bgImg, sx, sy, sw, sh, 0, 0, CANVAS.WIDTH, CANVAS.HEIGHT);

    // Dark overlay for readability
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(0, 0, CANVAS.WIDTH, CANVAS.HEIGHT);
    return;
  }

  // ---- Placeholder: gradient sky (no green ground — drawGround handles bottom) ----
  const skyGrad = ctx.createLinearGradient(0, 0, 0, CANVAS.HEIGHT);
  skyGrad.addColorStop(0,    '#080820');
  skyGrad.addColorStop(0.45, '#1a1a4e');
  skyGrad.addColorStop(1,    '#2c2c80');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, CANVAS.WIDTH, CANVAS.HEIGHT);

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
}

/**
 * Draws the top banner (kaam01 + kaam02 side-by-side).
 * Sits behind the HUD score (HUD is DOM z-index 10).
 */
function drawTopBanner() {
  const img1 = Images.BANNER_TOP_1;
  const img2 = Images.BANNER_TOP_2;
  if (!img1 && !img2) return;

  ctx.save();
  ctx.globalAlpha = 0.85;

  const halfW = CANVAS.WIDTH / 2;

  if (img1) {
    ctx.drawImage(img1, 0, 0, halfW, BANNER_TOP_H);
  }
  if (img2) {
    ctx.drawImage(img2, halfW, 0, halfW, BANNER_TOP_H);
  }

  ctx.restore();
}

// drawBottomBanner merged into drawGround — daam01.png IS the ground now.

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
 * Draws the ground using daam01.png (the bottom banner image).
 * Falls back to a simple dark strip if the image didn't load.
 * No green grass — ever.
 */
function drawGround() {
  const groundY = CANVAS.HEIGHT - BG.GROUND_H;
  const img = Images.BANNER_BOTTOM;

  if (img) {
    // Draw daam01.png as the full-width ground strip
    ctx.drawImage(img, 0, groundY, CANVAS.WIDTH, BG.GROUND_H);
  } else {
    // Fallback: simple dark strip (no green)
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, groundY, CANVAS.WIDTH, BG.GROUND_H);
  }

  // Subtle top edge line for depth
  ctx.fillStyle = 'rgba(255, 205, 60, 0.2)';
  ctx.fillRect(0, groundY, CANVAS.WIDTH, 2);
}

/**
 * Draws the money trail (500-note and dollar-note SVGs) behind the bird.
 */
function drawMoneyTrail() {
  const noteImages = [Images.NOTE_500, Images.NOTE_DOLLAR];
  const noteSize = 24;

  moneyTrail.forEach((trail, i) => {
    const img = noteImages[i];
    if (!img) return;

    ctx.save();
    const cx = trail.x + noteSize / 2;
    const cy = trail.y + noteSize / 2;
    ctx.translate(cx, cy);
    ctx.rotate((trail.rot * Math.PI) / 180);
    ctx.globalAlpha = 0.85;
    ctx.drawImage(img, -noteSize / 2, -noteSize / 2, noteSize, noteSize);
    ctx.restore();
  });
}

/**
 * Draws the bird (player sprite) on the canvas.
 * If the GIF DOM element loaded, we skip canvas drawing entirely
 * (the GIF is positioned via updateBirdGif()).
 * Otherwise falls back to placeholder procedural bird.
 */
function drawBird() {
  // If the GIF is being used as a DOM overlay, don't draw on canvas
  if (birdGifLoaded) return;

  ctx.save();

  // Move origin to bird centre
  const cx = bird.x + PLAYER.WIDTH  / 2;
  const cy = bird.y + PLAYER.HEIGHT / 2;
  ctx.translate(cx, cy);
  ctx.rotate((bird.rotation * Math.PI) / 180);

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

  ctx.restore();
}

/**
 * Positions the bird GIF DOM element to match bird physics.
 * Called AFTER ctx.restore() since it operates on DOM, not canvas.
 */
function updateBirdGif() {
  if (!birdGifLoaded || !birdGif) return;

  // Convert logical game coordinates to screen pixels
  const vs = PLAYER.VISUAL_SIZE;
  // Centre the visual on the hitbox centre
  const logicalCX = bird.x + PLAYER.WIDTH / 2;
  const logicalCY = bird.y + PLAYER.HEIGHT / 2;

  const screenX = offsetX + logicalCX * scale - (vs * scale) / 2;
  const screenY = offsetY + logicalCY * scale - (vs * scale) / 2;
  const screenSize = vs * scale;

  birdGif.style.width  = screenSize + 'px';
  birdGif.style.height = screenSize + 'px';
  birdGif.style.left   = screenX + 'px';
  birdGif.style.top    = screenY + 'px';
  birdGif.style.transform = `rotate(${bird.rotation}deg)`;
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
 * Updates the money trail positions with lerp lag.
 */
function updateMoneyTrail() {
  const now = performance.now();

  moneyTrail.forEach((trail) => {
    // Target: behind and offset from bird
    const targetX = bird.x - 30;
    const targetY = bird.y + trail.yOffset + Math.sin(now / 300 + trail.yOffset) * 3;

    // Lerp toward target
    trail.x += (targetX - trail.x) * trail.lagFactor;
    trail.y += (targetY - trail.y) * trail.lagFactor;

    // Continuous gentle rotation
    trail.rot += 1.5;
    if (trail.rot > 360) trail.rot -= 360;
  });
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
  const MARGIN = 7;  // Pixels of forgiveness on each side (was 5)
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

let lastInputTime = 0;

/**
 * Handles flap/start/restart with input debouncing to prevent
 * dual-firing from touch + synthetic mouse events.
 */
function onInput(e) {
  const now = performance.now();
  if (now - lastInputTime < 50) return;
  lastInputTime = now;

  handleFlap();
}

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
    playJump();
  }
}

// Keyboard (Spacebar or Up Arrow)
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    e.preventDefault();
    onInput(e);
  }
});

// Touch (mobile) - attached to window with passive: false to block default zoom/scroll/selection
window.addEventListener('touchstart', (e) => {
  if (e.cancelable) e.preventDefault();
  onInput(e);
}, { passive: false });

// Mouse (left click)
window.addEventListener('mousedown', (e) => {
  if (e.button === 0) {
    onInput(e);
  }
});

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
  playJump();

  // Reset environment
  pipes        = [];
  score        = 0;
  bgX          = 0;
  lastPipeTime = performance.now() - PIPE.SPAWN_INTERVAL + 800; // spawn first pipe soon
  scorePopups  = [];

  // Pick a random background image
  currentBgIndex = Math.floor(Math.random() * ASSETS.BG_IMAGES.length);

  // Reset money trail to bird position
  moneyTrail.forEach(trail => {
    trail.x = bird.x;
    trail.y = bird.y + trail.yOffset;
    trail.rot = 0;
  });

  updateScoreDisplay();
  startBGM();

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

  stopBGM();
  playGameOverSound();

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

  // Pick a new random background
  currentBgIndex = Math.floor(Math.random() * ASSETS.BG_IMAGES.length);

  // Reset money trail
  moneyTrail.forEach(trail => {
    trail.x = bird.x;
    trail.y = bird.y + trail.yOffset;
    trail.rot = 0;
  });

  updateScoreDisplay();
  playJump();
  startBGM();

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
  updateMoneyTrail();

  // ---- Collision check (only during play) ----
  if (gameState === 'PLAYING' && bird.alive) {
    if (checkCollisions()) {
      triggerGameOver();
    }
  }

  // ---- Render ----
  drawBackground();
  drawTopBanner();
  drawPipes();
  drawGround();
  drawMoneyTrail();
  drawBird();
  drawScorePopups();

  ctx.restore();

  // ---- Update bird GIF DOM position (after canvas restore) ----
  updateBirdGif();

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
