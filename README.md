# GUARDIAN OF THE SPREAD

A pixel-art space bullet-hell side-scroller built with **Three.js on WebGPU**
(WebGPU only — no WebGL fallback). You are Eric, the last rate diver,
jacked into the rogue lending mainframe. Crack the core. Unfix the pipeline.

**Play it:** https://superposition.github.io/space-bullet-hell/

## Lore

> 2031. THE LENDING MAINFRAME WENT ROGUE.
> THE SPREAD HOARDS EARTH'S CAPITAL IN THE VOID SECTOR.
> YOU ARE ERIC, LAST RATE DIVER, JACKED INTO THE NET.
> CRACK THE CORE. UNFIX THE PIPELINE. GET OUT ALIVE.

## Controls

- **WASD / Arrow keys** — move (touch drag on mobile)
- **Space / X** — bomb (clears bullets, damages everything)
- **P / Esc** — pause
- **M** — mute

Fire is automatic. You are a tiny pixelated person with a jetpack — dodge.

## Features

- **5 sectors, escalating density**: Data Ring → Debris Gyre → Interest Rate →
  Collateral Wall → Lending Core. Every sector has its own palette and obstacle mix.
- **5 bosses** with multi-phase bullet patterns: WARLORD, ADMIRAL, THE RATE,
  WARDEN, and THE SPREAD.
- **10 power-ups**: Spread, Rapid, Pierce, Multi-shot, Orbit drone, Shield,
  Repair, Bomb, Slow-time, Thrust. Enemies drop them; bosses always drop three.
- **Obstacles**: asteroids (3 sizes), debris, laser gates, walls, arming mines,
  minefields — all destructible.
- **Lofi soundtrack + SFX**: procedurally synthesized WebAudio — bitcrushed
  master chain, vinyl crackle, Am7–Fmaj7–Cmaj7–G6 pad loop at 70 BPM.
- **Pixel-perfect rendering**: fixed 640×360 buffer, nearest-neighbor upscale,
  `image-rendering: pixelated`.

## Run locally

The game is fully self-contained (three.js r185 WebGPU build vendored under
`js/vendor/three/`) — no CDN, no build step. ES modules need HTTP:

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

**WebGPU required** — Chrome/Edge (hardware acceleration on) or Safari 26+.
The boot screen explains this if your browser can't do WebGPU.

## Tech

- Three.js **r185 WebGPURenderer** (WebGPU only — no WebGL fallback),
  `three.webgpu.js` + `three.core.js` vendored locally
- Plain ES modules: `js/engine.js` (renderer/pools/starfield),
  `js/entities.js` (enemies/bosses/obstacles/power-ups), `js/levels.js`
  (sector schedules), `js/audio.js` (lofi synth), `js/ui.js` (DOM HUD),
  `js/main.js` (game loop)
- Player avatar generated from a photo (`assets/make_avatar.py`): crop →
  background flood-fill removal → 32×36 pixelation → 24-color palette →
  hand-drawn glasses

## Dev

`test_smoke.js` / `test_play.js` / `test_boss.js` under `dev/` are Playwright
smoke tests (they reference a local playwright-core path — adjust for your
machine). `window.__dbg` exposes advance/boss/invuln hooks for testing.

MIT license (three.js vendored under its own MIT license).
