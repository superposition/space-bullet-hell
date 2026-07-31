// Minimal playwright smoke test for the game (run with nvm node).
const path = require('path');
const pw = require('/Users/ericmanganaro/nuzzl-dev/node_modules/playwright-core');
const fs = require('fs');

(async () => {
  const cache = path.join(process.env.HOME, 'Library/Caches/ms-playwright');
  // find newest chromium build
  const builds = fs.readdirSync(cache).filter((d) => d.startsWith('chromium-'));
  builds.sort();
  const exe = path.join(cache, builds[builds.length - 1], 'chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing');
  const browser = await pw.chromium.launch({
    executablePath: exe,
    headless: true,
    args: ['--use-angle=metal', '--enable-unsafe-webgpu'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const logs = [];
  const errors = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  page.on('requestfailed', (r) => errors.push('REQFAIL: ' + r.url() + ' ' + (r.failure() || {}).errorText));

  await page.goto('http://127.0.0.1:8901/index.html', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2500);

  const state = await page.evaluate(() => ({
    state: window.Main ? window.Main.state : 'NO MAIN',
    backend: window.Engine ? window.Engine.backend : 'NO ENGINE',
    titleVisible: !document.getElementById('title').classList.contains('hidden'),
    loadingHidden: document.getElementById('loading').classList.contains('hidden'),
    avatar: document.getElementById('loading').textContent.trim().slice(0, 60),
  }));
  console.log('STATE:', JSON.stringify(state, null, 2));
  console.log('CONSOLE (' + logs.length + '):');
  logs.slice(0, 40).forEach((l) => console.log('  ' + l));
  console.log('ERRORS (' + errors.length + '):');
  errors.slice(0, 20).forEach((e) => console.log('  ' + e));

  await page.screenshot({ path: '/tmp/spread_title.png' });
  await browser.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
