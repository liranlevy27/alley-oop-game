import { COURT, PLAYER } from "./config.js";
import { rimWorldPos } from "./court.js";
import { BallState } from "./ball.js";

const COURT_MID_Z = (COURT.FLOOR_Y_TOP + COURT.FLOOR_Y_BOT) / 2;

// Per-frame AI for any non-human-controlled player.
export function updateAI(player, game, dt) {
  if (player.isControlled || player.isStunned) return;
  const ball = game.ball;
  const myTeamHasBall = game.possessionTeam === player.team;
  const attackingRim = rimWorldPos(player.side === "left");
  const defendingRim = rimWorldPos(player.side === "right");

  if (player.hasBall) {
    // Drive toward attacking rim; shoot when in range
    const dx = attackingRim.x - player.x;
    const dz = attackingRim.y - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist < PLAYER.DUNK_RANGE + 30 && Math.random() < 0.05) {
      game.attemptShoot(player, /*forceDunk*/ true);
      return;
    }
    if (dist < 380 && Math.random() < 0.012) {
      game.attemptShoot(player, false);
      return;
    }
    const nDx = dx / (dist || 1);
    const nDz = dz / (dist || 1);
    const turbo = player.turbo > 35 && Math.random() < 0.5;
    player.move(nDx, nDz, turbo);
    return;
  }

  if (myTeamHasBall) {
    // Off-ball offensive teammate — find space near attacking rim, opposite side from ball-handler
    const mate = game.players.find(p => p.team === player.team && p.hasBall);
    let targetX, targetZ;
    if (mate) {
      const wing = mate.z > COURT_MID_Z ? -1 : 1;
      targetX = attackingRim.x + (player.side === "left" ? 110 : -110);
      targetZ = COURT_MID_Z + wing * 70;
    } else {
      targetX = ball.x; targetZ = ball.z;
    }
    moveToward(player, targetX, targetZ);
    return;
  }

  // ===== DEFENSE =====
  // Each defender has a fixed assignment (man-to-man) based on roster order.
  const myMates = game.players.filter(p => p.team === player.team);
  const opponents = game.players.filter(p => p.team !== player.team);
  const idx = myMates.indexOf(player);
  let assignment = opponents[idx] || opponents[0];

  if (ball.state === BallState.LOOSE) {
    // Loose ball — whichever defender is closer chases; the other stays home.
    const meD = Math.hypot(player.x - ball.x, player.z - ball.z);
    const mateD = myMates
      .filter(m => m !== player)
      .reduce((acc, m) => Math.min(acc, Math.hypot(m.x - ball.x, m.z - ball.z)), Infinity);
    if (meD <= mateD) {
      moveToward(player, ball.x, ball.z, true);
    } else if (assignment) {
      // Stay between assignment and basket
      const tx = lerp(assignment.x, defendingRim.x, 0.35);
      const tz = lerp(assignment.z, defendingRim.y, 0.2);
      moveToward(player, tx, tz);
    }
    return;
  }

  if (ball.state === BallState.SHOT) {
    // Crash the boards — get near defending rim for the rebound
    moveToward(player, defendingRim.x + (player.x > defendingRim.x ? 50 : -50), COURT_MID_Z + 20);
    return;
  }

  // Normal defensive positioning: stay between the assignment and the basket.
  if (assignment) {
    const handlerHasBall = assignment.hasBall;
    // If the assignment has the ball, play tighter (closer to them). Otherwise help-side a bit.
    const tightness = handlerHasBall ? 0.45 : 0.30;
    const tx = lerp(assignment.x, defendingRim.x, tightness);
    const tz = lerp(assignment.z, COURT_MID_Z, 0.25);
    moveToward(player, tx, tz, handlerHasBall && Math.random() < 0.3);

    // Attempt steal/block only on the assigned ball-handler (no double-teaming)
    if (handlerHasBall) {
      const d = Math.hypot(player.x - assignment.x, player.z - assignment.z);
      if (d < PLAYER.STEAL_RANGE && Math.random() < 0.05 && player.blockCooldown <= 0) {
        game.attemptSteal(player, assignment);
      }
    }
  }
}

function moveToward(player, tx, tz, sprint = false) {
  const dx = tx - player.x;
  const dz = tz - player.z;
  const d = Math.hypot(dx, dz);
  if (d < 6) { player.move(0, 0, false); return; }
  player.move(dx / d, dz / d, sprint && player.turbo > 30);
}

function lerp(a, b, t) { return a + (b - a) * t; }
