// ============================================================================
// charts.js — instrument displays drawn on 2D canvases: the EEG strip on the film,
// the 8-channel montage, spectrum, hypnogram, spike raster and assembly grid.
// Colours come from the page's CSS tokens so light and dark themes both work.
// ============================================================================
(function (NS) {
  'use strict';
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  let T = null; const tokens = () => T || (T = { ink: css('--ink'), ink2: css('--ink2'), line: css('--line'), panel: css('--panel'), s1: css('--s1'), s2: css('--s2'), stain: css('--stain'), trace: css('--trace'), film2: css('--film-ink2') });
  if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { T = null; });
  // size a canvas to its CSS box and return a context in CSS pixels
  function fit(cv) {
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (w < 2 || h < 2) return null;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); return { g, w, h };
  }
  const FONT = '11px -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

  // ring buffer of EEG samples: rec.d[channel][i], rec.head = next write index
  function trace(g, rec, ch, x0, x1, yMid, uvPerPx, seconds) {
    const n = rec.n, N = Math.min(rec.count, Math.round(seconds * rec.fs)), d = rec.d[ch], step = Math.max(1, Math.floor(N / ((x1 - x0) * 1.5)));
    g.beginPath();
    for (let k = 0; k < N; k += step) { const i = (rec.head - N + k + n * 4) % n, x = x1 - (N - k) / (seconds * rec.fs) * (x1 - x0), y = yMid - d[i] / uvPerPx; if (k === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
  }

  // film strip: three channels, pale trace on dark film, fixed gain so sleep waves really look bigger
  function strip(cv, rec, chans) {
    const f = fit(cv); if (!f) return; const { g, w, h } = f, t = tokens(), lanes = chans.length, lh = (h - 8) / lanes;
    const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, 'rgba(8,19,28,0)'); grad.addColorStop(0.35, 'rgba(8,19,28,0.82)'); g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.font = FONT; g.textBaseline = 'middle'; g.lineWidth = 1.2; g.lineJoin = 'round';
    for (let k = 0; k < lanes; k++) { const y = 6 + lh * (k + 0.5); g.fillStyle = t.film2; g.fillText(rec.names[chans[k]], 8, y); g.strokeStyle = t.trace; g.globalAlpha = 0.9; trace(g, rec, chans[k], 34, w - 58, y, 100 / lh, 6); g.globalAlpha = 1; }
    // scale bar: 100 µV
    g.strokeStyle = t.film2; g.lineWidth = 1; g.beginPath(); g.moveTo(w - 50, 6 + lh * 0.5 - lh / 2 + 2); g.lineTo(w - 50, 6 + lh * 0.5 + lh / 2 - 2); g.stroke(); g.fillStyle = t.film2; g.fillText('100µV', w - 45, 6 + lh * 0.5);
  }

  // 8-channel montage on chart paper; returns lane geometry for hit-testing
  function montage(cv, rec, chans, selected) {
    const f = fit(cv); if (!f) return null; const { g, w, h } = f, t = tokens(), lanes = chans.length, top = 6, bot = 18, lh = (h - top - bot) / lanes, x0 = 34, x1 = w - 8, secs = 8;
    g.font = FONT; g.textBaseline = 'middle'; g.strokeStyle = t.line; g.lineWidth = 1;
    for (let s = 0; s <= secs; s++) { const x = Math.round(x1 - s / secs * (x1 - x0)) + 0.5; g.beginPath(); g.moveTo(x, top); g.lineTo(x, h - bot); g.stroke(); }
    g.fillStyle = t.ink2; g.textAlign = 'center'; g.fillText('지금', x1 - 10, h - 8); g.fillText('8초 전', x0 + 16, h - 8); g.textAlign = 'left';
    for (let k = 0; k < lanes; k++) { const y = top + lh * (k + 0.5), sel = chans[k] === selected; g.fillStyle = sel ? t.ink : t.ink2; g.font = (sel ? '600 ' : '') + FONT; g.fillText(rec.names[chans[k]], 6, y); g.strokeStyle = sel ? t.s1 : t.ink; g.lineWidth = sel ? 1.8 : 1; g.globalAlpha = sel ? 1 : 0.8; trace(g, rec, chans[k], x0, x1, y, 100 / lh, secs); g.globalAlpha = 1; }
    g.font = FONT; g.fillStyle = t.ink2; g.textAlign = 'center'; g.fillText('한 줄 간격 = 100 µV', (x0 + x1) / 2, h - 8); g.textAlign = 'left';
    return { top, lh, lanes };
  }

  const BANDS = [['델타', 1, 4], ['세타', 4, 8], ['알파', 8, 13], ['베타', 13, 30], ['감마', 30, 45]];
  // spectrum of the last 8 s of one channel
  function spectrum(rec, ch) {
    const N = Math.min(rec.count, 8 * rec.fs); if (N < 512) return null; const x = new Float64Array(N), d = rec.d[ch]; let m = 0;
    for (let k = 0; k < N; k++) { x[k] = d[(rec.head - N + k + rec.n * 4) % rec.n]; m += x[k]; } m /= N; let v = 0; for (let k = 0; k < N; k++) { x[k] -= m; v += x[k] * x[k]; }
    const { f, p } = NS.welch(x, rec.fs, 512), band = BANDS.map(() => 0), comp = []; let tot = 0, pk = 0, pf = 0;
    for (let k = 1; k < f.length; k++) { if (f[k] < 1 || f[k] > 45) continue; tot += p[k]; for (let b = 0; b < BANDS.length; b++) if (f[k] >= BANDS[b][1] && f[k] < BANDS[b][2]) band[b] += p[k]; if (f[k] >= 2 && f[k] <= 30) comp.push([f[k], p[k] * f[k]]); }
    // a rhythm counts as "there" only when its peak, smoothed over neighbouring bins, stands well clear of the 1/f background
    const sm = comp.map((c, i) => (comp[Math.max(0, i - 1)][1] + c[1] + comp[Math.min(comp.length - 1, i + 1)][1]) / 3);
    sm.forEach((v, i) => { if (v > pk) { pk = v; pf = comp[i][0]; } });
    { const h = comp.findIndex(c => Math.abs(c[0] - pf / 2) < 0.6); if (h >= 0 && sm[h] > 0.55 * pk) pf = comp[h][0]; }   // prefer the fundamental to its harmonic
    const sorted = sm.slice().sort((a, b) => a - b), clear = N >= 6 * rec.fs && sorted.length > 8 && pk > 2.3 * sorted[sorted.length >> 1];
    return { f, p, band: band.map(b => b / (tot || 1)), peak: pf, clear, rms: Math.sqrt(v / N) };
  }
  function psd(cv, sp, state) {
    const f = fit(cv); if (!f) return null; const { g, w, h } = f, t = tokens(), x0 = 34, x1 = w - 10, y0 = 20, y1 = h - 20, fmax = 45;
    g.font = FONT; g.textBaseline = 'middle';
    const X = fr => x0 + (fr - 1) / (fmax - 1) * (x1 - x0);
    g.strokeStyle = t.line; g.lineWidth = 1; g.fillStyle = t.ink2; g.textAlign = 'center';
    for (const b of BANDS) { const x = Math.round(X(b[1])) + 0.5; g.beginPath(); g.moveTo(x, y0 - 6); g.lineTo(x, y1); g.stroke(); g.fillText(b[0], (X(b[1]) + X(Math.min(b[2], fmax))) / 2, 9); }
    for (const fr of [1, 4, 8, 13, 30, 45]) g.fillText(fr + (fr === 45 ? ' Hz' : ''), X(fr) - (fr === 45 ? 10 : 0), h - 8);
    g.beginPath(); g.moveTo(x0, y1 + 0.5); g.lineTo(x1, y1 + 0.5); g.stroke();
    if (!sp) { g.fillText('뇌파가 8초쯤 쌓이면 그려집니다', (x0 + x1) / 2, (y0 + y1) / 2); g.textAlign = 'left'; return null; }
    let lo = 1e9, hi = -1e9; const db = new Float32Array(sp.f.length);
    for (let k = 1; k < sp.f.length; k++) { db[k] = 10 * Math.log10(sp.p[k] + 1e-12); if (sp.f[k] >= 1 && sp.f[k] <= fmax) { if (db[k] < lo) lo = db[k]; if (db[k] > hi) hi = db[k]; } }
    // smooth the autoscale so the picture does not jump
    state.lo = state.lo == null ? lo : state.lo + 0.2 * (lo - state.lo); state.hi = state.hi == null ? hi : state.hi + 0.2 * (hi - state.hi);
    const Y = v => y1 - (v - state.lo) / Math.max(6, state.hi - state.lo) * (y1 - y0);
    g.save(); g.beginPath(); g.rect(x0, 0, x1 - x0, h); g.clip(); g.strokeStyle = t.s1; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); let first = true;
    for (let k = 1; k < sp.f.length; k++) { if (sp.f[k] < 1 || sp.f[k] > fmax) continue; const x = X(sp.f[k]), y = Y(db[k]); if (first) { g.moveTo(x, y); first = false; } else g.lineTo(x, y); } g.stroke(); g.restore();
    // direct label on the dominant rhythm
    let kp = 1; for (let k = 1; k < sp.f.length; k++) if (Math.abs(sp.f[k] - sp.peak) < Math.abs(sp.f[kp] - sp.peak)) kp = k;
    const px = X(sp.f[kp]), py = Y(db[kp]); if (sp.clear) { g.fillStyle = t.panel; g.beginPath(); g.arc(px, py, 6, 0, 7); g.fill(); g.fillStyle = t.s1; g.beginPath(); g.arc(px, py, 4, 0, 7); g.fill();
    g.fillStyle = t.ink; g.textAlign = px > (x0 + x1) / 2 ? 'right' : 'left'; g.fillText(sp.peak.toFixed(1) + ' Hz', px + (px > (x0 + x1) / 2 ? -10 : 10), Math.max(y0 + 6, py - 8)); }
    g.save(); g.translate(10, (y0 + y1) / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.fillStyle = t.ink2; g.fillText('세기 (dB)', 0, 0); g.restore();
    // crosshair
    if (state.hover != null) { const fr = Math.max(1, Math.min(fmax, 1 + (state.hover - x0) / (x1 - x0) * (fmax - 1))); let k = 1; for (let j = 1; j < sp.f.length; j++) if (Math.abs(sp.f[j] - fr) < Math.abs(sp.f[k] - fr)) k = j; const x = Math.round(X(sp.f[k])) + 0.5; g.strokeStyle = t.ink2; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y0 - 6); g.lineTo(x, y1); g.stroke(); g.fillStyle = t.panel; g.beginPath(); g.arc(x, Y(db[k]), 5, 0, 7); g.fill(); g.fillStyle = t.ink; g.beginPath(); g.arc(x, Y(db[k]), 3, 0, 7); g.fill(); state.tip = sp.f[k].toFixed(1) + ' Hz, ' + db[k].toFixed(1) + ' dB'; }
    else state.tip = null;
    g.textAlign = 'left'; return { x0, x1 };
  }

  // hypnogram: stage against simulated time
  const STAGES = [['깸', 'W'], ['렘', 'REM'], ['N1', 'N1'], ['N2', 'N2'], ['N3', 'N3']];
  function hypnogram(cv, hist) {
    const f = fit(cv); if (!f) return; const { g, w, h } = f, t = tokens(), x0 = 34, x1 = w - 10, y0 = 10, y1 = h - 22, n = hist.stage.length;
    g.font = FONT; g.textBaseline = 'middle'; g.fillStyle = t.ink2; g.strokeStyle = t.line; g.lineWidth = 1;
    const Y = s => { let i = STAGES.findIndex(x => x[1] === s); if (i < 0) i = 0; return y0 + i / (STAGES.length - 1) * (y1 - y0); };
    for (const s of STAGES) { const y = Math.round(Y(s[1])) + 0.5; g.fillText(s[0], 6, y); g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); }
    if (n < 2) { g.textAlign = 'left'; return; }
    const tA = hist.t[0], tB = hist.t[n - 1], span = Math.max(120, tB - tA), X = tt => x1 - (tB - tt) / span * (x1 - x0);
    g.strokeStyle = t.s1; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath(); let py = Y(hist.stage[0]); g.moveTo(X(hist.t[0]), py);
    for (let i = 1; i < n; i++) { const x = X(hist.t[i]), y = Y(hist.stage[i]); if (y !== py) { g.lineTo(x, py); g.lineTo(x, y); py = y; } } g.lineTo(X(tB), py); g.stroke();
    g.fillStyle = t.ink2; g.textAlign = 'right'; g.fillText('지금', x1, h - 9); g.textAlign = 'left'; g.fillText(Math.round(span / 60) + '분 전', x0, h - 9);
  }

  // spike raster of the microcircuit: last 1.2 s
  function raster(cv, mic) {
    const f = fit(cv); if (!f) return; const { g, w, h } = f, t = tokens(), x0 = 8, x1 = w - 8, y0 = 6, y1 = h - 20, win = 1.2, now = mic.t, N = mic.N, cap = 6000, n = Math.min(mic.rn, cap);
    g.font = FONT; g.textBaseline = 'middle'; g.strokeStyle = t.line; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y1 + 0.5); g.lineTo(x1, y1 + 0.5); g.stroke();
    const yE = y0 + (y1 - y0) * (mic.NE / N); g.beginPath(); g.moveTo(x0, Math.round(yE) + 0.5); g.lineTo(x1, Math.round(yE) + 0.5); g.stroke();
    for (let pass = 0; pass < 2; pass++) { g.fillStyle = pass ? t.s1 : t.s2;
      for (let k = 0; k < n; k++) { const j = ((mic.rn - 1 - k) % cap + cap) % cap * 2, ts = mic.raster[j], i = mic.raster[j + 1]; if (now - ts > win) break; if ((i >= mic.NE) !== !!pass) continue; g.fillRect(x1 - (now - ts) / win * (x1 - x0) - 1, y0 + i / N * (y1 - y0) - 0.8, 2, 1.8); } }
    g.fillStyle = t.ink2; g.textAlign = 'right'; g.fillText('지금', x1, h - 9); g.textAlign = 'left'; g.fillText('1.2초 전', x0, h - 9);
  }

  // which of the 512 units per role area are active (subject / relation / object)
  function assembly(cv, act) {
    const f = fit(cv); if (!f) return; const { g, w, h } = f, t = tokens(), cols = 64, rows = 8, areas = [['무엇이', act.S], ['어떠하다', act.R], ['무엇', act.O]], gap = 10, lab = 52, bw = (w - lab - 10) / cols, bh = (h - 12 - gap * 2) / (rows * 3);
    g.font = FONT; g.textBaseline = 'middle';
    areas.forEach((a, ai) => { const yA = 6 + ai * (rows * bh + gap); g.fillStyle = t.ink2; g.fillText(a[0], 6, yA + rows * bh / 2);
      g.fillStyle = t.line; for (let u = 0; u < 512; u++) g.fillRect(lab + (u % cols) * bw, yA + Math.floor(u / cols) * bh, Math.max(1, bw - 1), Math.max(1, bh - 1));
      g.fillStyle = t.stain; for (const u of a[1] || []) g.fillRect(lab + (u % cols) * bw - 0.5, yA + Math.floor(u / cols) * bh - 0.5, bw, bh); });
  }
  NS.Charts = { strip, montage, spectrum, psd, hypnogram, raster, assembly, BANDS, STAGES, retheme: () => { T = null; } };
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
