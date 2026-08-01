import { chromium } from 'playwright-core';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 150)));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 150)); });
const ok = async (l, fn) => { try { const r = await fn(); console.log((r ? 'PASS' : 'FAIL') + ' ' + l); return r; } catch (e) { console.log('FAIL ' + l + ' → ' + e.message.split('\n')[0].slice(0, 100)); } };

await p.goto('http://localhost:4201/?demo=1', { waitUntil: 'networkidle' });
await p.waitForSelector('.bottom-nav');
await p.locator('.bottom-nav a[href="/diary"]').click();
await p.waitForSelector('.meal-card');
await p.locator('.meal-card').first().locator('button:has-text("Add")').click();
await p.waitForSelector('.modal');

// search local Indian food → instant
await p.fill('.modal input.input', 'biryani');
await p.waitForTimeout(1200);
const biryani = await p.locator('.food-row:has-text("Biryani")').count();
await ok('local DB finds biryani', async () => biryani >= 1);

// search packaged food → OFF live results
await p.fill('.modal input.input', 'biscuit');
await p.waitForTimeout(2500);
const offBadges = await p.locator('.food-row .badge-off').count();
const rows = await p.locator('.food-row').count();
await ok('OFF live results appear (badge: barcode)', async () => offBadges >= 1);
console.log('   biscuit: ' + rows + ' results, ' + offBadges + ' from Open Food Facts');
await p.screenshot({ path: '/home/user/qa/off-search.png' });

// pick an OFF product → quantity step works
if (offBadges >= 1) {
  await p.locator('.food-row .badge-off').first().locator('..').click();
  await p.waitForTimeout(600);
  const kcal = await p.locator('.modal .qty-box .num').nth(1).textContent();
  await ok('OFF product adds with calories', async () => parseInt(kcal.trim()) > 0);
  console.log('   OFF product kcal:', kcal.trim());
}

console.log('console errors:', errs.length ? errs.join(' || ') : 'NONE');
await b.close();
