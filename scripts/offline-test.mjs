// Opens www/index.html the way the app does (a local file, no network) and checks the parts that depend on the
// bundled files: the icon font, reading an amount from a slip picture, and data surviving a restart.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch({ args: ['--allow-file-access-from-files'] });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
const problems = [];
page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') console.log('console error:', m.text().slice(0, 300)); });
await page.route('**/*', (route) => {
  if (route.request().url().startsWith('file:')) return route.continue();
  problems.push(`asked the network for ${route.request().url().slice(0, 120)}`);
  return route.abort();
});
await page.goto(`file://${path.join(root, 'www/index.html')}`);
await page.click('[data-act="welcome-go"][data-keep="0"]');
const iconFont = await page.evaluate(async () => { await document.fonts.load('16px Ionicons'); return document.fonts.check('16px Ionicons'); });
const png = await page.evaluate(() => {
  const c = document.createElement('canvas'); c.width = 720; c.height = 1100;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 720, 1100); g.fillStyle = '#111';
  g.font = 'bold 44px sans-serif'; g.fillText('Transfer completed', 60, 140);
  g.font = '36px sans-serif'; g.fillText('05 Dec 2026 10:15', 60, 220); g.fillText('Amount', 60, 420);
  g.font = 'bold 64px sans-serif'; g.fillText('1,234.00', 60, 510);
  g.font = '36px sans-serif'; g.fillText('Fee 0.00', 60, 620);
  return c.toDataURL('image/png').split(',')[1];
});
await page.click('.tabs [data-tab="add"]');
await page.setInputFiles('#add-body input[type=file][multiple]', { name: 'slip.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
await page.waitForFunction(() => { const box = document.querySelector('#add-slip-sum'); return box && /notice (success|warn)/.test(box.innerHTML) && !document.querySelector('[data-act="stop-read"]'); }, null, { timeout: 150000 });
const amount = await page.inputValue('#add-amount');
const said = (await page.textContent('#add-slip-sum')).trim().slice(0, 200);
await page.screenshot({ path: path.join(root, 'offline-test-add.png') });
await page.click('#add-body .cat');
await page.click('[data-act="save-add"]');
await page.evaluate(() => window.__jod.flushed());
await page.reload();
await page.waitForSelector('.tabs');
const kept = await page.evaluate(() => { const d = window.__jod.snapshot(); return { entries: d.transactions.length, slips: d.transactions[0] ? d.transactions[0].slips.length : 0, welcomed: d.welcomed }; });
await page.screenshot({ path: path.join(root, 'offline-test-home.png') });
await browser.close();
console.log(JSON.stringify({ iconFont, amount, said, kept, problems }, null, 1));
if (!iconFont) problems.push('the icon font did not load from the bundled files');
if (amount !== '1234') problems.push(`the slip amount was read as "${amount}", expected 1234`);
if (kept.entries !== 1 || kept.slips !== 1) problems.push('the saved entry or its slip did not survive a restart');
if (problems.length) { console.error(`FAILED\n- ${problems.join('\n- ')}`); process.exit(1); }
console.log('offline checks passed');
