// Gameplay smoke test: start game, move, verify entities + no errors.
const path = require('path');
const pw = require('/Users/ericmanganaro/nuzzl-dev/node_modules/playwright-core');
const fs = require('fs');

(async () => {
  const cache = path.join(process.env.HOME, 'Library/Caches/ms-playwright');
  const builds = fs.readdirSync(cache).filter((d) => d.startsWith('chromium-'));
  builds.sort();
  const exe = path.join(cache, builds[builds.length - 1], 'chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing');
  const browser = await pw.chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=metal', '--enable-unsafe-webgpu'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));

  await page.goto('http://127.0.0.1:8901/index.html', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(1500);
  console.log('title:', JSON.stringify(await page.evaluate(() => window.__dbg())));

  await page.keyboard.press('Enter');
  await page.waitForTimeout(1200);
  console.log('started:', JSON.stringify(await page.evaluate(() => window.__dbg())));

  // weave around for ~10s of gameplay
  for (let i = 0; i < 10; i++) {
    const key = i % 2 ? 'ArrowUp' : 'ArrowDown';
    await page.keyboard.down(key);
    await page.waitForTimeout(500);
    await page.keyboard.up(key);
    await page.keyboard.press(i % 3 === 0 ? 'Space' : 'ArrowRight'); // bomb + move
    await page.waitForTimeout(500);
  }
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(3000);

  const dbg = await page.evaluate(() => window.__dbg());
  console.log('after 10s of play:', JSON.stringify(dbg));
  await page.screenshot({ path: '/tmp/spread_play.png' });
  console.log('ERRORS (' + errors.length + '):');
  errors.slice(0, 25).forEach((e) => console.log('  ' + e));
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
