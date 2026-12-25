// ============================================================================
// memory.js — associative memory made of neurons and synapses.
//   • three cortical role areas (WHO / RELATION / WHAT), each concept = a sparse
//     assembly of K of NA neurons (Papadimitriou et al. 2020; Mitropolsky et al. 2021)
//   • a hippocampal index layer (fast, one-shot Hebbian, decaying) and a cortical
//     hub layer (slow, consolidated by replay): hippocampal indexing theory
//     (Teyler & DiScenna 1986) + complementary learning systems (McClelland,
//     McNaughton & O'Reilly 1995)
//   • retrieval = thresholded k-winners-take-all pattern completion through the
//     learned synapses (Willshaw et al. 1969; Marr 1971), with noise.
// The `facts` map is bookkeeping (what was stored and when, for the UI and for
// scheduling replay); answers are read out of the synaptic matrices.
// ============================================================================
(function (NS) {
  'use strict';
  function hashStr(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function pick(seed, n, k) {                                  // k distinct ints in [0,n)
    const r = NS.makeRng(seed), out = new Int32Array(k), seen = new Set(); let c = 0;
    while (c < k) { const v = Math.floor(r() * n); if (!seen.has(v)) { seen.add(v); out[c++] = v; } }
    return out;
  }
  const AREAS = ['S', 'R', 'O'];
  class Memory {
    constructor(opt) {
      opt = opt || {};
      this.NA = opt.NA || 512; this.K = opt.K || 14; this.NH = opt.NH || 4096; this.KH = opt.KH || 16;
      this.NU = 3 * this.NA;
      this.WH = new Uint8Array(this.NU * this.NH);              // cortex <-> hippocampal index synapses
      this.WC = new Uint8Array(this.NU * this.NH);              // cortex <-> cortical hub synapses
      this.RH = new Uint8Array(this.NH * this.NH / 8);          // recurrent collaterals among hippocampal index cells (CA3-like), binary
      this.RC = new Uint8Array(this.NH * this.NH / 8);          // recurrent synapses among cortical hub cells
      this.codes = [new Map(), new Map(), new Map()];           // per area: cid -> Int32Array(K)
      this.inv = [[], [], []];                                  // per area: unit -> [cid]
      for (let a = 0; a < 3; a++) for (let u = 0; u < this.NA; u++) this.inv[a].push([]);
      this.facts = new Map();
      this.rng = NS.makeRng(opt.seed || 4242);
      this.hipGain = 1; this.hubGain = 1; this.noise = 0.02; this.hubDamage = null;
      this.lastActive = { S: [], R: [], O: [], H: [], C: [] };  // for visualisation
      this.t = 0;
    }
    code(cid, a) {
      let c = this.codes[a].get(cid);
      if (!c) { c = pick(hashStr(AREAS[a] + ':' + cid), this.NA, this.K); this.codes[a].set(cid, c); for (const u of c) this.inv[a][u].push(cid); }
      return c;
    }
    // Index cells are relation-tuned: the very frequent "is-a" relation recruits its own subpopulation (cf. context-
    // dependent remapping of hippocampal ensembles), so that a hub relation cannot blur who-goes-with-what.
    index(s, r, o, layer) {
      const isa = r === '이다', nA = Math.floor(this.NH * 0.45), lo = isa ? 0 : nA, n = isa ? nA : this.NH - nA;
      const idx = pick(hashStr(layer + '|' + s + '|' + r + '|' + o), n, this.KH); for (let i = 0; i < idx.length; i++) idx[i] += lo; return idx;
    }
    key(s, r, o) { return s + '|' + r + '|' + o; }
    _bind(Rm, idx) { const NH = this.NH; for (const i of idx) for (const j of idx) { if (i === j) continue; const b = i * NH + j; Rm[b >> 3] |= 1 << (b & 7); } }
    _linked(Rm, i, j) { const b = i * this.NH + j; return (Rm[b >> 3] >> (b & 7)) & 1; }
    _write(W, idx, s, r, o, level) {
      const NH = this.NH, NA = this.NA, v = Math.max(0, Math.min(255, Math.round(level * 255)));
      const parts = [this.code(s, 0), this.code(r, 1), this.code(o, 2)];
      for (let a = 0; a < 3; a++) for (const u of parts[a]) { const base = (a * NA + u) * NH; for (const j of idx) if (W[base + j] < v) W[base + j] = v; }
    }
    _set(W, idx, s, r, o, level) {
      const NH = this.NH, NA = this.NA, v = Math.max(0, Math.min(255, Math.round(level * 255)));
      const parts = [this.code(s, 0), this.code(r, 1), this.code(o, 2)];
      for (let a = 0; a < 3; a++) for (const u of parts[a]) { const base = (a * NA + u) * NH; for (const j of idx) W[base + j] = v; }
    }
    // Store one exposure of (s, r, o).  opt.hip: hippocampal encoding strength 0..1 (0 if hippocampus is offline);
    // opt.ctx: direct cortical learning increment; opt.innate: write fully consolidated.
    store(s, r, o, opt) {
      opt = opt || {}; const k = this.key(s, r, o);
      let f = this.facts.get(k);
      if (!f) { f = { s, r, o, h: 0, c: 0, n: 0, t0: this.t, t: this.t, emo: opt.emo || 0, src: opt.src || 'user' }; this.facts.set(k, f); }
      f.n++; f.t = this.t; if (opt.emo && Math.abs(opt.emo) > Math.abs(f.emo)) f.emo = opt.emo;
      if (opt.innate) { f.c = 1; f.src = 'innate'; const ic = this.index(s, r, o, 'C'); this._write(this.WC, ic, s, r, o, 1); this._bind(this.RC, ic); return f; }
      const hip = opt.hip != null ? opt.hip : 1, ctx = opt.ctx != null ? opt.ctx : 0.2;
      if (hip > 0) { f.h = Math.max(f.h, hip); const ih = this.index(s, r, o, 'H'); this._write(this.WH, ih, s, r, o, f.h); this._bind(this.RH, ih); }
      if (ctx > 0) { f.c = Math.min(1, f.c + ctx); const ic = this.index(s, r, o, 'C'); this._write(this.WC, ic, s, r, o, f.c); this._bind(this.RC, ic); }
      return f;
    }
    // one replay event: hippocampus reinstates the pattern, the cortical hub learns a little (systems consolidation)
    replay(f, amount) {
      if (f.h < 0.3) return false;
      f.c = Math.min(1, f.c + (amount || 0.2)); f.replays = (f.replays || 0) + 1;
      const ic = this.index(f.s, f.r, f.o, 'C'); this._write(this.WC, ic, f.s, f.r, f.o, f.c); this._bind(this.RC, ic); return true;
    }
    // weaken (long-term depression) or erase a fact
    weaken(s, r, o, factor) {
      const f = this.facts.get(this.key(s, r, o)); if (!f) return;
      f.h *= factor; f.c *= factor;
      this._set(this.WH, this.index(s, r, o, 'H'), s, r, o, f.h); this._set(this.WC, this.index(s, r, o, 'C'), s, r, o, f.c);
      if (f.h < 0.05 && f.c < 0.05) this.facts.delete(this.key(s, r, o));
    }
    // passive decay of hippocampal traces (dtPhys in physiological seconds; half-life ~ 30 h)
    decay(dtPhys) {
      const k = Math.pow(0.5, dtPhys / (30 * 3600));
      for (const f of this.facts.values()) { if (f.h <= 0) continue; const before = Math.round(f.h * 16); f.h *= k; if (Math.round(f.h * 16) !== before) this._set(this.WH, this.index(f.s, f.r, f.o, 'H'), f.s, f.r, f.o, f.h); }
    }
    _decode(a, act, n) {                                        // best concept for area a given winners
      const score = new Map();
      for (const u of act) for (const cid of this.inv[a][u]) score.set(cid, (score.get(cid) || 0) + 1);
      let best = null, bs = 0; for (const [cid, sc] of score) if (sc > bs) { bs = sc; best = cid; }
      return best ? { cid: best, ov: bs / this.K } : null;
    }
    // index cells whose summed input from the cue reaches threshold (candidates for ignition)
    _cands(W, cueUnits, gain, inhibit, thr) {
      const NH = this.NH, acc = this._acc || (this._acc = new Float32Array(NH)); acc.fill(0);
      if (gain <= 0) return [];
      for (const u of cueUnits) { const base = u * NH; for (let j = 0; j < NH; j++) acc[j] += W[base + j]; }
      const sc = gain / 255, nz = this.noise * Math.sqrt(cueUnits.length), dmg = W === this.WC ? this.hubDamage : null, out = [];
      for (let j = 0; j < NH; j++) {
        let v = acc[j] * sc; if (v < thr * 0.6) continue;
        if ((inhibit && inhibit.has(j)) || (dmg && dmg[j])) continue;
        if (nz > 0) v += nz * (this.rng() + this.rng() + this.rng() - 1.5) * 2;
        if (v >= thr) out.push(j);
      }
      return out;
    }
    // attractor step: among candidate cells keep one mutually connected ensemble (recurrent collaterals, k-core pruning)
    _ensemble(Rm, cand) {
      const need = Math.ceil(0.6 * (this.KH - 1)); let set = cand;
      if (set.length > 400) set = set.slice(0, 400);
      for (let pass = 0; pass < 6; pass++) {
        const keep = [];
        for (const i of set) { let d = 0; for (const j of set) if (i !== j && this._linked(Rm, i, j)) d++; if (d >= need) keep.push(i); }
        if (keep.length === set.length) break; set = keep; if (!set.length) return [];
      }
      if (!set.length) return [];
      const seed = set[Math.floor(this.rng() * set.length)], ens = [seed];
      for (const j of set) if (j !== seed && this._linked(Rm, seed, j)) ens.push(j);
      return ens;
    }
    _back(W, winners, accU) { const NH = this.NH; for (const j of winners) for (let u = 0; u < this.NU; u++) accU[u] += W[u * NH + j]; }
    // Retrieve facts matching a partial cue {s, r, o} (any subset).  Returns [{s, r, o, conf, via}].
    // Dynamics: the cue drives the index layers (hippocampus + cortical hub); candidate cells ignite only as a
    // mutually connected ensemble (CA3-style attractor: Marr 1971; Treves & Rolls 1994); the ensemble
    // re-activates the role areas, where the best-supported assemblies complete; the completed pattern must
    // re-ignite an ensemble (verification).  Recalled ensembles are then inhibited so the next memory can surface.
    query(cue, opt) {
      opt = opt || {}; const max = opt.max || 4, NA = this.NA, K = this.K, out = [];
      const given = [cue.s, cue.r, cue.o], nGiven = given.filter(x => x != null).length; if (!nGiven) return out;
      const inhH = new Set(), inhC = new Set(), frac = opt.thr || 0.72, ign = Math.ceil(this.KH * (opt.ignite || 0.7));
      const accU = this._accU || (this._accU = new Float32Array(this.NU));
      const unitsOf = comp => { const u = []; comp.forEach((cid, a) => { if (cid != null) for (const x of this.code(cid, a)) u.push(a * NA + x); }); return u; };
      const cu = unitsOf(given), thr1 = frac * cu.length;
      for (let iter = 0; iter < max + 4 && out.length < max; iter++) {
        const eH = this._ensemble(this.RH, this._cands(this.WH, cu, this.hipGain, inhH, thr1));
        const eC = eH.length >= ign ? [] : this._ensemble(this.RC, this._cands(this.WC, cu, this.hubGain, inhC, thr1));
        const useH = eH.length >= ign, ens = useH ? eH : eC;
        if (ens.length < ign) break;
        accU.fill(0); this._back(useH ? this.WH : this.WC, ens, accU);
        const comp = given.slice(); let ok = true, minOv = 1;
        for (let a = 0; a < 3 && ok; a++) {
          if (comp[a] != null) continue;
          const arr = []; for (let u = 0; u < NA; u++) { const v = accU[a * NA + u]; if (v > 0) arr.push([v + 1e-4 * this.rng(), u]); }
          arr.sort((x, y) => y[0] - x[0]);
          const d = this._decode(a, arr.slice(0, K).map(x => x[1]));
          if (!d || d.ov < 0.5) ok = false; else { comp[a] = d.cid; if (d.ov < minOv) minOv = d.ov; }
        }
        (useH ? inhH : inhC).forEach(() => { }); for (const j of ens) (useH ? inhH : inhC).add(j);
        if (!ok) continue;
        // verification with the completed pattern
        const full = unitsOf(comp), thr2 = (opt.strict || 0.85) * full.length;
        const vH = this._ensemble(this.RH, this._cands(this.WH, full, this.hipGain, null, thr2)), vC = this._ensemble(this.RC, this._cands(this.WC, full, this.hubGain, null, thr2));
        for (const j of vH) inhH.add(j); for (const j of vC) inhC.add(j);
        if (vH.length < ign && vC.length < ign) continue;
        const key = this.key(comp[0], comp[1], comp[2]);
        if (out.some(x => x.key === key)) continue;
        const conf = Math.min(1, Math.max(vH.length, vC.length) / this.KH) * (0.5 + 0.5 * minOv);
        out.push({ s: comp[0], r: comp[1], o: comp[2], key, conf, via: vH.length >= ign && vC.length >= ign ? 'both' : vH.length >= ign ? 'hippocampus' : 'cortex' });
        this.lastActive = { S: Array.from(this.code(comp[0], 0)), R: Array.from(this.code(comp[1], 1)), O: Array.from(this.code(comp[2], 2)), H: vH, C: vC, fact: [comp[0], comp[1], comp[2]] };
      }
      return out;
    }
    // exact verification: is (s, r, o) stored strongly enough to be recognised?
    verify(s, r, o) { const res = this.query({ s, r, o }, { max: 1 }); return res.length ? res[0] : null; }
    stats() { let n = 0, hOnly = 0, cons = 0, innate = 0; for (const f of this.facts.values()) { n++; if (f.src === 'innate') innate++; else if (f.c >= 0.55) cons++; else hOnly++; } return { n, innate, consolidated: cons, hippocampal: hOnly }; }
  }
  NS.Memory = Memory; NS.hashStr = hashStr;
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
