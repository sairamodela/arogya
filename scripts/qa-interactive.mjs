import { chromium } from 'playwright-core';

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push('PAGEERROR: ' + String(e).slice(0, 200)));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });

const ok = async (label, fn) => {
  try { const r = await fn(); console.log((r ? 'PASS' : 'FAIL') + ' ' + label); return r; }
  catch (e) { console.log('FAIL ' + label + ' → ' + e.message.split('\n')[0].slice(0, 120)); return false; }
};

await p.goto('http://localhost:4201/?demo=1', { waitUntil: 'networkidle' });
await p.waitForSelector('.bottom-nav', { timeout: 15000 });
await ok('demo lands on dashboard', async () => (await p.url()).includes('/dashboard'));

// go to diary via bottom nav
await p.locator('.bottom-nav a[href="/diary"]').click();
await p.waitForSelector('.meal-card', { timeout: 10000 });
const mealsBefore = await p.locator('.entry').count();
console.log('meals before:', mealsBefore);

// open add-food modal on first meal card
const addBtn = p.locator('.meal-card').first().locator('button:has-text("Add")');
await addBtn.click();
await p.waitForSelector('.modal', { timeout: 8000 });
await ok('modal opens', async () => await p.locator('.modal').isVisible());

// search banana
await p.fill('.modal input.input', 'banana');
await p.waitForTimeout(800);
const resCount = await p.locator('.food-row').count();
await ok('search returns results (banana)', async () => resCount > 0);
await p.screenshot({ path: '/home/user/qa/13-add-food-modal.png' });

// pick first, confirm add
await p.locator('.food-row').first().click();
await p.waitForTimeout(400);
await ok('qty stepper shown', async () => await p.locator('app-quantity-stepper').first().isVisible());
await p.locator('.modal button.btn-primary').click();
await p.waitForTimeout(1500);
const mealsAfter = await p.locator('.entry').count();
await ok('food added to log', async () => mealsAfter > mealsBefore);

// add custom food flow
const addBtn2 = p.locator('.meal-card').nth(1).locator('button:has-text("Add")');
await addBtn2.click();
await p.waitForSelector('.modal', { timeout: 8000 });
await p.locator('.modal .segmented button:has-text("Custom food")').click();
await p.fill('.modal input.input >> nth=0', 'My Home Biryani');
await p.fill('.modal input.input >> nth=1', '1 plate');
await p.fill('.modal input.input[type=number] >> nth=0', '520');
await p.fill('.modal input.input[type=number] >> nth=1', '22');
await p.fill('.modal input.input[type=number] >> nth=2', '60');
await p.fill('.modal input.input[type=number] >> nth=3', '18');
await p.locator('.modal button.btn-primary').click();
await p.waitForTimeout(1500);
const mealsAfterCustom = await p.locator('.entry').count();
await ok('custom food added', async () => mealsAfterCustom > mealsAfter);

// water + steps on dashboard
await p.locator('.bottom-nav a[href="/dashboard"]').click();
await p.waitForSelector('app-calorie-ring', { timeout: 10000 });
const waterBefore = await p.locator('.water-stat .num').first().textContent();
await p.locator('button:has-text("+ 250 ml")').first().click();
await p.waitForTimeout(800);
const waterAfter = await p.locator('.water-stat .num').first().textContent();
await ok('water +250ml updates', async () => waterBefore !== waterAfter);

// health page: log steps via calculator
await p.locator('.bottom-nav a[href="/health"]').click();
await p.waitForSelector('.glass-row', { timeout: 10000 });
await p.fill('.input[type=number]', '10000');
await p.waitForTimeout(500);
const walkStats = await p.locator('.walk-stats').isVisible();
await ok('walking calculator shows stats', async () => walkStats);
await p.locator('button:has-text("Log")').first().click();
await p.waitForTimeout(1200);
await ok('steps logged', async () => (await p.locator('.entry').count()) >= 1);
await p.screenshot({ path: '/home/user/qa/14-health-steps.png' });

console.log('console errors:', errs.length ? errs.slice(0, 4).join(' || ') : 'none');
await b.close();
