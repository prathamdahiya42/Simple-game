# Suryavanshi Bird – Flappy Bird Clone

A polished Flappy Bird clone built with **HTML5 Canvas + Vanilla JavaScript (ES Modules)**. Features custom assets, smooth physics, arcade-style gameplay, and a premium dark-themed UI with glassmorphism overlays.

---

## Tech Stack

- **HTML5** – Single `index.html` with canvas + overlay UI
- **CSS3** – Vanilla CSS with glassmorphism, gradient text, `backdrop-filter`, animations
- **JavaScript (ES Modules)** – All game logic in `game.js` (~928 lines)
- **Google Fonts** – `Press Start 2P` (retro/arcade), `Outfit` (UI)
- **No frameworks or build tools** – Pure browser, zero dependencies

---

## Project Structure

```
simple game/
├── index.html          # Entry point – canvas element + HTML overlay UI screens
├── style.css           # Global styles – glassmorphism cards, HUD, animations
├── game.js             # Complete game engine (928 lines, ES Module)
├── assets/
│   ├── Image1.png      # Custom asset (9 KB)
│   ├── Image2.png      # Custom asset (18 KB)
│   ├── Image3.png      # Custom asset (36 KB)
│   ├── Image4.png      # Custom asset (44 KB)
│   ├── daam01.png       # Custom asset (54 KB)
│   ├── kaam01.png       # Custom asset (35 KB)
│   └── kaam02.png       # Custom asset (58 KB)
└── README.md
```

---

## Architecture Overview

### Game Engine (`game.js`)

The game is structured into **14 clearly labeled sections**:

| Section | Purpose |
|---------|---------|
| **1. Asset Configuration** | `ASSETS` object mapping filenames for bird, background, pipe, and audio. Toggle `USE_PLACEHOLDER_GRAPHICS` (currently `false`) to use procedural fallback graphics. |
| **2. Game Constants** | All tunable values: `CANVAS` (480×720 logical), `PHYSICS` (gravity 0.55, flap force -10.5), `PLAYER` (56×56 hitbox, rotation params), `PIPE` (70px wide, 175px gap, 3.2px/frame speed, 1600ms spawn interval), `BG` (scroll speed, ground height 70px), `STAR_COUNT` (80). |
| **3. State Management** | Three game states: `'START'`, `'PLAYING'`, `'GAMEOVER'`. Bird state object (`x, y, vy, rotation, frame, frameTimer, alive`). Pipes array (`{x, topH, scored}`). Score tracking with `bestScore`. |
| **4. Asset Loader** | `loadImages()` – loads BIRD, BACKGROUND, PIPE images with graceful fallback. `loadSounds()` – HTMLAudioElement for FLAP, SCORE, CRASH, BGM. `playSound(key)` clones SFX for overlap, BGM plays/pauses directly. |
| **5. Canvas Resize** | Responsive scaling: fits 480×720 logical canvas to window while maintaining aspect ratio. Calculates `scale`, `offsetX`, `offsetY` for letterboxing/pillarboxing. Listens to `window.resize`. |
| **6. Star Generator** | Creates 80 twinkling stars with random position, radius, opacity, and twinkle phase for the placeholder night sky background. |
| **7. Drawing Functions** | `drawBackground()` – tiled image or procedural gradient sky with stars + horizon glow + ground. `drawPipe()` – image-based (flipped for top) or procedural gradient pipes with cap, highlight, outline. `drawPipes()` – iterates pipe array. `drawGround()` – scrolling grass silhouette. `drawBird()` – circular-clipped face sprite with gold glow/border, or fallback procedural bird with wing animation. `drawScorePopups()` – floating "+1" text particles. |
| **8. Physics & Game Logic** | `updateBird()` – gravity, velocity clamping, rotation lerp, wing animation. Idle hover on START screen. `spawnPipe()` – random top height within bounds. `updatePipes()` – movement, scoring detection, despawn. `updateBackground()` – parallax scroll. |
| **9. Collision Detection** | AABB collision with 5px forgiveness margin. Checks ground, ceiling, and all pipes (top + bottom). |
| **10. Input Handling** | `handleFlap()` dispatches based on state (start/restart/flap). Listeners: `keydown` (Space, ArrowUp), `mousedown` (left click), `touchstart` (mobile tap, passive: false). |
| **11. State Transitions** | `startGame()` – resets bird/pipes/score, gives initial flap, plays BGM, shows HUD. `triggerGameOver()` – stops BGM, plays crash, updates best score, 600ms delay before showing game over screen. `restartGame()` – full reset from GAMEOVER. |
| **12. Screen/UI Management** | `showScreen(which)` – toggles `.active` class on 3 overlay screens (START, HUD, GAMEOVER). CSS handles fade transitions (0.35s ease). |
| **13. Main Game Loop** | `requestAnimationFrame` loop. Delta time capped at 50ms. Order: clear → transform → update (bg, bird, pipes) → collision check → render (bg, pipes, ground, bird, popups) → restore. |
| **14. Initialization** | `init()` – generates stars, loads sounds, awaits image load, shows START screen, kicks off game loop. |

### UI Layer (`index.html` + `style.css`)

The HTML has a **canvas** (`#gameCanvas`) and an **overlay div** (`#ui-overlay`) with 3 screen panels:

1. **Start Screen** (`#screen-start`) – Game title "Suryavanshi Bird", subtitle "Flappy Adventure", bird preview area, "Press Space or Click to Start" prompt, hint text.
2. **HUD** (`#screen-hud`) – Live score display at top center.
3. **Game Over Screen** (`#screen-gameover`) – "GAME OVER" title, score card (current + best), restart prompt.

**CSS Design System:**
- Dark theme: `#0d0d1a` base background
- Glassmorphism cards: `rgba(10,10,25,0.72)` + `backdrop-filter: blur(14px)` + gold border glow
- Gradient text: orange-to-red gradient on titles via `background-clip: text`
- Gold accent color: `#ffcd3c` for prompts, score, borders
- `kbd` styled keys for input hints
- Pulse animation on prompt text (1.6s ease-in-out)
- Score text: large `Press Start 2P` font with text-shadow glow
- `image-rendering: pixelated` on canvas for crisp pixel art
- Responsive: `clamp()` font sizes, `90vw` max card width, mobile breakpoint at 480px

---

## Asset Configuration

Currently in `game.js` (lines 28-39), assets reference placeholder filenames:

```js
const ASSETS = {
  BIRD:       'bird.png',
  BACKGROUND: 'insert_background_filename.png',
  PIPE:       'insert_pipe_filename.png',
  FLAP:       'insert_flap_sound.wav',
  SCORE:      'insert_score_sound.wav',
  CRASH:      'insert_crash_sound.wav',
  BGM:        'insert_bgm.wav',
};
```

`USE_PLACEHOLDER_GRAPHICS` is set to `false`. The asset loader gracefully falls back to procedural graphics if images fail to load.

The `assets/` folder contains 7 PNG images (Image1-4.png, daam01.png, kaam01-02.png) that are **not currently wired up** in the ASSETS config.

---

## Game Parameters (Quick Reference)

| Parameter | Value |
|-----------|-------|
| Logical Resolution | 480 × 720 |
| Gravity | 0.55 px/frame² |
| Flap Force | -10.5 px/frame |
| Terminal Velocity | 12 px/frame (down), -12 (up) |
| Bird Size | 56 × 56 px |
| Pipe Width | 70 px |
| Pipe Gap | 175 px |
| Pipe Speed | 3.2 px/frame |
| Pipe Spawn Interval | 1600 ms |
| Pipe Top Height Range | 80–390 px |
| Background Scroll Speed | 1.2 px/frame |
| Ground Height | 70 px |
| Collision Margin | 5 px forgiveness |
| Game Over Delay | 600 ms |

---

## How to Run

1. Serve the folder with any local HTTP server (required for ES Module loading; `file://` won't work):
   ```bash
   # Using VS Code Live Server, or:
   npx serve .
   # or
   python -m http.server 8000
   ```
2. Open in browser.
3. **Controls:** Space / Left Click / Tap to flap.

---

## Current State & Known Issues

- Asset filenames in `ASSETS` config are placeholders – images in `assets/` folder are not connected.
- `USE_PLACEHOLDER_GRAPHICS` is `false`, so the game tries to load real images, fails silently, and falls back to procedural graphics.
- Audio files are not present – sounds fail silently.
- The `#bird-preview-anim` div on the start screen has no content/styling.
- Best score is not persisted (no `localStorage`).
