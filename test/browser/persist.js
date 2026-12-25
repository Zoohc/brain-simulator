const puppeteer = require('puppeteer-core'); const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage(); await page.setViewport({ width: 390, height: 760, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errs = []; page.on('pageerror', e => errs.push('pageerror: ' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const open = async (h) => { await page.goto('' + (process.env.BASE_URL || 'http://127.0.0.1:8765') + '/index.html' + (h || '')); await page.waitForFunction(() => document.getElementById('load').hidden, { timeout: 30000 }); await sleep(800); };
  const say = async (t, w) => { await page.type('#msg', t); await page.keyboard.press('Enter'); await sleep(w || 6000); };
  const logText = () => page.$eval('#log', e => Array.from(e.children).map(c => (c.className.includes('you') ? 'U: ' : c.className.includes('brain') ? 'B: ' : 'N: ') + c.firstChild.textContent).join(' / '));
  await open(); await say('두리안은 과일이야'); await say('내 이름은 민수야', 6500);
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide'))); console.log('saved:', await page.evaluate(() => (localStorage.getItem('brainsim.v1') || '').slice(0, 160)));
  await page.goto('about:blank'); await open('#memory'); console.log('log after reload:', await logText()); console.log('tab after reload with #memory:', await page.$eval('#tabs [aria-selected=true]', e => e.textContent), '| facts:', await page.$eval('#facts', e => e.innerText.replace(/\n/g, ' ')));
  await page.click('#t-talk'); await say('두리안은 뭐야?'); await say('내 이름이 뭐야?'); console.log(await logText());
  // lesion wiring: hippocampus lesion through the list, then teach and wait
  await page.click('#t-stimulate'); await page.select('#regsel', String(71)); await sleep(300); console.log('selected:', await page.$eval('#sel-name', e => e.textContent), '| glass on:', await page.$eval('#b-glass', e => e.getAttribute('aria-pressed')));
  console.log('dbg', await page.evaluate(() => { const b = document.getElementById('a-lesion').getBoundingClientRect(), p = document.getElementById('p-stimulate'); return JSON.stringify({ x: b.x, y: b.y, w: b.width, h: b.height, hidden: p.hidden, tab: NS.app.S.tab, bodyH: document.body.style.height, cls: document.body.className }); }));
  await page.click('#a-lesion'); await page.select('#regsel', String(78)); await page.click('#a-lesion'); await sleep(300);
  console.log('les:', await page.evaluate(() => { const s = NS.app.brain().core.sys; return [s.les[3], s.les[10]].join(','); }), '|', await page.$eval('#reg-state', e => e.textContent));
  await page.click('#t-talk'); await say('망고는 과일이야', 6500); await page.evaluate(() => { const b = NS.app.brain(); b.advance(50); }); await say('망고는 뭐야?', 7000); console.log(await logText());
  // forget
  await page.click('#t-memory'); await page.evaluate(() => document.getElementById('a-forget').click()); await sleep(300); await page.evaluate(() => document.getElementById('a-forget').click()); await sleep(1500);
  console.log('after forget, saved:', await page.evaluate(() => localStorage.getItem('brainsim.v1')), '| stats:', await page.$eval('#mem-stats', e => e.innerText.replace(/\n/g, ' ')));
  await page.click('#t-talk'); await say('두리안은 뭐야?', 6500); console.log(await logText());
  console.log('errors:', errs.length ? errs.join('\n') : 'none'); await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
