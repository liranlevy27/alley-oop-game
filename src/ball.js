import { BALL, COURT, COLORS, PLAYER, ANIM } from "./config.js";
import { rimWorldPos } from "./court.js";

export const BallState = {
  HELD: "held",
  LOOSE: "loose",
  PASS: "pass",
  SHOT: "shot",
  THROUGH: "through", // ball is dropping through the net
};

const COURT_MID_Z = (COURT.FLOOR_Y_TOP + COURT.FLOOR_Y_BOT) / 2;

export class Ball {
  constructor() {
    this.x = COURT.CENTER_X;
    this.z = COURT_MID_Z;
    this.y = 0;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.state = BallState.LOOSE;
    this.holder = null;
    this.receiver = null;
    this.passTimer = 0;
    this.shotMeta = null;
    this.spin = 0;
  }

  attachTo(player) {
    if (this.holder && this.holder !== player) this.holder.hasBall = false;
    this.state = BallState.HELD;
    this.holder = player;
    if (player) player.hasBall = true;
    this.receiver = null;
    this.passTimer = 0;
  }
  detach() {
    if (this.holder) this.holder.hasBall = false;
    this.holder = null;
  }

  loose(x, z, y, vx = 0, vz = 0, vy = 0) {
    this.detach();
    this.state = BallState.LOOSE;
    this.x = x; this.z = z; this.y = y;
    this.vx = vx; this.vz = vz; this.vy = vy;
    this.receiver = null;
  }

  // Direct chest-pass — fast, low arc, leads the receiver.
  passTo(receiver, fromPlayer) {
    this.detach();
    this.state = BallState.PASS;
    const hand = fromPlayer.ballHandPosition();
    this.x = hand.x;
    this.z = hand.z;
    this.y = hand.y;
    this.receiver = receiver;
    // Lead the receiver
    const lead = receiver.predictedPosition(BALL.PASS_LEAD);
    const dx = lead.x - this.x;
    const dz = lead.z - this.z;
    const dist = Math.hypot(dx, dz) || 1;
    const t = Math.max(6, dist / BALL.PASS_SPEED);
    this.vx = dx / t;
    this.vz = dz / t;
    this.vy = 0; // flat chest pass
    this.passTimer = Math.ceil(t) + 4; // small safety window
  }

  shoot(shooter, isThree, isDunk, willMake, accuracy) {
    this.detach();
    this.state = BallState.SHOT;

    const rim = rimWorldPos(shooter.side === "left");
    const targetY = COURT.RIM_HEIGHT;
    let tx = rim.x;
    let tz = COURT_MID_Z;
    let ty = targetY;
    if (!willMake) {
      const miss = (1 - accuracy) * 22 + 6;
      tx += (Math.random() - 0.5) * miss;
      ty += (Math.random() - 0.5) * miss * 0.5;
      tz += (Math.random() - 0.5) * miss * 0.5;
    }

    const hand = shooter.ballHandPosition();
    this.x = hand.x;
    this.z = hand.z;
    this.y = hand.y;

    const dist = Math.hypot(tx - this.x, tz - this.z);
    const N = isDunk ? 12 : Math.max(22, Math.min(48, Math.round(dist / 14)));

    this.vx = (tx - this.x) / N;
    this.vz = (tz - this.z) / N;
    // Solve y(N) = ty:  ty = y0 + vy*N - 0.5*g*N^2  → vy = (ty - y0 + 0.5*g*N^2) / N
    this.vy = (ty - this.y + 0.5 * BALL.GRAVITY * N * N) / N;

    this.shotMeta = {
      shooter, isThree, isDunk, willMake,
      frames: 0, flightFrames: N,
      targetX: tx, targetZ: tz, targetY: ty,
      resolved: false,
    };
  }

  // Visual drop through the net after a make.
  throughNet(x, z) {
    this.detach();
    this.state = BallState.THROUGH;
    this.x = x;
    this.z = z + 2;
    this.y = COURT.RIM_HEIGHT - 6;
    this.vx = 0;
    this.vy = -2.5;
    this.vz = 0.6;
    this.receiver = null;
  }

  update() {
    if (this.state === BallState.HELD && this.holder) {
      const h = this.holder;
      if (h.y > 0) {
        // Player in air — ball at hand
        const hand = h.ballHandPosition();
        this.x = hand.x;
        this.z = hand.z;
        this.y = hand.y;
      } else if (h.action === "shoot" || h.action === "dunk") {
        // Held at chest before release
        const hand = h.ballHandPosition();
        this.x = hand.x;
        this.z = hand.z;
        this.y = hand.y;
      } else {
        // Dribble cycle while on ground.
        // Phase 0 → 0.5: ball at hand (max height) falling to floor.
        // Phase 0.5 → 1: ball rising back to hand.
        // Squared curve makes the ball spend more time near the hand, sharper bounce at floor.
        const phase = (performance.now() % ANIM.DRIBBLE_PERIOD_MS) / ANIM.DRIBBLE_PERIOD_MS;
        const bounceCurve = Math.abs(Math.cos(phase * Math.PI));
        const scale = h.spec.spriteScale || 1;
        const maxBounce = PLAYER.SPRITE_HEIGHT * scale * ANIM.DRIBBLE_HEIGHT_FACTOR;
        const sideSwitch = phase < 0.5 ? 1 : -1;
        this.y = bounceCurve * maxBounce;
        // Push the ball clearly to the side of the player (not under feet).
        this.x = h.x + h.facing * (PLAYER.SPRITE_HEIGHT * scale * 0.22 + sideSwitch * 4);
        this.z = h.z + 4;
      }
      this.spin += 0.5;
      return;
    }

    if (this.state === BallState.PASS) {
      this.x += this.vx;
      this.z += this.vz;
      // Slight gentle drop so the ball lands believably
      this.vy -= BALL.GRAVITY * 0.18;
      this.y = Math.max(0, this.y + this.vy);
      this.passTimer--;
      this.spin += 0.4;
      return;
    }

    if (this.state === BallState.SHOT) {
      this.x += this.vx;
      this.z += this.vz;
      this.vy -= BALL.GRAVITY;
      this.y += this.vy;
      this.shotMeta.frames++;
      this.spin += 0.45;
      return;
    }

    if (this.state === BallState.THROUGH) {
      this.y += this.vy;
      this.z += this.vz;
      this.vy -= BALL.GRAVITY * 0.4;
      if (this.y <= 0) {
        this.y = 0;
        this.vy = Math.abs(this.vy) * 0.4;
        if (this.vy < 1) this.vy = 0;
        this.state = BallState.LOOSE;
      }
      this.spin += 0.3;
      return;
    }

    // LOOSE — gravity, bounce, friction, slide
    if (this.y > 0 || this.vy !== 0) {
      this.vy -= BALL.GRAVITY * 0.8;
      this.y += this.vy;
      if (this.y < 0) {
        this.y = 0;
        this.vy = -this.vy * 0.45;
        if (Math.abs(this.vy) < 1.2) this.vy = 0;
      }
    }
    this.x += this.vx;
    this.z += this.vz;
    this.vx *= 0.95;
    this.vz *= 0.95;
    if (Math.abs(this.vx) < 0.04) this.vx = 0;
    if (Math.abs(this.vz) < 0.04) this.vz = 0;
    this.x = Math.max(40, Math.min(COURT.W - 40, this.x));
    this.z = Math.max(COURT.FLOOR_Y_TOP + 18, Math.min(COURT.FLOOR_Y_BOT - 8, this.z));
    this.spin += (Math.abs(this.vx) + Math.abs(this.vz)) * 0.08;
  }

  draw(ctx, camera) {
    const sx = this.x - camera.x;
    const sy = this.z - this.y;
    // Shadow
    const shadowAlpha = 0.35 - Math.min(0.3, this.y * 0.004);
    ctx.fillStyle = `rgba(0,0,0,${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(sx, this.z + 6, BALL.RADIUS * Math.max(0.4, 1 - this.y * 0.005), 3, 0, 0, Math.PI * 2);
    ctx.fill();
    // Ball
    ctx.fillStyle = COLORS.BALL;
    ctx.beginPath();
    ctx.arc(sx, sy, BALL.RADIUS, 0, Math.PI * 2);
    ctx.fill();
    // Seam
    ctx.strokeStyle = COLORS.BALL_DARK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(sx, sy, BALL.RADIUS, this.spin, this.spin + Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx - BALL.RADIUS + 1, sy);
    ctx.lineTo(sx + BALL.RADIUS - 1, sy);
    ctx.stroke();
  }
}
