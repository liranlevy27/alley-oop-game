// SFX are synthesized via Web Audio API; announcer uses speechSynthesis;
// background music is a streaming HTMLAudioElement (assets/sounds/bg-music.mp3).

let ctx = null;
let masterGain = null;
let enabled = true;

// ---------- Background music ----------
const MUSIC_VOLUME = 0.12;
const MUTE_KEY = "alleyOop.muted";
let muted = (() => {
  try { return localStorage.getItem(MUTE_KEY) === "1"; } catch { return false; }
})();
// Reflect persisted mute state into the SFX `enabled` flag at load time
enabled = !muted;
let bgMusic = null;
function ensureMusic() {
  if (bgMusic) return bgMusic;
  bgMusic = new Audio("assets/sounds/bg-music.mp3");
  bgMusic.loop = true;
  bgMusic.volume = MUSIC_VOLUME;
  bgMusic.preload = "auto";
  // Some browsers throw if play() is called without a user gesture; we silently swallow.
  return bgMusic;
}
export function playMusic() {
  const m = ensureMusic();
  if (muted) return;
  m.play().catch(() => { /* will retry on next unlock / user gesture */ });
}
export function pauseMusic() {
  if (!bgMusic) return;
  try { bgMusic.pause(); } catch {}
}

export function isMuted() { return muted; }
export function setMuted(v) {
  muted = !!v;
  try { localStorage.setItem(MUTE_KEY, muted ? "1" : "0"); } catch {}
  enabled = !muted;
  if (muted) {
    pauseMusic();
    try { if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel(); } catch {}
  } else {
    playMusic();
  }
}
export function toggleMuted() { setMuted(!muted); return muted; }

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  masterGain = ctx.createGain();
  masterGain.gain.value = 0.5;
  masterGain.connect(ctx.destination);
  return ctx;
}

// Browsers require a user gesture before audio can start.
export function unlockAudio() {
  const c = ensureCtx();
  if (c && c.state === "suspended") c.resume();
  // Try to (re)start the music — this only succeeds after the first gesture.
  if (!muted) playMusic();
}

export function setVolume(v) {
  if (masterGain) masterGain.gain.value = Math.max(0, Math.min(1, v));
}

export function setEnabled(v) { enabled = !!v; }

function envelope(type, freq, dur, gain = 0.3, sweep = 0) {
  if (!enabled) return;
  const c = ensureCtx();
  if (!c) return;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, c.currentTime);
  if (sweep) osc.frequency.linearRampToValueAtTime(freq + sweep, c.currentTime + dur);
  g.gain.setValueAtTime(0, c.currentTime);
  g.gain.linearRampToValueAtTime(gain, c.currentTime + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  osc.connect(g).connect(masterGain);
  osc.start();
  osc.stop(c.currentTime + dur + 0.02);
}

function noise(dur, gain = 0.25, hp = 800, lp = 4000) {
  if (!enabled) return;
  const c = ensureCtx();
  if (!c) return;
  const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1);
  const src = c.createBufferSource();
  src.buffer = buf;
  const hpF = c.createBiquadFilter(); hpF.type = "highpass"; hpF.frequency.value = hp;
  const lpF = c.createBiquadFilter(); lpF.type = "lowpass"; lpF.frequency.value = lp;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  src.connect(hpF).connect(lpF).connect(g).connect(masterGain);
  src.start();
  src.stop(c.currentTime + dur + 0.02);
}

export const sfx = {
  dribble: () => envelope("sine", 90, 0.08, 0.18, -30),
  pass:    () => envelope("triangle", 320, 0.09, 0.2, 80),
  shootRelease: () => envelope("square", 480, 0.12, 0.18, -200),
  swish:   () => noise(0.18, 0.18, 2000, 8000),
  rimClang: () => envelope("square", 220, 0.18, 0.28, -60),
  dunk:    () => { envelope("sawtooth", 110, 0.18, 0.35, 80); setTimeout(() => noise(0.25, 0.25, 1500, 6000), 80); },
  block:   () => envelope("square", 180, 0.15, 0.35, -60),
  steal:   () => envelope("triangle", 700, 0.12, 0.25, -400),
  buzzer:  () => envelope("square", 220, 0.7, 0.35, 0),
  whistle: () => envelope("triangle", 2400, 0.12, 0.25, 200),
  crowdRoar: () => noise(0.6, 0.25, 200, 1800),
  scoreBeep: () => envelope("square", 880, 0.08, 0.22, 200),
  uiTick:  () => envelope("square", 660, 0.05, 0.15, 0),
  uiConfirm: () => { envelope("square", 660, 0.05, 0.15, 0); setTimeout(() => envelope("square", 990, 0.07, 0.15, 0), 60); },
  onFire:  () => {
    if (!enabled) return;
    envelope("sawtooth", 220, 0.3, 0.25, 600);
    setTimeout(() => envelope("sawtooth", 440, 0.3, 0.25, 600), 120);
    setTimeout(() => envelope("sawtooth", 880, 0.4, 0.3, 600), 260);
  },
};

// ---------- Announcer (TTS) ----------
let lastSpoken = 0;
let speechVoice = null;
function pickVoice() {
  if (!("speechSynthesis" in window)) return null;
  if (speechVoice) return speechVoice;
  const voices = speechSynthesis.getVoices();
  // Prefer an English male-ish voice if available
  speechVoice = voices.find(v => /en-US/i.test(v.lang) && /male|david|daniel|alex/i.test(v.name)) ||
                voices.find(v => /en/i.test(v.lang)) ||
                voices[0] || null;
  return speechVoice;
}
if ("speechSynthesis" in window) {
  speechSynthesis.onvoiceschanged = () => { speechVoice = null; pickVoice(); };
}

export function say(text, opts = {}) {
  if (!enabled) return;
  if (!("speechSynthesis" in window)) return;
  const now = performance.now();
  if (now - lastSpoken < (opts.minGap || 600)) return;
  lastSpoken = now;
  try { speechSynthesis.cancel(); } catch {}
  const u = new SpeechSynthesisUtterance(text);
  const v = pickVoice();
  if (v) u.voice = v;
  u.rate = opts.rate ?? 1.05;
  u.pitch = opts.pitch ?? 0.9;
  u.volume = opts.volume ?? 0.9;
  speechSynthesis.speak(u);
}

export const announcer = {
  tipoff: () => say("Tip off! Let's play ball!"),
  score: (name, pts) => {
    const lines = pts === 3
      ? [`${name} from downtown!`, `Three! ${name}!`, `Boom! Three-pointer!`]
      : [`${name} buckets!`, `Score!`, `${name} on the board!`];
    say(lines[Math.floor(Math.random() * lines.length)]);
  },
  dunk: (name) => {
    const lines = [`${name}, with the slam!`, `Boomshakalaka!`, `Monster jam by ${name}!`, `In your face!`];
    say(lines[Math.floor(Math.random() * lines.length)]);
  },
  onFire: (name) => say(`${name} is on fire!`),
  cooldown: () => say("He's heating up!"),
  block: () => say("Rejected!"),
  steal: () => say("Stolen!"),
  endQuarter: (q) => say(`End of quarter ${q}.`),
  win: (team) => say(`${team} wins!`),
};
