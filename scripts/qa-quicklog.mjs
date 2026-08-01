import { chromium } from 'playwright-core';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 150)));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 150)); });
const ok = async (l, fn) => { try { const r = await fn(); console.log((r ? 'PASS' : 'FAIL') + ' ' + l); return r; } catch (e) { console.log('FAIL ' + l + ' → ' + e.message.split('\n')[0].slice(0, 110)); } };

await p.goto('http://localhost:4201/?demo=1', { waitUntil: 'networkidle' });
await p.waitForSelector('.bottom-nav');
await p.locator('.bottom-nav a[href="/diary"]').click();
await p.waitForSelector('.meal-card');

// open add modal → quick tab
await p.locator('.meal-card').first().locator('button:has-text("Add")').click();
await p.waitForSelector('.modal');
await p.locator('.modal .segmented button:has-text("Quick log")').click();
await p.waitForTimeout(300);

// type the user's sentence
await p.fill('.modal textarea', 'I had breakfast 4 idly');
await p.locator('.modal button:has-text("Parse")').click();
await p.waitForTimeout(600);
const rows = await p.locator('.modal .quick-list .entry').count();
const detect = await p.locator('.modal').innerText();
await ok('parses "I had breakfast 4 idly" → 1 item', async () => rows === 1);
await ok('meal auto-detected: breakfast', async () => detect.includes('Detected meal: Breakfast') || detect.includes('Detected meal: breakfast'));
const rowText = await p.locator('.modal .quick-list .entry').first().innerText();
await ok('shows quantity (240 g) + kcal', async () => rowText.includes('240 g') && rowText.includes('232'));
await p.screenshot({ path: '/home/user/qa/quicklog-1.png' });

// add → closes modal, entry appears
const before = await p.locator('.meal-card').first().locator('.entry').count();
await p.locator('.modal button:has-text("Add 1 item")').click();
await p.waitForTimeout(1200);
const after = await p.locator('.meal-card').first().locator('.entry').count();
await ok('adds to log', async () => after === before + 1);

// second sentence with 2 foods + grams
await p.locator('.meal-card').nth(1).locator('button:has-text("Add")').click();
await p.waitForSelector('.modal');
await p.locator('.modal .segmented button:has-text("Quick log")').click();
await p.fill('.modal textarea', 'lunch 100gr rice with 1 cup of tomato curry');
await p.locator('.modal button:has-text("Parse")').click();
await p.waitForTimeout(600);
const rows2 = await p.locator('.modal .quick-list .entry').count();
const text2 = await p.locator('.modal .quick-list').innerText();
await ok('parses 2 foods (rice + tomato curry)', async () => rows2 === 2);
await ok('grams converted (100 g rice)', async () => text2.includes('100 g') && text2.includes('137'));
await p.screenshot({ path: '/home/user/qa/quicklog-2.png' });

// ambiguous → shows assumption note
await p.locator('.modal .segmented button:has-text("Quick log")').click();
await p.fill('.modal textarea', '1 plate biryani');
await p.locator('.modal button:has-text("Parse")').click();
await p.waitForTimeout(600);
const note = await p.locator('.modal .quick-list').innerText();
await ok('ambiguous items carry "assumed" note', async () => note.includes('assumed'));

// unknown → unmatched hint
await p.fill('.modal textarea', 'i had a pizza');
await p.locator('.modal button:has-text("Parse")').click();
await p.waitForTimeout(600);
const emptyState = await p.locator('.modal').innerText();
await ok('unknown food → helpful message', async () => emptyState.includes('pizza') || emptyState.includes('recognise'));

// community checkbox visible in custom tab
await p.locator('.modal .segmented button:has-text("Custom")').click();
await p.waitForTimeout(300);
await ok('community share checkbox present', async () => await p.locator('.modal .share-check').isVisible());

console.log('console errors:', errs.length ? errs.join(' || ') : 'NONE');
await b.close();
