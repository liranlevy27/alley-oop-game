import { PLAYER, COURT, COLORS, ANIM, SHEET_FRAMES } from "./config.js";

// ---------- Sprite-sheet loader ----------
// Each character can have either a single-pose PNG (id.png) or a 6-frame horizontal
// sprite sheet (id_sheet.png). The sheet takes priority once loaded.

const sheetCache = {};
const singleCache = {};
const triedSheet = {};
const triedSingle = {};

function loadSheetFor(id) {
  if (sheetCache[id] || triedSheet[id]) return sheetCache[id];
  triedSheet[id] = true;
  const img = new Image();
  img.onload = () => {
    const frameWidth = img.width / SHEET_FRAMES.COUNT;
    sheetCache[id] = { img, frameWidth, frameHeight: img.height };
  };
  img.onerror = () => { /* sheet not present; will fall back to single image or placeholder */ };
  img.src = `assets/sprites/${id}_sheet.png`;
  return null;
}

function loadSingleFor(id) {
  if (singleCache[id] || triedSingle[id]) return singleCache[id];
  triedSingle[id] = true;
  const img = new Image();
  img.onload = () => { singleCache[id] = img; };
  img.onerror = () => { /* placeholder stays */ };
  img.src = `assets/sprites/${id}.png`;
  return null;
}

export function loadSpriteFor(id) {
  loadSheetFor(id);
  loadSingleFor(id);
}

// ---------- Player ----------
export class Player {
  constructor(spec, team, side, controlled = false) {
    this.spec = spec;
    this.team = team;
    this.side = side;
    this.id = spec.id;
    this.name = spec.name;
    this.color = spec.color;
    this.trim = spec.trim;
    this.initials = spec.initials;

    this.x = 0;
    this.z = (COURT.FLOOR_Y_TOP + COURT.FLOOR_Y_BOT) / 2;
    this.y = 0;
    this.vy = 0;
    this.facing = 1;
    this.turbo = PLAYER.TURBO_MAX;
    this.hasBall = false;
    this.cooldown = 0;
    this.shootCharge = 0;
    this.isCharging = false;
    this.isControlled = controlled;
    this.streak = 0;
    this.onFireUntil = 0;
    this.stats = { points: 0, dunks: 0, threes: 0, blocks: 0, steals: 0 };
    this.blockCooldown = 0;
    this.stunUntil = 0;

    // Animation state
    this.lastX = 0;
    this.lastZ = 0;
    this.movingSpeed = 0;
    this.walkPhase = 0;
    this.runDistance = 0;         // cumulative ground-distance, drives run cycle
    this.action = "idle";
    this.actionTimer = 0;

    loadSpriteFor(this.id);
  }

  get onFire() { return performance.now() < this.onFireUntil; }
  get isStunned() { return this.action === "stun" || performance.now() < this.stunUntil; }

  setAction(name) {
    this.action = name;
    this.actionTimer = ANIM.ACTION_FRAMES[name] || 12;
  }

  registerScore(pts, isDunk) {
    this.stats.points += pts;
    if (isDunk) this.stats.dunks += 1;
    if (pts === 3) this.stats.threes += 1;
    this.streak += 1;
    if (this.streak >= PLAYER.ON_FIRE_STREAK && !this.onFire) {
      this.onFireUntil = performance.now() + PLAYER.ON_FIRE_DURATION_MS;
    }
  }
  cooledOff() { this.streak = 0; this.onFireUntil = 0; }
  missedShot() { if (!this.onFire) this.streak = Math.max(0, this.streak - 1); }

  jump(power = 1) {
    if (this.y > 0) return false;
    this.vy = PLAYER.JUMP_V * power;
    return true;
  }

  update(dt) {
    const dx = this.x - this.lastX;
    const dz = this.z - this.lastZ;
    this.movingSpeed = Math.hypot(dx, dz);
    this.lastX = this.x;
    this.lastZ = this.z;
    if (this.movingSpeed > 0.3 && this.y === 0) {
      this.walkPhase += this.movingSpeed * ANIM.WALK_SPEED;
      this.runDistance += this.movingSpeed;
    }

    if (this.y > 0 || this.vy > 0) {
      this.vy -= PLAYER.GRAVITY;
      this.y += this.vy;
      if (this.y < 0) { this.y = 0; this.vy = 0; }
    }

    if (!this._usingTurbo) {
      this.turbo = Math.min(PLAYER.TURBO_MAX, this.turbo + PLAYER.TURBO_REGEN);
    }
    this._usingTurbo = false;

    if (this.cooldown > 0) this.cooldown--;
    if (this.blockCooldown > 0) this.blockCooldown--;

    if (this.actionTimer > 0) {
      this.actionTimer--;
      if (this.actionTimer === 0) this.action = "idle";
    }
  }

  move(dx, dy, turbo) {
    if (this.isStunned) return;
    if (this.action === "shoot" || this.action === "dunk") return;
    let spd = PLAYER.SPEED * (this.spec.speedMod || 1);
    if (turbo && this.turbo > 0) {
      spd *= PLAYER.TURBO_MULT;
      this.turbo = Math.max(0, this.turbo - PLAYER.TURBO_DRAIN);
      this._usingTurbo = true;
    }
    this.x += dx * spd;
    this.z += dy * spd;
    this.x = Math.max(40, Math.min(COURT.W - 40, this.x));
    this.z = Math.max(COURT.FLOOR_Y_TOP + 18, Math.min(COURT.FLOOR_Y_BOT - 8, this.z));
    if (dx !== 0) this.facing = dx > 0 ? 1 : -1;
  }

  predictedPosition(framesAhead = 8) {
    const dx = this.x - this.lastX;
    const dz = this.z - this.lastZ;
    return { x: this.x + dx * framesAhead, z: this.z + dz * framesAhead };
  }

  ballHandPosition() {
    const reach = (this.action === "shoot" || this.action === "dunk") ? 4 : 12;
    return {
      x: this.x + this.facing * reach,
      z: this.z + 4,
      y: this.y + PLAYER.RADIUS * ((this.action === "shoot" || this.action === "dunk") ? 1.8 : 1.4),
    };
  }

  // Pick which sprite-sheet frame should be drawn this tick
  _currentFrame() {
    if (this.action === "dunk")  return SHEET_FRAMES.DUNK;
    if (this.action === "shoot") return SHEET_FRAMES.SHOOT;
    if (this.action === "pass")  return SHEET_FRAMES.SHOOT;     // arm-forward / extended pose for the pass
    if (this.action === "block") return SHEET_FRAMES.SHOOT;
    if (this.action === "steal") return SHEET_FRAMES.RUN_B;
    if (this.action === "stun")  return SHEET_FRAMES.IDLE;
    if (this.y > 4) return SHEET_FRAMES.SHOOT;
    if (this.movingSpeed > 0.4) {
      const step = Math.floor(this.runDistance / ANIM.RUN_FRAME_DIST) % 4;
      return [SHEET_FRAMES.RUN_A, SHEET_FRAMES.RUN_B, SHEET_FRAMES.RUN_C, SHEET_FRAMES.RUN_B][step];
    }
    return SHEET_FRAMES.IDLE;
  }

  // Subtle vertical squash that pulses with the dribble — the player's body
  // visibly bobs down when the ball hits the floor, then back up when it returns to hand.
  _dribbleSquash() {
    if (!this.hasBall || this.y > 0 || this.action === "shoot" || this.action === "dunk" || this.action === "pass") return 1;
    if (this.movingSpeed > 0.6) return 1;
    const phase = (performance.now() % ANIM.DRIBBLE_PERIOD_MS) / ANIM.DRIBBLE_PERIOD_MS;
    // 1.0 when ball is at hand, 1 - dip when ball is at floor
    const t = Math.sin(phase * Math.PI);   // 0 at hand-time, 1 at floor-time
    return 1 - ANIM.DRIBBLE_BODY_DIP * t;
  }

  draw(ctx, camera) {
    const sx = this.x - camera.x;
    const sy = this.z - this.y;
    const scale = this.spec.spriteScale || 1;
    const visualH = PLAYER.SPRITE_HEIGHT * scale;

    // Shadow — sized to the player, shrinks/fades on jump
    const shadowR = (visualH * 0.20) * Math.max(0.45, 0.95 - this.y * 0.008);
    ctx.fillStyle = `rgba(0,0,0,${0.45 - Math.min(0.3, this.y * 0.004)})`;
    ctx.beginPath();
    ctx.ellipse(sx, this.z + 3, shadowR, shadowR * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fire aura
    if (this.onFire) {
      const t = performance.now() / 80;
      for (let i = 0; i < 6; i++) {
        const ang = (t + i * 1.05) % (Math.PI * 2);
        const r = visualH * 0.20 + Math.sin(t + i) * 4;
        ctx.fillStyle = `hsla(${20 + Math.sin(t + i) * 10}, 100%, 55%, 0.5)`;
        ctx.beginPath();
        ctx.arc(sx + Math.cos(ang) * r, sy + Math.sin(ang) * r - visualH * 0.4, 6 + Math.random() * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const sheet = sheetCache[this.id];
    const single = singleCache[this.id];
    if (sheet) {
      this._drawSheetFrame(ctx, sheet, sx, sy);
    } else if (single) {
      this._drawSingleSprite(ctx, single, sx, sy);
    } else {
      this._drawPlaceholder(ctx, sx, sy);
    }

    // Controlled indicator — bouncing chevron above head (scales with player size)
    if (this.isControlled) {
      const t = performance.now() / 200;
      const headY = sy - visualH * 0.95;
      const aY = headY - 12 + Math.sin(t) * 3;
      const cw = 7 * scale;
      ctx.fillStyle = "#ffd34a";
      ctx.beginPath();
      ctx.moveTo(sx, aY + cw);
      ctx.lineTo(sx - cw, aY - cw * 0.8);
      ctx.lineTo(sx + cw, aY - cw * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#0a0d3a";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#0a0d3a";
      ctx.font = `bold ${Math.round(10 * scale)}px system-ui`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("1", sx, aY - 1);
    }

    // Name tag — sized with the sprite
    const tagY = sy - visualH * 0.95 - (this.isControlled ? 22 : 8);
    const tagW = 56 * scale;
    const tagH = 13 * scale;
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(sx - tagW / 2, tagY - tagH / 2, tagW, tagH);
    ctx.fillStyle = this.onFire ? "#ffce4d" : "#fff";
    ctx.font = `bold ${Math.round(10 * scale)}px system-ui`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.name.toUpperCase(), sx, tagY);
  }

  _drawSheetFrame(ctx, sheet, sx, sy) {
    const frame = this._currentFrame();
    const fw = sheet.frameWidth;
    const fh = sheet.frameHeight;
    const scale = this.spec.spriteScale || 1;
    const drawH = PLAYER.SPRITE_HEIGHT * scale;
    const drawW = drawH * (fw / fh);

    // Dribble-driven body squash: vertical scale ∈ [1 - dip, 1], pivots at the feet
    const squash = this._dribbleSquash();
    // Pass lean: brief forward tilt while passing
    let leanRot = 0;
    if (this.action === "pass") {
      const t = 1 - this.actionTimer / (ANIM.ACTION_FRAMES.pass || 10);
      leanRot = Math.sin(t * Math.PI) * 0.18 * this.facing;
    }

    ctx.save();
    // Pivot at the feet so the squash compresses the player downward, not centred
    const feetY = sy + PLAYER.SPRITE_FOOT_INSET;
    ctx.translate(sx, feetY);
    if (this.facing < 0) ctx.scale(-1, 1);
    if (leanRot) ctx.rotate(leanRot);
    if (squash !== 1) ctx.scale(1, squash);
    // Now draw the frame with its feet at (0, 0)
    ctx.drawImage(sheet.img, frame * fw, 0, fw, fh, -drawW / 2, -drawH, drawW, drawH);
    ctx.restore();
  }

  _drawSingleSprite(ctx, sprite, sx, sy) {
    const drawH = PLAYER.SPRITE_HEIGHT;
    const drawW = drawH * (sprite.width / sprite.height);
    const dy = sy - drawH + PLAYER.SPRITE_FOOT_INSET;
    ctx.save();
    if (this.facing < 0) {
      ctx.translate(sx + drawW / 2, dy);
      ctx.scale(-1, 1);
      ctx.drawImage(sprite, 0, 0, drawW, drawH);
    } else {
      ctx.drawImage(sprite, sx - drawW / 2, dy, drawW, drawH);
    }
    ctx.restore();
  }

  // Vector placeholder (kept for opponents until we have their sprite sheets).
  // Same scale as the sprite sheets so opponents and heroes look proportional.
  _drawPlaceholder(ctx, sx, sy) {
    const h = PLAYER.SPRITE_HEIGHT;
    const w = h * 0.42;
    const top = sy - h + PLAYER.SPRITE_FOOT_INSET;
    const cx = sx;
    const legCycle = (this.movingSpeed > 0.5 && this.y === 0) ? Math.sin(this.walkPhase) : 0;

    // Legs
    ctx.fillStyle = this.trim;
    ctx.fillRect(cx - w * 0.32, top + h * 0.55 + legCycle * 4, w * 0.28, h * 0.35);
    ctx.fillRect(cx + w * 0.04, top + h * 0.55 - legCycle * 4, w * 0.28, h * 0.35);
    // Sneakers
    ctx.fillStyle = "#1a1a1a";
    ctx.fillRect(cx - w * 0.34, top + h * 0.88 + legCycle * 4, w * 0.34, h * 0.07);
    ctx.fillRect(cx + w * 0.02, top + h * 0.88 - legCycle * 4, w * 0.34, h * 0.07);
    // Torso
    let torsoY = top + h * 0.22;
    if (this.action === "shoot" || this.action === "dunk") torsoY -= 6;
    ctx.fillStyle = this.color;
    roundedRect(ctx, cx - w * 0.42, torsoY, w * 0.84, h * 0.34, 8);
    ctx.fillStyle = this.trim;
    ctx.fillRect(cx - w * 0.42, torsoY + h * 0.17, w * 0.84, 3);
    // Arms — extended for action poses
    ctx.fillStyle = "#f1c39c";
    if (this.action === "shoot" || this.action === "dunk" || this.action === "block") {
      ctx.fillRect(cx - 4, torsoY - h * 0.18, 8, h * 0.22);
      ctx.fillRect(cx + this.facing * w * 0.30 - 4, torsoY - h * 0.18, 8, h * 0.22);
    } else if (this.action === "steal") {
      ctx.fillRect(cx + this.facing * w * 0.30, torsoY + h * 0.05, w * 0.35, 7);
    }
    // Head
    ctx.fillStyle = "#f1c39c";
    ctx.beginPath();
    ctx.arc(cx, torsoY - h * 0.11, h * 0.12, 0, Math.PI * 2);
    ctx.fill();
    // Hair / cap
    ctx.fillStyle = this.trim;
    ctx.beginPath();
    ctx.arc(cx, torsoY - h * 0.17, h * 0.12, Math.PI, Math.PI * 2);
    ctx.fill();
    // Initial
    ctx.fillStyle = "#fff";
    ctx.font = `bold ${Math.round(h * 0.10)}px system-ui`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.initials, cx, torsoY + h * 0.10);
  }
}

function roundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
  ctx.fill();
}
