// ============================================================================
// engine.js — whole-brain mean-field engine
// Corticothalamic neural-field units (Robinson et al. 2002) with arousal-state
// gains from Abeysuriya, Rennie & Robinson 2015 (as tabulated by Babaie-Janvier
// & Robinson 2021, Table 2), discretised on the HCP structural connectome
// (ENIGMA Toolbox, Desikan-Killiany 68 cortical + 14 subcortical regions).
// ============================================================================
(function (NS) {
  'use strict';
  const Qmax = 340, SIG = 0.0038;                              // s^-1, V   (NFTsim / Abeysuriya 2015)
  const rho = Q => Q * (1 - Q / Qmax) / SIG;
  // Population firing function around the operating point (Q0, slope r): identical to the low-rate limit of
  // the NFT sigmoid below Q0 (exponential approach to 0), linear then saturating at Qsat above it.
  // The slope is maximal at the operating point, which keeps the published linear gains exact for small
  // signals and prevents amplitude-dependent runaway (a modelling choice, see model card).
  const fire = (v, Q0, r, Qsat) => v >= 0 ? Q0 + (Qsat - Q0) * Math.tanh(v * r / (Qsat - Q0)) : Q0 * Math.exp(r * v / Q0);
  const QSAT_E = 80, QSAT_R = 150, QSAT_S = 100;

  // Gains: [ee, ei, es, se, sr, sn, re, rs]; alpha/beta in s^-1 (wake vs sleep synaptodendritic rates);
  // Q = operating-point rates [e, r, s] (model choice); nz = noise multiplier (calibrated to typical EEG amplitude ratios)
  const ANCHORS = {
    EO:  { G: [10.50, -13.22, 1.21, 5.78, -2.83, 14.23, 0.85, 0.25],  a: 83.33, b: 769.23, Q: [5.5, 15, 9],  nz: 0.62 },
    EC:  { G: [2.07, -4.11, 0.77, 7.77, -3.30, 8.10, 0.66, 0.20],     a: 83.33, b: 769.23, Q: [7, 15, 6],    nz: 1.00 },
    REM: { G: [5.87, -6.61, 0.21, 0.66, -0.28, 0.68, 2.08, 4.59],     a: 45, b: 185,       Q: [6, 12, 7],    nz: 4.00 },
    S1:  { G: [7.45, -8.30, 0.31, 1.67, -0.40, 3.90, 7.47, 4.44],     a: 45, b: 185,       Q: [5.5, 17, 4],  nz: 2.90 },
    S2:  { G: [16.86, -17.93, 3.89, 0.07, -0.14, 2.38, 4.96, 8.33],   a: 45, b: 185,       Q: [5, 20, 5],    nz: 0.70 },
    SWS: { G: [19.52, -19.74, 5.30, 0.22, -0.22, 1.70, 1.90, 1.35],   a: 45, b: 185,       Q: [4, 22, 4],    nz: 0.50 },
    SPN: { G: [18.52, -18.96, 2.55, 0.73, -0.26, 2.78, 4.67, 16.92],  a: 45, b: 185,       Q: [5, 20, 5],    nz: 0.80 },
  };
  const ANAMES = ['EO', 'EC', 'REM', 'S1', 'S2', 'SWS', 'SPN'];
  const KA = ANAMES.length;
  const T0 = 0.085, GAMMA = 116;                                // corticothalamic loop delay (s), cortical damping (s^-1)

  // Scalp electrode positions (approximate, mm, fsaverage/MNI-like space)
  const ELECTRODES = [
    ['Fp1', -25, 82, 8], ['Fp2', 25, 82, 8], ['F3', -42, 46, 52], ['F4', 42, 46, 52], ['Fz', 0, 42, 72],
    ['C3', -57, -15, 72], ['C4', 57, -15, 72], ['Cz', 0, -15, 94], ['P3', -46, -72, 62], ['P4', 46, -72, 62], ['Pz', 0, -72, 78],
    ['O1', -26, -106, 10], ['O2', 26, -106, 10], ['T7', -80, -20, 0], ['T8', 80, -20, 0]];

  class Engine {
    constructor(data, opt) {
      opt = opt || {};
      this.data = data;
      this.N = 68;                                              // cortical nodes
      this.dt = opt.dt || 0.0005;
      this.selfFrac = opt.selfFrac != null ? opt.selfFrac : 0.7;
      this.velocity = opt.velocity || 10;                       // m/s  (= gamma * r_e of the field model)
      this.tortuosity = 1.25;
      this.wMode = opt.wMode || 'sqrt';
      this.t = 0; this.step_i = 0;
      const N = this.N;
      // ---- coupling (row-normalised SC, explicit conduction delays) ----
      const SC = data.SC, D = data.dist;
      const rows = [], idx = [], w = [], del = [];
      let maxDel = 0;
      const wfun = v => v <= 0 ? 0 : this.wMode === 'log' ? v : this.wMode === 'sqrt' ? Math.exp(v / 2) : Math.exp(v);
      // Homotopic (callosal) augmentation: diffusion tractography is known to under-estimate inter-hemispheric
      // homotopic fibres; following Messé et al. 2014 each region's homotopic weight is raised to its strongest
      // intra-hemispheric weight (hb = 1). Set opt.homotopic = 0 to use the raw HCP matrix.
      const hb = opt.homotopic != null ? opt.homotopic : 1.0;
      const rowMax = []; for (let i = 0; i < N; i++) { let m = 0; for (let j = 0; j < N; j++) if (j !== i) m = Math.max(m, wfun(SC[i][j])); rowMax.push(m); }
      for (let i = 0; i < N; i++) {
        rows.push(idx.length);
        let sum = 0; const tmp = [];
        const hom = i < 34 ? i + 34 : i - 34;
        for (let j = 0; j < N; j++) {
          if (j === i) continue;
          let wt = wfun(SC[i][j]);
          if (j === hom) wt = Math.max(wt, hb * Math.max(rowMax[i], rowMax[hom]));
          if (wt <= 0) continue;
          tmp.push([j, wt]); sum += wt;
        }
        for (const [j, wt] of tmp) {
          idx.push(j); w.push(wt / sum);
          const d = Math.max(1, Math.round(D[i][j] * 1e-3 * this.tortuosity / this.velocity / this.dt));
          del.push(d); if (d > maxDel) maxDel = d;
        }
      }
      rows.push(idx.length);
      this.cRow = Int32Array.from(rows); this.cIdx = Int32Array.from(idx); this.cW = Float32Array.from(w); this.cDel = Int32Array.from(del);
      // ---- regional heterogeneity calibrated to HCP MEG band power (Hansen et al. 2022 data) ----
      // post[i]: propensity for alpha (EC-like corticothalamic resonance); fnat[i]: natural frequency -> loop delay
      this.post = new Float32Array(N); this.t0 = new Float32Array(N); this.d0 = new Int32Array(N); this.fnat = new Float32Array(N);
      const meg = data.meg; let am = 0, as = 0; const rat = [];
      for (let i = 0; i < N; i++) am += meg[i][2]; am /= N;
      for (let i = 0; i < N; i++) as += (meg[i][2] - am) ** 2; as = Math.sqrt(as / N);
      let rmin = 1e9, rmax = -1e9;
      for (let i = 0; i < N; i++) { const r = meg[i][3] / (meg[i][2] + meg[i][3]); rat.push(r); if (r < rmin) rmin = r; if (r > rmax) rmax = r; }
      for (let i = 0; i < N; i++) {
        const z = (meg[i][2] - am) / as;
        this.post[i] = 0.12 + 0.88 / (1 + Math.exp(-1.6 * z));
        const u = (rat[i] - rmin) / (rmax - rmin);                 // 0 = alpha-dominant ... 1 = beta-dominant
        this.fnat[i] = 10.2 + 11 * u * u;                          // Hz (cf. Rosanova et al. 2009 natural frequencies)
        this.t0[i] = opt.uniformT0 ? T0 : 0.89 / this.fnat[i];
        this.d0[i] = Math.max(2, Math.round(this.t0[i] / 2 / this.dt));
        if (this.d0[i] > maxDel) maxDel = this.d0[i];
      }
      let H = 1; while (H < maxDel + 2) H <<= 1;
      this.H = H; this.mask = H - 1;
      this.hQe = new Float32Array(N * H); this.hQs = new Float32Array(N * H);
      // ---- state ----
      const f = () => new Float64Array(N);
      this.ye = f(); this.ve = f(); this.yr = f(); this.vr = f(); this.ys = f(); this.vs = f();   // dendritic filter states (deviation, V)
      this.f1 = f(); this.f2 = f();                                                             // gamma filter of own q_e
      this.qe = f(); this.qr = f(); this.qs = f();                                               // rate deviations
      this.Qe = f(); this.Qs = f(); this.Qr = f();
      this.gb1 = f(); this.gb2 = f();                                                           // slow GABA-B-like inhibition
      this.gbThr = opt.gbThr != null ? opt.gbThr : 3.0; this.gbNu = opt.gbNu != null ? opt.gbNu : 0.0006;  // threshold (s^-1 above set point), strength (V s)
      this.kb1 = 1 - Math.exp(-10 * this.dt); this.kb2 = 1 - Math.exp(-20 * this.dt);          // alpha 10, beta 20 s^-1 (NFTsim teps-gabab)
      this.extE = f(); this.extS = f();                         // tonic external input (V) to cortex / relay (stimulation electrodes, subcortical afferents)
      this.drvE = f(); this.drvS = f();                         // decaying phasic drive (V) (sensory volleys, local processing)
      this.kDrv = 1 - Math.exp(-this.dt / 0.12);
      this.pulse = f(); this.pulseS = f();                      // one-step impulses (V) consumed each step
      this.lesion = new Float32Array(N).fill(1);                // 1 intact, 0 lesioned (cortex)
      this.relayGate = new Float32Array(N).fill(1);             // thalamic relay integrity per region (thalamic lesions)
      this.gainE = new Float32Array(N).fill(1);                 // multiplicative excitability (e.g. 5-HT2A agonism, GABA-A antagonism)
      this.gainI = new Float32Array(N).fill(1);                 // multiplicative inhibition (GABA-A modulators)
      this.ctGain = new Float32Array(N).fill(1);                // multiplicative corticothalamic drive (seizure route, Breakspear et al. 2006)
      this.noiseAmp = opt.noiseAmp != null ? opt.noiseAmp : 1.0;
      this.noiseReg = new Float32Array(N).fill(1);
      this.wA = new Float32Array(N * KA);
      this.P = {};
      for (const k of ['nee', 'nei', 'nes', 'nse', 'nsr', 'nsn', 'nre', 'nrs', 'ka', 'kb', 'Qe0', 'Qr0', 'Qs0', 'nz', 're', 'rr', 'rs']) this.P[k] = f();
      this.kg = 1 - Math.exp(-GAMMA * this.dt);
      this.rng = NS.makeRng(opt.seed || 12345);
      this._spare = null;
      // ---- EEG lead field ----
      const c = data.cent; this.elec = ELECTRODES.map(e => e[0]); this.lead = [];
      for (const e of ELECTRODES) {
        const row = new Float32Array(N); let s = 0;
        for (let i = 0; i < N; i++) { const d2 = (c[i][0] - e[1]) ** 2 + (c[i][1] - e[2]) ** 2 + (c[i][2] - e[3]) ** 2; row[i] = Math.exp(-d2 / (2 * 38 * 38)); s += row[i]; }
        for (let i = 0; i < N; i++) row[i] /= s;
        this.lead.push(row);
      }
      this.eegScale = opt.eegScale || 2.6e5;                    // V -> microvolt-equivalent at scalp (calibrated: eyes-closed occipital alpha ~ 30 uV rms)
      this.setUniformState('EC');
    }
    gauss() {
      if (this._spare !== null) { const s = this._spare; this._spare = null; return s; }
      let u = 0, v = 0; while (u === 0) u = this.rng(); v = this.rng();
      const m = Math.sqrt(-2 * Math.log(u)), a = 2 * Math.PI * v;
      this._spare = m * Math.sin(a); return m * Math.cos(a);
    }
    setUniformState(name) {
      const k = ANAMES.indexOf(name);
      this.wA.fill(0);
      for (let i = 0; i < this.N; i++) this.wA[i * KA + k] = 1;
      this.updateParams();
    }
    // Recompute per-region parameters from anchor blend weights (weights need not be normalised).
    updateParams() {
      const N = this.N, P = this.P, dt = this.dt, G = new Float64Array(8);
      for (let i = 0; i < N; i++) {
        G.fill(0); let a = 0, b = 0, q0 = 0, q1 = 0, q2 = 0, nz = 0, ws = 0;
        for (let k = 0; k < KA; k++) {
          const wk = this.wA[i * KA + k]; if (wk <= 0) continue;
          const A = ANCHORS[ANAMES[k]]; ws += wk;
          for (let g = 0; g < 8; g++) G[g] += wk * A.G[g];
          a += wk * A.a; b += wk * A.b; nz += wk * A.nz; q0 += wk * A.Q[0]; q1 += wk * A.Q[1]; q2 += wk * A.Q[2];
        }
        if (ws <= 0) ws = 1;
        const iw = 1 / ws; for (let g = 0; g < 8; g++) G[g] *= iw; a *= iw; b *= iw; nz *= iw; q0 *= iw; q1 *= iw; q2 *= iw;
        const re = rho(q0), rr = rho(q1), rs = rho(q2);
        const gE = this.gainE[i], gI = this.gainI[i], gC = this.ctGain[i];
        P.nee[i] = G[0] * gE / re; P.nei[i] = G[1] * gI / re; P.nes[i] = G[2] * gE / re;
        P.nse[i] = G[3] * gC / rs; P.nsr[i] = G[4] * gI / rs; P.nsn[i] = 1 / rs;
        P.nre[i] = G[6] / rr; P.nrs[i] = G[7] / rr;
        P.ka[i] = 1 - Math.exp(-a * dt); P.kb[i] = 1 - Math.exp(-b * dt);
        P.Qe0[i] = q0; P.Qr0[i] = q1; P.Qs0[i] = q2; P.nz[i] = nz; P.re[i] = re; P.rr[i] = rr; P.rs[i] = rs;
      }
    }
    step() {
      const N = this.N, P = this.P, H = this.H, mask = this.mask, si = this.step_i, ti = si & mask;
      const hQe = this.hQe, hQs = this.hQs;
      const sdt = 0.42 * this.noiseAmp / Math.sqrt(this.dt);
      // 1) rates from potentials
      for (let i = 0; i < N; i++) {
        const L = this.lesion[i];
        const Qe = L * fire(this.ve[i], P.Qe0[i], P.re[i], QSAT_E), Qr = fire(this.vr[i], P.Qr0[i], P.rr[i], QSAT_R), Qs = this.relayGate[i] * fire(this.vs[i], P.Qs0[i], P.rs[i], QSAT_S);
        this.Qe[i] = Qe; this.Qr[i] = Qr; this.Qs[i] = Qs;
        this.qe[i] = Qe - P.Qe0[i]; this.qr[i] = Qr - P.Qr0[i]; this.qs[i] = Qs - P.Qs0[i];
        hQe[i * H + ti] = this.qe[i]; hQs[i * H + ti] = this.qs[i];
      }
      // 2) inputs and dendritic filtering
      const cRow = this.cRow, cIdx = this.cIdx, cW = this.cW, cDel = this.cDel, sf = this.selfFrac, kg = this.kg, kD = this.kDrv, kb1 = this.kb1, kb2 = this.kb2;
      for (let i = 0; i < N; i++) {
        let net = 0;
        for (let k = cRow[i], e = cRow[i + 1]; k < e; k++) net += cW[k] * hQe[cIdx[k] * H + ((si - cDel[k]) & mask)];
        const qe = this.qe[i];
        this.f1[i] += kg * (qe - this.f1[i]); this.f2[i] += kg * (this.f1[i] - this.f2[i]);
        const phi = sf * this.f2[i] + (1 - sf) * net;
        const td = (si - this.d0[i]) & mask, qeD = hQe[i * H + td], qsD = hQs[i * H + td];
        const ex = qe - this.gbThr;
        this.gb1[i] += kb1 * ((ex > 0 ? ex : 0) - this.gb1[i]); this.gb2[i] += kb2 * (this.gb1[i] - this.gb2[i]);
        const Pe = P.nee[i] * phi + P.nei[i] * qe + P.nes[i] * qsD + this.extE[i] + this.drvE[i] + this.pulse[i] - this.gbNu * this.gb2[i];
        const Pr = P.nre[i] * qeD + P.nrs[i] * this.qs[i];
        const Ps = P.nse[i] * qeD + P.nsr[i] * this.qr[i] + P.nsn[i] * P.nz[i] * this.noiseReg[i] * sdt * this.gauss() + this.extS[i] + this.drvS[i] + this.pulseS[i];
        this.pulse[i] = 0; this.pulseS[i] = 0;
        this.drvE[i] -= kD * this.drvE[i]; this.drvS[i] -= kD * this.drvS[i];
        const ka = P.ka[i], kb = P.kb[i];
        this.ye[i] += ka * (Pe - this.ye[i]); this.ve[i] += kb * (this.ye[i] - this.ve[i]);
        this.yr[i] += ka * (Pr - this.yr[i]); this.vr[i] += kb * (this.yr[i] - this.vr[i]);
        this.ys[i] += ka * (Ps - this.ys[i]); this.vs[i] += kb * (this.ys[i] - this.vs[i]);
      }
      this.step_i++; this.t += this.dt;
    }
    // scalp EEG (microvolt-equivalent) for electrode index c
    eeg(c) { const row = this.lead[c]; let s = 0; for (let i = 0; i < this.N; i++) s += row[i] * this.ve[i] * this.lesion[i]; return s * this.eegScale; }
    // brief synchronous volley into a cortical region (TMS-like); amp in V, spread to neighbours by distance
    tms(i, amp, spread) {
      const D = this.data.dist, sp = spread || 14, n = Math.round(0.002 / this.dt);
      for (let j = 0; j < this.N; j++) { const d = D[i][j]; if (d < 45) { const a = amp * Math.exp(-d / sp); this._queuePulse(j, a, n); } }
    }
    _queuePulse(j, a, n) { this.pq = this.pq || []; this.pq.push([j, a, n]); }
    applyQueued() { if (!this.pq || !this.pq.length) return; for (let k = this.pq.length - 1; k >= 0; k--) { const p = this.pq[k]; this.pulse[p[0]] += p[1]; if (--p[2] <= 0) this.pq.splice(k, 1); } }
  }
  NS.Engine = Engine; NS.ANCHORS = ANCHORS; NS.ANAMES = ANAMES; NS.ELECTRODES = ELECTRODES; NS.nft = { rho, fire, Qmax, SIG, T0, GAMMA };
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
