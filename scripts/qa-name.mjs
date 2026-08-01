import { chromium } from 'playwright-core';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 150)));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 150)); });
const ok = async (l, fn) => { try { const r = await fn(); console.log((r ? 'PASS' : 'FAIL') + ' ' + l); return r; } catch (e) { console.log('FAIL ' + l + ' → ' + e.message.split('\n')[0].slice(0, 100)); } };

// fresh user, register with full name
await p.goto('http://localhost:4201/register', { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
await p.fill('input[type="text"]', 'Sairam Odela');
await p.fill('input[type="email"]', 'sai@local.app');
await p.fill('input[type="password"]', 'sai1234');
await p.locator('button:has-text("Create account")').click();
await p.waitForTimeout(1500);
await ok('register → onboarding', async () => (await p.url()).includes('/onboarding'));

// 1. full name pre-filled from account & read-only
const nameField = p.locator('.field input[disabled]');
const nameVal = await nameField.inputValue().catch(() => '');
await ok('full name pre-filled from account', async () => nameVal === 'Sairam Odela');
await ok('full name field is read-only', async () => await p.locator('.field input[disabled]').count() === 1);
const labelText = await p.locator('.field label').first().textContent();
await ok('label says from your account', async () => labelText.includes('from your account'));

// 2. no "Name is required" error
const errBefore = await p.locator('.form-error').isVisible().catch(() => false);
await ok('no name error blocks (only age/height/weight)', async () => !errBefore);

// 3. nickname field exists
await ok('nickname field present', async () => await p.locator('input[placeholder*="Sai, Rocky"]').count() === 1);

// 4. fill stats + nickname → continue enabled
await p.fill('input[type="number"] >> nth=0', '24');
await p.fill('input[type="number"] >> nth=1', '167');
await p.fill('input[type="number"] >> nth=2', '65');
await p.fill('input[placeholder*="Sai, Rocky"]', 'Sai');
await p.waitForTimeout(400);
await ok('continue enables without retyping name', async () => await p.locator('button:has-text("Continue")').isEnabled());
await p.screenshot({ path: '/home/user/qa/onboarding-name.png' });

// 5. finish → dashboard
await p.locator('button:has-text("Continue")').click();
await p.waitForTimeout(400);
await p.locator('button:has-text("See my targets")').click();
await p.waitForTimeout(400);
await p.locator('button:has-text("Start tracking")').click();
await p.waitForTimeout(2000);
const greet = await p.locator('.topbar-greet').textContent();
await ok('greeting uses NICKNAME (Sai)', async () => greet.includes('Sai'));
await ok('greeting has NO 👋 emoji', async () => !greet.includes('👋'));
console.log('   greeting:', greet.trim());
await p.screenshot({ path: '/home/user/qa/greeting.png' });

// 6. no nickname → falls back to first name
await p.locator('.bottom-nav a[href="/profile"]').click();
await p.waitForSelector('.avatar');
await p.locator('button:has-text("Edit profile")').click();
await p.waitForTimeout(500);
await p.locator('input[placeholder*="Sai, Rocky"]').fill('');
await p.locator('button:has-text("Save changes")').click();
await p.waitForTimeout(1200);
await p.locator('.bottom-nav a[href="/dashboard"]').click();
await p.waitForTimeout(1000);
const greet2 = await p.locator('.topbar-greet').textContent();
await ok('no nickname → first name (Sairam)', async () => greet2.includes('Sairam'));
console.log('   greeting2:', greet2.trim());

console.log('console errors:', errs.length ? errs.join(' || ') : 'NONE');
await b.close();
