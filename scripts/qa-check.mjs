import { chromium } from 'playwright-core';

const b = await chromium.launch();
const results = [];

async function check(name, url, width, height, expectVisible) {
  const ctx = await b.newContext({ viewport: { width, height } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERROR: ' + String(e).slice(0, 150)));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 150)); });
  await p.goto('http://localhost:4201' + url, { waitUntil: 'networkidle', timeout: 25000 }).catch(e => errs.push('NAV: ' + e.message));
  await p.waitForTimeout(1800);
  let visible = false;
  for (const sel of expectVisible) {
    visible = await p.locator(sel).first().isVisible().catch(() => false);
    if (visible) break;
  }
  const state = visible ? 'PASS' : 'FAIL';
  results.push(`${state} ${name} (${width}x${height}) ${url}`);
  if (!visible || errs.length) {
    console.log(`  → ${state}: expected [${expectVisible}], got url=${p.url()}, errors=${errs.slice(0,3).join(' | ') || 'none'}`);
    await p.screenshot({ path: `/home/user/qa/${name}.png` });
  } else {
    await p.screenshot({ path: `/home/user/qa/${name}.png` });
  }
  await ctx.close();
}

// Mobile
await check('01-login-mobile', '/login', 390, 844, ['.auth-card']);
await check('02-dashboard-mobile', '/?demo=1', 390, 844, ['.bottom-nav', '.calorie-ring', 'app-calorie-ring']);
await check('03-diary-mobile', '/diary', 390, 844, ['.meal-card']);
await check('04-health-mobile', '/health', 390, 844, ['.glass-row']);
await check('05-history-mobile', '/history', 390, 844, ['.chart']);
await check('06-profile-mobile', '/profile', 390, 844, ['.avatar']);

// Desktop
await check('07-login-desktop', '/login', 1440, 900, ['.auth-card']);
await check('08-dashboard-desktop', '/?demo=1', 1440, 900, ['.sidebar', 'app-calorie-ring']);
await check('09-diary-desktop', '/diary', 1440, 900, ['.meal-card', '.sidebar']);
await check('10-health-desktop', '/health', 1440, 900, ['.glass-row']);
await check('11-history-desktop', '/history', 1440, 900, ['.chart']);
await check('12-profile-desktop', '/profile', 1440, 900, ['.avatar']);

console.log('\n=== RESULTS ===');
console.log(results.join('\n'));
await b.close();
