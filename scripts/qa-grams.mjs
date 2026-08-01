import { chromium } from 'playwright-core';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 150)));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 150)); });
const ok = async (l, fn) => { try { const r = await fn(); console.log((r ? 'PASS' : 'FAIL') + ' ' + l); return r; } catch (e) { console.log('FAIL ' + l + ' → ' + e.message.split('\n')[0].slice(0, 100)); } };
const modalQty = () => p.locator('.modal app-quantity-stepper .qty').first();

await p.goto('http://localhost:4201/?demo=1', { waitUntil: 'networkidle' });
await p.waitForSelector('.bottom-nav');
await p.locator('.bottom-nav a[href="/diary"]').click();
await p.waitForSelector('.meal-card');

// --- Flow 1: 100 g of rice ---
await p.locator('.meal-card:has-text("Lunch") button:has-text("Add")').click();
await p.waitForSelector('.modal');
await p.fill('.modal input.input', 'rice');
await p.waitForTimeout(700);
await p.locator('.food-row:has-text("Cooked White Rice")').first().click();
await p.waitForTimeout(400);
await ok('grams field appears', async () => await p.locator('.modal .grams-input').isVisible());
await p.locator('.modal .grams-input').fill('100');
await p.waitForTimeout(500);
const total = await p.locator('.modal .qty-box .num').nth(1).textContent();
await ok('100 g → total 137 kcal', async () => total.trim() === '137');
const servings = await modalQty().inputValue();
await ok('stepper syncs to 0.67', async () => parseFloat(servings) > 0.66 && parseFloat(servings) < 0.68);
console.log('   total =', total.trim(), '| servings =', servings);
await p.screenshot({ path: '/home/user/qa/grams-100.png' });

const lunchBefore = parseInt(await p.locator('.meal-card:has-text("Lunch") .meal-head .num').textContent());
await p.locator('.modal button.btn-primary').click();
await p.waitForTimeout(1200);
const lunchAfter = parseInt(await p.locator('.meal-card:has-text("Lunch") .meal-head .num').textContent());
await ok('lunch total grew by 137', async () => lunchAfter === lunchBefore + 137);
const entryText = await p.locator('.meal-card:has-text("Lunch") .entry').last().textContent();
await ok('entry shows ×0.67', async () => entryText.includes('×0.67'));

// --- Flow 2: type servings directly (boiled egg in snacks) ---
await p.locator('.meal-card:has-text("Snacks") button:has-text("Add")').click();
await p.waitForSelector('.modal');
await p.fill('.modal input.input', 'boiled egg');
await p.waitForTimeout(700);
await p.locator('.food-row:has-text("Boiled Egg")').first().click();
await p.waitForTimeout(400);
const qty = modalQty();
await qty.fill('2');
await qty.press('Enter');
await p.waitForTimeout(400);
const total2 = parseInt(await p.locator('.modal .qty-box .num').nth(1).textContent());
await ok('typed 2 servings → 156 kcal (2×78)', async () => total2 === 156);
console.log('   typed total =', total2);

// --- Flow 3: +/− buttons still work ---
await qty.click();
await p.locator('.modal .stepper button:has-text("+")').first().click();
await p.waitForTimeout(400);
const total3 = parseInt(await p.locator('.modal .qty-box .num').nth(1).textContent());
await ok('+ button → 2.5 servings → 195 kcal', async () => total3 === 195);
console.log('   + tap total =', total3);

// --- Flow 4: grams ↔ stepper round trip (egg serving = 50 g → 300 g = 6 servings = 468 kcal) ---
await p.locator('.modal .grams-input').fill('300');
await p.waitForTimeout(400);
const total4 = parseInt(await p.locator('.modal .qty-box .num').nth(1).textContent());
const serv4 = parseFloat(await modalQty().inputValue());
await ok('300 g → 6 servings → 468 kcal', async () => total4 === 468 && Math.abs(serv4 - 6) < 0.01);
console.log('   grams→stepper: total =', total4, '| servings =', serv4);

console.log('console errors:', errs.length ? errs.join(' || ') : 'NONE');
await b.close();
