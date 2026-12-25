const puppeteer = require('puppeteer-core'); const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage(); await page.setViewport({ width: 390, height: 760, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto('' + (process.env.BASE_URL || 'http://127.0.0.1:8765') + '/index.html'); await page.waitForFunction(() => document.getElementById('load').hidden, { timeout: 30000 });
  const sub = () => page.$eval('#st-sub', e => e.textContent), st = () => page.$eval('#st-state', e => e.textContent);
  for (let i = 0; i < 4; i++) { await sleep(5000); console.log('open  :', await st(), '|', await sub()); }
  await page.evaluate(() => document.getElementById('a-eyes').click()); for (let i = 0; i < 3; i++) { await sleep(6000); console.log('closed:', await st(), '|', await sub()); }
  await page.evaluate(() => { document.getElementById('a-sleep').click(); document.getElementById('b-speed').click(); }); for (let i = 0; i < 5; i++) { await sleep(8000); console.log('sleep :', await st(), '|', await sub()); }
  await page.evaluate(() => { document.getElementById('a-sleep').click(); document.getElementById('d-anes').value = 0.9; document.getElementById('d-anes').dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(12000); console.log('anes  :', await st(), '|', await sub());
  console.log('errors:', errs.join(';') || 'none'); await browser.close();
})();
