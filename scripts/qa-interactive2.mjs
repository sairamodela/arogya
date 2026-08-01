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

// ---------- Search + add flow ----------
await p.locator('.bottom-nav a[href="/diary"]').click();
await p.waitForSelector('.meal-card', { timeout: 10000 });
const mealsBefore = await p.locator('.entry').count();
await p.locator('.meal-card').first().locator('button:has-text("Add")').click();
await p.waitForSelector('.modal', { timeout: 8000 });
await p.locator('.modal').waitFor({ state: 'attached' });
await p.fill('.modal input.input', 'banana');
await p.waitForTimeout(700);
await ok('search finds banana', async () => (await p.locator('.food-row').count()) > 0);
await p.locator('.food-row').first().click();
await p.waitForTimeout(300);
await ok('quantity stepper appears', async () => await p.locator('.qty-box app-quantity-stepper').isVisible());
await p.locator('.modal .btn-primary').click();
await p.waitForTimeout(1200);
await ok('search flow adds food', async () => (await p.locator('.entry').count()) === mealsBefore + 1);

// ---------- Custom food flow ----------
await p.locator('.meal-card').nth(1).locator('button:has-text("Add")').click();
await p.waitForSelector('.modal', { timeout: 8000 });
await p.waitForTimeout(400);
await p.locator('.modal .segmented button:has-text("Custom")').click();
await p.waitForTimeout(300);
await p.fill('.modal .field input.input >> nth=0', 'My Home Biryani');
await p.fill('.modal .field input.input >> nth=1', '1 plate');
await p.locator('.modal input.input[type="number"] >> nth=0').fill('520');
await p.locator('.modal input.input[type="number"] >> nth=1').fill('22');
await p.locator('.modal input.input[type="number"] >> nth=2').fill('60');
await p.locator('.modal input.input[type="number"] >> nth=3').fill('18');
await p.locator('.modal button.btn-primary').click();
await p.waitForTimeout(1500);
await ok('custom food adds + closes modal', async () =>
  (await p.locator('.modal').count()) === 0 && (await p.locator('.entry').count()) === mealsBefore + 2);
const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('arogya_data_local-demo@arogya.app') || '{}').customFoods.length);
await ok('custom food persisted', async () => stored === 1);

// ---------- Quantity edit + delete ----------
const firstEntryQty = await p.locator('.entry .qty').first().inputValue();
await p.locator('.entry').first().locator('app-quantity-stepper button:has-text("+")').click();
await p.waitForTimeout(1000);
const editedQty = await p.locator('.entry .qty').first().inputValue();
await ok('quantity edit works', async () => editedQty !== firstEntryQty);

// ---------- Water on dashboard ----------
await p.locator('.bottom-nav a[href="/dashboard"]').click();
await p.waitForSelector('app-calorie-ring', { timeout: 10000 });
const waterBefore = await p.locator('.water-stat .num').first().textContent();
await p.locator('button:has-text("+ 250 ml")').first().click();
await p.waitForTimeout(900);
const waterAfter = await p.locator('.water-stat .num').first().textContent();
await ok('water +250 ml updates UI', async () => waterBefore !== waterAfter);

// ---------- Walking calculator + steps ----------
await p.locator('.bottom-nav a[href="/health"]').click();
await p.waitForSelector('.glass-row', { timeout: 10000 });
await p.locator('input[placeholder*="steps did you walk"]').fill('10000');
await p.waitForTimeout(500);
await ok('walking calculator shows stats', async () => await p.locator('.walk-stats').isVisible());
const kcal = await p.locator('.walk-stats .ws').nth(2).textContent();
await p.locator('.input-group button:has-text("Log")').first().click();
await p.waitForTimeout(1200);
await ok('steps logged with calories', async () => (await p.locator('.entry').count()) >= 1);

// ---------- Weight log ----------
await p.locator('.card:has-text("Weight & BMI") input[type="number"]').first().fill('71.5');
await p.locator('.card:has-text("Weight & BMI") button:has-text("Log")').click();
await p.waitForTimeout(1200);
await ok('weight logged & shown', async () => (await p.locator('.card:has-text("Weight & BMI") .entry-name').first().textContent()).includes('71.5'));

// ---------- Theme toggle ----------
const bgBefore = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
await p.locator('.topbar .icon-btn').first().click();
await p.waitForTimeout(500);
const themeNow = await p.evaluate(() => document.documentElement.getAttribute('data-theme'));
await ok('dark mode toggle works', async () => themeNow === 'dark');

// ---------- Logout & login ----------
await p.locator('.bottom-nav a[href="/profile"]').click();
await p.waitForSelector('.avatar', { timeout: 10000 });
await p.locator('button:has-text("Sign out")').filter({ visible: true }).first().click();
await p.waitForTimeout(1200);
await ok('logout returns to login', async () => (await p.url()).includes('/login'));
await p.fill('input[type="email"]', 'demo@arogya.app');
await p.fill('input[type="password"]', 'demo1234');
await p.locator('button:has-text("Sign in")').click();
await p.waitForTimeout(2000);
await ok('re-login works', async () => (await p.url()).includes('/dashboard'));

console.log('console errors:', errs.length ? errs.slice(0, 5).join(' || ') : 'NONE');
await b.close();
