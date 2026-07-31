/* ============================================================================
 * engine.js — window.Engine
 * Rendering engine for the space bullet-hell game.
 * Three.js r0.170 ES modules (importmap in index.html). WebGPU first, WebGL
 * fallback. Fixed internal resolution 640x360 (CSS upscales). main.js drives
 * requestAnimationFrame and calls Engine.tick() + Engine.render().
 * API contract: CONTRACT.md "ENGINE" section.
 * ==========================================================================*/
import * as THREE from 'three/webgpu';
import { WebGPURenderer } from 'three/webgpu';
import { WebGLRenderer } from 'three';

// ---------------------------------------------------------------------------
// Scene + camera. World: x -320..320, y -180..180. Camera looks down -z.
// ---------------------------------------------------------------------------
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-320, 320, 180, -180, -500, 500);
camera.position.set(0, 0, 100);
camera.lookAt(0, 0, 0);

let renderer = null;        // WebGPURenderer | WebGLRenderer
let _lastT = 0;             // last tick() timestamp (seconds)
let _shake = 0;             // remaining shake amplitude
let _bgBuilt = false;       // background built once

// FX state
const _particles = [];      // active burst particles
const _flashes = [];        // active flash rings
let _particleTex = null;
let _particlePool = null;
let _ringTex = null;

// ---------------------------------------------------------------------------
// Engine object (attached to window at module load)
// ---------------------------------------------------------------------------
const Engine = {
  backend: '',              // 'webgpu' | 'webgl' (set by init)
  scene,
  camera,
  dtRaw: 0,                 // raw delta seconds
  dt: 0,                    // scaled delta seconds (timeScale applied)
  time: 0,                  // accumulated scaled time
  timeScale: 1,             // main.js sets 0.45 for slow-mo powerup
  init,
  tick,
  render,
  makeTexture,
  loadImage,
  makeSprite,
  pool,
  burst,
  flash,
  shake,
  starfield: null,
};
Object.defineProperty(Engine, 'renderer', { get: () => renderer });
window.Engine = Engine;

// ---------------------------------------------------------------------------
// init(canvasEl) — renderer creation (WebGPU w/ WebGL fallback) + background
// ---------------------------------------------------------------------------
async function init(canvasEl) {
  camera.position.set(0, 0, 100);
  camera.lookAt(0, 0, 0);

  let r = null;
  let backendName = 'webgl';
  try {
    if (typeof navigator === 'undefined' || !navigator.gpu) {
      throw new Error('WebGPU not supported by this browser');
    }
    r = new WebGPURenderer({ canvas: canvasEl, antialias: false });
    await r.init();
    configureRenderer(r);
    r.render(scene, camera);            // smoke test: first render
    r.setAnimationLoop(null);           // main.js owns the rAF loop
    backendName = 'webgpu';
  } catch (err) {
    console.warn('[Engine] WebGPU failed (' +
      (err && err.message ? err.message : err) + ') — falling back to WebGL');
    if (r) { try { r.dispose(); } catch (_) {} }
    r = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: false });
    configureRenderer(r);
    r.setAnimationLoop(null);
    backendName = 'webgl';
  }

  renderer = r;
  Engine.backend = backendName;

  if (!_bgBuilt) {
    buildBackground();
    _bgBuilt = true;
  }
  return Engine;
}

function configureRenderer(r) {
  r.setPixelRatio(1);                    // fixed 640x360 internal buffer
  r.setSize(640, 360, false);            // updateStyle=false: CSS in index.html upscales
  r.outputColorSpace = THREE.SRGBColorSpace;
}

// ---------------------------------------------------------------------------
// tick(raw?) — clock. Call once per frame from main.js.
// Accepts an optional raw delta (seconds); otherwise computed from timestamps.
// ---------------------------------------------------------------------------
function tick(raw) {
  const now = performance.now() / 1000;
  const rawSec = (typeof raw === 'number' && raw > 0)
    ? raw
    : (_lastT > 0 ? Math.min(now - _lastT, 0.1) : 1 / 60);
  _lastT = now;
  Engine.dtRaw = rawSec;
  Engine.dt = rawSec * Engine.timeScale;
  Engine.time += Engine.dt;
  updateShake();
  updateFx();
}

// ---------------------------------------------------------------------------
// render() — render one frame (main.js calls this every rAF)
// ---------------------------------------------------------------------------
function render() {
  if (renderer) renderer.render(scene, camera);
}

// ---------------------------------------------------------------------------
// Textures + sprites (pixel-art: NearestFilter, no mipmaps)
// ---------------------------------------------------------------------------
function makeTexture(src) {
  const tex = new THREE.CanvasTexture(src);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Engine.loadImage failed: ' + url));
    img.src = url;
  });
}

function makeSprite(tex, worldW, worldH) {
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const spr = new THREE.Sprite(mat);
  spr.scale.set(worldW, worldH, 1);
  scene.add(spr);
  return spr;
}

// ---------------------------------------------------------------------------
// pool(tex, worldW, worldH, startSize) -> {get(x, y), release(spr)}
// Sprites pre-added to scene, hidden by default; pool grows if exhausted.
// ---------------------------------------------------------------------------
function pool(tex, worldW, worldH, startSize) {
  const free = [];
  const all = [];
  const make = () => {
    const spr = makeSprite(tex, worldW, worldH);
    spr.visible = false;
    spr.userData.pool = true;
    all.push(spr);
    return spr;
  };
  for (let i = 0; i < startSize; i++) free.push(make());
  return {
    get(x, y) {
      let spr = free.pop();
      if (!spr) spr = make();            // grow the pool
      spr.position.set(x, y, 0);
      spr.visible = true;
      return spr;
    },
    release(spr) {
      if (!spr || !spr.userData || !spr.userData.pool || !spr.visible) return;
      spr.visible = false;
      free.push(spr);
    },
    size: () => all.length,              // introspection helpers
    freeCount: () => free.length,
  };
}

// ---------------------------------------------------------------------------
// FX: burst / flash / shake
// Fades use opacity AND color-darkening AND geometry so they look right on
// both WebGL (full propagation) and WebGPU (node-material conversion shares
// the Color object, but primitives like opacity may not propagate).
// ---------------------------------------------------------------------------
function burst(x, y, colorHex, count, speed, life = 0.5) {
  ensureParticleAssets();
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = speed * (0.25 + Math.random() * 0.75);
    const spr = _particlePool.get(x, y);
    const s = 5 + Math.random() * 7;
    spr.material.color.set(colorHex);
    spr.material.opacity = 1;
    spr.scale.set(s, s, 1);
    _particles.push({
      spr,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      t: 0,
      life: life * (0.5 + Math.random() * 0.5),
      s0: s,
    });
  }
}

function flash(x, y, colorHex, radius, life = 0.3) {
  ensureRingTex();
  radius = Math.max(radius || 1, 1);
  const spr = makeSprite(_ringTex, radius * 0.5, radius * 0.5);
  spr.renderOrder = 30;
  spr.material.color.set(colorHex);
  spr.material.opacity = 0.9;
  _flashes.push({ spr, radius, life, t: 0, color: new THREE.Color(colorHex) });
}

function shake(amount) {
  _shake = Math.max(_shake, amount);
}

// Per-frame FX updates (called from tick, uses scaled dt)
function updateShake() {
  const dt = Engine.dt;
  if (_shake > 0.1) {
    const a = _shake;
    camera.position.set((Math.random() - 0.5) * 2 * a,
                        (Math.random() - 0.5) * 2 * a, 100);
    _shake = Math.max(0, _shake - dt * 8);
  } else if (_shake > 0) {
    _shake = 0;
    camera.position.set(0, 0, 100);
  }
}

function updateFx() {
  const dt = Engine.dt;
  for (let i = _particles.length - 1; i >= 0; i--) {
    const p = _particles[i];
    p.t += dt;
    if (p.t >= p.life) {
      _particlePool.release(p.spr);
      _particles.splice(i, 1);
      continue;
    }
    const k = p.t / p.life;
    p.spr.position.x += p.vx * dt;
    p.spr.position.y += p.vy * dt;
    const s = p.s0 * (1 - k);            // shrink to 0 (works on any backend)
    p.spr.scale.set(s, s, 1);
    p.spr.material.opacity = 1 - k;      // fade (WebGL; WebGPU best effort)
  }
  for (let i = _flashes.length - 1; i >= 0; i--) {
    const f = _flashes[i];
    f.t += dt;
    if (f.t >= f.life) {
      scene.remove(f.spr);
      f.spr.material.dispose();
      _flashes.splice(i, 1);
      continue;
    }
    const k = f.t / f.life;
    const s = f.radius * (0.5 + 1.8 * k);
    f.spr.scale.set(s, s, 1);
    f.spr.material.opacity = 1 - k;                    // fade
    f.spr.material.color.copy(f.color).multiplyScalar(1 - 0.9 * k); // darken fade (WebGPU-safe)
  }
}

// FX texture helpers
function ensureParticleAssets() {
  if (_particleTex) return;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 4;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 4, 4);
  _particleTex = makeTexture(c);
  _particlePool = pool(_particleTex, 8, 8, 96);
}

function ensureRingTex() {
  if (_ringTex) return;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  g.strokeStyle = '#ffffff';
  g.lineWidth = 5;
  g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 2;
  g.beginPath(); g.arc(32, 32, 19, 0, Math.PI * 2); g.stroke();
  _ringTex = makeTexture(c);
}

// ---------------------------------------------------------------------------
// Background: 3 parallax star layers + 2 soft nebulas (built in init)
// ---------------------------------------------------------------------------
const STAR_COLORS = [0xffffff, 0xdbe8ff, 0xaac8ff, 0x8fb6ff];
const STAR_LAYERS = [
  { factor: 0.2, count: 70, minS: 1.0, maxS: 2.0 },
  { factor: 0.5, count: 60, minS: 1.0, maxS: 2.5 },
  { factor: 1.0, count: 50, minS: 1.5, maxS: 3.0 },
];

const starfield = {
  layers: [],     // {factor, stars:[THREE.Sprite,...]}
  nebulas: [],    // [THREE.Sprite, THREE.Sprite]

  // dx = scroll px this frame (world scrolls left). Stars move left by
  // dx*factor and wrap from x<-340 back to x=340 with a random y.
  scroll(dx) {
    for (const layer of starfield.layers) {
      const m = dx * layer.factor;
      for (const spr of layer.stars) {
        spr.position.x -= m;
        if (spr.position.x < -340) {
          spr.position.x = 340;
          spr.position.y = rand(-180, 180);
        }
      }
    }
  },

  // Re-tint the two nebulas, e.g. starfield.setPalette(['#3b1d5e', '#1a2a6c'])
  setPalette(pal) {
    if (pal && pal.length >= 2) {
      if (starfield.nebulas[0]) starfield.nebulas[0].material.color.set(pal[0]);
      if (starfield.nebulas[1]) starfield.nebulas[1].material.color.set(pal[1]);
    }
  },
};
Engine.starfield = starfield;

function buildBackground() {
  const starTex = makeStarTex();
  for (const def of STAR_LAYERS) {
    const stars = [];
    for (let i = 0; i < def.count; i++) {
      const spr = makeSprite(starTex, 1, 1);
      spr.renderOrder = 10;
      const s = def.minS + Math.random() * (def.maxS - def.minS);
      spr.scale.set(s, s, 1);
      spr.material.color.set(STAR_COLORS[(Math.random() * STAR_COLORS.length) | 0]);
      spr.position.set(rand(-340, 340), rand(-180, 180), 0);
      stars.push(spr);
    }
    starfield.layers.push({ factor: def.factor, stars });
  }

  const nebTex = makeNebulaTex();
  const neb1 = makeSprite(nebTex, 900, 500);
  const neb2 = makeSprite(nebTex, 900, 500);
  neb1.renderOrder = -10;                // behind stars and everything else
  neb2.renderOrder = -10;
  neb1.material.opacity = 0.25;
  neb2.material.opacity = 0.25;
  neb1.material.color.set(0x3b1d5e);     // dark purple
  neb2.material.color.set(0x1a2a6c);     // dark blue
  neb1.position.set(-120, 40, 0);
  neb2.position.set(180, -60, 0);
  starfield.nebulas = [neb1, neb2];
}

function makeStarTex() {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 8;
  const g = c.getContext('2d');
  g.fillStyle = '#b8ccf2';
  g.fillRect(2, 2, 4, 4);
  g.fillStyle = '#ffffff';
  g.fillRect(3, 3, 2, 2);
  return makeTexture(c);
}

// Wide soft radial-gradient cloud (stretched with a canvas transform).
function makeNebulaTex() {
  const w = 512, h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, h / 2);
  grad.addColorStop(0, 'rgba(255,255,255,0.5)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.22)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.save();
  g.translate(w / 2, h / 2);
  g.scale(2.2, 1);
  g.translate(-w / 2, -h / 2);
  g.fillRect(0, 0, w, h);
  g.restore();
  return makeTexture(c);
}

// ---------------------------------------------------------------------------
// misc
// ---------------------------------------------------------------------------
function rand(a, b) {
  return a + Math.random() * (b - a);
}
