// Boss + level progression test via debug hooks.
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
  await page.waitForTimeout(1200);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);

  // fast-forward to boss spawn
  await page.evaluate(() => window.__dbg.advance(60));
  await page.waitForTimeout(2500);
  console.log('boss spawned:', JSON.stringify(await page.evaluate(() => window.__dbg.bossInfo())));
  await page.screenshot({ path: '/tmp/spread_boss.png' });

  // kill boss
  await page.evaluate(() => window.__dbg.bossDmg(999999));
  await page.waitForTimeout(2500);
  console.log('after boss death:', JSON.stringify(await page.evaluate(() => window.__dbg())));
  await page.screenshot({ path: '/tmp/spread_sector.png' });

  // continue to level 2
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  console.log('level 2:', JSON.stringify(await page.evaluate(() => window.__dbg())));

  // fast forward through L2-L5 to test all bosses + victory
  for (let lvl = 2; lvl <= 5; lvl++) {
    await page.evaluate(() => window.__dbg.advance(100));
    await page.waitForTimeout(1200);
    const b = await page.evaluate(() => window.__dbg.bossInfo());
    console.log('L' + lvl + ' boss:', JSON.stringify(b));
    if (b) {
      await page.evaluate(() => window.__dbg.bossDmg(9999999));
      await page.waitForTimeout(2200);
      console.log('L' + lvl + ' after kill:', JSON.stringify(await page.evaluate(() => window.__dbg())));
      await page.screenshot({ path: '/tmp/spread_l' + lvl + '.png' });
      await page.keyboard.press('Enter');
      await page.waitForTimeout(1200);
      console.log('L' + (lvl + 1) + ' state:', JSON.stringify(await page.evaluate(() => window.__dbg())));
    }
  }
  console.log('ERRORS (' + errors.length + '):');
  errors.slice(0, 20).forEach((e) => console.log('  ' + e));
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
