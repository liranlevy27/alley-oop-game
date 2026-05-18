// Keyboard input — tracks held keys and one-shot edges.
const held = new Set();
const pressedThisFrame = new Set();
const releasedThisFrame = new Set();

const MAP = {
  ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
  w: "up", W: "up", s: "down", S: "down", a: "left", A: "left", d: "right", D: "right",
  " ": "shoot",
  z: "pass", Z: "pass",
  x: "switch", X: "switch",
  c: "steal", C: "steal",
  Shift: "turbo",
  Enter: "confirm",
  Escape: "pause",
  p: "pause", P: "pause",
  m: "mute", M: "mute",
  "1": "preset1", "2": "preset2", "3": "preset3",
};

export function initInput(targetEl = window) {
  targetEl.addEventListener("keydown", (e) => {
    const action = MAP[e.key];
    if (!action) return;
    if (!held.has(action)) pressedThisFrame.add(action);
    held.add(action);
    if ([" ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) e.preventDefault();
  });
  targetEl.addEventListener("keyup", (e) => {
    const action = MAP[e.key];
    if (!action) return;
    held.delete(action);
    releasedThisFrame.add(action);
  });
  targetEl.addEventListener("blur", () => { held.clear(); });
}

export const input = {
  isDown: (a) => held.has(a),
  wasPressed: (a) => pressedThisFrame.has(a),
  wasReleased: (a) => releasedThisFrame.has(a),
  axis: () => {
    let x = 0, y = 0;
    if (held.has("left")) x -= 1;
    if (held.has("right")) x += 1;
    if (held.has("up")) y -= 1;
    if (held.has("down")) y += 1;
    if (x && y) { x *= 0.7071; y *= 0.7071; }
    return { x, y };
  },
  endFrame: () => {
    pressedThisFrame.clear();
    releasedThisFrame.clear();
  },
};
