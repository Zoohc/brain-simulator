// util.js — seeded RNG, FFT, small helpers
(function (NS) {
  'use strict';
  NS.makeRng = function (seed) {           // mulberry32
    let a = seed >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  };
  // in-place radix-2 FFT (re, im Float64Array of length n = 2^k)
  NS.fft = function (re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let k = 0; k < len / 2; k++) {
          const a = i + k, b = a + len / 2;
          const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
          re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
          const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
        }
      }
    }
  };
  // Welch PSD of a real signal x sampled at fs; returns {f, p}
  NS.welch = function (x, fs, nfft) {
    const n = nfft, hop = n >> 1, win = new Float64Array(n); let wss = 0;
    for (let i = 0; i < n; i++) { win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1)); wss += win[i] * win[i]; }
    const p = new Float64Array(n / 2 + 1); let segs = 0;
    const re = new Float64Array(n), im = new Float64Array(n);
    for (let s = 0; s + n <= x.length; s += hop) {
      let m = 0; for (let i = 0; i < n; i++) m += x[s + i]; m /= n;
      for (let i = 0; i < n; i++) { re[i] = (x[s + i] - m) * win[i]; im[i] = 0; }
      NS.fft(re, im);
      for (let k = 0; k <= n / 2; k++) p[k] += (re[k] * re[k] + im[k] * im[k]) / (fs * wss) * (k > 0 && k < n / 2 ? 2 : 1);
      segs++;
    }
    const f = new Float64Array(n / 2 + 1);
    for (let k = 0; k <= n / 2; k++) { p[k] /= Math.max(1, segs); f[k] = k * fs / n; }
    return { f, p };
  };
  NS.clamp = (x, a, b) => x < a ? a : x > b ? b : x;
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
