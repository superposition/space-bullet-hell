// js/main.js — game loop, player, weapons, powerups, collisions, director, HUD
// Integrator file. Uses window.Engine, window.AudioSys, window.UI,
// window.Entities, window.Levels per CONTRACT.md.

const M = window.Main = {
  state: 'boot', // boot | title | playing | sector | gameover | victory | pause
  level: 1,
  diff: { hpMul: 1, bulletSpeedMul: 1, fireMul: 1 },
  score: 0, hi: 0, bombs: 3, weapon: 1,
};

const VIEW = { w: 640, h: 360 };
let canvas, avatarImg, playerSpr, flameSpr;
let keys = {};
let pb = [], eb = [], en = [], ob = [], pw = [], orbit = [];
let pBulletPool = null;
let levelTime = 0, scheduleIdx = 0, pendingGroups = [], boss = null, bossSpawned = false;
let scrollSpeed = 55;

// player state
const P = {
  x: -250, y: 0, vx: 0, vy: 0,
  hp: 4, maxHp: 4, shield: 0, invuln: 0,
  fireT: 0, ways: 1, rateLvl: 1, pierce: false, multi: false,
  speedLvl: 1, slowT: 0, bombT: 0,
};

// ---------- boot ----------
async function boot() {
  canvas = document.getElementById('game');
  try {
    await window.Engine.init(canvas);
    window.Entities.init();
    avatarImg = await window.Engine.loadImage('assets/avatar.png');
    makePlayerSprite();
    makeFlame();
    M.hi = parseInt(localStorage.getItem('spread_hi') || '0', 10) || 0;
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', (e) => { keys[e.code] = false; });
    window.__togglePause = () => { if (M.state === 'playing') setState('pause'); else if (M.state === 'pause') setState('playing'); };
    document.getElementById('loading').classList.add('hidden');
    setState('title');
    window.Engine.starfield.setPalette(['#0b1026', '#2a1a4a']);
    requestAnimationFrame(loop);
  } catch (err) {
    const msg = (err && err.message) || String(err);
    if (msg === 'WEBGPU_REQUIRED' || msg.indexOf('WEBGPU') !== -1 || !window.navigator.gpu) {
      document.getElementById('loading').innerHTML =
        '<div style="color:#a78bfa;line-height:2;text-align:center">' +
        '<div style="font-size:18px;color:#f87171">WEBGPU REQUIRED</div>' +
        '<div style="font-size:10px;color:#cbd5e1">THIS GAME RUNS ONLY ON WEBGPU — NO WEBGL FALLBACK.</div>' +
        '<div style="font-size:10px;color:#e2e8f0">OPEN IN CHROME OR EDGE (HARDWARE ACCELERATION ON),<br>OR SAFARI 26+.</div>' +
        '<div style="font-size:8px;color:#64748b;margin-top:12px">CHROME://SETTINGS > SYSTEM > USE GRAPHICS ACCELERATION</div>' +
        '</div>';
    } else {
      document.getElementById('loading').innerHTML =
        '<div style="color:#f87171">BOOT FAILED: ' + msg + '</div>';
    }
    console.error(err);
  }
}

function makePlayerSprite() {
  const tex = window.Engine.makeTexture(avatarImg);
  playerSpr = window.Engine.makeSprite(tex, 64, 72);
  playerSpr.position.set(P.x, P.y, 0);
}
function makeFlame() {
  const c = window.Entities.px(8, 12, (g) => {
    g.fillStyle = '#fb923c'; g.fillRect(2, 0, 4, 8);
    g.fillStyle = '#fde047'; g.fillRect(3, 6, 2, 4);
    g.fillStyle = '#f97316'; g.fillRect(1, 8, 2, 4); g.fillRect(5, 8, 2, 4);
  });
  flameSpr = window.Engine.makeSprite(window.Engine.makeTexture(c), 14, 20);
  flameSpr.position.set(P.x - 34, P.y, 0);
}

// ---------- state ----------
function setState(s) {
  M.state = s;
  window.UI.show(s === 'sector' ? 'sector' : s === 'playing' ? 'playing' : s);
}
function startGame() {
  window.AudioSys.init();
  window.AudioSys.music.start();
  M.score = 0; M.level = 1; M.bombs = 3;
  resetPlayer();
  resetLevel();
  setState('playing');
  window.UI.lowHp(false);
}
function resetPlayer() {
  P.x = -250; P.y = 0; P.vx = 0; P.vy = 0;
  P.hp = 4; P.maxHp = 4; P.shield = 0; P.invuln = 1.5;
  P.ways = 1; P.rateLvl = 1; P.pierce = false; P.multi = false;
  P.speedLvl = 1; P.slowT = 0; P.bombT = 0;
  for (const o of orbit) o.spr.visible = false;
  orbit = [];
  M.weapon = 1;
  window.Engine.timeScale = 1;
}
function resetLevel() {
  for (const e of [...en, ...ob, ...eb, ...pb, ...pw]) if (e.spr) e.spr.visible = false;
  en = []; ob = []; eb = []; pb = []; pw = [];
  boss = null; bossSpawned = false;
  levelTime = 0; scheduleIdx = 0; pendingGroups = [];
  const lvl = window.Levels.list[M.level - 1];
  scrollSpeed = 55 * lvl.scrollMul;
  M.diff = {
    hpMul: 1 + 0.25 * (M.level - 1),
    bulletSpeedMul: 1 + 0.12 * (M.level - 1),
    fireMul: 1 + 0.1 * (M.level - 1)
  };
  window.Engine.starfield.setPalette(lvl.palette);
  for (const w of lvl.walls || []) ob.push(window.Entities.spawnObs('wall', w.x, w.y, { w: w.w, h: w.h }));
  window.AudioSys.music.setIntensity(0);
}
function gameOver() {
  window.AudioSys.music.stop();
  if (M.score > M.hi) {
    M.hi = M.score;
    localStorage.setItem('spread_hi', String(M.hi));
  }
  document.getElementById('gameoverScore').textContent = 'SCORE ' + M.score + ' / HI ' + M.hi;
  setState('gameover');
}
function victory() {
  window.AudioSys.music.stop();
  if (M.score > M.hi) {
    M.hi = M.score;
    localStorage.setItem('spread_hi', String(M.hi));
  }
  document.getElementById('victoryStats').textContent =
    'FINAL SCORE ' + M.score + ' / HI ' + M.hi;
  setState('victory');
}

// ---------- input ----------
function onKey(e) {
  keys[e.code] = true;
  if (e.code === 'Enter') {
    if (M.state === 'title') startGame();
    else if (M.state === 'sector') nextSector();
    else if (M.state === 'gameover') startGame();
    else if (M.state === 'victory') { setState('title'); }
  }
  if ((e.code === 'KeyX' || e.code === 'Space') && M.state === 'playing') useBomb();
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (M.state === 'playing') setState('pause');
    else if (M.state === 'pause') setState('playing');
  }
}

function readInput(dt) {
  let ix = 0, iy = 0;
  if (keys.ArrowLeft || keys.KeyA) ix -= 1;
  if (keys.ArrowRight || keys.KeyD) ix += 1;
  if (keys.ArrowUp || keys.KeyW) iy += 1;
  if (keys.ArrowDown || keys.KeyS) iy -= 1;
  const t = window.__touch;
  if (t && t.active) {
    const rect = canvas.getBoundingClientRect();
    const tx = (t.x - rect.width / 2) / (rect.width / 2);
    const ty = -(t.y - rect.height / 2) / (rect.height / 2);
    ix += tx; iy += ty;
  }
  const len = Math.hypot(ix, iy) || 1;
  ix /= len; iy /= len;
  const speed = 250 * (1 + 0.3 * (P.speedLvl - 1));
  const k = 1 - Math.exp(-12 * dt); // smooth approach
  P.vx += (ix * speed - P.vx) * k;
  P.vy += (iy * speed - P.vy) * k;
  P.x = Math.max(-310, Math.min(-90, P.x + P.vx * dt));
  P.y = Math.max(-165, Math.min(165, P.y + P.vy * dt));
  playerSpr.material.rotation = Math.max(-0.35, Math.min(0.35, -P.vx * 0.002));
  flameSpr.position.set(P.x - 34, P.y, 0);
  flameSpr.scale.set(14, 20 + Math.random() * 6, 1);
}

// ---------- weapons ----------
function fireWeapon(dt) {
  P.fireT -= dt;
  if (P.fireT > 0) return;
  const interval = 0.15 * Math.pow(0.85, P.rateLvl - 1);
  P.fireT = Math.max(0.085, interval);
  const speed = 470;
  const angs = [];
  const n = P.ways;
  for (let i = 0; i < n; i++) {
    const a = (i - (n - 1) / 2) * 9 * Math.PI / 180;
    angs.push(a);
  }
  for (const a of angs) {
    if (P.multi) {
      for (const off of [-4, 4]) {
        const b = makePBullet(P.x + 26, P.y + off, Math.cos(a) * speed, Math.sin(a) * speed);
        pb.push(b);
      }
    } else {
      const b = makePBullet(P.x + 26, P.y, Math.cos(a) * speed, Math.sin(a) * speed);
      pb.push(b);
    }
  }
  window.AudioSys.sfx.shoot();
}
function makePBullet(x, y, vx, vy) {
  if (!pBulletPool) {
    pBulletPool = window.Engine.pool(window.Entities.playerBulletTexture(), 8, 8, 300);
  }
  const spr = pBulletPool.get(x, y);
  spr.scale.set(8, 8, 1);
  return { kind: 'p', x, y, vx, vy, r: 4, dmg: 1, pierce: P.pierce, spr, t: 0, dead: false, hit: new Set() };
}

// ---------- powerup application ----------
const PW_INFO = {
  S: ['SPREAD UP', '#ff9f43'], R: ['RAPID FIRE', '#feca57'], P: ['PIERCE', '#48dbfb'],
  M: ['MULTI SHOT', '#f368e0'], O: ['ORBIT DRONE', '#1dd1a1'], D: ['SHIELD +2', '#54a0ff'],
  H: ['REPAIR +1', '#ff6b6b'], B: ['BOMB +1', '#a55eea'], V: ['SLOW TIME', '#0abde3'],
  U: ['THRUST UP', '#f5f6fa']
};
function applyPowerup(type) {
  const info = PW_INFO[type] || ['?', '#ffffff'];
  let txt = info[0];
  if (type === 'S') { if (P.ways < 5) { P.ways++; txt = 'SPREAD ' + P.ways + '-WAY'; } else txt = 'SPREAD MAX'; }
  else if (type === 'R') { if (P.rateLvl < 5) { P.rateLvl++; txt = 'RAPID x' + P.rateLvl; } else txt = 'RAPID MAX'; }
  else if (type === 'P') { P.pierce = true; txt = 'BULLETS PIERCE'; }
  else if (type === 'M') { P.multi = true; txt = 'DOUBLE SHOT'; }
  else if (type === 'O') { if (orbit.length < 2) { addOrbit(); txt = 'ORBIT DRONE ' + (orbit.length === 2 ? 'x2' : 'x1'); } else txt = 'ORBIT MAX'; }
  else if (type === 'D') { P.shield = Math.min(4, P.shield + 2); txt = 'SHIELD ' + P.shield + '/4'; }
  else if (type === 'H') { P.hp = Math.min(P.maxHp, P.hp + 1); txt = 'HP ' + P.hp + '/' + P.maxHp; }
  else if (type === 'B') { M.bombs = Math.min(5, M.bombs + 1); txt = 'BOMB x' + M.bombs; }
  else if (type === 'V') { P.slowT = 6; txt = 'SLOW TIME 6s'; }
  else if (type === 'U') { if (P.speedLvl < 3) { P.speedLvl++; txt = 'THRUST x' + P.speedLvl; } else txt = 'THRUST MAX'; }
  M.weapon = P.ways + (P.multi ? 5 : 0) + (P.pierce ? 10 : 0);
  window.UI.floatText(P.x, P.y - 40, txt, info[1]);
  window.AudioSys.sfx.power();
}
function addOrbit() {
  const c = window.Entities.px(10, 10, (g) => {
    g.fillStyle = '#14532d'; g.fillRect(1, 1, 8, 8);
    g.fillStyle = '#22c55e'; g.fillRect(3, 3, 4, 4);
    g.fillStyle = '#86efac'; g.fillRect(4, 4, 2, 2);
  });
  const spr = window.Engine.makeSprite(window.Engine.makeTexture(c), 16, 16);
  orbit.push({ ang: orbit.length ? Math.PI : 0, dist: 36 + orbit.length * 14, spr });
}
function updateOrbit(dt) {
  for (const o of orbit) {
    o.ang += 3.4 * dt;
    const ox = P.x + Math.cos(o.ang) * o.dist;
    const oy = P.y + Math.sin(o.ang) * o.dist;
    o.spr.position.set(ox, oy, 0);
    // block enemy bullets
    for (const b of eb) {
      if (!b.dead && Math.hypot(b.x - ox, b.y - oy) < 12) {
        b.dead = true;
        window.Engine.burst(ox, oy, '#22c55e', 6, 120);
        window.AudioSys.sfx.hit();
      }
    }
    // damage enemies on contact
    for (const e of en) {
      if (!e.dead && Math.hypot(e.x - ox, e.y - oy) < e.r + 16) {
        e.hp -= 1;
        e.vx += -60;
        window.Engine.burst(ox, oy, '#a3e635', 4, 100);
      }
    }
  }
}

// ---------- bomb ----------
function useBomb() {
  if (M.bombs <= 0) return;
  M.bombs--;
  let kills = 0;
  for (const b of eb) {
    if (!b.dead) {
      b.dead = true;
      M.score += 5; kills++;
    }
  }
  for (const e of en) e.hp -= 40;
  for (const o of ob) if (o.type !== 'gate') o.hp -= 40;
  if (kills > 0) window.UI.floatText(P.x, P.y + 30, 'BOMB +' + kills, '#c084fc');
  window.Engine.flash(0, 0, '#ffffff', 200, 0.4);
  window.Engine.shake(8);
  window.AudioSys.sfx.bomb();
}

// ---------- collisions ----------
function collidePlayer() {
  if (P.invuln > 0 || P.hp <= 0) return;
  const hitR = 7;
  for (const b of eb) {
    if (b.dead) continue;
    if (Math.hypot(b.x - P.x, b.y - P.y) < b.r + hitR) {
      b.dead = true;
      playerDamage(1);
      return;
    }
  }
  for (const e of en) {
    if (e.dead) continue;
    if (Math.hypot(e.x - P.x, e.y - P.y) < e.r + hitR) {
      playerDamage(1);
      e.hp -= 2;
      return;
    }
  }
  for (const o of ob) {
    if (o.dead || o.type === 'debris' || o.type === 'mine') continue;
    if (o.type === 'gate' && !o.on) continue;
    const rr = o.type === 'gate' ? 8 : o.r + hitR;
    if (Math.hypot(o.x - P.x, o.y - P.y) < rr) {
      playerDamage(1);
      if (o.type === 'gate') return;
      o.hp -= 3;
      return;
    }
  }
  for (const o of ob) {
    if (o.dead || o.type !== 'mine' || !o.data.exploded) continue;
    if (Math.hypot(o.x - P.x, o.y - P.y) < 60) playerDamage(1);
  }
}
function playerDamage(n) {
  if (P.invuln > 0 || P.hp <= 0) return;
  if (P.shield > 0) {
    P.shield = Math.max(0, P.shield - n);
    window.AudioSys.sfx.hit();
    window.Engine.burst(P.x, P.y, '#54a0ff', 10, 150);
    P.invuln = 0.8;
    return;
  }
  P.hp -= n;
  P.invuln = 1.4;
  window.AudioSys.sfx.hurt();
  window.UI.hurt();
  window.UI.lowHp(P.hp === 1);
  window.Engine.shake(5);
  window.Engine.burst(P.x, P.y, '#f87171', 18, 180);
  if (P.hp <= 0) gameOver();
}
function collideBullets() {
  // player bullets vs enemies/obstacles/boss
  for (const b of pb) {
    if (b.dead) continue;
    for (const e of en) {
      if (e.dead) continue;
      if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
        if (!b.pierce) { b.dead = true; } else if (b.hit.has(e)) { continue; }
        b.hit.add(e);
        e.hp -= b.dmg;
        window.Engine.burst(b.x, b.y, '#fca5a5', 3, 90);
        window.AudioSys.sfx.hit();
        break;
      }
    }
    if (b.dead) continue;
    for (const o of ob) {
      if (o.dead || o.type === 'gate') continue;
      const rr = o.r + b.r;
      if (Math.hypot(o.x - b.x, o.y - b.y) < rr) {
        if (!b.pierce) { b.dead = true; } else if (b.hit.has(o)) { continue; }
        b.hit.add(o);
        o.hp -= b.dmg;
        window.Engine.burst(b.x, b.y, '#cbd5e1', 3, 80);
        window.AudioSys.sfx.hit();
        break;
      }
    }
    if (b.dead || !boss) continue;
    if (Math.hypot(boss.x - b.x, boss.y - b.y) < boss.r + b.r) {
      if (!b.pierce) { b.dead = true; } else if (b.hit.has(boss)) { continue; }
      b.hit.add(boss);
      boss.hp -= b.dmg;
      window.Engine.burst(b.x, b.y, '#fde047', 3, 100);
      window.AudioSys.sfx.hit();
    }
  }
  // powerups
  for (const p of pw) {
    if (p.dead) continue;
    if (Math.hypot(p.x - P.x, p.y - P.y) < p.r + 10) {
      p.dead = true;
      applyPowerup(p.type);
    }
  }
  // mines exploded: area damage enemies + boss
  for (const o of ob) {
    if (o.dead || o.type !== 'mine' || !o.data.exploded) continue;
    for (const e of en) {
      if (!e.dead && Math.hypot(e.x - o.x, e.y - o.y) < 60) e.hp -= 8;
    }
    if (boss && Math.hypot(boss.x - o.x, boss.y - o.y) < 60) boss.hp -= 8;
    o.data.exploded = false;
  }
}
function processDeaths() {
  // enemies
  for (const e of en) {
    if (!e.dead && e.hp <= 0) {
      e.dead = true;
      window.Entities.handleDeath(ctx, e);
    }
  }
  // obstacles
  for (const o of ob) {
    if (!o.dead && o.hp <= 0) {
      o.dead = true;
      const big = o.type === 'wall' || o.type === 'asteroid';
      window.Entities.explode(ctx, o.x, o.y, big ? '#fb923c' : '#a8a29e', o.type === 'wall');
      M.score += o.score || 0;
      if (o.type === 'asteroid' && Math.random() < 0.35) ctx.spawnPowerup(window.Entities.pickDrop(), o.x, o.y);
    }
  }
  // boss
  if (boss && !boss.dead && boss.hp <= 0) {
    window.Entities.handleBossDeath(ctx, boss);
  }
}

// ---------- director ----------
function director(dt) {
  const lvl = window.Levels.list[M.level - 1];
  levelTime += dt;
  // schedule entries
  while (scheduleIdx < lvl.schedule.length && lvl.schedule[scheduleIdx].t <= levelTime) {
    const s = lvl.schedule[scheduleIdx++];
    fireScheduleEntry(s);
  }
  // pending groups (count/interval)
  for (let i = pendingGroups.length - 1; i >= 0; i--) {
    const g = pendingGroups[i];
    g.wait -= dt;
    if (g.wait <= 0) {
      spawnOne(g.entry);
      g.count--;
      if (g.count <= 0) pendingGroups.splice(i, 1);
      else g.wait = g.entry.opts.interval;
    }
  }
  // boss
  if (!bossSpawned && levelTime >= lvl.duration) {
    bossSpawned = true;
    boss = window.Entities.spawnBoss(lvl.boss, ctx);
    window.UI.updateHud({ ...hudState(), bossName: lvl.boss.toUpperCase(), bossHp: boss.hp, bossMax: boss.maxHp });
    window.AudioSys.sfx.boss();
    window.AudioSys.music.setIntensity(0.6);
    window.UI.floatText(0, 120, lvl.boss.toUpperCase(), '#f87171');
  }
  if (bossSpawned && boss && !boss.dead) {
    window.Entities.bossUpdate(boss.type, boss, dt, ctx);
  }
  // level complete
  if (bossSpawned && boss && boss.dead && boss.data.explodeT <= 0) {
    endLevel();
  }
}
function fireScheduleEntry(s) {
  if (s.obs) {
    if (s.opts && s.opts.count > 1) {
      pendingGroups.push({ entry: s, count: s.opts.count, wait: 0 });
    } else {
      spawnOne(s);
    }
  } else {
    if (s.opts && s.opts.count > 1) {
      pendingGroups.push({ entry: s, count: s.opts.count, wait: 0 });
    } else {
      spawnOne(s);
    }
  }
}
function spawnOne(s) {
  const x = s.x !== undefined ? s.x : 340;
  const y = s.y !== undefined ? s.y : 0;
  if (s.obs) {
    if (s.obs === 'cluster') {
      for (const o of window.Entities.spawnCluster(x, y, (s.opts && s.opts.count) || 3)) ob.push(o);
    } else if (s.obs === 'minefield') {
      for (const o of window.Entities.spawnMinefield(x, y, (s.opts && s.opts.count) || 4, (s.opts && s.opts.spacingY) || 45)) ob.push(o);
    } else if (s.obs === 'gate') {
      ob.push(window.Entities.spawnObs('gate', 250, y, s.opts));
    } else {
      const o = window.Entities.spawnObs(s.obs, x, y, s.opts);
      if (o) ob.push(o);
    }
  } else {
    en.push(window.Entities.spawn(s.type, x, y, s.opts));
  }
}
function endLevel() {
  window.AudioSys.music.setIntensity(0);
  M.score += 1000;
  window.UI.floatText(0, 80, 'SECTOR BONUS +1000', '#fde047');
  if (M.level >= 5) { victory(); return; }
  const next = window.Levels.list[M.level];
  window.UI.showSector(next.name, next.subtitle, next.hint);
  setState('sector');
}
function nextSector() {
  M.level++;
  resetPlayer();
  resetLevel();
  setState('playing');
}

// ---------- hud ----------
function hudState() {
  return {
    hp: Math.max(0, P.hp), maxHp: P.maxHp, shield: P.shield,
    bombs: M.bombs, score: M.score, hi: M.hi, level: M.level,
    weapon: M.weapon,
    slow: P.slowT > 0 ? Math.ceil(P.slowT) : 0,
    bossName: boss && !boss.dead ? boss.type.toUpperCase() : '',
    bossHp: boss ? Math.max(0, boss.hp) : 0,
    bossMax: boss ? boss.maxHp : 1
  };
}

// ---------- main loop ----------
let lastT = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  window.Engine.tick();
  const dt = window.Engine.dt;
  if (dt <= 0) return;

  if (M.state === 'playing') {
    // slow-mo
    if (P.slowT > 0) {
      P.slowT -= dt;
      window.Engine.timeScale = 0.45;
      if (P.slowT <= 0) window.Engine.timeScale = 1;
    }
    const sdt = window.Engine.dt; // scaled
    readInput(sdt);
    fireWeapon(sdt);
    if (P.invuln > 0) {
      P.invuln -= sdt;
      playerSpr.visible = Math.floor(P.invuln * 10) % 2 === 0;
    } else playerSpr.visible = true;

    // context
    ctx.time = window.Engine.time;
    ctx.dt = sdt;
    ctx.scroll = scrollSpeed;
    ctx.player.x = P.x; ctx.player.y = P.y;

    window.Engine.starfield.scroll(scrollSpeed * sdt);

    // updates
    for (const b of pb) { if (!b.dead) { b.x += b.vx * sdt; b.y += b.vy * sdt; b.t += sdt; b.spr.position.set(b.x, b.y, 0); } }
    for (const b of eb) { if (!b.dead) { b.x += b.vx * sdt; b.y += b.vy * sdt; b.t += sdt; b.spr.position.set(b.x, b.y, 0); } }
    for (const e of en) if (!e.dead) { e.t += sdt; e.x += e.vx * sdt; e.y += e.vy * sdt; e.spr.position.set(e.x, e.y, 0); window.Entities.defs[e.type].update(e, sdt, ctx); }
    for (const o of ob) if (!o.dead) { window.Entities.obstacles.update(o, sdt, ctx); o.spr.position.set(o.x, o.y, 0); }
    for (const p of pw) if (!p.dead) { window.Entities.powerups.update(p, sdt, ctx); p.spr.position.set(p.x, p.y, 0); }
    updateOrbit(sdt);
    director(sdt);
    collideBullets();
    collidePlayer();
    processDeaths();

    // cleanup
    pb = pb.filter((b) => { if (b.dead || b.x > 380) { b.spr.visible = false; return false; } return true; });
    eb = eb.filter((b) => { if (b.dead || b.x < -380 || b.x > 380 || b.y < -200 || b.y > 200) { b.spr.visible = false; return false; } return true; });
    en = en.filter((e) => { if (e.dead || e.x < -380) { e.spr.visible = false; return false; } return true; });
    ob = ob.filter((o) => { if (o.dead || o.x < -380) { o.spr.visible = false; return false; } return true; });
    pw = pw.filter((p) => { if (p.dead || p.x < -380) { p.spr.visible = false; return false; } return true; });

    window.UI.updateHud(hudState());
  } else {
    window.Engine.starfield.scroll(40 * dt);
  }

  window.Engine.render();
}

// ---------- global ctx (created once, fields refreshed each frame) ----------
const ctx = {
  dt: 0, time: 0, level: 1,
  difficulty: M.diff,
  player: { x: -250, y: 0, alive: true },
  bullets: pb, ebullets: eb, powerups: pw, obstacles: ob, enemies: en,
  scroll: 55,
  sfx: null,
  addScore: (n, x, y) => {
    M.score += n;
    if (n >= 100 || Math.random() < 0.25) window.UI.floatText(x, y, '+' + n, '#fde047');
  },
  shake: (a) => window.Engine.shake(a),
  burst: (x, y, c, n, s) => window.Engine.burst(x, y, c, n, s),
  flash: (x, y, c, r, l) => window.Engine.flash(x, y, c, r, l),
  spawnPowerup: (t, x, y) => pw.push(window.Entities.spawnPowerup(t, x, y)),
  spawnEnemy: (t, x, y, opts) => en.push(window.Entities.spawn(t, x, y, opts)),
};
ctx.sfx = window.AudioSys.sfx;

window.__dbg = () => ({
  state: M.state, level: M.level, score: M.score, bombs: M.bombs,
  en: en.length, ob: ob.length, eb: eb.length, pb: pb.length, pw: pw.length,
  px: Math.round(P.x), py: Math.round(P.y), hp: P.hp, shield: P.shield,
  backend: window.Engine.backend,
});
window.__dbg.advance = (t) => { levelTime += t; };
window.__dbg.bossInfo = () => (boss ? { type: boss.type, hp: Math.round(boss.hp), maxHp: boss.maxHp, phase: boss.phase, dead: boss.dead } : null);
window.__dbg.bossDmg = (n) => { if (boss) boss.hp -= n; };
window.__dbg.hurt = (n) => { for (let i = 0; i < n; i++) playerDamage(1); };

document.addEventListener('DOMContentLoaded', boot);
if (document.readyState === 'complete' || document.readyState === 'interactive') boot();
