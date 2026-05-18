import { VIEW, MATCH_PRESETS, TEAMS } from "./config.js";
import { isMuted } from "./audio.js";

// Mute-button hit rect (in canvas pixels). Updated each frame by drawMuteButton
// so the click handler in game.js knows where to look.
export const MUTE_BUTTON_RECT = { x: 0, y: 0, w: 0, h: 0 };

export function drawMuteButton(ctx) {
  const size = 36;
  const pad = 12;
  const x = VIEW.W - size - pad;
  const y = pad;
  MUTE_BUTTON_RECT.x = x;
  MUTE_BUTTON_RECT.y = y;
  MUTE_BUTTON_RECT.w = size;
  MUTE_BUTTON_RECT.h = size;

  const muted = isMuted();

  // Backing circle
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffd34a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, size / 2 - 1, 0, Math.PI * 2);
  ctx.stroke();

  // Speaker icon
  ctx.fillStyle = muted ? "rgba(255,255,255,0.55)" : "#ffd34a";
  const cx = x + size / 2;
  const cy = y + size / 2;
  // Speaker body
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy - 4);
  ctx.lineTo(cx - 2, cy - 4);
  ctx.lineTo(cx + 4, cy - 9);
  ctx.lineTo(cx + 4, cy + 9);
  ctx.lineTo(cx - 2, cy + 4);
  ctx.lineTo(cx - 8, cy + 4);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = muted ? "rgba(255,255,255,0.55)" : "#ffd34a";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  if (muted) {
    // Red diagonal slash through the icon
    ctx.strokeStyle = "#ff5a5a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 10);
    ctx.lineTo(cx + 10, cy + 10);
    ctx.stroke();
  } else {
    // Sound waves
    ctx.beginPath();
    ctx.arc(cx + 6, cy, 4, -Math.PI / 3, Math.PI / 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 6, cy, 8, -Math.PI / 3, Math.PI / 3);
    ctx.stroke();
  }
}

// ---- Title backdrop image (optional; falls back to procedural drawing) ----
const titleBg = new Image();
let titleBgLoaded = false;
let titleBgFailed = false;
titleBg.onload = () => { titleBgLoaded = true; };
titleBg.onerror = () => { titleBgFailed = true; };
titleBg.src = "assets/title-bg.png";

// Button geometry — positions where the live picker draws over the backdrop.
// These match the painted button positions in the supplied title artwork.
const TITLE_BTN = {
  w: 380,
  h: 50,
  ys: [310, 372, 434],   // centers of the three buttons (in 1024×576 space)
  cx: VIEW.W / 2 + 8,    // slight right offset to align with the artwork
};

export function drawTitleScreen(ctx, selectedIdx) {
  if (titleBgLoaded) {
    ctx.drawImage(titleBg, 0, 0, VIEW.W, VIEW.H);
    drawTitleButtons(ctx, selectedIdx);
  } else {
    drawTitleScreenFallback(ctx, selectedIdx);
  }
}

function drawTitleButtons(ctx, selectedIdx) {
  const keys = Object.keys(MATCH_PRESETS);
  const { w, h, ys, cx } = TITLE_BTN;
  keys.forEach((k, i) => {
    const p = MATCH_PRESETS[k];
    const x = cx - w / 2;
    const y = ys[i] - h / 2;
    const selected = i === selectedIdx;

    // Solid base to cover the painted button underneath
    ctx.fillStyle = selected ? "#ffd34a" : "#0e1b5a";
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();

    // Border
    ctx.strokeStyle = selected ? "#fff8b0" : "#ffd34a";
    ctx.lineWidth = selected ? 3 : 2;
    roundRect(ctx, x, y, w, h, 10);
    ctx.stroke();

    // Chevron on selected
    if (selected) {
      ctx.fillStyle = "#0a0d3a";
      ctx.beginPath();
      ctx.moveTo(x + 18, ys[i] - 9);
      ctx.lineTo(x + 18, ys[i] + 9);
      ctx.lineTo(x + 32, ys[i]);
      ctx.closePath();
      ctx.fill();
    }

    // Label
    ctx.fillStyle = selected ? "#0a0d3a" : "#ffffff";
    ctx.font = "900 22px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${i + 1}. ${p.label}`, cx + (selected ? 8 : 0), ys[i] + 1);
  });
}

function drawTitleScreenFallback(ctx, selectedIdx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.H);
  g.addColorStop(0, "#1a2bff");
  g.addColorStop(1, "#0a0d3a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);

  ctx.fillStyle = "rgba(255,255,255,0.06)";
  for (let y = 0; y < VIEW.H; y += 14) {
    for (let x = 0; x < VIEW.W; x += 14) {
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.font = "900 26px system-ui";
  ctx.fillText("THE ALLEY OOP SHOW", VIEW.W / 2, 110);
  ctx.font = "900 76px system-ui";
  ctx.fillStyle = "#ffd166";
  ctx.fillText("J A M !", VIEW.W / 2, 195);
  ctx.font = "italic 14px system-ui";
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.fillText("WSC Sports 2025", VIEW.W / 2, 222);

  ctx.fillStyle = "#fff";
  ctx.font = "bold 18px system-ui";
  ctx.fillText("PICK MATCH LENGTH", VIEW.W / 2, 280);

  drawTitleButtons(ctx, selectedIdx);

  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = "14px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("↑/↓ to choose · ENTER or 1/2/3 to start", VIEW.W / 2, 510);
  ctx.fillText("Alley + Oop vs. The Rim Rats", VIEW.W / 2, 535);
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function drawPauseMenu(ctx, selectedIdx) {
  // Dim the gameplay underneath
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);

  const panelW = 360, panelH = 220;
  const x = VIEW.W / 2 - panelW / 2;
  const y = VIEW.H / 2 - panelH / 2;

  // Panel
  ctx.fillStyle = "#0e1b5a";
  roundRect(ctx, x, y, panelW, panelH, 14);
  ctx.fill();
  ctx.strokeStyle = "#ffd34a";
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, panelW, panelH, 14);
  ctx.stroke();

  // Title
  ctx.fillStyle = "#ffd34a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 30px system-ui";
  ctx.fillText("PAUSED", VIEW.W / 2, y + 38);

  // Options
  const labels = ["RESUME", "BACK TO TITLE"];
  labels.forEach((label, i) => {
    const by = y + 88 + i * 56;
    const bw = panelW - 60, bh = 42;
    const bx = VIEW.W / 2 - bw / 2;
    const selected = i === selectedIdx;
    ctx.fillStyle = selected ? "#ffd34a" : "#1a2a7a";
    roundRect(ctx, bx, by, bw, bh, 8);
    ctx.fill();
    ctx.strokeStyle = "#ffd34a";
    ctx.lineWidth = 2;
    roundRect(ctx, bx, by, bw, bh, 8);
    ctx.stroke();
    ctx.fillStyle = selected ? "#0a0d3a" : "#ffffff";
    ctx.font = "900 18px system-ui";
    ctx.fillText(label, VIEW.W / 2, by + bh / 2 + 1);
  });

  // Hint
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = "12px system-ui";
  ctx.fillText("↑/↓ to choose · ENTER to confirm · ESC to resume", VIEW.W / 2, y + panelH - 18);
}

export function drawScoreboard(ctx, game) {
  const w = 520, h = 44;
  const x = VIEW.W / 2 - w / 2;
  const y = 6;
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);

  // Home block
  ctx.fillStyle = TEAMS.HOME.color;
  ctx.fillRect(x + 6, y + 6, 14, 32);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 14px system-ui";
  ctx.textAlign = "left";
  ctx.fillText(TEAMS.HOME.name.toUpperCase(), x + 26, y + 20);
  ctx.font = "900 24px system-ui";
  ctx.fillText(String(game.score.home), x + 26, y + 39);

  // Away block
  ctx.fillStyle = TEAMS.AWAY.color;
  ctx.fillRect(x + w - 20, y + 6, 14, 32);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "right";
  ctx.font = "bold 14px system-ui";
  ctx.fillText(TEAMS.AWAY.name.toUpperCase(), x + w - 26, y + 20);
  ctx.font = "900 24px system-ui";
  ctx.fillText(String(game.score.away), x + w - 26, y + 39);

  // Middle — match info
  ctx.fillStyle = "#ffd166";
  ctx.textAlign = "center";
  ctx.font = "bold 13px system-ui";
  let middle = "";
  if (game.match.mode === "first-to") middle = `First to ${game.match.target}`;
  else if (game.match.mode === "quarters") middle = `Q${game.quarter}  ${formatTime(game.clock)}`;
  else middle = formatTime(game.clock);
  ctx.fillText(middle, VIEW.W / 2, y + 19);

  // On Fire indicator under name
  const homeOnFire = game.players.some(p => p.team === "home" && p.onFire);
  const awayOnFire = game.players.some(p => p.team === "away" && p.onFire);
  if (homeOnFire) drawFireBadge(ctx, x + 26, y + 49);
  if (awayOnFire) drawFireBadge(ctx, x + w - 26, y + 49, true);

  // Turbo bars (controlled player)
  const me = game.controlledPlayer();
  if (me) drawTurboBar(ctx, me, x + w / 2 - 60, y + h + 8);
}

function drawFireBadge(ctx, x, y, right = false) {
  ctx.fillStyle = "#ff5a1f";
  ctx.font = "bold 11px system-ui";
  ctx.textAlign = right ? "right" : "left";
  ctx.fillText("ON FIRE!", x, y);
}

function drawTurboBar(ctx, player, x, y) {
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(x - 2, y - 2, 124, 12);
  ctx.fillStyle = "#222";
  ctx.fillRect(x, y, 120, 8);
  const pct = Math.max(0, Math.min(1, player.turbo / 100));
  const grad = ctx.createLinearGradient(x, y, x + 120, y);
  grad.addColorStop(0, "#ffe14d");
  grad.addColorStop(1, "#ff5a1f");
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, 120 * pct, 8);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 10px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("TURBO", x + 60, y + 22);
}

export function drawShotMeter(ctx, player) {
  if (!player.isCharging) return;
  const sx = player.x;
  const sy = player.z - player.y;
  // World-space draw is awkward — caller will translate
  // We'll just render with absolute coords using a circle around player.
}

export function drawCenteredMessage(ctx, text, sub = "") {
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fillRect(0, VIEW.H / 2 - 60, VIEW.W, 120);
  ctx.fillStyle = "#ffd166";
  ctx.textAlign = "center";
  ctx.font = "900 44px system-ui";
  ctx.fillText(text, VIEW.W / 2, VIEW.H / 2);
  if (sub) {
    ctx.fillStyle = "#fff";
    ctx.font = "16px system-ui";
    ctx.fillText(sub, VIEW.W / 2, VIEW.H / 2 + 32);
  }
}

export function drawGameOver(ctx, game) {
  ctx.fillStyle = "rgba(0,0,0,0.78)";
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);

  const winner = game.score.home > game.score.away ? "Alley + Oop" :
                 game.score.away > game.score.home ? "Rim Rats" : "DRAW";
  ctx.fillStyle = "#ffd166";
  ctx.textAlign = "center";
  ctx.font = "900 52px system-ui";
  ctx.fillText(winner === "DRAW" ? "DRAW!" : `${winner.toUpperCase()} WIN!`, VIEW.W / 2, 110);

  ctx.fillStyle = "#fff";
  ctx.font = "bold 22px system-ui";
  ctx.fillText(`${game.score.home}  —  ${game.score.away}`, VIEW.W / 2, 150);

  // Stat block
  ctx.font = "bold 14px system-ui";
  ctx.textAlign = "left";
  const startX = VIEW.W / 2 - 240;
  ctx.fillText("PLAYER", startX, 210);
  ctx.fillText("PTS", startX + 220, 210);
  ctx.fillText("3PT", startX + 270, 210);
  ctx.fillText("DUNKS", startX + 320, 210);
  ctx.fillText("BLOCKS", startX + 390, 210);
  ctx.fillText("STEALS", startX + 460, 210);

  ctx.font = "14px system-ui";
  game.players.forEach((p, i) => {
    const y = 240 + i * 24;
    ctx.fillStyle = p.color;
    ctx.fillRect(startX - 18, y - 12, 12, 14);
    ctx.fillStyle = "#fff";
    ctx.fillText(`${p.name} (${p.team === "home" ? "HOME" : "AWAY"})`, startX, y);
    ctx.fillText(String(p.stats.points), startX + 220, y);
    ctx.fillText(String(p.stats.threes), startX + 270, y);
    ctx.fillText(String(p.stats.dunks), startX + 320, y);
    ctx.fillText(String(p.stats.blocks), startX + 390, y);
    ctx.fillText(String(p.stats.steals), startX + 460, y);
  });

  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = "13px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("Press ENTER to play again", VIEW.W / 2, VIEW.H - 40);
}

function formatTime(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const mm = String(Math.floor(s / 60));
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}
