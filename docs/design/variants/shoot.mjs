import { chromium } from '@playwright/test';
const out = process.argv[2];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
for (const v of ['a', 'b', 'c']) for (const [dev, vp] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1440, height: 900 }]]) for (const s of ['title', 'play']) {
  const page = await browser.newPage({ viewport: vp, deviceScaleFactor: dev === 'phone' ? 2 : 1 });
  await page.goto(`file://${process.cwd()}/${v}/index.html?screen=${s}`);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${out}/${v}-${dev}-${s}.png` });
  await page.close();
}
await browser.close();
