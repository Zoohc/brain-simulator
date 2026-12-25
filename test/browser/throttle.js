const puppeteer = require('puppeteer-core'); const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage(); await page.setViewport({ width: 390, height: 760, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.emulateCPUThrottling(+process.argv[2] || 4);
  const t0 = Date.now(); await page.goto('' + (process.env.BASE_URL || 'http://127.0.0.1:8765') + '/index.html'); await page.waitForFunction(() => document.getElementById('load').hidden, { timeout: 60000 });
  console.log('boot with CPU x' + (process.argv[2] || 4) + ' slowdown:', Date.now() - t0, 'ms');
  const r = await page.evaluate(() => { const NS = window.NS, b = NS.app.brain(); let t = performance.now(); for (let i = 0; i < 2000; i++) b.core.step(); const step = (performance.now() - t) / 2000 * 1000; t = performance.now(); new NS.Brain(NS._data, { seed: 5 }); const brainMs = performance.now() - t; return { step_us: step, brain_ms: brainMs }; });
  console.log(JSON.stringify(r)); await browser.close();
})();
