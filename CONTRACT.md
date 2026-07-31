# CONTRACT — SPACE BULLET HELL (Three.js, WebGPU)

Single-page game, ES modules, plain JS (no TS, no build step). All modules attach
to `window`. Load order in index.html: engine.js, audio.js, ui.js, entities.js,
levels.js, main.js (each a `<script type="module">`).

## WORLD / COORDINATES
- Viewport world space: VIEW_W=640, VIEW_H=360. Camera: THREE.OrthographicCamera
  left=-320, right=320, top=180, bottom=-180, near=-500, far=500, position z=100.
- Side scroller: world scrolls LEFT. Positive x = right (travel direction).
  Spawn at x=340 (just off right edge). Despawn when x < -360.
- Units: world units per second. Base scroll speed 55, +5 per level.
- Player home: x≈-250 (bounds x -310..-90, y -165..165). Player hitbox r=6.

## ENGINE (window.Engine) — js/engine.js
- `Engine.backend` = 'webgpu' | 'webgl' (string).
- `Engine.init(canvasEl) -> Promise`: create WebGPURenderer (three@0.170.0, import
  `WebGPURenderer` from 'three/addons/renderers/webgpu/WebGPURenderer.js') with
  antialias:false, `await renderer.init()`, setSize(640,360), outputColorSpace SRGB.
  On ANY failure (no navigator.gpu, init throws, first render throws) fall back to
  THREE.WebGLRenderer with same size + `new THREE.WebGLRenderer({canvas, antialias:false})`,
  setSize(640,360). Either way set renderer.setAnimationLoop(null) — main.js drives rAF.
- `Engine.scene`, `Engine.camera`.
- `Engine.dt` = scaled delta seconds (Engine.timeScale applied), `Engine.dtRaw` = raw,
  `Engine.time` = accumulated scaled time, `Engine.timeScale` (default 1, main.js sets
  to 0.45 for slow-mo powerup).
- Textures: `Engine.makeTexture(canvasOrImage) -> THREE.Texture` with
  NearestFilter min/mag, generateMipmaps false. `Engine.loadImage(url) -> Promise<img>`.
- Sprites: `Engine.makeSprite(tex, worldW, worldH) -> THREE.Sprite` added to scene,
  SpriteMaterial({map:tex, transparent:true, depthTest:false, depthWrite:false}).
- Pool: `Engine.pool(tex, worldW, worldH, startSize) -> {get(x,y)->sprite, release(spr)}`
  — pooled sprites pre-added to scene, hidden by default; get() positions + shows it;
  release() hides it; pool grows if exhausted. Sprites keep `spr.userData.pool` flag.
- FX: `Engine.burst(x, y, colorHex, count, speed, life=0.5)` particle burst (small
  squares, gravity none). `Engine.flash(x, y, colorHex, radius, life=0.3)` expanding
  ring. `Engine.shake(amount)` adds decaying camera shake (translate camera randomly
  each frame while shake>0.1, decay by dt*8).
- Background: `Engine.init` adds starfield (3 parallax layers of tiny white/blue
  star sprites) + 2 large soft nebula sprites (radial-gradient canvas textures, low
  opacity). `Engine.starfield.scroll(dx)` advances layers (dx = scroll px this frame).
  `Engine.starfield.setPalette([hexA, hexB])` re-tints nebula (call per level).
- `Engine.render()` renders scene+camera once (main.js calls every rAF).

## AUDIO (window.AudioSys) — js/audio.js
- `AudioSys.init()` called on first user gesture. Creates AudioContext + master lofi
  chain: Compressor -> BiquadFilter lowpass 3000Hz -> waveshaper bitcrush curve
  (amount ~0.5) -> gain 0.5 -> destination. Vinyl crackle: looping noise buffer
  through bandpass(1800,Q0.4), gain LFO'd 0.003..0.012 with random pops.
- `AudioSys.sfx` object, each a function, ALL SAFE NO-OPS if not ready:
  shoot(), hit(), boom(), power(), hurt(), bomb(), warn(), boss(), pickup(), extra().
  Lofi style: square/triangle oscs, pitch envelopes, short decays, slight detune,
  run through the lofi chain. boom() = noise burst + sub sine drop. power() =
  rising 3-note arp. hurt() = harsh descending saw buzz. warn() = two-tone beep.
- `AudioSys.music.start() / stop()`, `setIntensity(0..1)` (boss = denser drums).
  70 BPM lofi loop: chords Am7 Fmaj7 Cmaj7 G6 (one bar each), pad = 3 sine oscs per
  chord, slow attack, lowpass, vol ~0.05; bass triangle root 1 octave down vol 0.07;
  kick sine drop 150->50 Hz beats 0+2, hat noise burst 8ths, snare noise beat 2.
  Lookahead scheduler (setInterval 100ms, schedule 250ms ahead).
- `AudioSys.setMuted(b)`, `isMuted()` — muting sets master gain 0.

## UI (window.UI) — js/ui.js (DOM only, no game logic)
  Load order: after audio.js. UI manipulates DOM overlays defined in index.html.
- `UI.show(screen)`: 'title' | 'playing' | 'sector' | 'gameover' | 'victory' |
  'pause'. Toggles overlay divs (#title, #hud, #sector, #gameover, #victory, #pause).
- `UI.updateHud(h)`: h = {hp, maxHp, shield, bombs, score, hi, level, weapon,
  slow (seconds left, 0 if none), bossName (string|''), bossHp, bossMax}. Updates
  text + HP/shield bars + boss bar (hidden when bossName '').
- `UI.floatText(worldX, worldY, str, colorHex)`: DOM popup, converts world->screen
  via `(x/320+1)/2*innerWidth, (1-y/180)/2*innerHeight`, floats up 40px, fades 900ms.
- `UI.showSector(name, subtitle, hint)`: fills #sector overlay (level clear screen).
- `UI.hurt()`: red vignette flash (CSS class .hurt 300ms). `UI.lowHp(on)`: persistent
  red vignette when hp==1.
- Touch: index.html registers touchstart/move/end on #game -> `window.__touch =
  {x, y, active}` (CSS pixels relative to canvas element); main.js reads it.
- index.html also has: #loading overlay (hide when main.js boots), importmap for
  three@0.170.0 (https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js,
  three/addons/ -> .../examples/jsm/), canvas#game (CSS image-rendering:pixelated,
  fixed 640x360 buffer upscaled to fit), pixel font via Google Fonts "Press Start 2P"
  with monospace fallback, HUD DOM (hp bar, shield bar, score, hi, level, bombs,
  weapon label, boss bar), overlays. Canvas must be visible under all overlays.

## ENTITIES (window.Entities) — js/entities.js
Shared plain-object shapes (NO classes required, factories fine):
- Enemy bullet: {kind:'e', x, y, vx, vy, r, dmg:1, spr, t:0, dead:false}
- Player bullet: {kind:'p', x, y, vx, vy, r:4, dmg:1, pierce:false, spr, t:0, dead:false}
- Enemy: {type, x, y, vx, vy, hp, maxHp, r, spr, t:0, dead:false, score, drop:true,
  fireTimer, phase, data:{}, update(dt, ctx)}
- Obstacle: {type, x, y, vx, vy, hp, maxHp, r, w, h, spr, t:0, dead:false, score,
  on:true, phase, update(dt, ctx)}  (gate uses on/phase for laser timing)
- Powerup: {type, x, y, vx:-40, vy, r:9, spr, t:0, dead:false}
- Boss: same as Enemy with hp large + `boss:true`; boss.x fixed ~200.

`ctx` (built fresh each frame by main.js, passed to every update):
{dt, time, level, difficulty:{hpMul, bulletSpeedMul, fireMul},
 player:{x, y, alive}, bullets:[], ebullets:[], powerups:[], obstacles:[],
 enemies:[], scroll, sfx:AudioSys.sfx, addScore(n, x, y), shake(a),
 burst(x,y,color,n,speed), flash(x,y,color,r,life), spawnPowerup(type,x,y),
 spawnEnemy(type,x,y,opts)}

- `Entities.makeBullet(x,y,vx,vy,opts)` factory (sprite from shared tex pool).
- `Entities.defs[type].update(enemy, dt, ctx)` for every enemy type. Pattern helpers:
  `Entities.aimAt(enemy, player)` -> angle; `Entities.fire(ctx, x, y, ang, speed)`
  adds an enemy bullet; `Entities.spread(ctx,x,y,ang,count,spreadDeg,speed)` fan;
  `Entities.ring(ctx,x,y,count,speed,offsetAng)` full circle; `Entities.spiral(...)`
  ring with rotating offset (store offset in enemy.data.spinAng).
- Enemy types (all must implement update): 'drone' (sine wave, aimed shot every
  2.2s), 'wasp' (dives at player, 3-shot spread), 'turret' (slow, aimed 5-spread
  every 3s), 'spiral' (rotating 2-arm spiral bursts), 'shooter' (sine + 3-fan),
  'splitter' (killed -> spawn 2 wasps via ctx.spawnEnemy), 'tank' (slow, hp 30,
  aimed + occasional spiral).
- Obstacle types: 'asteroid' (hp 4/6/9 by size s/m/l, drift -30..-60, wobble rot),
  'debris' (hp 1, no player damage, flavor), 'wall' (rock slab w 40 h 90, hp 60,
  drift -20), 'gate' (laser gate: static, w 10 h 200, cycles on 1.2s / warn 0.4s /
  off 1.0s; damages player only when on; data.cycle timer), 'mine' (drifts, arms
  after 0.8s, if player within 70 -> 0.5s flash then explode radius 60,
  damages player AND enemies).
- Powerup: `Entities.spawnPowerup(type,x,y)` factory + `Entities.powerups.update`
  (drift left, magnet toward player when within 140px). Powerup visuals: colored
  rounded square with letter. Types+colors:
  S spread #ff9f43 (way+1), R rapid #feca57 (fire rate), P pierce #48dbfb,
  M multi #f368e0 (double bullets), O orbit #1dd1a1 (drone), D shield #54a0ff (+2),
  H heal #ff6b6b (+1 hp), B bomb #a55eea (+1 bomb), V slow #0abde3 (6s slow-mo),
  U speed #f5f6fa (move speed).
- `Entities.bosses[type]` (factory) + `Entities.bossUpdate(type, boss, dt, ctx)`:
  types 'warlord' (L1 gate keeper: rotating rock, spiral + aimed spreads, summons
  wasps below 50%), 'admiral' (L2: saucer, sine walls of bullets + rings, summons
  spirals below 50%), 'rate' (L3: THE INTEREST RATE — big golden orb, dense spiral +
  ring + aimed combos, summons shooters below 60%/30%), 'warden' (L4: armored cube,
  laser walls + spread storms, summons tanks below 50%), 'spread' (L5 final: THE
  SPREAD — black hole core, 4 phases, everything: spirals, rings, aimed storms,
  summons splitter+spiral below 70%/40%/15%). Boss patterns must scale with
  ctx.difficulty.fireMul/bulletSpeedMul. Bosses never drift off screen; x fixed,
  y moves slowly.
- `Entities.explode(ctx, x, y, colorHex, big)` = burst + flash + sfx.boom().

## LEVELS (window.Levels) — js/levels.js
`Levels.list` = array of 5 level objects:
{name, subtitle, hint, palette:[hexA,hexB], scrollMul, boss (type string),
 schedule: [ {t, type|obs, x?, y?, opts:{count, interval, size, ...}} ... ],
 walls: [ {x,y,w,h} ... ]  (static walls placed at level start, in world coords)}
- Level 1 'THE DATA RING': intro field — asteroids + clusters, drones, few shooters.
  Boss warlord. Easy: sparse schedule, speeds low.
- Level 2 'THE DEBRIS GYRE': debris + asteroids + mines + turrets + wasps. Boss admiral.
- Level 3 'THE INTEREST RATE': spiral ships + shooters + tanks, dense patterns,
  laser gates. Boss rate.
- Level 4 'THE COLLATERAL WALL': wall canyon (walls list), gates, turret lines,
  wasp swarms, tanks. Boss warden.
- Level 5 'THE LENDING CORE': everything at high density + splitter spam + minefields.
  Boss spread.
- Gradual difficulty: later levels = denser schedule entries, faster intervals,
  more bullets per pattern, walls+gates introduced. (Difficulty multipliers are
  applied by main.js; schedules should ALSO get denser per level.)
- Each level duration ~50-70s before boss. Schedule `t` = seconds from level start.
  `opts.count` + `opts.interval` = spawn count group.

## MAIN (window.Main) — js/main.js (written by INTEGRATOR, not you)
Game loop, player + weapons + powerup effects + collisions + level director + HUD
wiring + state machine (title -> playing -> sector -> ... -> victory/gameover).

## RULES
- No classes unless convenient; plain objects + factories preferred.
- Never mutate ctx arrays while iterating: mark `dead:true`, filter after update
  pass (main.js does the filtering).
- Keep every file under ~700 lines; prefer clarity. No external deps besides three.
- All colors hex strings. Font stack: 'Press Start 2P', monospace.
- Sprites: pixel-art style, drawn on small canvases (16-48px), NearestFilter.
  Enemies/obstacles should look pixelated (draw with fillRect grids, not smooth shapes).
