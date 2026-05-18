import { COURT, COLORS, VIEW } from "./config.js";

// ---------- Image assets ----------
const crowdImg = new Image();
const courtImg = new Image();
const hoopImg  = new Image();
let crowdReady = false, courtReady = false, hoopReady = false;
crowdImg.onload = () => { crowdReady = true; };
courtImg.onload = () => { courtReady = true; };
hoopImg.onload  = () => { hoopReady  = true; };
crowdImg.src = "assets/crowd.png";
courtImg.src = "assets/court.png";
hoopImg.src  = "assets/hoop.png";

// Hoop image is the full stanchion (backboard + arm + pole + base) at 380 × 520 px.
// rimImgX/Y stays in source pixel coordinates and is scaled at draw time.
// Sized so the pole visibly extends past the bottom of the viewport, like NBA Jam's
// back-baseline mounted backboards — only the upper assembly + part of the pole is visible.
const HOOP = {
  drawW: 158,          // another 10% smaller
  drawH: 216,          // another 10% smaller
  rimImgX: 310,        // image-X of the rim centre (source: pole on left, rim on right)
  rimImgY: 195,        // image-Y of the rim centre
};

// ---------- Camera ----------
export class Camera {
  constructor() { this.x = 0; this.targetX = 0; }
  update(focusWorldX) {
    const halfVisible = VIEW.W / (2 * VIEW.ZOOM);
    const minCamX = -VIEW.W / 2 + halfVisible;
    const maxCamX = COURT.W - VIEW.W / 2 - halfVisible;
    this.targetX = Math.max(minCamX, Math.min(maxCamX, focusWorldX - VIEW.W / 2));
    this.x += (this.targetX - this.x) * 0.14;
  }
  toScreenX(worldX) { return worldX - this.x; }
}

// ---------- Court / arena drawing ----------
export function drawCourt(ctx, camera) {
  if (crowdReady && courtReady) {
    drawCrowdBackdrop(ctx, camera);
    drawCourtFloor(ctx, camera);
  } else {
    drawProceduralCourt(ctx, camera);
  }
}

function drawCrowdBackdrop(ctx, camera) {
  const crowdH = COURT.FLOOR_Y_TOP;                          // 230 — height the crowd occupies on screen
  const aspect = crowdImg.width / crowdImg.height;
  // Make the crowd noticeably tall so we always have content to scroll through
  const tileW = crowdH * aspect;                              // width of one tile after scaling
  const parallax = camera.x * 0.35;                           // parallax: crowd scrolls at 35% of camera speed
  // Tile horizontally so the strip always covers the viewport
  let startX = -((parallax % tileW + tileW) % tileW);
  // Extend past viewport edges so zoom doesn't reveal black bars
  const overscan = VIEW.W * 0.5;
  for (let x = startX - tileW; x < VIEW.W + overscan; x += tileW) {
    ctx.drawImage(crowdImg, x, 0, tileW, crowdH);
  }
}

function drawCourtFloor(ctx, camera) {
  // Draw the entire court image stretched across world coords [0, COURT.W]
  // and screen-y [FLOOR_Y_TOP, FLOOR_Y_BOT].
  const sx = -camera.x;
  const sy = COURT.FLOOR_Y_TOP;
  const sw = COURT.W;
  const sh = COURT.FLOOR_Y_BOT - COURT.FLOOR_Y_TOP;
  ctx.drawImage(courtImg, 0, 0, courtImg.width, courtImg.height, sx, sy, sw, sh);
}

// Fallback for when images haven't loaded yet — kept lightweight.
function drawProceduralCourt(ctx, camera) {
  const g = ctx.createLinearGradient(0, 0, 0, COURT.FLOOR_Y_TOP);
  g.addColorStop(0, COLORS.CROWD_TOP);
  g.addColorStop(1, COLORS.CROWD_BOT);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.W, COURT.FLOOR_Y_TOP);
  const floorG = ctx.createLinearGradient(0, COURT.FLOOR_Y_TOP, 0, COURT.FLOOR_Y_BOT);
  floorG.addColorStop(0, COLORS.FLOOR_DARK);
  floorG.addColorStop(1, COLORS.FLOOR_LIGHT);
  ctx.fillStyle = floorG;
  ctx.fillRect(0, COURT.FLOOR_Y_TOP, VIEW.W, COURT.FLOOR_Y_BOT - COURT.FLOOR_Y_TOP);
}

// ---------- Hoops (drawn after players so the rim layers in front) ----------
export function drawHoopsFront(ctx, camera) {
  drawHoop(ctx, camera, COURT.LEFT_HOOP_X, /*flip=*/false);
  drawHoop(ctx, camera, COURT.RIGHT_HOOP_X, /*flip=*/true);
}

function drawHoop(ctx, camera, hoopWorldX, flip) {
  if (!hoopReady) return;
  const rim = rimScreenPosFor(hoopWorldX, camera);
  // Scale rim offset from source-image pixels into drawn-image pixels
  const scaleX = HOOP.drawW / hoopImg.width;
  const scaleY = HOOP.drawH / hoopImg.height;
  const rimOffsetX = HOOP.rimImgX * scaleX;
  const rimOffsetY = HOOP.rimImgY * scaleY;
  const dy = rim.sy - rimOffsetY;
  if (flip) {
    // Mirrored: after flip, the rim sits (drawW - rimOffsetX) from the destination's top-left.
    const dx = rim.sx - (HOOP.drawW - rimOffsetX);
    ctx.save();
    ctx.translate(dx + HOOP.drawW, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(hoopImg, 0, 0, HOOP.drawW, HOOP.drawH);
    ctx.restore();
  } else {
    const dx = rim.sx - rimOffsetX;
    ctx.drawImage(hoopImg, dx, dy, HOOP.drawW, HOOP.drawH);
  }
}

function rimScreenPosFor(hoopWorldX, camera) {
  return {
    sx: hoopWorldX - camera.x,
    sy: (COURT.FLOOR_Y_TOP + COURT.FLOOR_Y_BOT) / 2 - COURT.RIM_HEIGHT,
  };
}

// World position of each rim — used by ball/shot logic.
export function rimWorldPos(isLeft) {
  const x = isLeft ? COURT.LEFT_HOOP_X : COURT.RIGHT_HOOP_X;
  const y = (COURT.FLOOR_Y_TOP + COURT.FLOOR_Y_BOT) / 2 - COURT.RIM_HEIGHT;
  return { x, y };
}
