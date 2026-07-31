// Dual-path test: WebGPU (default) + WebGL fallback (navigator.gpu disabled).
const path = require('path');
const pw = require('/Users/ericmanganaro/nuzzl-dev/node_modules/playwright-core');
const fs = require('fs');

async function run(forceWebGL) {
  const cache = path.join(process.env.HOME, 'Library/Caches/ms-playwright');
  const builds = fs.readdirSync(cache).filter((d) => d.startsWith('chromium-'));
  builds.sort();
  const exe = path.join(cache, builds[builds.length - 1], 'chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing');
  const browser = await pw.chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=metal', '--enable-unsafe-webgpu'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  if (forceWebGL) {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'gpu', { get: () => undefined, configurable: true });
    });
  }
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  await page.goto('http://127.0.0.1:8901/index.html', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);
  const dbg = await page.evaluate(() => window.__dbg ? window.__dbg() : { state: 'NO Dbg' });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  const dbg2 = await page.evaluate(() => window.__dbg ? window.__dbg() : {});
  await page.screenshot({ path: '/tmp/spread_' + (forceWebGL ? 'webgl' : 'webgpu') + '.png' });
  await browser.close();
  return { dbg, dbg2, errors };
}

(async () => {
  console.log('=== WEBGPU PATH ===');
  const a = await run(false);
  console.log('boot:', JSON.stringify(a.dbg), '\nplay:', JSON.stringify(a.dbg2), '\nerrors:', a.errors.length, a.errors.slice(0, 5));

  console.log('=== WEBGL FALLBACK PATH (navigator.gpu disabled) ===');
  const b = await run(true);
  console.log('boot:', JSON.stringify(b.dbg), '\nplay:', JSON.stringify(b.dbg2), '\nerrors:', b.errors.length, b.errors.slice(0, 5));
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
