// Global tuning constants for The Alley Oop Show — JAM!
export const VIEW = {
  W: 1024,
  H: 576,
  ZOOM: 1.65,           // gameplay render scale (NBA Jam-style close camera)
};

// World is a long horizontal court. Players move along X and across depth (Z, drawn as Y).
export const COURT = {
  W: 1920,                 // total length of the court in world units (20% shorter than before)
  FLOOR_Y_TOP: 230,        // top boundary of the playable floor (back of court, on screen)
  FLOOR_Y_BOT: 500,        // bottom boundary of the playable floor (near sideline)
  LEFT_HOOP_X: 75,         // shifted 15 world units further left so the pole wheel sits behind the painted baseline
  RIGHT_HOOP_X: 1845,      // symmetric on the right (COURT.W - 75)
  HOOP_Z: 360,             // approximate depth where the rim sits (mid-court depth)
  RIM_HEIGHT: 145,         // small nudge back from the better 130 setting (~15 px higher than that)
  THREE_PT_DIST: 330,      // distance from hoop counted as a 3-pointer (matches the shortened-court painted arc)
  CENTER_X: 960,
};

export const PLAYER = {
  RADIUS: 22,
  SPRITE_HEIGHT: 115,        // on-screen pixel height when sprite is rendered (player feet at ground)
  SPRITE_FOOT_INSET: 6,      // how far the feet should sit below the player's ground anchor (z)
  SPEED: 2.6,
  TURBO_MULT: 1.7,
  TURBO_MAX: 100,
  TURBO_REGEN: 0.35,
  TURBO_DRAIN: 0.9,
  JUMP_V: 12.5,
  GRAVITY: 0.7,
  DUNK_RANGE: 110,
  STEAL_RANGE: 60,
  BLOCK_RANGE: 80,
  ON_FIRE_STREAK: 3,
  ON_FIRE_DURATION_MS: 18000,
};

export const BALL = {
  RADIUS: 9,
  GRAVITY: 0.55,
  PASS_SPEED: 14,            // chest pass speed (faster, more direct)
  PASS_LEAD: 8,              // frames of lead applied to receiver position
  RIM_CATCH_RADIUS: 18,      // how close to the rim center counts as "at the rim"
  SCORE_DROP_MS: 380,        // visual delay between ball through net and score
};

export const ANIM = {
  WALK_SPEED: 0.22,          // animation phase per unit-moved
  WALK_BOB_PX: 2.4,          // vertical bounce amplitude when running
  DRIBBLE_PERIOD_MS: 280,    // dribble cycle length
  DRIBBLE_HEIGHT_FACTOR: 0.32, // ball max bounce as a fraction of player sprite height (hip-level)
  DRIBBLE_BODY_DIP: 0.04,    // how much the player's body squashes vertically as the ball hits the floor
  RUN_FRAME_DIST: 22,        // world-units of movement per run-cycle frame advance
  ACTION_FRAMES: {           // duration (frames) of each action state
    shoot: 22,
    dunk: 26,
    steal: 14,
    block: 14,
    stun:  18,
    pass:  10,
  },
};

// Sprite-sheet layout — each character is one horizontal strip of 6 frames in this order.
export const SHEET_FRAMES = {
  IDLE:  0,
  RUN_A: 1,
  RUN_B: 2,
  RUN_C: 3,
  SHOOT: 4,
  DUNK:  5,
  COUNT: 6,
};

export const SHOT = {
  CHARGE_MAX: 60,           // frames to fully charge
  BASE_ACCURACY: 0.55,      // base chance to make from mid-range
  THREE_PENALTY: 0.18,      // accuracy reduction outside arc
  DUNK_ACCURACY: 0.98,      // near-rim slams almost always go in
  DEFENDER_PENALTY: 0.28,   // defender contesting closely
  ON_FIRE_BONUS: 1.0,       // adds up to 1.0 — capped at near-certain make
};

export const MATCH_PRESETS = {
  STREET21: { label: "First to 21", mode: "first-to", target: 21, quarters: 0, seconds: 0 },
  QUARTERS: { label: "4 Quarters", mode: "quarters", target: 0, quarters: 4, seconds: 90 },
  QUICK3:   { label: "3-Min Quick", mode: "timed",   target: 0, quarters: 1, seconds: 180 },
};

export const TEAMS = {
  HOME: {
    id: "home",
    name: "Alley + Oop",
    color: "#3b5dff",
    altColor: "#e63b3b",
    players: [
      { id: "alley", name: "Alley", color: "#e63b3b", trim: "#1a1f3a", initials: "A", speedMod: 1.06, shootMod: 1.05, spriteScale: 1.0 },
      { id: "oop",   name: "Oop",   color: "#3b5dff", trim: "#e63b3b", initials: "O", speedMod: 1.0,  shootMod: 1.0,  spriteScale: 1.0 },
    ],
  },
  AWAY: {
    id: "away",
    name: "Rim Rats",
    color: "#1ec27a",
    altColor: "#0c2a1d",
    players: [
      // Spike/Blitz are drawn smaller within their sprite frames than Alley/Oop are,
      // so we scale them up here to match perceived size on-screen.
      { id: "spike",  name: "Spike",  color: "#1ec27a", trim: "#0c2a1d", initials: "S", speedMod: 1.02, shootMod: 0.95, spriteScale: 1.22 },
      { id: "blitz",  name: "Blitz",  color: "#ffb020", trim: "#5a3a00", initials: "B", speedMod: 1.0,  shootMod: 1.02, spriteScale: 1.22 },
    ],
  },
};

export const COLORS = {
  CROWD_TOP: "#1a2447",
  CROWD_BOT: "#0d1230",
  FLOOR_LIGHT: "#c98b50",
  FLOOR_DARK:  "#a06934",
  LINE: "#ffffff",
  KEY_FILL: "#7b3a17",
  RIM: "#ff5050",
  BACKBOARD: "#f4f4f4",
  NET: "#e9eef7",
  BALL: "#f08a2c",
  BALL_DARK: "#7a3e0a",
  SHADOW: "rgba(0,0,0,0.35)",
};
