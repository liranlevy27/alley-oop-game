# The Alley Oop Show — JAM!

A 2-on-2 NBA Jam-style arcade basketball game starring Alley and Oop vs. the Rim Rats. Built in plain HTML5 Canvas + JavaScript (no frameworks, no build step).

## Run

Because the game uses ES modules, you need to serve the folder over HTTP (opening `index.html` directly as `file://` will be blocked by browsers).

**Easiest options:**

```powershell
# If you have Python 3
cd C:\Users\LiranLevy\alley-oop-game
python -m http.server 8000
# then open http://localhost:8000
```

```powershell
# Or with Node (npx)
npx serve C:\Users\LiranLevy\alley-oop-game
```

The game is already loaded in the Launch preview panel via `index.html`.

## Controls

| Action | Key |
|---|---|
| Move | `WASD` or Arrow keys |
| Shoot / Dunk | `Space` (release to fire; hold longer to charge) |
| Pass | `Z` |
| Turbo (sprint) | `Shift` (drains meter) |
| Switch player / Steal-Block | `X` |
| Menu select | Arrow keys + `Enter`, or `1`/`2`/`3` |

You always control one of Alley or Oop — the other is AI. Press `X` to swap. On defense, `X` near the ball-handler attempts a steal, `Space` attempts a block/jump.

## Match modes

Pick on the title screen:

1. **First to 21** — streetball, no clock.
2. **4 Quarters** — 90-second quarters, score wins.
3. **3-Min Quick** — single 3-minute game.

## Signature mechanics

- **Turbo** — hold `Shift` to sprint, drains meter, regenerates when released.
- **Big-air dunks** — `Space` inside the dunk range automatically becomes a slam, near-certain to score.
- **Alley-oops** — pass to a teammate near the rim and they may finish at the rim.
- **On Fire** — score 3 baskets in a row without an opponent scoring in between, and you glow with flame trails plus a near-guaranteed accuracy buff. Cools after ~18 seconds or when the opposing team scores 3 in a row.
- **No fouls** — push, shove, goaltend. Arcade rules.

## Swap in Alley & Oop sprite art

The game ships with stylized vector placeholders so it runs without any image assets. To swap in real character art:

1. Cut Alley and Oop out of your source images as **transparent PNGs**, facing right, standing upright.
2. Save them as:
   - `assets/sprites/alley.png`
   - `assets/sprites/oop.png`
3. (Optional) Add opponent sprites:
   - `assets/sprites/spike.png`
   - `assets/sprites/blitz.png`
4. Reload the page. Sprites auto-load if present, otherwise placeholders are drawn.

Sprites are rendered upright; the engine handles flipping for left-facing.

## Project layout

```
alley-oop-game/
├── index.html
├── styles.css
├── README.md
├── assets/
│   ├── sprites/    (drop alley.png, oop.png here)
│   └── sounds/     (unused — all SFX are synthesized)
└── src/
    ├── main.js        entry, game loop
    ├── game.js        state machine, possession, scoring
    ├── config.js      tuning constants
    ├── input.js       keyboard
    ├── audio.js       Web Audio SFX + speech-synth announcer
    ├── court.js       court rendering, scrolling camera, hoops
    ├── player.js      Player class, sprite loader
    ├── ball.js        ball physics & states
    ├── ai.js          CPU teammate + opponent AI
    ├── particles.js   fire trails, dunk bursts, score pops
    └── ui.js          title screen, HUD, end-of-game stats
```

## Tweaking

All gameplay constants live in `src/config.js` — speeds, turbo, On Fire streak/duration, shot accuracy, three-point distance, dunk range, match-length presets, team colors, and player stat modifiers. Nothing else is hardcoded.
