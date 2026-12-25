const puppeteer = require('puppeteer-core'); const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage(); await page.setViewport({ width: 390, height: 760, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto('' + (process.env.BASE_URL || 'http://127.0.0.1:8765') + '/index.html'); await page.waitForFunction(() => document.getElementById('load').hidden, { timeout: 30000 }); await sleep(2000);
  const r = await page.evaluate(async () => {
    const NS = window.NS, b = NS.app.brain(), v = NS.app.view(); const out = {};
    let t = performance.now(); for (let i = 0; i < 4000; i++) b.core.step(); out.step_us = (performance.now() - t) / 4000 * 1000;
    t = performance.now(); for (let i = 0; i < 50; i++) v.setActivity(NS.app.S.A); out.setActivity_ms = (performance.now() - t) / 50;
    t = performance.now(); for (let i = 0; i < 10; i++) { v.render(1); v.gl.finish(); } out.render_ms = (performance.now() - t) / 10;
    t = performance.now(); for (let i = 0; i < 20; i++) v.pick(150, 170); out.pick_ms = (performance.now() - t) / 20;
    t = performance.now(); for (let i = 0; i < 50; i++) NS.Charts.strip(document.getElementById('strip'), { fs: 200, n: 2400, d: b.core.e.elec.map(() => new Float32Array(2400)), names: b.core.e.elec, head: 0, count: 2400 }, [4, 7, 11]); out.strip_ms = (performance.now() - t) / 50;
    const f0 = NS.app.S.frame; await new Promise(r => setTimeout(r, 3000)); out.fps = (NS.app.S.frame - f0) / 3;
    return out;
  });
  console.log(JSON.stringify(r)); await browser.close();
})();
