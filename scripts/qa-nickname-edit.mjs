import { chromium } from 'playwright-core';
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
await p.goto('http://localhost:4201/?demo=1', { waitUntil: 'networkidle' });
await p.waitForSelector('.bottom-nav');
await p.locator('.bottom-nav a[href="/profile"]').click();
await p.waitForSelector('.avatar');
await p.locator('button:has-text("Edit profile")').click();
await p.waitForTimeout(800);
const nickCount = await p.locator('input[placeholder*="Sai, Rocky"]').count();
console.log('nickname input in edit mode:', nickCount);
if (nickCount) {
  await p.locator('input[placeholder*="Sai, Rocky"]').fill('Sai');
  await p.locator('button:has-text("Save changes")').click();
  await p.waitForTimeout(1200);
  await p.locator('.bottom-nav a[href="/dashboard"]').click();
  await p.waitForTimeout(1000);
  const greet = await p.locator('.topbar-greet').textContent();
  console.log('greeting after nickname edit:', greet.trim(), '| emoji present:', greet.includes('👋'));
}
await b.close();
