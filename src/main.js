import { initInput, input } from "./input.js";
import { Game } from "./game.js";
import { unlockAudio } from "./audio.js";

const canvas = document.getElementById("game");
// Render at the device's pixel ratio so the canvas stays crisp on hi-DPI displays
// even when stretched larger than the logical 1024 × 576 viewport.
const LOGICAL_W = canvas.width;
const LOGICAL_H = canvas.height;
const DPR = Math.min(2, window.devicePixelRatio || 1);
if (DPR > 1) {
  canvas.width  = Math.round(LOGICAL_W * DPR);
  canvas.height = Math.round(LOGICAL_H * DPR);
}
const ctx = canvas.getContext("2d");
if (DPR > 1) ctx.scale(DPR, DPR);
// Use smooth high-quality scaling — these sprites are high-res renders, not pixel-art.
ctx.imageSmoothingEnabled = true;
if ("imageSmoothingQuality" in ctx) ctx.imageSmoothingQuality = "high";

initInput(window);

// Unlock audio on the first user gesture (required by browsers)
const unlock = () => { unlockAudio(); window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
window.addEventListener("pointerdown", unlock);
window.addEventListener("keydown", unlock);

const game = new Game(ctx);

// Forward canvas clicks to the game (so the mute button can be tapped).
// The canvas may be CSS-scaled — convert from display pixels back to the
// logical 1024×576 coordinate space the game uses.
canvas.addEventListener("click", (e) => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = LOGICAL_W / rect.width;
  const scaleY = LOGICAL_H / rect.height;
  const cx = (e.clientX - rect.left) * scaleX;
  const cy = (e.clientY - rect.top) * scaleY;
  game.onCanvasClick(cx, cy);
});

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(33, now - lastTime);
  lastTime = now;
  game.update(dt);
  game.render();
  input.endFrame();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Expose for quick debugging in devtools
window.__game = game;
