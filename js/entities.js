// js/entities.js — enemies, bullets, obstacles, powerups, bosses (window.Entities)
// Contract: see CONTRACT.md. Uses window.Engine for textures/pools/sprites.

const E = window.Entities = {};

// ---------- tiny canvas helpers ----------
E.px = function (w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (drawFn) drawFn(g);
  return c;
};
function tex(canvas) { return window.Engine.makeTexture(canvas); }

// ---------- sprite drawing (pixel art via fillRect) ----------
function drawDrone(g) { // 20x20 red scout
  g.fillStyle = '#7f1d1d'; g.fillRect(8, 6, 4, 9);
  g.fillStyle = '#b91c1c'; g.fillRect(8, 6, 4, 3);
  g.fillStyle = '#fca5a5'; g.fillRect(9, 8, 2, 2);
  g.fillStyle = '#450a0a'; g.fillRect(3, 10, 5, 3); g.fillRect(12, 10, 5, 3);
  g.fillStyle = '#ef4444'; g.fillRect(4, 9, 2, 3); g.fillRect(14, 9, 2, 3);
  g.fillStyle = '#fbbf24'; g.fillRect(9, 3, 2, 3);
}
function drawWasp(g) { // 16x12 yellow striker
  g.fillStyle = '#713f12'; g.fillRect(6, 2, 4, 8);
  g.fillStyle = '#facc15'; g.fillRect(6, 2, 4, 2);
  g.fillStyle = '#facc15'; g.fillRect(6, 6, 4, 2);
  g.fillStyle = '#450a0a'; g.fillRect(3, 4, 3, 3); g.fillRect(10, 4, 3, 3);
  g.fillStyle = '#fde047'; g.fillRect(2, 4, 1, 3); g.fillRect(13, 4, 1, 3);
  g.fillStyle = '#ef4444'; g.fillRect(8, 1, 2, 2);
}
function drawTurret(g) { // 24x24 gray gun dome
  g.fillStyle = '#374151'; g.fillRect(6, 8, 12, 12);
  g.fillStyle = '#4b5563'; g.fillRect(8, 4, 8, 6);
  g.fillStyle = '#1f2937'; g.fillRect(10, 2, 4, 4);
  g.fillStyle = '#ef4444'; g.fillRect(11, 5, 2, 2);
  g.fillStyle = '#9ca3af'; g.fillRect(0, 10, 6, 4); g.fillRect(18, 10, 6, 4);
  g.fillStyle = '#6b7280'; g.fillRect(4, 8, 16, 2);
}
function drawSpiral(g) { // 22x22 purple spinner
  g.fillStyle = '#4c1d95'; g.fillRect(8, 8, 6, 6);
  g.fillStyle = '#a855f7'; g.fillRect(9, 9, 4, 4);
  g.fillStyle = '#c084fc'; g.fillRect(10, 10, 2, 2);
  for (let i = 0; i < 4; i++) {
    const ang = i * Math.PI / 2;
    for (let d = 3; d <= 8; d += 2) {
      const x = 11 + Math.round(Math.cos(ang) * d), y = 11 + Math.round(Math.sin(ang) * d);
      g.fillStyle = '#7e22ce'; g.fillRect(x - 1, y - 1, 2, 2);
    }
  }
}
function drawShooter(g) { // 18x18 green gunner
  g.fillStyle = '#14532d'; g.fillRect(5, 6, 8, 7);
  g.fillStyle = '#22c55e'; g.fillRect(5, 6, 8, 2);
  g.fillStyle = '#86efac'; g.fillRect(7, 8, 2, 2);
  g.fillStyle = '#14532d'; g.fillRect(13, 8, 4, 2);
  g.fillStyle = '#065f46'; g.fillRect(0, 8, 3, 3); g.fillRect(15, 8, 3, 3);
  g.fillStyle = '#f59e0b'; g.fillRect(10, 4, 2, 2);
}
function drawSplitter(g) { // 26x26 orange diamond
  g.fillStyle = '#9a3412'; g.fillRect(8, 4, 10, 18); g.fillRect(4, 8, 18, 10);
  g.fillStyle = '#ea580c'; g.fillRect(10, 2, 6, 22); g.fillRect(2, 10, 22, 6);
  g.fillStyle = '#fdba74'; g.fillRect(12, 10, 2, 2);
  g.fillStyle = '#7c2d12'; g.fillRect(0, 12, 3, 3); g.fillRect(23, 12, 3, 3); g.fillRect(12, 0, 3, 3); g.fillRect(12, 23, 3, 3);
}
function drawTank(g) { // 40x40 heavy armor
  g.fillStyle = '#1f2937'; g.fillRect(6, 10, 28, 20);
  g.fillStyle = '#374151'; g.fillRect(4, 22, 32, 6);
  g.fillStyle = '#111827'; g.fillRect(2, 26, 36, 4);
  g.fillStyle = '#4b5563'; g.fillRect(10, 6, 14, 8);
  g.fillStyle = '#ef4444'; g.fillRect(13, 9, 4, 3);
  g.fillStyle = '#6b7280'; g.fillRect(26, 14, 10, 6);
  g.fillStyle = '#9ca3af'; g.fillRect(4, 12, 4, 4); g.fillRect(32, 12, 4, 4);
  g.fillStyle = '#f59e0b'; g.fillRect(34, 10, 2, 2);
}
function drawAsteroid(g, size) { // 24/36/52 gray-brown rock
  const s = size;
  const cols = ['#57534e', '#44403c', '#78716c', '#292524'];
  g.fillStyle = cols[0]; g.fillRect(2, 4, s - 4, s - 8);
  g.fillStyle = cols[1]; g.fillRect(4, 2, s - 10, s - 6);
  g.fillRect(1, 8, 3, s - 16); g.fillRect(s - 4, 8, 3, s - 16);
  g.fillStyle = cols[2]; g.fillRect(6, 4, 6, 4); g.fillRect(s - 12, s - 10, 5, 4);
  g.fillStyle = cols[3]; g.fillRect(3, s - 8, s - 6, 3); g.fillRect(8, 6, 2, 2);
}
function drawDebris(g) { // 10x10 chunk
  g.fillStyle = '#57534e'; g.fillRect(2, 2, 6, 6);
  g.fillStyle = '#78716c'; g.fillRect(2, 2, 6, 2);
  g.fillStyle = '#292524'; g.fillRect(4, 4, 2, 2);
}
function drawWall(g) { // 40x90 dark slab
  g.fillStyle = '#1c1917'; g.fillRect(0, 0, 40, 90);
  g.fillStyle = '#292524'; g.fillRect(2, 2, 36, 86);
  g.fillStyle = '#44403c'; g.fillRect(6, 6, 28, 4); g.fillRect(6, 22, 28, 4); g.fillRect(6, 38, 28, 4);
  g.fillRect(6, 54, 28, 4); g.fillRect(6, 70, 28, 4);
  g.fillStyle = '#57534e'; g.fillRect(2, 2, 2, 86);
}
function drawGate(g) { // 12x200 laser beam
  g.fillStyle = '#7f1d1d'; g.fillRect(0, 0, 12, 200);
  g.fillStyle = '#ef4444'; g.fillRect(4, 0, 4, 200);
  g.fillStyle = '#fecaca'; g.fillRect(5, 0, 2, 200);
}
function drawMine(g) { // 16x16 spiked orb
  g.fillStyle = '#1c1917'; g.fillRect(2, 2, 12, 12);
  g.fillStyle = '#450a0a'; g.fillRect(4, 4, 8, 8);
  g.fillStyle = '#ef4444'; g.fillRect(6, 6, 4, 4);
  g.fillStyle = '#57534e'; g.fillRect(0, 6, 2, 3); g.fillRect(14, 6, 2, 3); g.fillRect(6, 0, 3, 2); g.fillRect(6, 14, 3, 2);
}
function drawWarlord(g) { // 72x72 rocky robot
  g.fillStyle = '#3f3f46'; g.fillRect(8, 6, 56, 60);
  g.fillStyle = '#52525b'; g.fillRect(4, 14, 64, 44);
  g.fillStyle = '#27272a'; g.fillRect(14, 2, 44, 8);
  g.fillStyle = '#ef4444'; g.fillRect(18, 18, 12, 8); g.fillRect(42, 18, 12, 8);
  g.fillStyle = '#fca5a5'; g.fillRect(20, 20, 6, 4); g.fillRect(44, 20, 6, 4);
  g.fillStyle = '#18181b'; g.fillRect(26, 40, 20, 14);
  g.fillStyle = '#a1a1aa'; g.fillRect(8, 62, 56, 4);
  g.fillStyle = '#71717a'; g.fillRect(0, 58, 8, 8); g.fillRect(64, 58, 8, 8);
}
function drawAdmiral(g) { // 80x48 saucer
  g.fillStyle = '#0f172a'; g.fillRect(8, 14, 64, 12);
  g.fillStyle = '#1e293b'; g.fillRect(4, 20, 72, 10);
  g.fillStyle = '#334155'; g.fillRect(16, 26, 48, 6);
  g.fillStyle = '#7dd3fc'; g.fillRect(24, 8, 32, 6);
  g.fillStyle = '#38bdf8'; g.fillRect(30, 10, 20, 2);
  g.fillStyle = '#ef4444'; g.fillRect(36, 16, 8, 8);
  g.fillStyle = '#475569'; g.fillRect(2, 26, 6, 4); g.fillRect(72, 26, 6, 4);
  g.fillStyle = '#e2e8f0'; g.fillRect(0, 30, 80, 2);
}
function drawRate(g) { // 80x80 golden orb
  g.fillStyle = '#78350f'; g.fillRect(6, 6, 68, 68);
  g.fillStyle = '#b45309'; g.fillRect(4, 10, 72, 60);
  g.fillStyle = '#f59e0b'; g.fillRect(12, 12, 56, 56);
  g.fillStyle = '#fcd34d'; g.fillRect(20, 20, 40, 40);
  g.fillStyle = '#fef3c7'; g.fillRect(30, 30, 20, 20);
  g.fillStyle = '#fbbf24'; g.fillRect(2, 30, 4, 20); g.fillRect(74, 30, 4, 20);
  g.fillRect(30, 2, 20, 4); g.fillRect(30, 74, 20, 4);
  g.fillStyle = '#92400e'; g.fillRect(0, 0, 80, 3); g.fillRect(0, 77, 80, 3);
}
function drawWarden(g) { // 76x76 armored cube
  g.fillStyle = '#18181b'; g.fillRect(4, 4, 68, 68);
  g.fillStyle = '#27272a'; g.fillRect(8, 8, 60, 60);
  g.fillStyle = '#3f3f46'; g.fillRect(12, 12, 52, 52);
  g.fillStyle = '#ef4444'; g.fillRect(26, 26, 24, 24);
  g.fillStyle = '#f87171'; g.fillRect(30, 30, 16, 16);
  g.fillStyle = '#52525b'; g.fillRect(2, 18, 4, 40); g.fillRect(70, 18, 4, 40);
  g.fillStyle = '#71717a'; g.fillRect(18, 2, 40, 4); g.fillRect(18, 70, 40, 4);
}
function drawSpread(g) { // 110x110 black hole
  g.fillStyle = '#0f0f1a'; g.fillRect(4, 4, 102, 102);
  g.fillStyle = '#1a1030'; g.fillRect(10, 10, 90, 90);
  g.fillStyle = '#2e1065'; g.fillRect(18, 18, 74, 74);
  g.fillStyle = '#4c1d95'; g.fillRect(28, 28, 54, 54);
  g.fillStyle = '#000000'; g.fillRect(38, 38, 34, 34);
  g.fillStyle = '#a855f7'; g.fillRect(0, 50, 6, 10); g.fillRect(104, 50, 6, 10);
  g.fillRect(50, 0, 10, 6); g.fillRect(50, 104, 10, 6);
  g.fillStyle = '#d8b4fe'; g.fillRect(2, 2, 2, 106); g.fillRect(106, 2, 2, 106);
}
function drawPowerup(g, color, letter) { // 14x14 rounded box + letter
  g.fillStyle = color; g.fillRect(1, 1, 12, 12);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(2, 2, 10, 2);
  g.fillStyle = '#0b1026'; g.font = 'bold 9px monospace';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(letter, 7, 8);
}
function drawBullet(g, color) { // 5x5 rounded core
  g.fillStyle = color; g.fillRect(1, 1, 3, 3);
  g.fillStyle = '#ffffff'; g.fillRect(2, 2, 1, 1);
}
function drawPBullet(g) { // 6x6 cyan bolt
  g.fillStyle = '#22d3ee'; g.fillRect(1, 1, 4, 4);
  g.fillStyle = '#e0faff'; g.fillRect(2, 2, 2, 2);
}
function drawPVariant(color) { // variant player bullets
  g.fillStyle = color; g.fillRect(1, 1, 4, 4);
  g.fillStyle = '#ffffff'; g.fillRect(2, 2, 1, 1);
}

// ---------- state ----------
let _bulletTex = {}, _bulletPools = {};
let _pwTex = {};
let _enemyTex = {}, _obsTex = {};
let _pBulletTex = null;
const BULLET_COLORS = ['pink', 'cyan', 'orange', 'purple', 'yellow', 'white'];
const BULLET_HEX = { pink: '#f472b6', cyan: '#22d3ee', orange: '#fb923c', purple: '#c084fc', yellow: '#fde047', white: '#f8fafc' };

E.init = function () {
  if (E._ready) return;
  const Eng = window.Engine;
  for (const c of BULLET_COLORS) {
    _bulletTex[c] = tex(E.px(5, 5, (g) => drawBullet(g, BULLET_HEX[c])));
    _bulletPools[c] = Eng.pool(_bulletTex[c], 6, 6, 90);
  }
  _pBulletTex = tex(E.px(6, 6, drawPBullet));
  _enemyTex.drone = tex(E.px(20, 20, drawDrone));
  _enemyTex.wasp = tex(E.px(16, 12, drawWasp));
  _enemyTex.turret = tex(E.px(24, 24, drawTurret));
  _enemyTex.spiral = tex(E.px(22, 22, drawSpiral));
  _enemyTex.shooter = tex(E.px(18, 18, drawShooter));
  _enemyTex.splitter = tex(E.px(26, 26, drawSplitter));
  _enemyTex.tank = tex(E.px(40, 40, drawTank));
  _obsTex.asteroid_s = tex(E.px(24, 24, (g) => drawAsteroid(g, 24)));
  _obsTex.asteroid_m = tex(E.px(36, 36, (g) => drawAsteroid(g, 36)));
  _obsTex.asteroid_l = tex(E.px(52, 52, (g) => drawAsteroid(g, 52)));
  _obsTex.debris = tex(E.px(10, 10, drawDebris));
  _obsTex.wall = tex(E.px(40, 90, drawWall));
  _obsTex.gate = tex(E.px(12, 200, drawGate));
  _obsTex.mine = tex(E.px(16, 16, drawMine));
  _enemyTex.warlord = tex(E.px(72, 72, drawWarlord));
  _enemyTex.admiral = tex(E.px(80, 48, drawAdmiral));
  _enemyTex.rate = tex(E.px(80, 80, drawRate));
  _enemyTex.warden = tex(E.px(76, 76, drawWarden));
  _enemyTex.spread = tex(E.px(110, 110, drawSpread));
  const pwDefs = { S: '#ff9f43', R: '#feca57', P: '#48dbfb', M: '#f368e0', O: '#1dd1a1', D: '#54a0ff', H: '#ff6b6b', B: '#a55eea', V: '#0abde3', U: '#f5f6fa' };
  for (const k in pwDefs) _pwTex[k] = tex(E.px(14, 14, (g) => drawPowerup(g, pwDefs[k], k)));
  E._ready = true;
};

// ---------- enemy bullets ----------
E.makeBullet = function (x, y, vx, vy, opts) {
  opts = opts || {};
  const color = opts.color || 'pink';
  const r = opts.r || 3;
  const pool = _bulletPools[color] || _bulletPools.pink;
  const spr = pool.get(x, y);
  spr.scale.set(r * 2, r * 2, 1);
  return { kind: 'e', x, y, vx, vy, r, dmg: opts.dmg || 1, spr, t: 0, dead: false, pierce: false };
};

// ---------- pattern helpers ----------
E.aimAt = function (enemy, ctx) {
  return Math.atan2(ctx.player.y - enemy.y, ctx.player.x - enemy.x);
};
E.fire = function (ctx, x, y, ang, speed) {
  const s = speed * ctx.difficulty.bulletSpeedMul;
  ctx.ebullets.push(E.makeBullet(x, y, Math.cos(ang) * s, Math.sin(ang) * s));
};
E.spread = function (ctx, x, y, ang, count, spreadDeg, speed) {
  const step = (spreadDeg * Math.PI / 180);
  for (let i = 0; i < count; i++) {
    const a = ang + (i - (count - 1) / 2) * step;
    E.fire(ctx, x, y, a, speed);
  }
};
E.ring = function (ctx, x, y, count, speed, offsetAng) {
  const base = offsetAng || 0;
  for (let i = 0; i < count; i++) {
    const a = base + (i / count) * Math.PI * 2;
    E.fire(ctx, x, y, a, speed);
  }
};

// ---------- enemy factory + defs ----------
E.spawn = function (type, x, y, opts) { return makeEnemy(type, x, y, opts); };
E.spawnObs = function (kind, x, y, opts) {
  opts = opts || {};
  switch (kind) {
    case 'asteroid': return E.spawnAsteroid(x, y, opts.size || 'm');
    case 'debris': return E.spawnDebris(x, y);
    case 'wall': return E.spawnWall(x, y, opts.w || 40, opts.h || 90);
    case 'gate': return E.spawnGate(x, y);
    case 'mine': return E.spawnMine(x, y);
    default: return null;
  }
};
E.playerBulletTexture = function () { return _pBulletTex; };
function makeEnemy(type, x, y, opts) {
  opts = opts || {};
  const d = E.defs[type];
  const lvl = window.Main ? window.Main.level : 1;
  const driftMul = 1 + (lvl - 1) * 0.12;
  const e = {
    type, x, y,
    vx: (opts.vx !== undefined ? opts.vx : d.vx) * driftMul,
    vy: opts.vy || 0,
    hp: Math.ceil(d.hp * (window.Main ? window.Main.diff.hpMul : 1)),
    maxHp: Math.ceil(d.hp * (window.Main ? window.Main.diff.hpMul : 1)),
    r: d.r, score: d.score,
    spr: window.Engine.makeSprite(_enemyTex[type], d.w, d.h),
    t: 0, dead: false, drop: true,
    fireTimer: d.firstFire || 1,
    phase: 0, data: {}
  };
  e.spr.position.set(x, y, 0);
  if (d.init) d.init(e, opts);
  return e;
}

E.defs = {
  drone: {
    hp: 3, r: 10, w: 20, h: 20, vx: -60, score: 50,
    init(e) { e.data.baseY = e.y; e.data.amp = 40; e.data.freq = 1.6; },
    update(e, dt, ctx) {
      e.t += dt;
      e.y = e.data.baseY + Math.sin(e.t * e.data.freq) * e.data.amp;
      e.x += e.vx * dt;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        E.fire(ctx, e.x - 8, e.y, E.aimAt(e, ctx), 120);
        e.fireTimer = 2.2 / ctx.difficulty.fireMul;
      }
    }
  },
  wasp: {
    hp: 2, r: 8, w: 16, h: 12, vx: -140, score: 40,
    init(e) { e.data.dived = false; },
    update(e, dt, ctx) {
      e.t += dt;
      if (!e.data.dived) {
        if (e.x < 240) {
          e.data.dived = true;
          const a = E.aimAt(e, ctx);
          e.vx = Math.cos(a) * 200;
          e.vy = Math.sin(a) * 200;
          E.spread(ctx, e.x, e.y, a, 3, 22, 110);
        } else {
          e.y += Math.sin(e.t * 4) * 60 * dt;
        }
      }
      e.x += e.vx * dt; e.y += e.vy * dt;
    }
  },
  turret: {
    hp: 8, r: 14, w: 24, h: 24, vx: -15, score: 120,
    update(e, dt, ctx) {
      e.t += dt;
      e.x += e.vx * dt;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        E.spread(ctx, e.x - 6, e.y, E.aimAt(e, ctx), 5, 36, 130);
        e.fireTimer = 3 / ctx.difficulty.fireMul;
      }
    }
  },
  spiral: {
    hp: 12, r: 12, w: 22, h: 22, vx: -30, score: 180,
    init(e) { e.data.spinAng = Math.random() * Math.PI * 2; e.data.burstT = 1.5; e.data.restT = 0; },
    update(e, dt, ctx) {
      e.t += dt;
      e.x += e.vx * dt;
      if (e.data.restT > 0) { e.data.restT -= dt; return; }
      e.data.burstT -= dt;
      if (e.data.burstT > 0) {
        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          E.fire(ctx, e.x, e.y, e.data.spinAng, 140);
          E.fire(ctx, e.x, e.y, e.data.spinAng + Math.PI, 140);
          e.data.spinAng += 15 * Math.PI / 180;
          e.fireTimer = 0.12 / ctx.difficulty.fireMul;
        }
      } else {
        e.data.restT = 2;
        e.data.burstT = 1.5;
      }
    }
  },
  shooter: {
    hp: 5, r: 10, w: 18, h: 18, vx: -45, score: 100,
    init(e) { e.data.baseY = e.y; e.data.amp = 70; e.data.freq = 1.2; },
    update(e, dt, ctx) {
      e.t += dt;
      e.y = e.data.baseY + Math.sin(e.t * e.data.freq) * e.data.amp;
      e.x += e.vx * dt;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        E.spread(ctx, e.x - 5, e.y, E.aimAt(e, ctx), 3, 24, 140);
        e.fireTimer = 2 / ctx.difficulty.fireMul;
      }
    }
  },
  splitter: {
    hp: 6, r: 12, w: 26, h: 26, vx: -35, score: 150,
    update(e, dt, ctx) {
      e.t += dt;
      e.x += e.vx * dt;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        E.fire(ctx, e.x, e.y, E.aimAt(e, ctx), 130);
        if (e.t > 4) E.ring(ctx, e.x, e.y, 8, 90, e.t);
        e.fireTimer = 4 / ctx.difficulty.fireMul;
      }
    }
  },
  tank: {
    hp: 30, r: 22, w: 40, h: 40, vx: -22, score: 400,
    init(e) { e.data.spiralT = 8; },
    update(e, dt, ctx) {
      e.t += dt;
      e.x += e.vx * dt;
      e.fireTimer -= dt;
      e.data.spiralT -= dt;
      if (e.fireTimer <= 0) {
        E.spread(ctx, e.x - 14, e.y, E.aimAt(e, ctx), 3, 24, 120);
        e.fireTimer = 2.6 / ctx.difficulty.fireMul;
      }
      if (e.data.spiralT <= 0) {
        E.ring(ctx, e.x, e.y, 16, 100, e.t);
        e.data.spiralT = 8;
      }
    }
  }
};

// ---------- obstacles ----------
const obsSizes = { s: { w: 24, r: 10, hp: 4, vx: -40 }, m: { w: 36, r: 16, hp: 6, vx: -48 }, l: { w: 52, r: 24, hp: 9, vx: -56 } };
E.spawnAsteroid = function (x, y, size) {
  const s = obsSizes[size || 'm'];
  return {
    type: 'asteroid', size: size || 'm', x, y, vx: s.vx, vy: 0,
    hp: s.hp, maxHp: s.hp, r: s.r, w: s.w, h: s.w,
    spr: window.Engine.makeSprite(_obsTex['asteroid_' + (size || 'm')], s.w, s.w),
    t: 0, dead: false, score: size === 'l' ? 100 : size === 'm' ? 60 : 30, drop: true,
    update(o, dt, ctx) {
      o.t += dt;
      o.x += o.vx * dt;
      o.spr.material.rotation = Math.sin(o.t * 0.7) * 0.12;
    }
  };
};
E.spawnDebris = function (x, y) {
  return {
    type: 'debris', x, y, vx: -55, vy: 0, hp: 1, maxHp: 1, r: 6, w: 10, h: 10,
    spr: window.Engine.makeSprite(_obsTex.debris, 10, 10),
    t: 0, dead: false, score: 10, drop: false,
    update(o, dt) { o.t += dt; o.x += o.vx * dt; o.spr.material.rotation += dt * 2; }
  };
};
E.spawnWall = function (x, y, w, h) {
  return {
    type: 'wall', x, y, vx: -20, vy: 0, hp: 60, maxHp: 60, r: Math.hypot(w / 2, h / 2), w, h,
    spr: window.Engine.makeSprite(_obsTex.wall, w, h),
    t: 0, dead: false, score: 150, drop: false,
    update(o, dt) { o.t += dt; o.x += o.vx * dt; }
  };
};
E.spawnGate = function (x, y) {
  return {
    type: 'gate', x, y, vx: 0, vy: 0, hp: 99999, maxHp: 99999, r: 5, w: 12, h: 200,
    spr: window.Engine.makeSprite(_obsTex.gate, 12, 200),
    t: 0, dead: false, score: 0, drop: false, on: true, phase: 0,
    data: { cycle: 0, state: 'on' },
    update(o, dt, ctx) {
      o.t += dt;
      o.data.cycle -= dt;
      if (o.data.cycle <= 0) {
        if (o.data.state === 'on') { o.data.state = 'warn'; o.data.cycle = 0.4; }
        else if (o.data.state === 'warn') { o.data.state = 'off'; o.data.cycle = 1.0; }
        else { o.data.state = 'on'; o.data.cycle = 1.2; }
      }
      o.on = o.data.state === 'on';
      const flicker = o.data.state === 'warn' ? (Math.random() < 0.5 ? 1 : 0.35) : o.on ? 1 : 0.12;
      o.spr.material.opacity = flicker;
      o.spr.material.color.setHex(o.on ? 0xef4444 : 0x450a0a);
    }
  };
};
E.spawnMine = function (x, y) {
  return {
    type: 'mine', x, y, vx: -30, vy: 0, hp: 2, maxHp: 2, r: 8, w: 16, h: 16,
    spr: window.Engine.makeSprite(_obsTex.mine, 16, 16),
    t: 0, dead: false, score: 60, drop: false,
    data: { armed: false, fuse: -1 },
    update(o, dt, ctx) {
      o.t += dt;
      o.x += o.vx * dt;
      if (!o.data.armed) {
        if (o.t > 0.8) {
          o.data.armed = true;
          o.spr.material.color.setHex(0xef4444);
        }
        return;
      }
      if (o.data.fuse < 0) {
        const d = Math.hypot(ctx.player.x - o.x, ctx.player.y - o.y);
        if (d < 70) {
          o.data.fuse = 0.5;
          o.spr.material.color.setHex(0xfde047);
        }
      } else {
        o.data.fuse -= dt;
        o.spr.material.rotation += dt * 20;
        if (o.data.fuse <= 0) {
          o.data.exploded = true; // main.js applies area damage
          o.dead = true;
          ctx.burst(o.x, o.y, '#fb923c', 30, 240);
          ctx.flash(o.x, o.y, '#fde047', 50, 0.3);
          ctx.sfx.boom();
        }
      }
    }
  };
};
E.spawnCluster = function (x, y, count) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const s = ['s', 's', 'm'][i % 3];
    const a = E.spawnAsteroid(x + i * 30, y + (i % 2 ? 40 : -40), s);
    a.vy = (i % 2 ? 1 : -1) * (20 + i * 8);
    list.push(a);
  }
  return list;
};
E.spawnMinefield = function (x, y, count, spacingY) {
  const list = [];
  for (let i = 0; i < count; i++) list.push(E.spawnMine(x, y + i * (spacingY || 45)));
  return list;
};

E.obstacles = {
  update(o, dt, ctx) { if (o.update) o.update(o, dt, ctx); }
};

// ---------- powerups ----------
E.dropTable = ['S', 'S', 'R', 'R', 'P', 'P', 'H', 'H', 'H', 'M', 'O', 'D', 'B', 'V', 'U'];
E.pickDrop = function () {
  return E.dropTable[(Math.random() * E.dropTable.length) | 0];
};
E.spawnPowerup = function (type, x, y) {
  return {
    type, x, y, vx: -40, vy: 0, r: 9, t: 0, dead: false,
    spr: window.Engine.makeSprite(_pwTex[type], 18, 18)
  };
};
E.powerups = {
  update(pw, dt, ctx) {
    pw.t += dt;
    const dx = ctx.player.x - pw.x, dy = ctx.player.y - pw.y;
    const d = Math.hypot(dx, dy);
    if (d < 140 && d > 1) {
      pw.vx += (dx / d) * 380 * dt;
      pw.vy += (dy / d) * 380 * dt;
    }
    pw.x += pw.vx * dt;
    pw.y += pw.vy * dt;
    pw.spr.material.rotation += dt * 2.5;
  }
};

// ---------- death / explosions ----------
E.explode = function (ctx, x, y, colorHex, big) {
  ctx.burst(x, y, colorHex, big ? 40 : 14, big ? 260 : 140);
  ctx.flash(x, y, colorHex, big ? 60 : 26, 0.3);
  ctx.sfx.boom();
};
E.handleDeath = function (ctx, e) {
  if (e.type === 'splitter') {
    ctx.spawnEnemy('wasp', e.x + 8, e.y - 12);
    ctx.spawnEnemy('wasp', e.x + 8, e.y + 12);
  }
  const big = e.type === 'tank' || e.type === 'wall';
  E.explode(ctx, e.x, e.y, e.type === 'splitter' ? '#fdba74' : '#fca5a5', big);
  ctx.addScore(e.score, e.x, e.y);
  if (e.drop && Math.random() < 0.3) {
    ctx.spawnPowerup(E.pickDrop(), e.x, e.y);
  }
};

// ---------- bosses ----------
const bossDefs = {
  warlord: { hp: 900, r: 40, w: 72, h: 72, score: 5000, summon: 'wasp' },
  admiral: { hp: 1300, r: 34, w: 80, h: 48, score: 7000, summon: 'spiral' },
  rate: { hp: 1900, r: 42, w: 80, h: 80, score: 9000, summon: 'shooter' },
  warden: { hp: 2400, r: 40, w: 76, h: 76, score: 11000, summon: 'tank' },
  spread: { hp: 4200, r: 56, w: 110, h: 110, score: 25000, summon: 'splitter' }
};
E.spawnBoss = function (type, ctx) {
  const d = bossDefs[type];
  const hp = Math.round(d.hp * ctx.difficulty.hpMul);
  return {
    type, boss: true, x: 200, y: 0, vx: 0, vy: 0,
    hp, maxHp: hp, r: d.r, w: d.w, h: d.h,
    spr: window.Engine.makeSprite(_enemyTex[type], d.w, d.h),
    t: 0, dead: false, score: d.score, drop: true,
    fireTimer: 1, phase: 0, data: { spinAng: 0, phaseT: 0, summonT: 6, targetY: 0 }
  };
};
E.bossUpdate = function (type, b, dt, ctx) {
  b.t += dt;
  b.data.phaseT += dt;
  // drift y between -110..110
  b.data.targetY = Math.sin(b.t * (type === 'spread' ? 0.5 : 0.3)) * (type === 'spread' ? 120 : 100);
  b.y += (b.data.targetY - b.y) * dt * 0.6;
  const frac = b.hp / b.maxHp;
  const P = (n) => { if (b.phase < n && frac < (n === 1 ? 0.7 : n === 2 ? 0.4 : 0.15)) { b.phase = n; E.ring(ctx, b.x, b.y, 26, 160, b.t); ctx.shake(6); ctx.sfx.boss(); } };
  P(1); P(2); P(3);

  const fireMul = ctx.difficulty.fireMul, bMul = ctx.difficulty.bulletSpeedMul;

  if (type === 'warlord') {
    b.fireTimer -= dt;
    if (b.fireTimer <= 0) {
      if (b.phase >= 1) { E.ring(ctx, b.x, b.y, 16, 120, b.data.spinAng); b.data.spinAng += 0.3; }
      E.spread(ctx, b.x - 20, b.y, E.aimAt(b, ctx), b.phase >= 1 ? 5 : 3, 30, 150);
      b.fireTimer = (b.phase >= 1 ? 1.2 : 1.8) / fireMul;
    }
    b.data.summonT -= dt;
    if (b.data.summonT <= 0 && b.phase >= 1) {
      ctx.spawnEnemy('wasp', 340, b.y + (Math.random() * 160 - 80));
      b.data.summonT = 6;
    }
  } else if (type === 'admiral') {
    b.fireTimer -= dt;
    if (b.fireTimer <= 0) {
      // sine wall: column of bullets with vertical sine offsets
      for (let i = 0; i < 8; i++) {
        const a = Math.PI;
        const s = 130 * bMul;
        ctx.ebullets.push(E.makeBullet(b.x - 30, b.y - 70 + i * 20, Math.cos(a) * s, Math.sin(a) * s + Math.sin(b.t * 3 + i) * 30));
      }
      if (b.phase >= 1) E.ring(ctx, b.x, b.y, 18, 110, b.data.spinAng);
      b.fireTimer = (b.phase >= 1 ? 2.2 : 3.4) / fireMul;
    }
    b.data.summonT -= dt;
    if (b.data.summonT <= 0 && b.phase >= 1) {
      ctx.spawnEnemy('spiral', 340, b.y + (Math.random() * 160 - 80));
      b.data.summonT = 7;
    }
  } else if (type === 'rate') {
    b.fireTimer -= dt;
    const arms = 2 + b.phase;
    const speed = 120 + b.phase * 25;
    if (b.fireTimer <= 0) {
      for (let i = 0; i < arms; i++) {
        E.fire(ctx, b.x, b.y, b.data.spinAng + (i * Math.PI * 2 / arms), speed);
      }
      b.data.spinAng += (0.18 + b.phase * 0.06);
      b.fireTimer = 0.1 / fireMul;
    }
    b.data.phaseT -= dt;
    if (b.data.phaseT <= 0) {
      E.ring(ctx, b.x, b.y, 16 + b.phase * 6, 100 + b.phase * 20, b.t);
      E.spread(ctx, b.x, b.y, E.aimAt(b, ctx), 3 + b.phase * 2, 26, 140 + b.phase * 20);
      b.data.phaseT = (b.phase >= 2 ? 1.4 : 2.2) / fireMul;
    }
    b.data.summonT -= dt;
    if (b.data.summonT <= 0 && b.phase >= 1) {
      ctx.spawnEnemy('shooter', 340, b.y + (Math.random() * 160 - 80));
      b.data.summonT = 8;
    }
  } else if (type === 'warden') {
    b.fireTimer -= dt;
    if (b.fireTimer <= 0) {
      for (let i = 0; i < 6; i++) {
        ctx.ebullets.push(E.makeBullet(b.x + 20, b.y - 90 + i * 30, -260 * bMul, 0, { color: 'orange', r: 4 }));
      }
      E.spread(ctx, b.x, b.y, E.aimAt(b, ctx), 7 + b.phase * 2, 40, 160);
      b.fireTimer = (b.phase >= 1 ? 1.6 : 2.4) / fireMul;
    }
    if (b.phase >= 1) {
      b.data.phaseT -= dt;
      if (b.data.phaseT <= 0) { E.ring(ctx, b.x, b.y, 20, 130, b.t); b.data.phaseT = 2.2 / fireMul; }
    }
    b.data.summonT -= dt;
    if (b.data.summonT <= 0 && b.phase >= 1) {
      ctx.spawnEnemy('tank', 340, b.y + (Math.random() * 120 - 60));
      b.data.summonT = 9;
    }
  } else if (type === 'spread') {
    b.fireTimer -= dt;
    const arms = 3 + b.phase;
    if (b.fireTimer <= 0) {
      for (let i = 0; i < arms; i++) {
        E.fire(ctx, b.x, b.y, b.data.spinAng + (i * Math.PI * 2 / arms), 130 + b.phase * 20);
      }
      b.data.spinAng += 0.14 + b.phase * 0.05;
      b.fireTimer = (0.09 - b.phase * 0.008) / fireMul;
    }
    b.data.phaseT -= dt;
    if (b.data.phaseT <= 0) {
      E.ring(ctx, b.x, b.y, 20 + b.phase * 6, 110 + b.phase * 20, b.t);
      E.spread(ctx, b.x, b.y, E.aimAt(b, ctx), 5 + b.phase * 2, 34, 150 + b.phase * 15);
      if (b.phase >= 2) {
        for (let i = 0; i < 5; i++) {
          ctx.ebullets.push(E.makeBullet(b.x + 20, b.y - 80 + i * 30, -300 * bMul, 0, { color: 'purple', r: 4 }));
        }
      }
      b.data.phaseT = (b.phase >= 2 ? 1.1 : 1.8) / fireMul;
    }
    b.data.summonT -= dt;
    if (b.data.summonT <= 0 && b.phase >= 1) {
      ctx.spawnEnemy(b.phase >= 3 ? 'splitter' : 'spiral', 340, b.y + (Math.random() * 160 - 80));
      b.data.summonT = b.phase >= 2 ? 5 : 7;
    }
  }
};
E.handleBossDeath = function (ctx, b) {
  if (!b.data.explodeT) { b.data.explodeT = 1.0; b.spr.visible = false; ctx.shake(10); ctx.sfx.bomb(); }
  b.data.explodeT -= 0.1;
  const ang = Math.random() * Math.PI * 2;
  const rr = 30 + Math.random() * 40;
  ctx.burst(b.x + Math.cos(ang) * rr, b.y + Math.sin(ang) * rr, '#fde047', 12, 200);
  if (b.data.explodeT <= 0) {
    b.dead = true;
    ctx.addScore(b.score, b.x, b.y);
    ctx.burst(b.x, b.y, '#fde047', 60, 320);
    ctx.flash(b.x, b.y, '#ffffff', 90, 0.5);
    ctx.spawnPowerup(E.pickDrop(), b.x - 30, b.y - 20);
    ctx.spawnPowerup(E.pickDrop(), b.x + 10, b.y + 20);
    ctx.spawnPowerup('H', b.x + 40, b.y + 40);
  }
};
