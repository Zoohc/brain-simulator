// ============================================================================
// systems.js — subcortical nodes, neuromodulators, sleep–wake regulation
// and the mapping from neuromodulatory tone to cortical arousal state.
// Sources: Saper et al. 2005 (flip-flop switch), Borbély 1982 (two-process),
// Lee & Dan 2012 / Brown et al. 2012 (neuromodulator tone across states),
// Hansen et al. 2022 (PET receptor maps), Deco et al. 2018 (5-HT2A gain scaling),
// Schultz et al. 1997 (dopamine RPE), Aston-Jones & Cohen 2005 (LC-NE).
// ============================================================================
(function (NS) {
  'use strict';
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  // dead zone: spontaneous subcortical fluctuations (sd ~0.01) do not reach cortex; only clear activations do
  const dz = v => v > 0.05 ? v - 0.05 : v < -0.05 ? v + 0.05 : 0;
  // region index helpers (ENIGMA order)
  const DK = ['bankssts', 'caudalanteriorcingulate', 'caudalmiddlefrontal', 'cuneus', 'entorhinal', 'fusiform', 'inferiorparietal', 'inferiortemporal', 'isthmuscingulate', 'lateraloccipital', 'lateralorbitofrontal', 'lingual', 'medialorbitofrontal', 'middletemporal', 'parahippocampal', 'paracentral', 'parsopercularis', 'parsorbitalis', 'parstriangularis', 'pericalcarine', 'postcentral', 'posteriorcingulate', 'precentral', 'precuneus', 'rostralanteriorcingulate', 'rostralmiddlefrontal', 'superiorfrontal', 'superiorparietal', 'superiortemporal', 'supramarginal', 'frontalpole', 'temporalpole', 'transversetemporal', 'insula'];
  const SUBN = ['accumbens', 'amygdala', 'caudate', 'hippocampus', 'pallidum', 'putamen', 'thalamus'];
  const EXTRA = ['VTA', 'raphe', 'LC', 'NBM', 'hypothalamus', 'cerebellumL', 'cerebellumR'];
  const R = {};                                               // name -> index helpers
  DK.forEach((n, i) => { R['L_' + n] = i; R['R_' + n] = i + 34; });
  SUBN.forEach((n, i) => { R['L_' + n] = 68 + i; R['R_' + n] = 75 + i; });
  EXTRA.forEach((n, i) => { R[n] = 82 + i; });
  const NREG = 89, NSUB = 21;                                  // sub index = region index - 68
  const FRONTAL = ['caudalmiddlefrontal', 'lateralorbitofrontal', 'medialorbitofrontal', 'paracentral', 'parsopercularis', 'parsorbitalis', 'parstriangularis', 'precentral', 'rostralmiddlefrontal', 'superiorfrontal', 'frontalpole', 'caudalanteriorcingulate', 'rostralanteriorcingulate'];
  const both = n => [R['L_' + n], R['R_' + n]];

  // stage targets for nuclei: [LC(NE), raphe(5-HT), NBM(ACh), VTA(DA)]
  const STAGE_T = { W: [1, 1, 1, 1], N1: [0.7, 0.7, 0.6, 0.9], N2: [0.45, 0.45, 0.3, 0.85], N3: [0.25, 0.25, 0.1, 0.8], REM: [0.03, 0.04, 1.1, 1.05] };
  // anchor coordinates in (ACh, monoamine) space
  const NM_ANCH = [['W', 1, 1], ['S1', 0.6, 0.7], ['S2', 0.3, 0.45], ['SWS', 0.1, 0.25], ['REM', 1.1, 0.04]];

  class Systems {
    constructor(engine, data, opt) {
      opt = opt || {};
      this.e = engine; this.data = data; const N = 68;
      this.rng = NS.makeRng((opt.seed || 99) + 7);
      this.x = new Float64Array(NSUB); this.base = new Float64Array(NSUB); this.tau = new Float64Array(NSUB);
      this.drive = new Float64Array(NSUB); this.tonic = new Float64Array(NSUB); this.mood = new Float64Array(NSUB); this.les = new Float32Array(NSUB).fill(1);
      const setB = (names, b, tau) => { for (const n of names) { const k = R[n] - 68; this.base[k] = b; this.tau[k] = tau; this.x[k] = b; } };
      setB(['L_accumbens', 'R_accumbens'], 0.15, 0.08); setB(['L_amygdala', 'R_amygdala'], 0.2, 0.09);
      setB(['L_caudate', 'R_caudate', 'L_putamen', 'R_putamen'], 0.15, 0.06); setB(['L_hippocampus', 'R_hippocampus'], 0.3, 0.07);
      setB(['L_pallidum', 'R_pallidum'], 0.7, 0.05); setB(['L_thalamus', 'R_thalamus'], 0.5, 0.05);
      setB(['VTA'], 0.5, 0.15); setB(['raphe', 'LC', 'NBM'], 1, 0.6); setB(['hypothalamus'], 0.8, 1.5); setB(['cerebellumL', 'cerebellumR'], 0.3, 0.06);
      // cortex -> subcortex weights from HCP SC (row-normalised)
      this.Wcs = []; this.Wsc = [];
      for (let k = 0; k < 14; k++) {
        const row = new Float32Array(N); let s = 0;
        for (let i = 0; i < N; i++) { const w = data.SC[68 + k][i] > 0 ? Math.exp(data.SC[68 + k][i] / 2) : 0; row[i] = w; s += w; }
        for (let i = 0; i < N; i++) row[i] /= (s || 1);
        this.Wcs.push(row);
      }
      // subcortex -> cortex (column-normalised by the cortical region's total subcortical input)
      for (let k = 0; k < 14; k++) { const col = new Float32Array(N); let mx = 0; for (let i = 0; i < N; i++) { col[i] = data.SC[68 + k][i] > 0 ? Math.exp(data.SC[68 + k][i] / 2) : 0; if (col[i] > mx) mx = col[i]; } for (let i = 0; i < N; i++) col[i] /= (mx || 1); this.Wsc.push(col); }
      this.isFrontal = new Float32Array(N); for (const n of FRONTAL) for (const i of both(n)) this.isFrontal[i] = 1;
      this.motorW = new Float32Array(N); for (const n of ['precentral', 'caudalmiddlefrontal', 'paracentral', 'superiorparietal']) for (const i of both(n)) this.motorW[i] = n === 'precentral' ? 1 : 0.5;
      this.vmW = new Float32Array(N); for (const n of ['medialorbitofrontal', 'rostralanteriorcingulate']) for (const i of both(n)) this.vmW[i] = 0.5;
      // receptor maps (cortex), normalised 0..1
      const col = j => { let mn = 1e9, mx = -1e9; const o = new Float32Array(N); for (let i = 0; i < N; i++) { const v = data.rec[i][j]; if (v < mn) mn = v; if (v > mx) mx = v; } for (let i = 0; i < N; i++) o[i] = (data.rec[i][j] - mn) / (mx - mn || 1); return o; };
      const rn = data.recn; this.rec = { h2a: col(rn.indexOf('5HT2a')), h1a: col(rn.indexOf('5HT1a')), gabaa: col(rn.indexOf('GABAa')), d1: col(rn.indexOf('D1')), d2: col(rn.indexOf('D2')), m1: col(rn.indexOf('M1')), net: col(rn.indexOf('NET')), mor: col(rn.indexOf('MOR')), nmda: col(rn.indexOf('NMDA')) };
      // neuromodulators
      this.nm = { DA: 1, HT: 1, NE: 1, ACh: 1 };                 // effective levels (after drug multipliers)
      this.nmMul = { DA: 1, HT: 1, NE: 1, ACh: 1 };              // user / drug multipliers
      this.phasic = { DA: 0, HT: 0, NE: 0, ACh: 0 };             // transient bursts / dips
      // sleep–wake
      this.clockRate = opt.clockRate || 90;                     // physiological clock compression for slow processes
      this.S = opt.S0 != null ? opt.S0 : 0.3; this.asleep = false; this.stage = 'W'; this.stageT = 0; this.cycle = 0; this.plan = null; this.planI = 0;
      this.inertia = 0; this.arousalKick = 0; this.idle = 0; this.eyesClosed = false; this.autoSleep = true;
      this.anes = 0; this.psy = 0; this.caf = 0; this.gabaA = 0; this.seizure = 0;
      this.act = new Float32Array(N);                           // regional engagement 0..1 (alpha desynchronisation)
      this.stimE = new Float64Array(N); this.stimS = new Float64Array(N);   // user tonic stimulation (V)
      this.wake = 1; this.wStage = { W: 1, S1: 0, S2: 0, SWS: 0, REM: 0 };
      this.spindle = null; this.nextSpindle = 3; this.theta = 0; this.thetaAmp = 0;
      this.events = [];                                         // emitted events for the cognitive layer / UI
      this.tAcc = 0; this.slowDt = 0.005; this.subGain = opt.subGain != null ? opt.subGain : 1;
      this.h2aMean = 0; for (let i = 0; i < N; i++) this.h2aMean += this.rec.h2a[i] / N;
      this.applyBlend();
    }
    emit(type, info) { this.events.push(Object.assign({ type, t: this.e.t }, info || {})); if (this.events.length > 200) this.events.shift(); }
    // ---- user-facing controls ----
    sleep() { if (this.asleep) return; this.asleep = true; this.eyesClosed = true; this.cycle = 0; this._planCycle(); this.emit('sleep'); }
    wakeUp(reason) {
      if (!this.asleep) return; const from = this.stage; this.asleep = false; this.stage = 'W'; this.stageT = 0;
      this.inertia = from === 'N3' ? 1 : from === 'REM' ? 0.35 : 0.6; this.eyesClosed = false; this.arousalKick = 0; this.emit('wake', { from, reason: reason || 'natural' });
    }
    arouse(amount) { this.arousalKick += amount; this.idle = 0; }
    _planCycle() {
      const c = this.cycle, S = this.S;
      const n3 = Math.max(0, (24 - 6 * c)) * (0.45 + 0.9 * S), rem = 9 + 5 * c;
      this.plan = [['N1', c === 0 ? 5 : 2], ['N2', 12], ['N3', n3], ['N2', 7], ['REM', rem]].filter(p => p[1] > 1.5);
      this.planI = 0; this._setStage(this.plan[0][0]);
    }
    _setStage(s) { if (s !== this.stage) { const prev = this.stage; this.stage = s; this.stageT = 0; this.emit('stage', { stage: s, prev }); } }
    // phasic neuromodulator event (e.g. reward prediction error -> DA burst)
    burst(which, amp) { this.phasic[which] = clamp(this.phasic[which] + amp, -1, 1.5); }
    // ---- slow update (every slowDt of simulated time) ----
    tick() {
      const e = this.e, N = 68, dt = this.slowDt, x = this.x, P = e.P;
      const rnd = this.rng;
      // -- sleep / wake regulation (compressed physiological clock) --
      const dtp = dt * this.clockRate;
      this.idle += dt;
      if (!this.asleep) {
        this.S += dtp * (1 - this.S) / 65520;                    // tau_w = 18.2 h
        const Seff = this.S * (1 - 0.7 * this.caf);
        if (this.autoSleep && Seff > 0.93 && this.idle > 25 && this.anes < 0.2) this.sleep();
        this.inertia *= Math.exp(-dt / 6);
      } else {
        this.stageT += dt;
        const decay = this.stage === 'N3' ? 1.6 : this.stage === 'N2' ? 0.8 : 0.25;
        this.S -= dtp * this.S * decay / 15120;                   // tau_s = 4.2 h
        const thr = { N1: 0.5, N2: 1.2, N3: 3.0, REM: 1.6 }[this.stage] * (1 + 2 * this.anes);
        this.arousalKick *= Math.exp(-dt / 1.5);
        if (this.arousalKick > thr) this.wakeUp('stimulus');
        else if (this.stageT > this.plan[this.planI][1]) {
          this.planI++;
          if (this.planI >= this.plan.length) { this.cycle++; if (this.cycle >= 5 || this.S < 0.12) this.wakeUp('natural'); else this._planCycle(); }
          else this._setStage(this.plan[this.planI][0]);
        }
      }
      const Seff = this.S * (1 - 0.7 * this.caf);
      const drowsy = this.asleep ? 0 : clamp((Seff - 0.62) / 0.35, 0, 1);
      this.sleepiness = Seff;
      // -- nuclei targets --
      const st = STAGE_T[this.stage] || STAGE_T.W, an = this.anesEff(), inr = this.inertia;
      const amyg = 0.5 * (x[1] + x[8]) - this.base[1];
      const tLC = st[0] * (1 - 0.3 * drowsy - 0.45 * inr) * (1 - 0.7 * an) + (this.asleep ? 0 : 0.6 * Math.max(0, amyg)) + 0.25 * this.caf;
      const tHT = st[1] * (1 - 0.3 * drowsy - 0.4 * inr) * (1 - 0.6 * an);
      const tACh = st[2] * (1 - 0.4 * drowsy - 0.45 * inr) * (1 - 0.75 * an) + 0.15 * this.caf;
      const tDA = st[3] * (1 - 0.3 * an) + 0.1 * this.caf;
      const iLC = R.LC - 68, iDR = R.raphe - 68, iNB = R.NBM - 68, iVT = R.VTA - 68, iHY = R.hypothalamus - 68;
      const relax = (k, target) => { x[k] += dt / this.tau[k] * (this.les[k] * (target + this.tonic[k] + this.drive[k]) - x[k]); if (x[k] < 0) x[k] = 0; };
      relax(iLC, tLC); relax(iDR, tHT); relax(iNB, tACh);
      relax(iHY, (this.asleep ? 0.12 : 0.85 - 0.4 * drowsy) * (1 - 0.6 * an));
      // VTA: tonic + phasic (reward prediction error)
      x[iVT] += dt / this.tau[iVT] * (this.les[iVT] * (0.5 * tDA + this.tonic[iVT] + this.drive[iVT] + 0.5 * this.phasic.DA) - x[iVT]); if (x[iVT] < 0) x[iVT] = 0;
      for (const k of ['DA', 'HT', 'NE', 'ACh']) this.phasic[k] *= Math.exp(-dt / 0.9);
      const nm = this.nm, mul = this.nmMul;
      nm.NE = clamp((x[iLC] + this.phasic.NE) * mul.NE, 0, 2.5); nm.HT = clamp((x[iDR] + this.phasic.HT) * mul.HT, 0, 2.5);
      nm.ACh = clamp((x[iNB] + this.phasic.ACh) * mul.ACh, 0, 2.5); nm.DA = clamp(x[iVT] / 0.5 * mul.DA, 0, 2.5);
      // -- cortical relative activity (for subcortical inputs) --
      const rel = this._rel || (this._rel = new Float32Array(N));
      for (let i = 0; i < N; i++) rel[i] = (e.Qe[i] - P.Qe0[i]) / (P.Qe0[i] || 1);
      const cin = k => { const w = this.Wcs[k]; let s = 0; for (let i = 0; i < N; i++) s += w[i] * rel[i]; return s; };
      // vmPFC regulation of amygdala
      let vm = 0; for (let i = 0; i < N; i++) vm += this.vmW[i] * rel[i];
      const noise = () => (rnd() - 0.5) * 0.04;
      for (let h = 0; h < 2; h++) {
        const o = h * 7, acc = o, amy = o + 1, cau = o + 2, hip = o + 3, pal = o + 4, put = o + 5, tha = o + 6;
        const daF = 0.4 + 0.6 * Math.min(nm.DA, 1.6);
        const upd = (k, target) => { x[k] += dt / this.tau[k] * (this.les[k] * clamp(target + this.tonic[k] + this.mood[k] + this.drive[k] + noise(), 0, 2) - x[k]); };
        upd(hip, this.base[hip] + 1.2 * cin(hip) + 0.15 * (x[amy] - this.base[amy]));
        const reg = clamp(0.8 * Math.max(0, vm) + 0.35 * (nm.HT - 1) + 0.5 * this.gabaA, -0.5, 0.9);
        upd(amy, (this.base[amy] + 1.0 * cin(amy)) * (1 - reg));
        upd(cau, this.base[cau] + 1.5 * cin(cau) * daF); upd(put, this.base[put] + 1.5 * cin(put) * daF);
        upd(acc, this.base[acc] + 1.2 * cin(acc) * daF + 0.35 * (x[iVT] - 0.5) + 0.2 * (x[amy] - this.base[amy]) + 0.15 * (x[hip] - this.base[hip]));
        const stri = 0.5 * (x[cau] + x[put]) - this.base[cau];
        upd(pal, this.base[pal] - 1.3 * stri * daF + 0.25 * (1 - Math.min(nm.DA, 1)));
        // thalamus node: mean relay rate of the hemisphere (display) ; lesion gates relay output
        let q = 0, q0 = 0; for (let i = h * 34; i < h * 34 + 34; i++) { q += e.Qs[i]; q0 += P.Qs0[i]; }
        x[tha] = this.les[tha] * 0.5 * q / (q0 || 1);
        for (let i = h * 34; i < h * 34 + 34; i++) e.relayGate[i] = this.les[tha];
      }
      // cerebellum follows contralateral sensorimotor cortex
      for (let h = 0; h < 2; h++) { const k = R.cerebellumL - 68 + h; let s = 0, n = 0; const off = (1 - h) * 34; for (let i = 0; i < 34; i++) if (this.motorW[i + off]) { s += this.motorW[i + off] * rel[i + off]; n += this.motorW[i + off]; } x[k] += dt / this.tau[k] * (this.les[k] * clamp(this.base[k] + 1.2 * s / n + this.tonic[k] + this.drive[k] + noise(), 0, 2) - x[k]); }
      for (let k = 0; k < NSUB; k++) { this.drive[k] *= Math.exp(-dt / 0.35); this.mood[k] *= Math.exp(-dt / 45); }
      // hippocampal theta (septal pacemaker; amplitude follows ACh and engagement; strongest in REM)
      this.theta += 2 * Math.PI * 6.5 * dt; this.thetaAmp += dt / 0.5 * (clamp(0.25 * nm.ACh + (this.stage === 'REM' ? 0.6 : 0) + 0.8 * (0.5 * (x[3] + x[10]) - 0.3), 0, 1.2) - this.thetaAmp);
      // -- subcortical / stimulation inputs to cortex --
      for (let i = 0; i < N; i++) {
        const h = i < 34 ? 0 : 7;
        let eIn = this.stimE[i] + this.subGain * 0.0009 * (this.Wsc[h + 3][i] * dz(x[h + 3] - this.base[h + 3]) + this.Wsc[h + 1][i] * dz(x[h + 1] - this.base[h + 1]));
        let sIn = this.stimS[i] + this.subGain * (-0.0012 * this.isFrontal[i] * dz(x[h + 4] - this.base[h + 4]) + 0.0006 * this.motorW[i] * dz(x[(i < 34 ? R.cerebellumR : R.cerebellumL) - 68] - 0.3));
        sIn += 0.0015 * this.tonic[h + 6];                        // thalamic stimulation drives all relay sectors of that hemisphere
        e.extE[i] = eIn; e.extS[i] = sIn;
      }
      // -- regional engagement (alpha desynchronisation) --
      for (let i = 0; i < N; i++) {
        const target = clamp((Math.abs(e.drvE[i]) + Math.abs(e.drvS[i]) + Math.max(0, e.extE[i]) + Math.max(0, e.extS[i])) / 0.0012 + 0.35 * this.phasic.NE + 0.9 * this.psy * this.rec.h2a[i], 0, 1);
        this.act[i] += dt / (target > this.act[i] ? 0.15 : 0.9) * (target - this.act[i]);
      }
      // -- spindles (thalamic reticular bursts during N2) --
      if (this.wStage.S2 > 0.5 && !this.spindle) {
        this.nextSpindle -= dt;
        if (this.nextSpindle <= 0) { const kind = rnd() < 0.55 ? 'cp' : rnd() < 0.6 ? 'fr' : 'gl'; this.spindle = { t: 0, dur: 0.7 + 1.1 * rnd(), kind }; this.nextSpindle = 2.5 + 5 * rnd(); this.emit('spindle', { kind }); }
      }
      if (this.spindle) { this.spindle.t += dt; if (this.spindle.t > this.spindle.dur) this.spindle = null; }
      this.applyBlend();
    }
    // Map neuromodulatory tone -> per-region anchor blend, then refresh engine parameters.
    applyBlend() {
      const e = this.e, N = 68, nm = this.nm, K = NS.ANAMES.length;
      const ach = nm.ACh, ma = 0.6 * nm.NE + 0.4 * nm.HT;
      let ws = 0; const w = {};
      for (const [n, a, m] of NM_ANCH) { const d2 = (ach - a) * (ach - a) + (ma - m) * (ma - m); const v = 1 / ((d2 + 0.002) * (d2 + 0.002)); w[n] = v; ws += v; }
      for (const k in w) w[k] /= ws;
      // high tone beyond the wake anchor stays wake
      if (ach >= 1 && ma >= 1) { for (const k in w) w[k] = 0; w.W = 1; }
      this.wStage = w; this.wake = w.W;
      const an = this.anesEff(), eyes = this.eyesClosed ? 1 : 0.3;
      const iEO = 0, iEC = 1, iREM = 2, iS1 = 3, iS2 = 4, iSWS = 5, iSPN = 6, wA = e.wA;
      const sp = this.spindle, env = sp ? Math.sin(Math.PI * sp.t / sp.dur) ** 2 : 0;
      const cent = this.data.cent;
      for (let i = 0; i < N; i++) {
        const o = i * K;
        const ec = w.W * e.post[i] * eyes * (1 - this.act[i]);
        let vEO = w.W - ec, vEC = ec, vREM = w.REM, vS1 = w.S1, vS2 = w.S2, vSWS = w.SWS, vSPN = 0;
        if (env > 0) {
          const y = cent[i][1], z = cent[i][2];
          const foc = sp.kind === 'gl' ? 0.8 : sp.kind === 'cp' ? Math.exp(-((y + 35) * (y + 35)) / (2 * 40 * 40)) * (z > 0 ? 1 : 0.5) : Math.exp(-((y - 35) * (y - 35)) / (2 * 35 * 35));
          const m = env * foc * 0.9; vSPN = vS2 * m; vS2 *= (1 - m);
        }
        if (an > 0) {                                           // propofol-like: slow waves + frontal thalamocortical alpha/spindle-band rhythm
          const fr = this.isFrontal[i], k = 1 - an;
          vEO *= k; vEC *= k; vREM *= k; vS1 *= k; vS2 *= k; vSWS = vSWS * k + an * (fr ? 0.5 : 0.85); vSPN = vSPN * k + an * (fr ? 0.5 : 0.15);
        }
        wA[o + iEO] = vEO; wA[o + iEC] = vEC; wA[o + iREM] = vREM; wA[o + iS1] = vS1; wA[o + iS2] = vS2; wA[o + iSWS] = vSWS; wA[o + iSPN] = vSPN;
        // receptor-weighted pharmacology
        e.gainE[i] = 1 + 0.10 * this.psy * (this.rec.h2a[i] - 0.3);
        e.gainI[i] = 1 + 0.22 * this.gabaA * (0.5 + 0.5 * this.rec.gabaa[i]);
        e.noiseReg[i] = 1 + 0.6 * this.psy * this.rec.h2a[i];
        e.ctGain[i] = 1 + this.seizure;
      }
      e.updateParams();
    }
    // behavioural arousal (0 = unresponsive, 1 = fully awake)
    // behavioural arousal (0 = unresponsive, 1 = fully awake): monoaminergic tone dominates, acetylcholine contributes;
    // central thalamic stimulation partly counteracts anaesthesia (Schiff et al. 2007; Redinbaugh et al. 2020)
    arousal() {
      if (this.asleep) return clamp(0.25 * this.wake, 0, 0.2);
      const ma = Math.min(0.6 * this.nm.NE + 0.4 * this.nm.HT, 1.2), ach = Math.min(this.nm.ACh, 1.2);
      return clamp((1.25 * (0.7 * ma + 0.3 * ach) - 0.25) * (1 - 1.15 * this.anesEff()), 0, 1);
    }
    anesEff() { return this.anes * (1 - 0.7 * clamp((this.tonic[6] + this.tonic[13]) / 0.8, 0, 1)); }
    // z-like activity for a region index (0..88), for display
    activity(r) {
      const e = this.e;
      if (r < 68) return (e.Qe[r] - e.P.Qe0[r]) / 1.2;
      const k = r - 68; return (this.x[k] - this.base[k]) / (k >= 14 && k <= 18 ? 0.35 : 0.18);
    }
  }
  NS.Systems = Systems; NS.R = R; NS.DK = DK; NS.SUBN = SUBN; NS.EXTRA = EXTRA; NS.NREG = NREG;
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
