const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../.review/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 740 } });
    await page.goto(pathToFileURL(path.resolve('docs/first-call.html')).href);
    for (const factor of [100, 200]) {
      await page.evaluate(f => { document.documentElement.style.fontSize = f + '%'; }, factor);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('href')), 'index.html#workflow');
    const order = await page.locator('a,button:visible').allTextContents();
    assert.deepEqual(order.slice(4, 7), ['Copy preview', 'Copy probe', 'Troubleshooting']);
    console.log('Walkthrough layout and focus passed at 320px and 200% text');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
