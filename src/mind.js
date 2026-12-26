// ============================================================================
// mind.js — the cognitive loop: hearing -> lexical access -> case-frame
// integration -> memory (neural associative store) -> appraisal -> message
// planning -> formulation -> articulation.  Every stage drives, and is gated by,
// the simulated regions that the literature assigns to it (dual-stream model,
// Hickok & Poeppel 2007; memory–unification–control, Hagoort 2013; lexical
// access timing, Indefrey & Levelt 2004).  No language model is involved:
// replies are assembled from retrieved memories and the current neural state.
// ============================================================================
(function (NS) {
  'use strict';
  const K = NS.K, L = NS.Lex, Sp = NS.Speech, R = NS.R;
  const SELF = '@self', USER = '@user';
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const PSYCH = { 좋다: '좋아하다', 싫다: '싫어하다', 무섭다: '무서워하다', 필요하다: '필요하다', 궁금하다: '궁금하다' };
  const ATTRN = new Set(['색', '색깔', '맛', '냄새', '모양', '크기', '나이', '온도', '무게', '길이', '높이', '속도', '거리', '취미', '성별', '키', '값', '이름', '수도', '직업', '기분', '소리', '뜻', '의미', '생일', '고향', '종류', '성격', '촉감', '밝기', '힘', '평가', '성질', '상태', '날씨', '깊이', '굵기', '두께', '가격', '난이도']);
  const SINGLE = new Set(['이름', '나이', '수도', '생일', '고향', '성별', '키', '직업']);
  const INTRO = new Set(['졸리다', '피곤하다', '무섭다', '불안하다', '행복하다', '기쁘다', '슬프다', '우울하다', '화나다', '아프다', '배고프다', '목마르다', '심심하다', '괜찮다', '외롭다', '궁금하다', '춥다', '덥다', '즐겁다', '신나다', '편하다', '힘들다', '지루하다', '놀라다', '배부르다', '부끄럽다', '불편하다']);
  const PRAISE_PRED = new Set(['똑똑하다', '착하다', '귀엽다', '멋있다', '멋지다', '대단하다', '훌륭하다', '예쁘다', '좋다', '친절하다', '소중하다', '재미있다', '재밌다', '신기하다', '놀랍다', '아름답다', '강하다', '사랑하다', '좋아하다', '칭찬하다', '믿다', '고맙다', '감사하다']);
  const INSULT_PRED = new Set(['멍청하다', '못생기다', '바보같다', '나쁘다', '싫다', '싫어하다', '미워하다', '더럽다', '이상하다', '재미없다', '지루하다', '약하다', '꺼지다', '닥치다', '위험하다']);
  const THREAT_PRED = new Set(['죽이다', '때리다', '부수다', '끄다', '버리다', '없애다', '아프게하다', '혼내다', '싸우다', '죽다']);
  const COLOR_SET = () => true;

  class Mind {
    constructor(core, mem, opt) {
      opt = opt || {};
      this.core = core; this.e = core.e; this.sys = core.sys; this.mem = mem;
      this.rng = NS.makeRng((opt.seed || 5) + 31);
      this.queue = [];                                          // timed events {t, fn}
      this.inbox = []; this.busy = false;
      this.listeners = [];
      this.wm = { items: [], topic: null, lastQuery: null, lastSaid: null, lastHeard: null, lastAnswer: null };
      this.episodes = [];                                       // hippocampus-dependent episodic record
      this.expect = null;                                       // what the brain is waiting to hear {type, word, until}
      this.percepts = []; this.lastReportT = -99; this.lastSpontT = 0; this.spontCount = 0; this.quietUntil = 0;
      this.cause = null;                                        // last appraised cause of affect {type, text, t}
      this.rpe = { praise: 0.2, insult: -0.1 };                 // learned expectations (Schultz et al. 1997; Rescorla–Wagner)
      this.bond = 0; this.pain = 0; this.anger = 0; this.bored = 0;
      this.cs = new Map();                                      // conditioned affect per concept (amygdala-dependent)
      this.recentConcepts = [];                                 // [{cid, t}] for conditioning and thought
      this.dreams = []; this.lastDream = null; this.dreamHeard = [];
      this.birth = 0; this.sayId = 0; this.selfName = null; this.muteInnate = false;
      this.affect = { val: 0, aro: 0.5, label: 'calm' };
      this.lastUpd = 0; this.lastStage = 'W'; this.thought = '';
      this.stimLog = new Map();
      this.disrupt = new Float32Array(68);
    }
    on(fn) { this.listeners.push(fn); }
    emit(m) { m.t = this.core.t; for (const f of this.listeners) f(m); }
    at(delay, fn) { this.queue.push({ t: this.core.t + delay, fn }); }
    pick(arr) { return arr[Math.floor(this.rng() * arr.length)]; }
    // ---- neural interface ---------------------------------------------------------
    drive(name, mv) {                                           // phasic drive of a region by name ('L_x' or 'x' for both sides)
      const e = this.e, sys = this.sys, v = mv * 1e-3;
      const one = (i) => { if (i == null) return; if (i < 68) e.drvE[i] += v; else sys.drive[i - 68] += mv * 0.25; };
      if (R[name] != null) one(R[name]); else { one(R['L_' + name]); one(R['R_' + name]); }
    }
    driveRelay(name, mv) { const e = this.e, v = mv * 1e-3; const one = i => { if (i != null && i < 68) e.drvS[i] += v; }; if (R[name] != null) one(R[name]); else { one(R['L_' + name]); one(R['R_' + name]); } }
    drivePattern(cid, mv) { const p = L.pattern(cid); if (!p) return; const e = this.e, sys = this.sys; for (let i = 0; i < 89; i++) { if (p[i] < 0.3) continue; if (i < 68) e.drvE[i] += p[i] * mv * 1e-3; else sys.drive[i - 68] += p[i] * mv * 0.2; } }
    // functional integrity of a region (0 = lesioned or disrupted, 1 = intact)
    integ(name) {
      const e = this.e, sys = this.sys;
      const one = i => i == null ? 1 : i < 68 ? e.lesion[i] * (1 - this.disrupt[i]) : sys.les[i - 68];
      if (R[name] != null) return one(R[name]);
      return 0.5 * (one(R['L_' + name]) + one(R['R_' + name]));
    }
    fn() {                                                      // functional systems derived from regional integrity
      const g = n => this.integ(n);
      const hearing = Math.max(g('L_transversetemporal') * (0.3 + 0.7 * g('L_superiortemporal')), g('R_transversetemporal') * (0.3 + 0.7 * g('R_superiortemporal')));
      return {
        hearing, wernicke: g('L_superiortemporal') * (0.4 + 0.6 * g('L_bankssts')), lexicon: g('L_middletemporal'),
        broca: 0.55 * g('L_parsopercularis') + 0.45 * g('L_parstriangularis'), brocaStim: Math.max(this.disrupt[R.L_parsopercularis], this.disrupt[R.L_parstriangularis] * 0.8) * (this.sys.stimE[R.L_parsopercularis] > 0 || this.sys.stimE[R.L_parstriangularis] > 0 ? 1 : 0), motorSpeech: g('L_precentral'), sma: g('L_superiorfrontal'),
        arcuate: g('L_supramarginal'), atl: 0.6 * g('L_temporalpole') + 0.4 * g('R_temporalpole'), hippo: 0.5 * (g('L_hippocampus') + g('R_hippocampus')),
        dlpfc: g('rostralmiddlefrontal'), amyg: g('amygdala'), acc: g('caudalanteriorcingulate'), vm: g('medialorbitofrontal'), cereb: g('cerebellumL') * 0.5 + g('cerebellumR') * 0.5,
        v1: g('pericalcarine'), thal: g('thalamus'), bg: 0.5 * g('putamen') + 0.5 * g('caudate'),
      };
    }
    // ---- affect: read out of limbic / neuromodulatory state (circumplex model, Russell 1980) -------------
    readAffect() {
      const sys = this.sys, e = this.e, x = sys.x, nm = sys.nm;
      const amy = 0.5 * (x[1] + x[8]) - sys.base[1], acc = 0.5 * (x[0] + x[7]) - sys.base[0];
      const rel = n => { const i = R['L_' + n], j = R['R_' + n]; return 0.5 * ((e.Qe[i] - e.P.Qe0[i]) / e.P.Qe0[i] + (e.Qe[j] - e.P.Qe0[j]) / e.P.Qe0[j]); };
      const ins = rel('insula'), dacc = rel('caudalanteriorcingulate'), vm = rel('medialorbitofrontal');
      const val = Math.tanh(3.2 * acc + 0.9 * (nm.DA - 1) + 0.5 * (nm.HT - 1) + 0.6 * vm - 3.6 * amy - 0.5 * Math.max(0, ins + dacc) - 1.2 * this.pain + 0.25 * this.bond - 0.5 * this.anger);
      const aro = clamp(0.55 * nm.NE + 2.2 * Math.max(0, amy) + 0.25 * (nm.DA - 1) + 0.9 * this.pain + 0.5 * this.anger, 0, 1.6) * sys.arousal();
      const sleepy = sys.sleepiness || 0;
      let label = 'calm';
      if (sys.arousal() < 0.25) label = 'asleep';
      else if (this.pain > 0.35) label = 'pain';
      else if (amy > 0.22 && aro > 0.75) label = 'fear';
      else if (this.anger > 0.45) label = 'anger';
      else if (val > 0.5 && aro > 0.7) label = 'joy';
      else if (val > 0.28) label = 'good';
      else if (val < -0.5 && aro < 0.6) label = 'sad';
      else if (val < -0.28) label = 'bad';
      else if (sleepy > 0.8 || sys.inertia > 0.3) label = 'sleepy';
      else if (this.bored > 0.7) label = 'bored';
      this.affect = { val, aro, label, amy, acc, sleepy };
      return this.affect;
    }
    // slow limbic tone set by appraisal (decays over ~40 s): mood
    tone(target, amount) { const sys = this.sys; const ks = target === 'amygdala' ? [1, 8] : target === 'accumbens' ? [0, 7] : target === 'hippocampus' ? [3, 10] : []; for (const k of ks) sys.mood[k] = clamp(sys.mood[k] + amount, -0.15, 0.6); }
    appraise(kind, strength, text) {
      const sys = this.sys, f = this.fn(), s = strength == null ? 1 : strength;
      if (kind === 'praise' || kind === 'love' || kind === 'thanks' || kind === 'reward') {
        const r = kind === 'love' ? 1.2 : kind === 'thanks' ? 0.6 : 1, delta = r * s - this.rpe.praise; this.rpe.praise += 0.3 * delta;
        sys.burst('DA', 0.9 * delta); this.tone('accumbens', 0.16 * Math.max(0.15, delta) * s); this.tone('amygdala', -0.05);
        this.drive('medialorbitofrontal', 1.0); this.drive('accumbens', 1.2 * Math.max(0.2, delta)); this.bond = clamp(this.bond + 0.12 * s, -1, 1.5); this.anger *= 0.5;
        this.cause = { type: kind, text, t: this.core.t, rpe: delta };
      } else if (kind === 'insult' || kind === 'reject') {
        const delta = -1 * s - this.rpe.insult; this.rpe.insult += 0.3 * delta;
        sys.burst('DA', 0.5 * delta); sys.burst('NE', 0.35 * s);
        if (f.amyg > 0.3) { this.tone('amygdala', 0.10 * s * f.amyg); this.drive('amygdala', 1.0 * f.amyg); }
        this.drive('insula', 1.0); this.drive('caudalanteriorcingulate', 1.2); sys.mood[0] *= 0.3; sys.mood[7] *= 0.3; this.tone('accumbens', -0.06 * s); this.tone('amygdala', 0.05 * s);   // social pain: Eisenberger et al. 2003; negativity bias
        this.anger = clamp(this.anger + 0.3 * s * (1.3 - 0.4 * sys.nm.HT), 0, 1.2); this.bond = clamp(this.bond - 0.15 * s, -1, 1.5);
        this.cause = { type: kind, text, t: this.core.t };
      } else if (kind === 'threat') {
        sys.burst('NE', 0.7 * s);
        if (f.amyg > 0.3) { this.tone('amygdala', 0.22 * s * f.amyg); this.drive('amygdala', 2.0 * f.amyg); this.sys.drive[R.hypothalamus - 68] += 0.2; }
        this.drive('insula', 0.8); this.drive('caudalanteriorcingulate', 1.0);
        this.cause = { type: 'threat', text, t: this.core.t };
      } else if (kind === 'soothe') {
        this.tone('amygdala', -0.12 * s); this.anger *= 0.4; sys.burst('HT', 0.2); this.drive('medialorbitofrontal', 0.8); this.bond = clamp(this.bond + 0.05, -1, 1.5);
      } else if (kind === 'novel') { sys.burst('NE', 0.18 * s); sys.burst('ACh', 0.2 * s); sys.burst('DA', 0.15 * s); this.drive('hippocampus', 1.0); this.bored = 0; }
      else if (kind === 'pain') {
        this.pain = clamp(this.pain + 0.6 * s, 0, 1.5); sys.burst('NE', 0.8 * s);
        this.drive('insula', 2.0 * s); this.drive('caudalanteriorcingulate', 2.0 * s); this.driveRelay('postcentral', 1.5 * s); this.drive('thalamus', 1.0 * s);
        if (f.amyg > 0.3) { this.drive('amygdala', 1.2 * f.amyg * s); this.tone('amygdala', 0.08 * s * f.amyg); }
        this.cause = { type: 'pain', text: text || '', t: this.core.t };
      }
    }
    // ---- memory wrappers: gains follow hippocampal / temporal integrity, arousal, acetylcholine ----------
    tuneMemory() {
      const f = this.fn(), sys = this.sys, m = this.mem;
      m.hipGain = f.hippo >= 0.99 ? 1 : f.hippo * 0.9;
      m.hubGain = clamp(0.55 + 0.45 * f.atl, 0, 1) * clamp(0.4 + 0.6 * f.lexicon, 0, 1);
      const ar = sys.arousal();
      m.noise = 0.05 + 1.6 * Math.max(0, 0.85 - ar) + 1.2 * Math.max(0, sys.gabaA) + 0.9 * sys.psy + 1.5 * Math.max(0, (sys.sleepiness || 0) - 0.85);
      return f;
    }
    encodeStrength() {                                          // hippocampal one-shot encoding (ACh-gated: Hasselmo 2006)
      const f = this.fn(), sys = this.sys;
      return clamp(f.hippo * Math.pow(clamp(sys.nm.ACh, 0, 1.2), 1.2) * (1 - 0.9 * Math.max(0, sys.gabaA)) * clamp(sys.arousal() * 1.3, 0, 1) * (0.85 + 0.15 * clamp(sys.nm.DA, 0, 1.5)), 0, 1);
    }
    learn(s, r, o, emo) {
      const h = this.encodeStrength(), tr = { op: 'store', s, r, o, hip: h };
      // single-valued attributes: a new value overwrites (long-term depression of the old trace)
      const base = r[0] === '¬' ? r.slice(1) : r;
      if (SINGLE.has(base) && r[0] !== '¬') { const old = this.recall({ s, r }, 2).filter(x => x.o !== o); for (const x of old) { this.mem.weaken(x.s, x.r, x.o, 0.2); tr.replaced = x.o; } }
      // a statement and its negation cannot both stand
      const opp = r[0] === '¬' ? base : '¬' + r; if (this.mem.facts.has(this.mem.key(s, opp, o))) { this.mem.weaken(s, opp, o, 0.15); tr.revised = true; }
      if (r === '이다' && this.lexParent(s) === o) { tr.known = true; tr.lex = true; tr.op = 'known'; this.drive('temporalpole', 0.8); return tr; }   // already part of the word's meaning
      const known = this.mem.facts.get(this.mem.key(s, r, o));
      tr.known = !!(known && (known.c >= 0.75 || known.h >= 0.75));
      this.mem.store(s, r, o, { hip: h >= 0.3 ? h : 0, ctx: 0.18 * clamp(this.fn().atl + 0.2, 0, 1), emo: emo || 0 });
      this.wm.items.unshift({ s, r, o, t: this.core.t }); if (this.wm.items.length > 4) this.wm.items.pop();
      this.drive('hippocampus', 1.2); this.drive('entorhinal', 0.8); this.drive('temporalpole', 0.5);
      return tr;
    }
    // Category knowledge that comes with the word itself (참새 is a 새): part of the mental lexicon, held in the
    // anterior and middle temporal lobe and not dependent on the hippocampus (semantic memory: Patterson et al. 2007).
    // Words taught during a conversation do not have it; their facts go through the hippocampal store like any other.
    lexParent(s) {
      const c = L.concepts.get(s); if (!c || c.pos !== 'N' || c.learned || !c.parent || !L.concepts.has(c.parent)) return null;
      const f = this.fn(); if (f.atl * (0.4 + 0.6 * f.lexicon) < 0.35) return null;
      if (this.mem.facts.has(this.mem.key(s, '¬이다', c.parent))) return null;      // the user has corrected it
      return c.parent;
    }
    lexFacts(cue, max) {
      const out = []; if (cue.r != null && cue.r !== '이다') return out;
      if (cue.s != null) { const p = this.lexParent(cue.s); if (p && (cue.o == null || cue.o === p)) out.push({ s: cue.s, r: '이다', o: p, conf: 0.95, via: 'lexicon' }); }
      else if (cue.o != null && cue.r === '이다') {
        const kids = L.kidsOf(cue.o); if (!kids.length) return out;
        const f = this.fn(); if (f.atl * (0.4 + 0.6 * f.lexicon) < 0.35) return out;
        const pick = kids.slice(); for (let i = pick.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); const t = pick[i]; pick[i] = pick[j]; pick[j] = t; }
        for (const k of pick) { if (out.length >= max) break; if (!this.mem.facts.has(this.mem.key(k, '¬이다', cue.o))) out.push({ s: k, r: '이다', o: cue.o, conf: 0.95, via: 'lexicon' }); }
      }
      return out;
    }
    recall(cue, max) {
      this.tuneMemory();
      max = max || 3;
      const lex = this.lexFacts(cue, max), f = this.fn();
      let res = this.mem.query(cue, { max });
      if (lex.length) { res = lex.concat(res.filter(x => !lex.some(y => y.s === x.s && y.r === x.r && y.o === x.o))).slice(0, Math.max(max, lex.length)); this.drive('temporalpole', 0.9); this.drive('L_middletemporal', 0.6); }
      // working memory (dorsolateral prefrontal): the last few statements stay available for ~30 s without the hippocampus
      if (f.dlpfc > 0.4) for (const w of this.wm.items) { if (this.core.t - w.t > 30) continue; if ((cue.s == null || cue.s === w.s) && (cue.r == null || cue.r === w.r) && (cue.o == null || cue.o === w.o) && !res.some(x => x.s === w.s && x.r === w.r && x.o === w.o)) res.push({ s: w.s, r: w.r, o: w.o, conf: 0.9, via: 'working memory' }); }
      if (res.length) { this.drive('hippocampus', 0.9 * f.hippo); this.drive('temporalpole', 0.8); this.drive('posteriorcingulate', 0.5); this.drive('precuneus', 0.4); }
      return res;
    }
    // inherit through is-a links (Collins & Quillian 1969): breadth-first over parents, up to three levels.
    // want: optional specific value to look for.  Returns {res, chain} where chain lists the categories climbed.
    recallInherit(s, r, want) {
      let frontier = [{ c: s, chain: [] }]; const seen = new Set([s]);
      for (let depth = 0; depth < 4 && frontier.length; depth++) {
        const next = [];
        for (const node of frontier) {
          const res = want != null ? this.recall({ s: node.c, r, o: want }, 1) : this.recall({ s: node.c, r }, 3);
          if (res.length) return { res, chain: node.chain };
          if (depth === 3) continue;
          for (const up of this.recall({ s: node.c, r: '이다' }, 4)) if (!seen.has(up.o)) { seen.add(up.o); next.push({ c: up.o, chain: node.chain.concat([up.o]) }); }
        }
        frontier = next;
      }
      return { res: [], chain: [] };
    }
    note(text, extra) { this.emit(Object.assign({ kind: 'note', text }, extra || {})); }
    remember(ep) { const f = this.fn(); if (f.hippo * clamp(this.sys.nm.ACh, 0, 1) < 0.35) return; ep.t = this.core.t; ep.str = this.encodeStrength() * (1 + 0.5 * Math.abs(ep.emo || 0)); this.episodes.push(ep); if (this.episodes.length > 60) this.episodes.shift(); }
    touch(cid) { if (!cid || cid[0] === '@') return; this.recentConcepts.push({ cid, t: this.core.t }); if (this.recentConcepts.length > 12) this.recentConcepts.shift(); }
  }
  NS.Mind = Mind; NS.MindConst = { SELF, USER, PSYCH, ATTRN, SINGLE, INTRO, PRAISE_PRED, INSULT_PRED, THREAT_PRED };
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
