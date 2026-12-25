// ============================================================================
// micro.js — spiking microcircuit of the selected region.
// 400 Izhikevich neurons (Izhikevich 2003): 320 excitatory (regular-spiking …
// chattering) + 80 inhibitory (fast-spiking … low-threshold), sparse random
// synapses.  It is driven by the mean-field activity of the region it stands for
// (one-way coupling, macro -> micro), so its raster shows what the population
// rate "looks like" as individual spikes.
// ============================================================================
(function (NS) {
  'use strict';
  class Micro {
    constructor(seed) {
      const N = this.N = 400, NE = this.NE = 320, K = this.K = 40, r = this.rng = NS.makeRng(seed || 777);
      this.a = new Float32Array(N); this.b = new Float32Array(N); this.c = new Float32Array(N); this.d = new Float32Array(N);
      this.v = new Float32Array(N); this.u = new Float32Array(N); this.I = new Float32Array(N);
      this.pre = new Int16Array(N * K); this.w = new Float32Array(N * K); this.fired = new Uint8Array(N);
      this.mode = 'cortex'; this.setType('cortex');
      for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const j = Math.floor(r() * N); this.pre[i * K + k] = j; this.w[i * K + k] = j < NE ? 0.55 * r() : -1.3 * r(); }
      this.spikes = []; this.t = 0; this.lfp = 0; this.rateE = 0; this.rateI = 0; this._cnt = 0; this._cntI = 0; this._win = 0;
      this.raster = new Float32Array(6000 * 2); this.rn = 0;       // ring of (time, neuron)
      this._g = null;
    }
    setType(type) {
      const N = this.N, NE = this.NE, r = this.rng; this.mode = type;
      for (let i = 0; i < N; i++) {
        const x = r();
        if (type === 'thalamus') { if (i < NE) { this.a[i] = 0.02; this.b[i] = 0.25; this.c[i] = -65; this.d[i] = 0.05; } else { this.a[i] = 0.02; this.b[i] = 0.25; this.c[i] = -65; this.d[i] = 2.05; } }
        else if (i < NE) { this.a[i] = 0.02; this.b[i] = 0.2; this.c[i] = -65 + 15 * x * x; this.d[i] = 8 - 6 * x * x; }
        else { this.a[i] = 0.02 + 0.08 * x; this.b[i] = 0.25 - 0.05 * x; this.c[i] = -65; this.d[i] = 2; }
        this.v[i] = -65 + 8 * (r() - 0.5); this.u[i] = this.b[i] * this.v[i];
      }
    }
    gauss() { if (this._g !== null) { const g = this._g; this._g = null; return g; } const r = this.rng; let u = 0; while (u === 0) u = r(); const m = Math.sqrt(-2 * Math.log(u)), p = 6.2831853 * r(); this._g = m * Math.sin(p); return m * Math.cos(p); }
    // one 1-ms step.  drive: mean extra input (≈ pA-equivalents); bg: background noise scale; adapt: extra K+ adaptation (sleep);
    // kick: synchronous volley (stimulation pulse)
    step(drive, bg, adapt, kick) {
      const N = this.N, NE = this.NE, K = this.K, v = this.v, u = this.u, I = this.I, f = this.fired;
      let lf = 0, ce = 0, ci = 0;
      for (let i = 0; i < N; i++) { let s = (i < NE ? 5 : 2) * bg * this.gauss() + drive * (i < NE ? 1 : 0.6) + kick; for (let k = 0, o = i * K; k < K; k++) if (f[this.pre[o + k]]) s += this.w[o + k]; I[i] = s; if (i < NE) lf += s; }
      for (let i = 0; i < N; i++) {
        f[i] = 0; let vi = v[i], ui = u[i];
        vi += 0.5 * (0.04 * vi * vi + 5 * vi + 140 - ui + I[i]); vi += 0.5 * (0.04 * vi * vi + 5 * vi + 140 - ui + I[i]);
        ui += this.a[i] * (this.b[i] * vi - ui);
        if (vi >= 30) { vi = this.c[i]; ui += this.d[i] * (i < NE ? 1 + adapt : 1); f[i] = 1; if (i < NE) ce++; else ci++; const p = (this.rn % 6000) * 2; this.raster[p] = this.t; this.raster[p + 1] = i; this.rn++; }
        v[i] = vi; u[i] = ui;
      }
      this.t += 0.001; this.lfp += 0.2 * (lf / NE - this.lfp);
      this._cnt += ce; this._cntI += ci; this._win++;
      if (this._win >= 100) { this.rateE = this._cnt / NE / 0.1; this.rateI = this._cntI / (N - NE) / 0.1; this._cnt = 0; this._cntI = 0; this._win = 0; }
    }
  }
  NS.Micro = Micro;
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
