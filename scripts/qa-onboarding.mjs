import { chromium } from 'playwright-core';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 150)));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 150)); });
const ok = async (l, fn) => { try { const r = await fn(); console.log((r ? 'PASS' : 'FAIL') + ' ' + l); return r; } catch (e) { console.log('FAIL ' + l + ' → ' + e.message.split('\n')[0].slice(0, 100)); } };

await p.goto('http://localhost:4201/register', { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
await p.fill('input[type="text"]', 'Test User');
await p.fill('input[type="email"]', 'test@local.app');
await p.fill('input[type="password"]', 'test1234');
await p.locator('button:has-text("Create account")').click();
await p.waitForTimeout(1500);
await ok('register → onboarding', async () => (await p.url()).includes('/onboarding'));

await ok('Continue disabled before typing', async () => await p.locator('button:has-text("Continue")').isDisabled());

await p.fill('input[placeholder="Your name"]', 'Test User');
await p.fill('input[type="number"] >> nth=0', '24');
await p.fill('input[type="number"] >> nth=1', '167');
await p.fill('input[type="number"] >> nth=2', '65');
await p.waitForTimeout(600);
await ok('Continue ENABLED after typing', async () => await p.locator('button:has-text("Continue")').isEnabled());
const errVisible = await p.locator('.form-error').isVisible().catch(() => false);
await ok('error message gone', async () => !errVisible);
await p.screenshot({ path: '/home/user/qa/onboarding-fixed.png' });

await p.locator('button:has-text("Continue")').click();
await p.waitForTimeout(500);
await ok('step 2 reached (Your goal)', async () => (await p.locator('.step h2').textContent()).includes('Your goal'));
await p.locator('button:has-text("See my targets")').click();
await p.waitForTimeout(500);
await ok('step 3 shows computed targets', async () => (await p.locator('.step h2').textContent()).includes('daily targets'));
const kcal = await p.locator('.pv-cals .pv-num').textContent();
console.log('   targets preview: ' + kcal);
await p.screenshot({ path: '/home/user/qa/onboarding-step3.png' });

await p.locator('button:has-text("Start tracking")').click();
await p.waitForTimeout(2000);
await ok('finish → dashboard', async () => (await p.url()).includes('/dashboard'));
await ok('profile saved (greeting shows name)', async () => (await p.locator('.topbar-greet').textContent()).includes('Test'));
console.log('console errors:', errs.length ? errs.join(' || ') : 'NONE');
await b.close();
