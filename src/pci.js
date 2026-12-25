// pci.js — perturbational complexity (Lempel–Ziv) of an evoked spatiotemporal response,
// after Casali et al. 2013 (computed here on simulated regional sources, not scalp EEG).
(function (NS) {
  'use strict';
  // LZ76 complexity of a binary Uint8Array
  function lz76(s) {
    const n = s.length; let c = 1, l = 1, i = 0, k = 1, kmax = 1;
    while (true) {
      if (s[i + k - 1] === s[l + k - 1]) { k++; if (l + k > n) { c++; break; } }
      else { if (k > kmax) kmax = k; i++; if (i === l) { c++; l += kmax; if (l + 1 > n) break; i = 0; k = 1; kmax = 1; } else k = 1; }
    }
    return c;
  }
  // trials: array of Float32Array[nReg * nT] (region-major), pre: number of pre-stimulus samples.
  // Returns {pci, frac} where frac = fraction of significant (region,time) samples.
  NS.computePCI = function (trials, nReg, nT, pre, zThr) {
    const nTr = trials.length, mean = new Float64Array(nReg * nT);
    for (const tr of trials) for (let i = 0; i < nReg * nT; i++) mean[i] += tr[i] / nTr;
    const post = nT - pre, bin = new Uint8Array(nReg * post); let ones = 0; const rowSum = new Float64Array(nReg);
    for (let r = 0; r < nReg; r++) {
      let m = 0, s = 0; for (let t = 0; t < pre; t++) m += mean[r * nT + t]; m /= pre;
      for (let t = 0; t < pre; t++) s += (mean[r * nT + t] - m) ** 2; s = Math.sqrt(s / pre) || 1e-12;
      for (let t = 0; t < post; t++) { const z = Math.abs(mean[r * nT + pre + t] - m) / s; if (z > (zThr || 4)) { bin[r * post + t] = 1; ones++; rowSum[r]++; } }
    }
    const L = nReg * post, p = ones / L;
    if (p <= 0 || p >= 1) return { pci: 0, frac: p };
    // order regions by total activity (as in Casali et al.), then read the matrix time-major
    const order = Array.from({ length: nReg }, (_, i) => i).sort((a, b) => rowSum[b] - rowSum[a]);
    const seq = new Uint8Array(L); let q = 0;
    for (let t = 0; t < post; t++) for (const r of order) seq[q++] = bin[r * post + t];
    const H = -p * Math.log2(p) - (1 - p) * Math.log2(1 - p);
    return { pci: lz76(seq) * Math.log2(L) / (L * H), frac: p };
  };
  NS.lz76 = lz76;
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
