// Final beauty shots — run: node scripts/qa-screens.mjs (app served on :4201)
import { chromium } from 'playwright-core';
const b = await chromium.launch();
const shot = async (name, url, width, height) => {
  const ctx = await b.newContext({ viewport: { width, height } });
  const p = await ctx.newPage();
  await p.goto('http://localhost:4201/?demo=1', { waitUntil: 'networkidle' });
  await p.waitForSelector('.bottom-nav, .sidebar', { timeout: 15000 }).catch(() => {});
  await p.goto('http://localhost:4201' + url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1600);
  await p.screenshot({ path: `/home/user/qa/${name}.png` });
  await ctx.close();
};
await shot('final-dashboard-desktop', '/dashboard', 1440, 900);
await shot('final-dashboard-mobile', '/dashboard', 390, 844);
await shot('final-diary-desktop', '/diary', 1440, 900);
await shot('final-health-desktop', '/health', 1440, 900);
await shot('final-history-desktop', '/history', 1440, 900);
await shot('final-login-desktop', '/login', 1440, 900);
await b.close();
console.log('screens done');
