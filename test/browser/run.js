// node run.js <scenario> — drives the page in headless Chrome, saves screenshots, prints console errors
const puppeteer = require('puppeteer-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const mobile = process.env.DESKTOP ? false : true;
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--force-color-profile=srgb'] });
  const page = await browser.newPage();
  await page.setViewport(mobile ? { width: 390, height: 760, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1280, height: 800, deviceScaleFactor: 1 });
  if (process.env.DARK) await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  const errs = []; page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); }); page.on('pageerror', e => errs.push('pageerror: ' + e.message)); page.on('requestfailed', r => errs.push('requestfailed: ' + r.url()));
  const reqs = []; page.on('request', r => reqs.push(r.url()));
  const t0 = Date.now(); await page.goto('' + (process.env.BASE_URL || 'http://127.0.0.1:8765') + '/index.html' + (process.env.HASH || ''), { waitUntil: 'load' });
  await page.waitForFunction(() => document.getElementById('load').hidden || /못했|없습니다/.test(document.getElementById('load').textContent), { timeout: 30000 });
  console.log('boot ms', Date.now() - t0, '| load text:', await page.$eval('#load', e => e.hidden ? '(hidden)' : e.textContent));
  const shot = async n => { require('fs').mkdirSync(require('path').join(__dirname, 'shots'), { recursive: true }); await page.screenshot({ path: require('path').join(__dirname, 'shots', n + '.png') }); };
  const say = async (t, wait) => { await page.type('#msg', t); await page.keyboard.press('Enter'); await sleep(wait || 5000); };
  const sc = process.argv[2] || 'boot';
  if (sc === 'boot') { await sleep(2500); await shot('boot'); }
  if (sc === 'chat') { await say('안녕', 4500); await say('사과는 무슨 색이야?', 6000); await shot('chat1'); await say('두리안은 과일이야', 6000); await say('두리안은 뭐야?', 6000); await page.evaluate(() => document.activeElement.blur()); await sleep(300); await shot('chat2'); console.log(await page.$eval('#log', e => e.innerText)); }
  if (sc === 'tabs') { for (const t of ['stimulate', 'signals', 'memory', 'evidence']) { await page.click('#t-' + t); await sleep(t === 'signals' ? 9000 : 1200); await shot('tab-' + t); if (t === 'signals') { await page.evaluate(() => document.getElementById('p-signals').scrollTo(0, 560)); await sleep(1500); await shot('tab-signals2'); await page.evaluate(() => document.getElementById('p-signals').scrollTo(0, 1200)); await sleep(1500); await shot('tab-signals3'); } } }
  if (sc === 'stim') {
    await page.touchscreen.tap(150, 170); await sleep(600); console.log('picked:', await page.$eval('#sel-name', e => e.textContent)); await shot('pick');
    await page.click('#sel-pulse'); await sleep(1200); await shot('pulse'); await sleep(6000); await shot('pulse2'); console.log(await page.$eval('#log', e => e.innerText));
    await page.click('#b-glass'); await page.click('#b-inf'); await sleep(1500); await shot('glass-inflated');
  }
  if (sc === 'sleep') {
    await page.click('#t-stimulate'); await sleep(300); await page.evaluate(() => document.getElementById('a-eyes').click()); await page.click('#t-signals'); await sleep(11000); await shot('eyes-closed');
    await page.evaluate(() => document.getElementById('p-signals').scrollTo(0, 330)); await sleep(1200); await shot('eyes-closed-psd');
    await page.evaluate(() => { document.getElementById('a-sleep').click(); document.getElementById('b-speed').click(); }); await sleep(45000);
    await page.evaluate(() => document.getElementById('p-signals').scrollTo(0, 0)); await sleep(1500); await shot('asleep');
    await page.evaluate(() => document.getElementById('p-signals').scrollTo(0, 560)); await sleep(1500); await shot('asleep-hyp');
    console.log('state:', await page.$eval('#st-state', e => e.textContent), '|', await page.$eval('#st-sub', e => e.textContent));
    await page.evaluate(() => document.getElementById('a-sleep').click()); await sleep(9000); await page.click('#t-talk'); await sleep(500); await shot('woke'); console.log(await page.$eval('#log', e => e.innerText)); console.log('STREAM', await page.$eval('#stream', e => e.innerText.slice(0, 400)));
  }
  if (sc === 'memory') { await say('두리안은 과일이야', 6000); await say('내 이름은 민수야', 6500); await say('두리안은 뭐야?', 6000); await page.evaluate(() => document.activeElement.blur()); await page.click('#t-memory'); await sleep(1500); await shot('memory'); console.log(await page.$eval('#log', e => e.innerText)); console.log(await page.$eval('#asm-cap', e => e.innerText)); }
  if (sc === 'wide') { await say('사과는 무슨 색이야?', 5000); await page.click('#t-signals'); await sleep(9000); await shot('wide'); }
  if (sc === 'final') { await say('안녕', 4500); await say('고래는 어디에 살아?', 6000); await say('너 정말 똑똑하다', 6000); await page.evaluate(() => document.activeElement.blur()); await sleep(600); await shot('final-chat'); await page.click('#t-evidence'); await sleep(800); await shot('final-evidence'); await page.evaluate(() => document.getElementById('p-evidence').scrollTo(0, 99999)); await sleep(500); await shot('final-evidence2'); }
  if (sc === 'learn') {      // a new verb, a new noun, saving, export as text, forgetting, import
    await say('토끼는 깡충거려', 7000); await say('뛰는 거야', 6500); await say('두리안은 과일이야', 6000); await say('기린은 뭐가 길어?', 6000); await say('펭귄은 날 수 있어?', 6000);
    await page.evaluate(() => document.activeElement.blur()); await sleep(500); await shot('learn-chat');
    await page.click('#t-memory'); await sleep(1500);
    console.log('WORDS', await page.$eval('#word-stats', e => e.innerText.replace(/\n/g, ' ')), '|', await page.$eval('#words', e => e.innerText.replace(/\n/g, ' ')));
    console.log('SAVE', await page.$eval('#save-state', e => e.textContent));
    await page.evaluate(() => document.getElementById('words').scrollIntoView()); await sleep(400); await shot('learn-words');
    await page.evaluate(() => { document.getElementById('carry').open = true; document.getElementById('a-show').click(); }); await sleep(300);
    const txt = await page.$eval('#carry-text', e => e.value); console.log('EXPORT bytes', txt.length, txt.slice(0, 160));
    await page.evaluate(() => document.getElementById('carry').scrollIntoView()); await sleep(400); await shot('learn-save');
    await page.evaluate(() => { const b = document.getElementById('a-forget'); b.click(); b.click(); }); await sleep(2500);
    console.log('AFTER FORGET', await page.$eval('#word-stats', e => e.innerText.replace(/\n/g, ' ')), '| stored:', await page.evaluate(() => localStorage.getItem('brainsim.v1')));
    await page.evaluate(t => { document.getElementById('carry-text').value = t; document.getElementById('a-paste').click(); }, txt); await sleep(2500);
    console.log('AFTER IMPORT', await page.$eval('#word-stats', e => e.innerText.replace(/\n/g, ' ')), '|', await page.$eval('#words', e => e.innerText.replace(/\n/g, ' ')));
    await page.click('#t-talk'); await sleep(400); await say('토끼는 뭐 해?', 6500); await say('토끼가 깡충거렸어?', 6500); await say('두리안은 뭐야?', 6000);
    await page.evaluate(() => document.activeElement.blur()); await sleep(500); await shot('learn-after-import'); console.log(await page.$eval('#log', e => e.innerText));
    await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => document.getElementById('load').hidden, { timeout: 30000 }); await sleep(1500);
    await say('깡충거리다는 무슨 뜻이야?', 6500); console.log('AFTER RELOAD', await page.$eval('#log', e => e.innerText));
    await page.evaluate(() => { document.getElementById('carry-text').value = '{"v":1,"facts":[["<img src=x onerror=alert(1)>","이다","과일"]],"words":[["<b>x</b>",{},null]]}'; document.getElementById('a-paste').click(); }); await sleep(2000);
    console.log('HOSTILE IMPORT', await page.$eval('#word-stats', e => e.innerText.replace(/\n/g, ' ')), '| last note:', await page.$eval('#log', e => e.lastElementChild.textContent));
    await page.evaluate(() => { document.getElementById('carry-text').value = 'not json at all'; document.getElementById('a-paste').click(); }); await sleep(800);
    console.log('BAD IMPORT', await page.$eval('#log', e => e.lastElementChild.textContent));
  }
  console.log('requests:', reqs.map(u => u.replace('' + (process.env.BASE_URL || 'http://127.0.0.1:8765') + '/', '')).join(', '));
  console.log('errors:', errs.length ? errs.join('\n') : 'none');
  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
