import { VIEW, COURT, TEAMS, PLAYER, SHOT, BALL, MATCH_PRESETS } from "./config.js";
import { Camera, drawCourt, drawHoopsFront, rimWorldPos } from "./court.js";
import { Player } from "./player.js";
import { Ball, BallState } from "./ball.js";
import { updateAI } from "./ai.js";
import { input } from "./input.js";
import { sfx, announcer, unlockAudio, toggleMuted, playMusic } from "./audio.js";
import { emitFireTrail, emitDunkBurst, emitScorePop, updateParticles, drawParticles } from "./particles.js";
import { drawTitleScreen, drawScoreboard, drawCenteredMessage, drawGameOver, drawPauseMenu, drawMuteButton, MUTE_BUTTON_RECT } from "./ui.js";

const State = {
  TITLE: "title",
  TIPOFF: "tipoff",
  PLAY: "play",
  SCORED: "scored",
  QUARTER_BREAK: "quarter_break",
  GAME_OVER: "game_over",
  PAUSED: "paused",
};
// In-game states that can be paused
const PAUSABLE = new Set([State.TIPOFF, State.PLAY, State.SCORED, State.QUARTER_BREAK]);

const COURT_MID_Z = (COURT.FLOOR_Y_TOP + COURT.FLOOR_Y_BOT) / 2;

export class Game {
  constructor(ctx) {
    this.ctx = ctx;
    this.state = State.TITLE;
    this.titleIdx = 0;
    this.camera = new Camera();
    this.players = [];
    this.ball = new Ball();
    this.score = { home: 0, away: 0 };
    this.match = MATCH_PRESETS.STREET21;
    this.quarter = 1;
    this.clock = 0;
    this.possessionTeam = "home";
    this.controlledIdx = 0;
    this.messageUntil = 0;
    this.message = "";
    this.messageSub = "";
    this.lastShotResult = null;
    this._tipoffStart = 0;
    this.pendingScore = null;
    this.cameraShake = 0;
    this.pauseStateBeforePause = null;
    this.pauseIdx = 0;
    this.pauseEnteredAt = 0;
  }

  // ============ Pause ============
  togglePause() {
    if (this.state === State.PAUSED) {
      this.state = this.pauseStateBeforePause || State.PLAY;
      this.pauseStateBeforePause = null;
      sfx.uiTick();
    } else if (PAUSABLE.has(this.state)) {
      this.pauseStateBeforePause = this.state;
      this.state = State.PAUSED;
      this.pauseIdx = 0;
      this.pauseEnteredAt = performance.now();
      sfx.uiTick();
    }
  }

  updatePaused() {
    if (input.wasPressed("pause") && performance.now() - this.pauseEnteredAt > 150) {
      this.togglePause();
      return;
    }
    if (input.wasPressed("up"))   { this.pauseIdx = (this.pauseIdx + 1) % 2; sfx.uiTick(); }
    if (input.wasPressed("down")) { this.pauseIdx = (this.pauseIdx + 1) % 2; sfx.uiTick(); }
    if (input.wasPressed("confirm")) {
      sfx.uiConfirm();
      if (this.pauseIdx === 0) {
        this.togglePause();              // Resume
      } else {
        this.state = State.TITLE;        // Back to Title
        this.pauseStateBeforePause = null;
      }
    }
  }

  setupMatch(preset) {
    this.match = preset;
    this.score = { home: 0, away: 0 };
    this.quarter = 1;
    this.clock = preset.seconds * 1000;

    const home = TEAMS.HOME;
    const away = TEAMS.AWAY;
    this.players = [
      new Player(home.players[0], "home", "right", true),
      new Player(home.players[1], "home", "right", false),
      new Player(away.players[0], "away", "left", false),
      new Player(away.players[1], "away", "left", false),
    ];
    this.controlledIdx = 0;
    this.placePlayersForTipoff();
    this.ball = new Ball();
    this.ball.x = COURT.CENTER_X;
    this.ball.z = COURT_MID_Z;
    this.ball.y = 80;
    this.ball.state = BallState.LOOSE;
    this.state = State.TIPOFF;
    this._tipoffStart = performance.now();
    announcer.tipoff();
    sfx.whistle();
  }

  placePlayersForTipoff() {
    this.players[0].x = COURT.CENTER_X - 50;  this.players[0].z = COURT_MID_Z - 30;
    this.players[1].x = COURT.CENTER_X - 140; this.players[1].z = COURT_MID_Z + 60;
    this.players[2].x = COURT.CENTER_X + 50;  this.players[2].z = COURT_MID_Z - 30;
    this.players[3].x = COURT.CENTER_X + 140; this.players[3].z = COURT_MID_Z + 60;
    for (const p of this.players) {
      p.y = 0; p.vy = 0;
      p.shootCharge = 0; p.isCharging = false;
      p.action = "idle"; p.actionTimer = 0;
      p.lastX = p.x; p.lastZ = p.z;
    }
  }

  controlledPlayer() { return this.players[this.controlledIdx]; }

  setControl(player) {
    const idx = this.players.indexOf(player);
    if (idx < 0 || idx === this.controlledIdx) return;
    this.players[this.controlledIdx].isControlled = false;
    this.controlledIdx = idx;
    player.isControlled = true;
  }

  switchControlled() {
    const home = this.players.filter(p => p.team === "home");
    const cur = this.controlledPlayer();
    const other = home.find(p => p !== cur);
    if (other) {
      this.setControl(other);
      sfx.uiTick();
    }
  }

  autoSwitchToBallSide() {
    const ball = this.ball;
    const home = this.players.filter(p => p.team === "home");
    let best = home[0], bd = Infinity;
    for (const p of home) {
      const d = Math.hypot(p.x - ball.x, p.z - ball.z);
      if (d < bd) { bd = d; best = p; }
    }
    if (best) this.setControl(best);
  }

  // ============ Update loop ============
  update(dt) {
    // Global keyboard shortcut — M toggles mute regardless of state
    if (input.wasPressed("mute")) {
      toggleMuted();
      sfx.uiTick();
    }

    if (this.state === State.TITLE) return this.updateTitle();

    if (this.state === State.PAUSED) return this.updatePaused();

    // Allow pausing from any in-game state
    if (PAUSABLE.has(this.state) && input.wasPressed("pause")) {
      this.togglePause();
      return;
    }

    if (this.state === State.GAME_OVER) {
      if (input.wasPressed("confirm")) {
        sfx.uiConfirm();
        this.state = State.TITLE;
      }
      return;
    }

    if (this.state === State.TIPOFF) {
      this.ball.update();
      if (performance.now() - this._tipoffStart > 1000) {
        let nearest = null, nd = Infinity;
        for (const p of this.players) {
          const d = Math.hypot(p.x - this.ball.x, p.z - this.ball.z);
          if (d < nd) { nd = d; nearest = p; }
        }
        if (nearest) {
          this.ball.attachTo(nearest);
          this.possessionTeam = nearest.team;
          this.autoSwitchToBallSide();
        }
        this.state = State.PLAY;
      }
      this.camera.update(this.ball.x);
      return;
    }

    if (this.state === State.SCORED) {
      this.ball.update();
      for (const p of this.players) p.update(dt);
      if (performance.now() > this.messageUntil) this.resetAfterScore();
      this.camera.update(this.ball.x);
      return;
    }

    if (this.state === State.QUARTER_BREAK) {
      if (performance.now() > this.messageUntil) {
        this.quarter++;
        if (this.quarter > this.match.quarters) {
          this.endMatch();
        } else {
          this.clock = this.match.seconds * 1000;
          this.placePlayersForTipoff();
          this.ball.detach();
          this.ball.x = COURT.CENTER_X;
          this.ball.z = COURT_MID_Z;
          this.ball.y = 80;
          this.ball.state = BallState.LOOSE;
          this._tipoffStart = performance.now();
          this.state = State.TIPOFF;
          sfx.whistle();
        }
      }
      return;
    }

    // ===== PLAY =====
    this.tickClock(dt);
    this.handleHumanInput();

    for (const p of this.players) {
      if (!p.isControlled) updateAI(p, this, dt);
      p.update(dt);
      if (p.onFire) {
        emitFireTrail(p.x, p.z - p.y - 8);
        if (Math.random() < 0.5) emitFireTrail(p.x + (Math.random() - 0.5) * 14, p.z - p.y - 4);
      }
    }

    this.tickPendingShot();
    this.ball.update();
    this.checkPassArrival();
    this.checkShotResolution();
    this.checkPendingScore();
    this.checkLooseBallPickup();
    this.checkCollisions();
    updateParticles();

    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - 0.6);
    this.camera.update(this.ball.x);
    this.checkWinCondition();
  }

  tickClock(dt) {
    if (this.match.mode === "first-to") return;
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      if (this.match.mode === "quarters") {
        sfx.buzzer();
        announcer.endQuarter(this.quarter);
        this.message = `END OF Q${this.quarter}`;
        this.messageSub = "";
        this.messageUntil = performance.now() + 1800;
        this.state = State.QUARTER_BREAK;
      } else {
        this.endMatch();
      }
    }
  }

  // ============ Human input ============
  handleHumanInput() {
    const me = this.controlledPlayer();
    if (!me) return;

    // X always switches the controlled player — never tries to steal.
    if (input.wasPressed("switch")) {
      this.switchControlled();
    }

    // C attempts a steal only when defending and close to the ball-handler.
    // If the conditions aren't met, nothing happens — no player swap.
    if (input.wasPressed("steal")) {
      const opp = this.players.find(p => p.hasBall);
      if (this.possessionTeam !== me.team && opp) {
        const d = Math.hypot(me.x - opp.x, me.z - opp.z);
        if (d < PLAYER.STEAL_RANGE + 30 && me.blockCooldown <= 0) {
          this.attemptSteal(me, opp);
        }
      }
    }

    const ax = input.axis();
    const turbo = input.isDown("turbo");
    me.move(ax.x, ax.y, turbo);

    if (me.hasBall) {
      if (input.wasPressed("pass")) this.passToTeammate(me);
      if (input.wasPressed("shoot")) {
        me.isCharging = true;
        me.shootCharge = 0;
      }
      if (input.isDown("shoot") && me.isCharging) {
        me.shootCharge = Math.min(SHOT.CHARGE_MAX, me.shootCharge + 1);
      }
      if (input.wasReleased("shoot") && me.isCharging) {
        this.attemptShoot(me, false);
        me.isCharging = false;
      }
    } else if (this.possessionTeam !== me.team) {
      if (input.wasPressed("shoot")) {
        const ball = this.ball;
        const opp = this.players.find(p => p.hasBall);
        if (ball.state === BallState.SHOT && Math.hypot(me.x - ball.x, me.z - ball.z) < 90) {
          this.attemptBlock(me);
        } else if (opp && Math.hypot(me.x - opp.x, me.z - opp.z) < PLAYER.BLOCK_RANGE) {
          this.attemptBlock(me);
        } else {
          me.jump();
        }
      }
    }
  }

  // ============ Pass ============
  passToTeammate(player) {
    const mate = this.players.find(p => p.team === player.team && p !== player);
    if (!mate) return;
    // Face the teammate so the throw motion matches the pass direction
    player.facing = mate.x >= player.x ? 1 : -1;
    player.setAction("pass");
    this.ball.passTo(mate, player);
    sfx.pass();
    // Control switches when the ball ARRIVES, not now (feels much more natural)
  }

  checkPassArrival() {
    const b = this.ball;
    if (b.state !== BallState.PASS || !b.receiver) return;
    const r = b.receiver;
    const close = Math.hypot(b.x - r.x, b.z - r.z) < 26;
    const ranOut = b.passTimer <= 0;
    if (close || ranOut) {
      // Receiver catches it
      b.attachTo(r);
      this.possessionTeam = r.team;
      if (r.team === "home") this.setControl(r);
      sfx.dribble();
    }
  }

  // ============ Shoot ============
  attemptShoot(shooter, forceDunk = false) {
    if (!shooter.hasBall) return;
    if (shooter.action === "shoot" || shooter.action === "dunk") return;
    const rim = rimWorldPos(shooter.side === "left");
    const dx = rim.x - shooter.x;
    const dz = COURT_MID_Z - shooter.z;
    const dist = Math.hypot(dx, dz);
    const isThree = dist > COURT.THREE_PT_DIST;
    const isDunk = forceDunk || dist < PLAYER.DUNK_RANGE;
    const charge = shooter.shootCharge / SHOT.CHARGE_MAX;
    let acc = SHOT.BASE_ACCURACY * (shooter.spec.shootMod || 1);
    acc += charge * 0.25;
    if (isThree) acc -= SHOT.THREE_PENALTY;
    if (isDunk) acc = SHOT.DUNK_ACCURACY;
    const defender = this.nearestDefender(shooter);
    const contestDist = defender ? Math.hypot(defender.x - shooter.x, defender.z - shooter.z) : 999;
    if (defender && contestDist < 40 && defender.y > 6) acc -= SHOT.DEFENDER_PENALTY;
    if (shooter.onFire) acc = Math.min(0.99, acc + SHOT.ON_FIRE_BONUS);
    acc = Math.max(0.05, Math.min(0.99, acc));
    const willMake = Math.random() < acc;

    // Always face the attacking rim so the shot pose & direction match the trajectory
    shooter.facing = shooter.side === "right" ? 1 : -1;
    shooter.setAction(isDunk ? "dunk" : "shoot");
    shooter.jump(isDunk ? 1.4 : 0.95);
    shooter.cooldown = 28;

    // Schedule release in a few frames (deterministic, plays nicely with paused/throttled tabs)
    this.pendingShot = {
      shooter, isThree, isDunk, willMake, acc,
      releaseIn: 5,  // frames
    };
  }

  // Resolve queued shot release each frame
  tickPendingShot() {
    if (!this.pendingShot) return;
    this.pendingShot.releaseIn--;
    if (this.pendingShot.releaseIn > 0) return;
    const { shooter, isThree, isDunk, willMake, acc } = this.pendingShot;
    this.pendingShot = null;
    if (this.state !== State.PLAY) return;
    if (!shooter.hasBall) {
      if (shooter.action === "shoot" || shooter.action === "dunk") {
        shooter.action = "idle";
        shooter.actionTimer = 0;
      }
      return;
    }
    const rim = rimWorldPos(shooter.side === "left");
    this.ball.shoot(shooter, isThree, isDunk, willMake, acc);
    if (isDunk) {
      sfx.dunk();
      emitDunkBurst(rim.x, COURT_MID_Z + 4);
    } else {
      sfx.shootRelease();
    }
  }

  nearestDefender(player) {
    let best = null, bd = Infinity;
    for (const p of this.players) {
      if (p.team === player.team) continue;
      const d = Math.hypot(p.x - player.x, p.z - player.z);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  checkShotResolution() {
    const b = this.ball;
    if (b.state !== BallState.SHOT || !b.shotMeta || b.shotMeta.resolved) return;
    const m = b.shotMeta;
    const rim = rimWorldPos(m.shooter.side === "left");
    const distToRim = Math.hypot(b.x - rim.x, b.z - COURT_MID_Z);
    const arrived = m.frames >= m.flightFrames ||
                    (b.vy <= 0 && distToRim < BALL.RIM_CATCH_RADIUS && b.y < COURT.RIM_HEIGHT + 12);
    if (!arrived) return;
    m.resolved = true;

    // For a make, the ball needs to be roughly above the rim hole
    const cleanThrough = m.willMake && distToRim < BALL.RIM_CATCH_RADIUS;

    if (cleanThrough) {
      // Drop through the net visually, score lands a beat later
      sfx.swish();
      this.ball.throughNet(rim.x, COURT_MID_Z);
      this.pendingScore = {
        shooter: m.shooter,
        isThree: m.isThree,
        isDunk: m.isDunk,
        framesLeft: 22, // ~370ms at 60fps
      };
    } else {
      // Miss / clang
      sfx.rimClang();
      m.shooter.missedShot();
      this.cameraShake = 4;
      // Reflect off rim
      b.state = BallState.LOOSE;
      const awayX = b.x - rim.x;
      b.vx = (awayX === 0 ? (Math.random() - 0.5) : Math.sign(awayX)) * (2 + Math.random() * 2);
      b.vz = (Math.random() - 0.5) * 2;
      b.vy = Math.max(3.5, -b.vy * 0.55);
      // Nudge ball to rim height so it falls realistically
      b.y = Math.max(b.y, COURT.RIM_HEIGHT - 4);
      this.possessionTeam = null;
    }
  }

  checkPendingScore() {
    if (!this.pendingScore) return;
    this.pendingScore.framesLeft--;
    if (this.pendingScore.framesLeft > 0) return;
    const ps = this.pendingScore;
    this.pendingScore = null;
    this.handleScore(ps.shooter, ps.isThree, ps.isDunk);
  }

  handleScore(shooter, isThree, isDunk) {
    const pts = isDunk ? 2 : (isThree ? 3 : 2);
    if (shooter.team === "home") this.score.home += pts;
    else this.score.away += pts;
    shooter.registerScore(pts, isDunk);

    sfx.crowdRoar();
    sfx.scoreBeep();
    emitScorePop(shooter.x, shooter.z - 60, isDunk ? "#ff5a1f" : "#ffd166");
    if (isDunk) announcer.dunk(shooter.name);
    else announcer.score(shooter.name, pts);
    if (shooter.streak === PLAYER.ON_FIRE_STREAK) {
      announcer.onFire(shooter.name);
      sfx.onFire();
    } else if (shooter.streak === PLAYER.ON_FIRE_STREAK - 1) {
      announcer.cooldown();
    }

    this.message = `${pts} POINTS!`;
    this.messageSub = isDunk ? "BOOMSHAKALAKA!" : (isThree ? "FROM DOWNTOWN!" : "");
    this.messageUntil = performance.now() + 1400;
    this.lastShotResult = "score";
    this.state = State.SCORED;
    this.possessionTeam = shooter.team === "home" ? "away" : "home";
  }

  resetAfterScore() {
    let inbounderIdx = null;
    for (let i = 0; i < this.players.length; i++) {
      if (this.players[i].team === this.possessionTeam && inbounderIdx === null) inbounderIdx = i;
    }
    const inbounder = this.players[inbounderIdx];
    this.placePlayersForTipoff();
    this.ball.attachTo(inbounder);
    if (this.possessionTeam === "home") this.autoSwitchToBallSide();
    this.state = State.PLAY;
  }

  // ============ Steal / Block ============
  attemptSteal(stealer, target) {
    if (!target.hasBall) return;
    if (stealer.action === "steal" || stealer.action === "block") return;
    stealer.setAction("steal");
    stealer.blockCooldown = 28;
    // Lunge forward toward the target
    const dx = target.x - stealer.x;
    const dz = target.z - stealer.z;
    const d = Math.hypot(dx, dz) || 1;
    stealer.x += (dx / d) * 18;
    stealer.z += (dz / d) * 12;
    stealer.facing = dx >= 0 ? 1 : -1;

    const dAfter = Math.hypot(stealer.x - target.x, stealer.z - target.z);
    const baseChance = 0.42;
    const success = dAfter < PLAYER.STEAL_RANGE && Math.random() < baseChance;
    if (success) {
      this.ball.attachTo(stealer);
      this.possessionTeam = stealer.team;
      target.setAction("stun");
      target.stunUntil = performance.now() + 350;
      stealer.stats.steals++;
      sfx.steal();
      announcer.steal();
      if (stealer.team === "home") this.setControl(stealer);
      this.cameraShake = 3;
    } else {
      sfx.uiTick();
    }
  }

  attemptBlock(defender) {
    if (defender.action === "block" || defender.action === "steal") return;
    const ball = this.ball;
    defender.setAction("block");
    defender.jump(1.25);
    defender.blockCooldown = 36;
    if (ball.state === BallState.SHOT) {
      const d = Math.hypot(defender.x - ball.x, defender.z - ball.z);
      if (d < 80 && Math.random() < 0.55) {
        ball.state = BallState.LOOSE;
        ball.vx = (Math.random() - 0.5) * 6;
        ball.vz = (Math.random() - 0.5) * 6;
        ball.vy = 4;
        ball.shotMeta = null;
        defender.stats.blocks++;
        sfx.block();
        announcer.block();
        this.cameraShake = 5;
        return;
      }
    }
    const opp = this.players.find(p => p.hasBall);
    if (opp && Math.hypot(defender.x - opp.x, defender.z - opp.z) < PLAYER.BLOCK_RANGE && Math.random() < 0.4) {
      this.ball.loose(opp.x + (Math.random() - 0.5) * 24, opp.z + (Math.random() - 0.5) * 24, 16,
                      (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, 4);
      this.possessionTeam = null;
      opp.setAction("stun");
      opp.stunUntil = performance.now() + 280;
      defender.stats.blocks++;
      sfx.block();
    }
  }

  checkLooseBallPickup() {
    if (this.ball.state !== BallState.LOOSE) return;
    if (this.ball.y > 18) return;
    let candidate = null, cd = Infinity;
    for (const p of this.players) {
      if (p.cooldown > 0 || p.isStunned) continue;
      const d = Math.hypot(p.x - this.ball.x, p.z - this.ball.z);
      if (d < PLAYER.RADIUS + 16 && d < cd) { cd = d; candidate = p; }
    }
    if (candidate) {
      this.ball.attachTo(candidate);
      this.possessionTeam = candidate.team;
      if (candidate.team === "home") this.setControl(candidate);
      sfx.dribble();
    }
  }

  checkCollisions() {
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i], b = this.players[j];
        const dx = b.x - a.x, dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        const min = PLAYER.RADIUS * 1.4;
        if (d > 0 && d < min) {
          const push = (min - d) / 2;
          const nx = dx / d, nz = dz / d;
          a.x -= nx * push; a.z -= nz * push;
          b.x += nx * push; b.z += nz * push;
        }
      }
    }
    // Pass interception
    if (this.ball.state === BallState.PASS) {
      for (const p of this.players) {
        if (p.team === this.possessionTeam) continue;
        const d = Math.hypot(p.x - this.ball.x, p.z - this.ball.z);
        if (d < 22 && Math.random() < 0.25) {
          this.ball.attachTo(p);
          this.possessionTeam = p.team;
          p.stats.steals++;
          sfx.steal();
          announcer.steal();
          if (p.team === "home") this.setControl(p);
          break;
        }
      }
    }
  }

  checkWinCondition() {
    if (this.match.mode !== "first-to") return false;
    if (this.score.home >= this.match.target || this.score.away >= this.match.target) {
      this.endMatch();
      return true;
    }
    return false;
  }

  endMatch() {
    sfx.buzzer();
    setTimeout(() => sfx.crowdRoar(), 400);
    const winner = this.score.home > this.score.away ? "Alley and Oop"
                  : this.score.away > this.score.home ? "The Rim Rats" : "It's a draw";
    announcer.win(winner);
    this.state = State.GAME_OVER;
  }

  // ============ Title ============
  updateTitle() {
    const keys = Object.keys(MATCH_PRESETS);
    if (input.wasPressed("up"))   { this.titleIdx = (this.titleIdx + keys.length - 1) % keys.length; sfx.uiTick(); }
    if (input.wasPressed("down")) { this.titleIdx = (this.titleIdx + 1) % keys.length; sfx.uiTick(); }
    if (input.wasPressed("preset1")) { this.titleIdx = 0; this.startSelected(); return; }
    if (input.wasPressed("preset2")) { this.titleIdx = 1; this.startSelected(); return; }
    if (input.wasPressed("preset3")) { this.titleIdx = 2; this.startSelected(); return; }
    if (input.wasPressed("confirm")) this.startSelected();
  }

  startSelected() {
    unlockAudio();
    playMusic();
    sfx.uiConfirm();
    const keys = Object.keys(MATCH_PRESETS);
    this.setupMatch(MATCH_PRESETS[keys[this.titleIdx]]);
  }

  // Handle a click at (canvasX, canvasY). Returns true if the click was consumed.
  onCanvasClick(canvasX, canvasY) {
    const r = MUTE_BUTTON_RECT;
    if (canvasX >= r.x && canvasX <= r.x + r.w &&
        canvasY >= r.y && canvasY <= r.y + r.h) {
      toggleMuted();
      sfx.uiTick();
      return true;
    }
    return false;
  }

  // ============ Render ============
  render() {
    const ctx = this.ctx;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, VIEW.W, VIEW.H);

    if (this.state === State.TITLE) {
      drawTitleScreen(ctx, this.titleIdx);
      drawMuteButton(ctx);
      return;
    }

    // ----- Gameplay layer (zoomed) -----
    ctx.save();
    ctx.translate(VIEW.W / 2, VIEW.H / 2);
    ctx.scale(VIEW.ZOOM, VIEW.ZOOM);
    ctx.translate(-VIEW.W / 2, -VIEW.H / 2);
    if (this.cameraShake > 0) {
      ctx.translate((Math.random() - 0.5) * this.cameraShake, (Math.random() - 0.5) * this.cameraShake);
    }

    drawCourt(ctx, this.camera);

    const sorted = [...this.players].sort((a, b) => a.z - b.z);
    for (const p of sorted) p.draw(ctx, this.camera);

    this.ball.draw(ctx, this.camera);
    drawHoopsFront(ctx, this.camera);
    drawParticles(ctx, this.camera);

    ctx.restore();

    // ----- HUD layer (unscaled) -----
    drawScoreboard(ctx, this);

    if (this.state === State.SCORED && performance.now() < this.messageUntil) {
      drawCenteredMessage(ctx, this.message, this.messageSub);
    }
    if (this.state === State.TIPOFF) drawCenteredMessage(ctx, "TIP OFF!");
    if (this.state === State.QUARTER_BREAK) drawCenteredMessage(ctx, this.message);
    if (this.state === State.GAME_OVER) drawGameOver(ctx, this);
    if (this.state === State.PAUSED) drawPauseMenu(ctx, this.pauseIdx);

    // Mute button — always on top, clickable in every state
    drawMuteButton(ctx);
  }
}
