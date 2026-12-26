// ============================================================================
// mind2.js — comprehension: case frame -> propositions / questions / acts,
// and message planning (what to say).  Extends Mind.prototype.
// ============================================================================
(function (NS) {
  'use strict';
  const K = NS.K, L = NS.Lex, Sp = NS.Speech, R = NS.R, M = NS.Mind.prototype;
  const { SELF, USER, PSYCH, ATTRN, SINGLE, INTRO, PRAISE_PRED, INSULT_PRED, THREAT_PRED } = NS.MindConst;
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
  const first = (fr, ...roles) => { for (const r of roles) if (fr.args[r] && fr.args[r].length) return fr.args[r][0]; return null; };
  const NATIVE = ['하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
  const MOODN = new Set(['기분', '느낌', '마음', '컨디션']);

  // referent of a noun phrase -> concept id (learning unknown words on the way)
  M.resolve = function (np) {
    if (!np) return null;
    if (np.head === 'USER') return USER; if (np.head === 'SELF') return SELF; if (np.head === 'WE') return USER;
    if (np.head === 'THIS' || np.head === 'THAT') return this.wm.topic;
    if (np.head === '?' || np.q) return null;
    if (np.num != null && !np.unk) return String(np.num) + (np.cnt || '');
    if (np.compound && !L.concepts.has(np.head)) { const b = L.concepts.get(np.base); const c = L.learn(np.head, 'N', Object.assign({}, b ? b.f : {}, { spa: 0.9 })); c.parent = '위치'; c.compound = true; return np.head; }
    if (np.unk && !L.get(np.head)) { L.learn(np.head, 'N', {}); this._newWords.push(np.head); }
    return np.head;
  };
  const subjectNP = (fr, exclude) => { for (const r of ['TOP', 'SUB', 'TOPX', 'BARE']) for (const np of (fr.args[r] || [])) if (np !== exclude && np.role !== 'PRED') return np; return null; };
  const otherNP = (fr, a, ...roles) => { for (const r of roles) for (const np of (fr.args[r] || [])) if (np !== a) return np; return null; };

  // ---- statement -> propositions [{s, r, o}] ---------------------------------------------
  M.propsOf = function (fr) {
    const out = [], add = (s, r, o, neg) => { if (s && o && r) out.push({ s, r: neg ? '¬' + r : r, o }); };
    const pc = L.get(fr.pred);
    const adjProp = (s, cid, neg) => { const c = L.get(cid); if (!c) return; add(s, c.attr || '성질', c.value || cid, neg); };
    if (!fr.pred) return out;
    if (fr.cop) {
      const P = fr.predNP, X = subjectNP(fr, P); if (!P) return out;
      const o = this.resolve(P);
      if (X && X.poss && !X.q) add(this.resolve(X.poss), X.head, o, false);
      else {
        const s = X ? this.resolve(X) : null; const oc = L.get(o);
        if (s) {
          if (P.num != null && P.cnt === '살') add(s, '나이', o, false);
          else if (oc && oc.cat === 'color' && o !== '색') add(s, '색', o, false);
          else if (P.unk && (s === USER || s === SELF)) add(s, '이름', o, false);
          else add(s, '이다', o, false);
          for (const m of P.mods || []) adjProp(s, m, false);
        }
      }
    } else if (fr.pred === '아니다') {
      const X = first(fr, 'TOP', 'TOPX') || (fr.nps.length > 1 ? fr.nps[0] : null), Y = X ? otherNP(fr, X, 'SUB', 'BARE') : null;
      if (X && Y) { const o = this.resolve(Y), oc = L.get(o); add(this.resolve(X), oc && oc.cat === 'color' ? '색' : '이다', o, true); }
    } else if (pc && pc.pos === 'A') {
      const T = first(fr, 'TOP', 'TOPX'), S2 = first(fr, 'SUB'), B = first(fr, 'BARE'), LOC = first(fr, 'LOC');
      if (fr.pred === '있다' || fr.pred === '없다') {
        const neg = fr.pred === '없다' ? !fr.neg : fr.neg, X = T || (S2 && LOC ? S2 : null) || (B && (S2 || LOC) ? B : null);
        if (X && LOC) add(this.resolve(X), '위치', this.resolve(LOC), neg);
        else if (X && S2 && X !== S2) add(this.resolve(X), '있다', this.resolve(S2), neg);
        else if (X && B && X !== B) add(this.resolve(X), '있다', this.resolve(B), neg);
        else if (!X && S2 && B) add(this.resolve(B), '있다', this.resolve(S2), neg);
      } else if (PSYCH[fr.pred] && S2 && MOODN.has(S2.head) && (!T || T.head === 'USER' || T.head === 'SELF')) {
        add(T && T.head === 'SELF' ? SELF : USER, '기분', fr.pred, fr.neg);       // "나는 기분이 좋아"
      } else if (PSYCH[fr.pred] && T && S2 && T !== S2 && !S2.q && !T.q && !this.animate(T)) {
        add(this.resolve(T), this.resolve(S2), fr.pred, fr.neg);                 // "사과는 맛이 좋아": a property of the apple, not a liking
      } else if (PSYCH[fr.pred]) {
        const exp = T || (B && S2 ? B : null), th = S2 || (exp !== B ? B : null) || first(fr, 'OBJ');
        if (exp && th && exp !== th) add(this.resolve(exp), PSYCH[fr.pred], this.resolve(th), fr.neg);
        else if (!exp && th) add(USER, PSYCH[fr.pred], this.resolve(th), fr.neg);
        else if (exp) adjProp(this.resolve(exp), fr.pred, fr.neg);
      } else if (T && S2 && T !== S2 && !S2.q && !T.q && !S2.poss) {
        // double-subject sentence: "코끼리는 코가 길어", "사과는 맛이 좋아" -> the second noun names the part or aspect
        const part = this.resolve(S2); add(this.resolve(T), part === '색깔' ? '색' : part, pc.value || fr.pred, fr.neg);
      } else {
        const X = T || S2 || B; const s = X ? this.resolve(X) : USER;
        if (X && X.poss) add(this.resolve(X.poss), X.head, pc.value || fr.pred, fr.neg); else adjProp(s, fr.pred, fr.neg);
        for (const m of (X && X.mods) || []) adjProp(s, m, false);
      }
    } else if (pc && pc.pos === 'V') {
      const QT = first(fr, 'QUOTE'), OBJ = first(fr, 'OBJ'), LOC = first(fr, 'LOC', 'DIR'), DAT = first(fr, 'DAT');
      let X = first(fr, 'TOP', 'SUB', 'TOPX'); const bares = (fr.args.BARE || []).slice();
      if (!X && bares.length && (bares.length > 1 || bares[0].pron || OBJ || LOC)) X = bares.shift();
      if ((fr.pred === '부르다' || fr.pred === '하다') && QT) {                 // naming: "X를 Y라고 불러", "나는 Y라고 해"
        const who = OBJ ? this.resolve(OBJ) : X ? this.resolve(X) : USER; add(who, '이름', this.resolve(QT), false);
      } else {
        const s = X ? this.resolve(X) : USER, O = OBJ || bares[0] || null;
        const rel = fr.want ? '원하다' : fr.pred;
        const T2 = first(fr, 'TOP', 'TOPX'), S2 = first(fr, 'SUB');
        if (!O && !LOC && T2 && S2 && T2 !== S2 && !S2.q && !T2.q && !fr.want) {
          if (S2.pron) add(this.resolve(S2), rel, this.resolve(T2), fr.neg);       // "사과는 내가 먹었어": the topic is the object
          else add(this.resolve(T2), this.resolve(S2), fr.pred, fr.neg);           // "두리안은 냄새가 나", "코끼리는 코가 움직여"
        }
        else if (O) add(s, rel, this.resolve(O), fr.neg);
        else if (LOC && Sp.LOCV.has(fr.pred)) add(s, fr.pred, this.resolve(LOC), fr.neg);
        else if (LOC && fr.pred === '있다') add(s, '위치', this.resolve(LOC), fr.neg);
        else if (fr.want) add(s, '원하다', fr.pred, fr.neg);
        else if (pc.attr) add(s, pc.attr, fr.pred, fr.neg);
        else add(s, '행동', fr.pred, fr.neg);
      }
    }
    // an earlier clause joined with -고 shares the subject: "강아지는 동물이고 귀여워"
    if (fr.prevPreds && out.length) {
      const s = out[0].s;
      for (const p of fr.prevPreds) {
        if (p.f && p.f.a) continue;
        if (p.cid === '이다' && p.np) { const o = this.resolve(p.np), oc = L.get(o); add(s, oc && oc.cat === 'color' ? '색' : '이다', o, false); }
        else { const c = L.get(p.cid); if (c && c.pos === 'A' && !PSYCH[p.cid] && p.cid !== '있다' && p.cid !== '없다') adjProp(s, p.cid, false); else if (c && c.pos === 'V' && p.f.c === 'and') add(s, c.attr || '행동', p.cid, false); }
      }
    }
    return out;
  };

  // ---- small generators ----------------------------------------------------------------------
  M.fact = function (s, r, o, opt) { return Sp.fact(s, r, o, this._can ? Object.assign({ can: true }, opt || {}) : opt); };
  M.sayFact = function (f, opt) { return this.fact(f.s, f.r, f.o, opt); };
  M.ans = function (s, r, o, slot) { return Sp.answer(s, r, o, slot, this._can ? { can: true } : null); };
  // can this referent have likes and feelings?  (decides "X는 Y가 좋아": a liking, or a property of X)
  M.animate = function (np) {
    if (!np) return false; if (np.pron) return true; const c = L.concepts.get(np.head); if (!c) return false;
    return ['person', 'family', 'job', 'animal', 'bird', 'fish', 'insect', 'being'].includes(c.cat) || (c.f.soc || 0) >= 0.6 || (c.f.ani || 0) >= 0.6 || this.userName() === np.head || this.myName() === np.head;
  };
  M.describe = function (cid, max) {
    const res = this.recall({ s: cid }, max || 3), parts = res.map(f => this.sayFact(f));
    return { res, text: parts.join('. ') };
  };
  M.userName = function () { const r = this.recall({ s: USER, r: '이름' }, 1); return r.length ? r[0].o : null; };
  M.myName = function () { const r = this.recall({ s: SELF, r: '이름' }, 1); return r.length ? r[0].o : null; };
  M.voc = function () { const n = this.userName(); return n ? ', ' + Sp.noun(n) : ''; };
  M.moodText = function (withCause) {
    const a = this.readAffect(); const P = {
      calm: ['괜찮아. 차분해', '그냥 그래. 편안해', '평온해'], good: ['좋아', '기분 좋아', '꽤 좋아'], joy: ['아주 좋아!', '신나!', '기분이 정말 좋아!'],
      bad: ['별로야', '좀 불편해', '기분이 안 좋아'], sad: ['슬퍼', '기운이 없어', '마음이 무거워'], fear: ['무서워', '불안해. 두근거려', '겁나'], anger: ['화가 나', '기분 나빠'],
      pain: ['아파', '아파… 그만해줘'], sleepy: ['졸려…', '눈이 감겨… 졸려'], bored: ['심심해', '지루해'], asleep: ['…'] };
    let t = this.pick(P[a.label] || P.calm);
    if (withCause) { const c = this.causeText(a.label); if (c) t += '. ' + c; }
    return t;
  };
  M.causeText = function (label) {
    const c = this.cause, recent = c && this.core.t - c.t < 150, hip = this.fn().hippo > 0.5;
    const neutral = label === 'calm' || label === 'sleepy' || label === 'bored';
    if (label === 'sleepy') return '깨어 있은 지 오래됐어';
    if (label === 'bored') return '한동안 조용했잖아';
    if (neutral) return '';
    if (!recent || !hip) return this.pick(['왜 그런지는 모르겠어', '이유는 모르겠어. 갑자기 그래', '뭔가 그냥 그런 느낌이야']);
    const neg = label === 'fear' || label === 'bad' || label === 'sad' || label === 'anger' || label === 'pain';
    if (c.type === 'praise' || c.type === 'love' || c.type === 'thanks') return neg ? '왜 그런지는 모르겠어' : '네가 좋은 말을 해줘서';
    if (c.type === 'reward') return neg ? '왜 그런지는 모르겠어' : '방금 뭔가 좋은 게 있었어';
    if (c.type === 'greet') return neg ? '' : '네가 말을 걸어줘서';
    if (c.type === 'insult' || c.type === 'reject') return neg ? '아까 네 말이 아팠어' : '';
    if (c.type === 'threat') return neg ? '네가 무서운 말을 했잖아' : '';
    if (c.type === 'pain') return neg ? '방금 아팠어' : '';
    if (c.type === 'stim') return this.pick(['왜 그런지는 모르겠어', '이유는 모르겠어. 갑자기 그래']);     // direct stimulation leaves no reportable cause
    return '';
  };
  M.ageText = function () { const s = Math.max(1, Math.round((this.core.t - this.birth))); return s < 90 ? s + '초' : Math.round(s / 60) + '분'; };
  M.attitude = function (cid) {                                 // the brain's own stance toward a concept
    if (cid === USER) return this.bond > 0.25 ? { v: 1, t: '응, 좋아해. 너랑 얘기하는 게 좋아' } : this.bond < -0.25 ? { v: -1, t: '…지금은 잘 모르겠어. 아까 한 말이 아팠어' } : { v: 0, t: '아직 잘 몰라. 더 얘기해보자' };
    if (cid === SELF) return { v: 0, t: '나는 나야. 싫지는 않아' };
    const like = this.recall({ s: SELF, r: '좋아하다', o: cid }, 1), dis = this.recall({ s: SELF, r: '싫어하다', o: cid }, 1);
    if (like.length) return { v: 1, t: '응, 좋아해' }; if (dis.length) return { v: -1, t: '아니, 싫어해' };
    const c = L.get(cid), cs = this.cs.get(cid) || 0, v = (c ? c.val : 0) + cs;
    if (cs < -0.25) return { v: -1, t: Sp.noun(cid) + '… 왠지 싫어. 겁나' };
    if (!c || (c.learned && !Object.keys(c.f).length)) return { v: 0, t: '잘 모르겠어. ' + Sp.top(cid) + ' 아직 잘 몰라' };
    if (v > 0.25) return { v: 1, t: this.pick(['응, 좋아', '좋아. ' + Sp.obj(cid) + ' 떠올리면 기분이 좋아져']) };
    if (v < -0.25) return { v: -1, t: this.pick(['아니, 별로야', '음… ' + Sp.top(cid) + ' 좀 무서워']) };
    return { v: 0, t: this.pick(['잘 모르겠어. 겪어본 적이 없어', '그냥 그래']) };
  };
  M.verifyIsA = function (x, y) {
    if (this.recall({ s: x, r: '¬이다', o: y }, 1).length) return { ans: false, chain: [] };
    let frontier = [{ c: x, chain: [] }]; const seen = new Set([x]);
    for (let d = 0; d < 4 && frontier.length; d++) {
      const next = [];
      for (const node of frontier) {
        if (this.recall({ s: node.c, r: '이다', o: y }, 1).length) return { ans: true, chain: node.chain };
        for (const up of this.recall({ s: node.c, r: '이다' }, 4)) if (!seen.has(up.o)) { seen.add(up.o); next.push({ c: up.o, chain: node.chain.concat([up.o]) }); }
      }
      frontier = next;
    }
    return { ans: null, chain: [] };
  };

  // ---- a word the lexicon does not have, in predicate position ------------------------------------
  // Its dictionary form is recovered by running the conjugation rules backwards (Lex.guessPred); nothing is looked up.
  const CLSNAME = { b: 'ㅂ 불규칙', bo: 'ㅂ 불규칙', d: 'ㄷ 불규칙', s: 'ㅅ 불규칙', h: 'ㅎ 불규칙', reu: '르 불규칙' };
  M.guessNewPred = function (fr) {
    const toks = fr.toks; if (!toks.length) return null;
    const e = toks[toks.length - 1].e, last = toks.filter(t => t.e === e);
    const hasObj = fr.nps.some(n => n.role === 'OBJ' && n.e !== e), degree = fr.advs.some(a => ['very', 'really', 'little', 'much', 'more', 'most', 'quite'].includes(a));
    // (1) unknown root + 하다: "말랑해", "뒤척뒤척해"
    if (fr.pred && fr.predTok && fr.predTok.lightNoun && fr.pred.endsWith('하다') && !L.get(fr.pred) && fr.predTok.e === e) {
      const base = fr.predTok.lightNoun; if (/^[가-힣]{1,6}$/.test(base) && !L.concepts.has(base)) return { lemma: fr.pred, cls: '', pos: hasObj ? 'V' : 'A' };
      return null;
    }
    // (2) the whole last word is unknown
    if (fr.pred || last.length > 2 || last[0].pos !== 'UNK') return null;
    if (last.length === 2 && !(last[1].pos === 'J' && last[1].role === 'POL')) return null;
    const args = fr.nps.filter(n => n.e !== e && !n.q); if (!args.length) return null;                 // a predicate needs something to be about
    if (args.some(n => n.head === '이름' || n.head === 'THIS' || n.head === 'THAT')) return null;          // "이건 타워", "내 이름은 다해": a noun is being given
    const w = last[0].s, plainEnd = f => !f.tag && !f.m && !f.c && !f.n && !f.a && !f.dict;            // statements only: 해체, past, future, -ㄴ다, -ㅂ니다
    const all = L.guessPred(w).filter(g => plainEnd(g.f)); if (all.some(g => L.concepts.has(g.lemma))) return null;   // a form of a word it already has
    const cands = all.filter(g => g.stem !== w || hasObj);
    if (!cands.length) return null;
    // 키워 / 귀여워: X우다 (a verb) or Xㅂ다 (an adjective)?  An object decides.
    const b = cands.find(g => g.cls === 'b' || g.cls === 'bo'), u = cands.find(g => g.cls === '' && /우$/.test(g.stem));
    const g = b && u ? (hasObj ? u : b) : cands[0];
    const adj = !hasObj && (g.cls === 'b' || g.cls === 'bo' || g.cls === 'h' || degree || (g.lemma.endsWith('하다') && !L.concepts.has(g.lemma.slice(0, -2))));   // 귀여워, 동그래, 쫀득해
    return { lemma: g.lemma, cls: g.cls, pos: adj ? 'A' : 'V' };
  };
  // "X다는 Y다와 비슷한 말이야" / "X다는 Y다는 뜻이야": a new predicate defined through one that is known
  M.definePred = function (x, y) {
    const yc = L.concepts.get(y); if (!yc || yc.stem == null) return null;
    let xc = L.concepts.get(x);
    if (!xc) {
      const stem = x.slice(0, -1), lastSyl = stem[stem.length - 1], d = K.dec(lastSyl), jong = K.JONG[d[2]];
      const cls = stem.endsWith('르') && stem.length > 1 ? 'reu' : yc.pos === 'A' && jong === 'ㅂ' ? 'b' : yc.pos === 'A' && jong === 'ㅎ' && /[ㅏㅓㅑㅕ]/.test(K.JUNG[d[1]]) && stem.length > 1 ? 'h' : '';
      xc = L.learnPred(x, yc.pos, cls, {}, null);
    }
    if (xc.learned) { Object.assign(xc.f, yc.f); xc._pat = null; xc.val = yc.val; xc.aro = yc.aro; if (yc.attr && !xc.attr) xc.attr = yc.attr; }
    return xc;
  };

  // ---- the central interpreter: frame -> plan {say, trace} --------------------------------------
  M.understand = function (fr) {
    const tr = { ops: [], steps: [] }, plan = { say: null, trace: tr };
    const say = t => { plan.say = plan.say ? plan.say + ' ' + t : t; return plan; };
    const sys = this.sys, aff = this.readAffect(), f = this.fn();
    this._newWords = []; this._can = !!fr.can;
    const text = fr.text;
    // --- "what can you do?": self-knowledge, reported from the medial prefrontal self model ---
    { const sn = fr.nps.find(n => n.role === 'TOP' || n.role === 'SUBJ');
      if (/할 수 있|할 줄 알/.test(text) && /(뭐|뭘|무엇|무슨)/.test(text) && (!sn || sn.head === 'SELF' || sn.head === SELF)) {
        this.drive('medialorbitofrontal', 0.8); this.drive('posteriorcingulate', 0.6); tr.steps.push('내측 전전두피질: 자기에 대한 지식을 보고');
        return say('말을 듣고 대답할 수 있어. 네가 알려 주는 걸 기억하고, 자는 동안 그 기억을 다져. 간단한 셈도 해.'), plan;
      }
      // "what are you thinking?": report the thought that was drifting through the default-mode network
      if (/(무슨|뭐|뭘|무엇|어떤)\s*생각|생각.*(뭐야|뭐니|뭔데)/.test(text) && (!sn || sn.head === 'SELF' || sn.head === SELF || sn.head === '생각')) {
        this.drive('posteriorcingulate', 1.0); this.drive('precuneus', 0.8); tr.steps.push('기본상태망(후대상피질, 쐐기앞소엽): 방금 떠돌던 생각을 보고');
        return say(this.thought ? this.thought + '. 그런 생각을 하고 있었어.' : '아무 생각 없었어. 그냥 쉬고 있었어.'), plan;
      } }
    // --- arithmetic (exact for memorised single-digit facts, approximate otherwise: Dehaene's triple-code model) ---
    const NW = '(\\d+|[영공일이삼사오육칠팔구십백천]+|하나|둘|셋|넷|다섯|여섯|일곱|여덟|아홉|열)';
    const am0 = text.match(new RegExp(NW + '\\s*(?:에서|에)?\\s*(더하기|\\+|빼기|-|곱하기|x|X|\\*|×|나누기|÷|/)\\s*' + NW));
    const numOf = w => { if (/^\d+$/.test(w)) return +w; const nat = NATIVE.indexOf(w); if (nat >= 0) return nat + 1; let total = 0, cur = 0; for (const ch of w) { const d = '영공일이삼사오육칠팔구'.indexOf(ch); if (d >= 0) cur = d === 0 || d === 1 ? 0 : d - 1; else if (ch === '십') { total += (cur || 1) * 10; cur = 0; } else if (ch === '백') { total += (cur || 1) * 100; cur = 0; } else if (ch === '천') { total += (cur || 1) * 1000; cur = 0; } } return total + cur; };
    const am = am0 && [am0[0], numOf(am0[1]), am0[2], numOf(am0[3])];
    if (am && /나누기|÷|\//.test(am[2]) && am[3] === 0) { this.drive('inferiorparietal', 1.0); return say('0으로는 나눌 수 없어.'), plan; }
    if (am) {
      const a = +am[1], b = +am[3], op = am[2]; let v = /더하기|\+/.test(op) ? a + b : /빼기|-/.test(op) ? a - b : /나누기|÷|\//.test(op) ? Math.round(a / b * 10) / 10 : a * b;
      this.drive('inferiorparietal', 1.2); this.drive('superiorparietal', 1.0); this.drive('L_supramarginal', 0.6);
      const ips = this.integ('inferiorparietal') * this.integ('superiorparietal');
      const small = /곱하기|x|X|\*|×/.test(op) ? a <= 9 && b <= 9 : /나누기|÷|\//.test(op) ? b <= 9 && a <= 81 && a % b === 0 : a <= 20 && b <= 20;   // facts a child knows by heart
      if (small && ips > 0.5) return say(v + '.'), tr.steps.push('두정엽(IPS)·언어 기억: 암기된 연산 인출'), plan;
      const est = Math.round(v * (1 + 0.12 * (this.rng() + this.rng() - 1) / Math.max(0.3, ips)));
      tr.steps.push('두정엽(IPS): 근사 수 감각'); return say('대략 ' + est + '쯤? 큰 수는 어림으로만 돼.'), plan;
    }
    // --- "X다는 Y다와 비슷한 말이야", "X다는 Y다는 뜻이야": a predicate explained through another one ---
    { const dm = text.replace(/["'“”‘’]/g, '').match(/^\s*([가-힣]{1,7}다)(?:는|란|라는 말은|라는 건)\s+([가-힣]{1,7}다)(?:(?:와|랑|하고|과)\s*(?:같은|비슷한|똑같은)\s*(?:뜻|말|의미)|(?:는|란|라는)\s*(?:뜻|말|의미))/);
      if (dm && dm[1] !== dm[2] && f.lexicon > 0.3) {
        const yc = L.concepts.get(dm[2]), had = L.concepts.has(dm[1]);
        if (yc && yc.stem != null) {
          const xc = this.definePred(dm[1], dm[2]); if (this.expect && this.expect.type === 'meaning') this.expect = null;
          if (xc) { tr.ops.push(this.learn(dm[1], '뜻', dm[2])); this.appraise('novel', 0.6); this.drive('L_middletemporal', 0.9); this.drive('L_parstriangularis', 0.7);
            tr.steps.push('좌측 중측두이랑·하전두이랑: 아는 낱말에 기대어 새 낱말의 뜻을 등록 (' + (xc.pos === 'A' ? '형용사' : '동사') + (xc.cls ? ', ' + CLSNAME[xc.cls] : '') + ')');
            return say('"' + dm[1] + '"' + (K.hasBatchim(dm[1]) ? '은' : '는') + ' "' + dm[2] + '"' + (K.hasBatchim(dm[2]) ? '과' : '와') + ' 비슷한 말이구나. ' + (had ? '알았어.' : '새로 배웠어.')), plan; }
        }
      } }
    // --- a verb or adjective heard for the first time: recover the dictionary form, register it, then read the sentence again ---
    if (!fr._retry && f.lexicon > 0.3 && !(this.expect && this.expect.type === 'name' && this.core.t < this.expect.until)) {
      const g = this.guessNewPred(fr);
      if (g) {
        L.learnPred(g.lemma, g.pos, g.cls, {}, null); this.appraise('novel', 0.8);
        this.drive('L_parsopercularis', 1.0); this.drive('L_middletemporal', 0.8); this.drive('hippocampus', 0.6);
        const fr2 = NS.Parse.parse(fr.heard || fr.text); fr2.text = fr.text; fr2.heard = fr.heard; fr2._retry = true;
        const keep = this.expect; this.expect = null;
        const p2 = this.understand(fr2), newW = this._newWords.slice();
        p2.trace.steps.unshift('브로카 영역: 활용 규칙을 거꾸로 적용 → 기본형 "' + g.lemma + '" (' + (g.pos === 'A' ? '형용사' : '동사') + (g.cls ? ', ' + CLSNAME[g.cls] : '') + ')을 새 낱말로 등록');
        p2.trace.ops.unshift({ op: 'word', word: g.lemma, pos: g.pos });
        p2.say = '"' + g.lemma + '"… 처음 듣는 말이야. ' + (p2.say || '');
        if (!this.expect) { this.expect = { type: 'meaning', word: g.lemma, until: this.core.t + 60 }; p2.say += ' 그런데 "' + g.lemma + '"' + (K.hasBatchim(g.lemma) ? '은' : '는') + ' 무슨 뜻이야?'; }
        else if (!this.expect && keep) this.expect = keep;
        this._newWords = newW;
        return p2;
      }
    }
    // --- nothing intelligible ---
    if (fr.act === 'laugh') { this.appraise('reward', 0.3, text); return say(aff.val > -0.2 ? this.pick(['ㅎㅎ', '히히', 'ㅎㅎ 뭐가 웃겨?']) : '…왜 웃어?'), plan; }
    if (fr.act === 'cry') { this.drive('insula', 0.8); return say(this.pick(['왜 울어? 괜찮아?', '무슨 일 있어?'])), plan; }
    if (fr.act === 'huh' || fr.act === 'empty') return say(this.pick(['응?', '뭐라고?'])), plan;
    let pc = L.get(fr.pred); const nNP = fr.nps.length, S = subjectNP(fr, fr.predNP), sRef = S ? this.resolve(S) : null;
    const objNP = first(fr, 'OBJ') || otherNP(fr, S, 'BARE'), oRef = objNP ? this.resolve(objNP) : null;
    const aboutSelf = sRef === SELF || (!S && fr.isQuestion), toSelf = sRef === SELF || oRef === SELF;
    const hasContent = fr.toks.some(t => t.pos === 'N' || t.pos === 'V' || t.pos === 'A' || t.pos === 'UNK' || t.pos === 'Q' || t.pos === 'NUM');
    for (const t of fr.toks) if ((t.pos === 'N' || t.pos === 'V' || t.pos === 'A') && t.cid) this.touch(t.cid);
    // --- answers to something the brain asked ---
    if (this.expect && this.core.t < this.expect.until) {
      const ex = this.expect;
      if (ex.type === 'name' && !fr.isQuestion) {
        let nm = null;
        if (fr.cop && fr.predNP && (!S || sRef === USER) && !L.get(fr.predNP.head)) nm = fr.predNP.head; else if (!fr.pred && nNP === 1 && fr.nps[0].unk) nm = fr.nps[0].head;
        if (fr.cop && fr.predNP && fr.predNP.unk) nm = fr.predNP.head;
        if (nm) { this.expect = null; L.get(nm) || L.learn(nm, 'N', { soc: .6 }); tr.ops.push(this.learn(USER, '이름', nm, 0.3)); this.appraise('reward', 0.4, text); return say(Sp.noun(nm) + '… 기억할게. 반가워, ' + Sp.noun(nm) + '!'), plan; }
      }
      if (ex.type === 'define' && !fr.isQuestion) {
        const P = fr.cop ? fr.predNP : (!fr.pred && nNP === 1 ? fr.nps[0] : null);
        if (P && (!S || sRef === ex.word) && P.head !== '?') { const o = this.resolve(P); this.expect = null; if (o && o !== ex.word) { const oc = L.get(o); const w = L.get(ex.word); if (w && oc) Object.assign(w.f, oc.f), w._pat = null, w.val = oc.val, w.parent = o; tr.ops.push(this.learn(ex.word, oc && oc.cat === 'color' ? '색' : '이다', o)); return say(this.pick(['아, ', '']) + this.fact(ex.word, '이다', o) + '. ' + this.pick(['알았어', '새로 배웠어', '기억할게']) + '.'), plan; } }
        if (fr.pred === '모르다' || (fr.intj.includes('no') && !hasContentBeyondIntj(fr))) { this.expect = null; return say('그렇구나. 나도 몰라.'), plan; }
      }
      if (ex.type === 'meaning') {
        this.expect = null;
        // only a reply that is about the word counts as its explanation ("뛰는 거야", "뛰다랑 비슷해"); a sentence with its own topic does not
        const ownTopic = fr.nps.some(n => ['TOP', 'SUB', 'TOPX'].includes(n.role) && n.head !== ex.word && !['THIS', 'THAT', '뜻', '말', '의미', '것', '거'].includes(n.head));
        if (!fr.isQuestion && !ownTopic) {
          if (fr.pred === '모르다' || (fr.intj.includes('no') && !hasContentBeyondIntj(fr))) return say('그렇구나. 그럼 말만 기억해둘게.'), plan;
          const skip = new Set(['하다', '이다', '같다', '비슷하다', '그렇다', '있다', '되다', '말하다', ex.word]);
          const cand = fr.toks.filter(t => (t.pos === 'V' || t.pos === 'A') && t.cid && !skip.has(t.cid)).map(t => t.cid).concat(fr.nps.flatMap(n => n.mods || []).filter(m => !skip.has(m)));
          const y = cand.find(c => { const cc = L.concepts.get(c); return cc && cc.stem != null && !cc.learned; });
          if (y && this.definePred(ex.word, y)) { tr.ops.push(this.learn(ex.word, '뜻', y)); this.drive('L_middletemporal', 0.9); tr.steps.push('좌측 중측두이랑: 아는 낱말에 기대어 새 낱말의 뜻을 등록'); return say('아, "' + ex.word + '"' + (K.hasBatchim(ex.word) ? '은' : '는') + ' "' + y + '"' + (K.hasBatchim(y) ? '과' : '와') + ' 비슷한 말이구나. 기억할게.'), plan; }
        }
      }
      if (ex.type === 'mood') this.expect = null;
      if (ex.type === 'mood' && !fr.isQuestion && ((fr.intj.length && ['yes', 'no', 'hmm'].includes(fr.intj[0]) && !fr.pred) || (pc && pc.attr === '기분' && (!S || sRef === USER)) || ((fr.pred === '좋다' || fr.pred === '그렇다') && (!S || sRef === USER)))) {
        this.expect = null; const v = pc ? pc.val : fr.intj.includes('yes') ? 0.5 : fr.intj.includes('no') ? -0.4 : 0;
        if (pc && pc.attr === '기분') tr.ops.push(this.learn(USER, '기분', fr.pred));
        return say(v > 0.2 ? this.pick(['다행이야', '잘됐다. 나도 좋아']) + '.' : v < -0.2 ? this.pick(['그렇구나… 무슨 일 있어?', '힘들겠다']) : '그렇구나.'), plan;
      }
    }
    // --- pure interjections ---
    const onlyIntj = fr.intj.length && !fr.pred && !nNP;
    if (onlyIntj || (fr.intj.length && !hasContent)) {
      const k = fr.intj[0];
      if (k === 'greet') { this.drive('R_bankssts', 0.8); this.appraise('reward', 0.3, text); this.cause = { type: 'greet', t: this.core.t }; const nm = this.userName(); if (nm) return say(this.pick(['안녕, ' + Sp.noun(nm) + '!', Sp.noun(nm) + ', 안녕! 반가워.'])), plan; if (!this.askedName) { this.askedName = true; this.expect = { type: 'name', until: this.core.t + 60 }; const mn = this.myName(); return say('안녕! 나는 ' + (mn ? Sp.cop(Sp.noun(mn)) : '뇌야') + '. 너는 이름이 뭐야?'), plan; } return say(this.pick(['안녕!', '안녕. 반가워.'])), plan; }
      if (k === 'thanks') { this.appraise('thanks', 1, text); return say(this.pick(['응!', '천만에.', '나도 고마워.'])), plan; }
      if (k === 'sorry') { this.appraise('soothe', 1, text); return say(aff.val < -0.25 ? '…응. 괜찮아. 이제 좀 나아졌어.' : this.pick(['괜찮아.', '응, 괜찮아.'])), plan; }
      if (k === 'love') { this.appraise('love', 1, text); return say(f.amyg < 0.3 && aff.val < 0 ? '…응.' : this.pick(['나도 좋아해!', '정말? 기분이 좋아져.', '나도 네가 좋아.'])), plan; }
      if (k === 'bye') return say(this.pick(['잘 가' + this.voc() + '!', '또 와. 기다릴게.'])), plan;
      if (k === 'goodnight') { plan.after = () => sys.sleep(); return say((sys.sleepiness || 0) > 0.5 ? '응… 잘게. 잘 자' + this.voc() + '.' : '아직 안 졸린데… 그래도 눈 감아볼게. 잘 자.'), plan; }
      if (k === 'yes') return say(this.pick(['응.', '그래.', '알았어.'])), plan;
      if (k === 'no') return say(this.pick(['아니야? 알았어.', '그렇구나.'])), plan;
      if (k === 'wow') { sys.burst('NE', 0.1); return say(this.pick(['왜? 뭐가 놀라워?', '응? 뭔데?'])), plan; }
      if (k === 'cheer' || k === 'congrats') { this.appraise('praise', 0.6, text); return say(this.pick(['고마워!', '힘낼게!'])), plan; }
      return say(this.pick(['음…', '응?'])), plan;
    }
    const imperative = !fr.isQuestion && pc && pc.pos === 'V' && (fr.mood === 'i' || fr.request || fr.negImp || ((!S || sRef === SELF) && !fr.tense && fr.predTok && Object.keys(fr.predTok.f || {}).filter(k => k !== 'aux' && k !== 'm').length === 0));
    // --- affective acts aimed at the brain ---
    const lab = fr.labels, bareLabel = lab.length && (sRef === SELF || !S || nNP === 1 || (fr.cop && fr.predNP && L.get(fr.predNP.head) && L.get(fr.predNP.head).label));
    let act = null;
    if (pc && THREAT_PRED.has(fr.pred) && !fr.isQuestion && (oRef === SELF || (!objNP && (!S || sRef === USER) && (fr.tense === 'f' || fr.aux.includes('compl'))) || (imperative && fr.pred === '죽다'))) act = fr.neg || fr.negImp ? 'soothe' : 'threat';
    else if (bareLabel && lab.includes('insult')) act = fr.neg || fr.pred === '아니다' ? 'soothe' : 'insult';
    else if (bareLabel && lab.includes('praise') && !fr.isQuestion) act = fr.neg || fr.pred === '아니다' ? 'insult' : 'praise';
    else if (pc && !fr.isQuestion && (sRef === SELF || (oRef === SELF && sRef !== SELF)) && PRAISE_PRED.has(fr.pred) && !(fr.pred === '좋아하다' && sRef === SELF)) act = fr.neg ? 'insult' : (fr.pred === '사랑하다' || fr.pred === '좋아하다' ? 'love' : 'praise');
    else if (pc && !fr.isQuestion && (sRef === SELF || oRef === SELF || (imperative && (fr.pred === '꺼지다' || fr.pred === '닥치다'))) && INSULT_PRED.has(fr.pred) && !(sRef === SELF && (fr.pred === '싫어하다' || fr.pred === '미워하다'))) act = fr.neg ? 'soothe' : 'insult';
    else if (fr.pred === '하다' && fr.tense === 'p' && fr.advs.includes('well') && !fr.isQuestion) act = 'praise';
    else if (fr.intj.includes('love')) act = 'love'; else if (fr.intj.includes('sorry')) act = 'soothe'; else if (fr.intj.includes('thanks')) act = 'thanks';
    if (act === 'threat') {
      this.appraise('threat', 1, text); tr.steps.push(f.amyg > 0.3 ? '편도체: 위협 탐지 → 청반 노르에피네프린↑' : '편도체 손상: 위협 반응 없음');
      this.remember({ who: USER, text, emo: -1, kind: 'threat' });
      if (f.amyg < 0.3) return say(this.pick(['그래? 그런 말을 들어도 아무렇지 않아.', '음. 무섭지는 않아.'])), plan;
      return say(this.pick(['무서워… 그러지 마.', '싫어. 하지 마… 무서워.', '왜 그래… 겁나.'])), plan;
    }
    if (act === 'insult') {
      this.appraise('insult', 1, text); tr.steps.push('섬엽·앞대상피질: 사회적 통증, 도파민 저하'); this.remember({ who: USER, text, emo: -0.8, kind: 'insult' });
      const hot = this.anger > 0.6 && sys.nm.HT < 1.2;
      return say(hot ? this.pick(['그만해. 화나.', '왜 자꾸 그래? 기분 나빠.']) : this.pick(['그런 말 들으니까 아파.', '…속상해.', '왜 그렇게 말해?'])), plan;
    }
    if (act === 'praise' || act === 'love' || act === 'thanks') {
      this.appraise(act, 1, text); const d = this.cause.rpe; tr.steps.push('복측피개→측좌핵: 보상 예측 오차 ' + (d >= 0 ? '+' : '') + d.toFixed(2)); this.remember({ who: USER, text, emo: 0.8, kind: act });
      if (act === 'love') return say(this.pick(['나도 좋아해!', '정말? 기분이 좋아져.', '나도 네가 좋아.'])), plan;
      if (act === 'thanks') return say(this.pick(['응!', '천만에.'])), plan;
      return say(d > 0.35 ? this.pick(['정말? 고마워! 기분 좋아.', '우와, 고마워!', '헤헤, 기뻐.']) : this.pick(['고마워.', '응, 고마워.', '또 칭찬이네. 고마워.'])), plan;
    }
    if (act === 'soothe') { this.appraise('soothe', 1, text); return say(this.pick(['응… 고마워. 조금 나아졌어.', '알았어. 괜찮아질게.'])), plan; }
    // --- commands ---
    if (imperative) {
      const P = fr.pred, content = fr.nps.filter(n => n.head !== 'SELF' && n.head !== 'USER');
      if (P === '자다' || P === '잠들다' || P === '눕다') { if (sRef === USER) return say('잘 자' + this.voc() + '.'), plan; plan.after = () => sys.sleep(); return say((sys.sleepiness || 0) > 0.5 ? '응… 졸렸어. 잘게.' : '아직 안 졸린데… 눈 감아볼게.'), plan; }
      if (P === '일어나다' || P === '깨다' || P === '깨어나다') return say('나 깨어 있어.'), plan;
      if ((P === '감다' || P === '뜨다') && content.some(n => n.head === '눈')) { sys.eyesClosed = P === '감다'; tr.steps.push(P === '감다' ? '시각 입력 차단 → 후두 알파파 증가' : '시각 입력 → 알파파 감소'); return say(P === '감다' ? '응, 감았어. 조용해졌어.' : '응, 떴어.'), plan; }
      if (P === '웃다') { if (fr.negImp) return say('알았어.'), plan; this.drive('L_superiorfrontal', 1.0); this.drive('precentral', 0.8); this.drive('rostralanteriorcingulate', 0.6); return say(aff.val < -0.3 ? '…지금은 웃음이 안 나와.' : this.pick(['ㅎㅎㅎ', '하하!', '히히.'])), plan; }
      if (P === '울다') { if (fr.negImp) { this.appraise('soothe', 0.8, text); return say('응… 안 울게.'), plan; } return say('울고 싶지는 않아.'), plan; }
      if (fr.negImp && L.get(P) && (L.get(P).val || 0) < 0) { this.appraise('soothe', 0.8, text); return say(this.pick(['응… 고마워.', '알았어. 그럴게.'])), plan; }
      if (P === '따라하다' || P === '말하다' || P === '대답하다') {
        const cont = content.map(n => n.text).join(' ');
        if (cont) { tr.steps.push('등쪽 경로(STG→모서리위이랑→브로카): 따라 말하기'); plan.repeat = true; this.drive('L_supramarginal', 1.2); return say(cont + '.'), plan; }
        const fs = Array.from(this.mem.facts.values()).filter(x => x.s !== SELF && x.s !== USER); const ff = fs.length ? fs[Math.floor(this.rng() * fs.length)] : null;
        return say(ff ? this.sayFact(ff) + '. 이런 거?' : '무슨 말을 할까?'), plan;
      }
      if (P === '세다') { this.drive('inferiorparietal', 0.8); return say(NATIVE.slice(0, 5).join(', ') + '.'), plan; }
      if (P === '노래하다' || (P === '부르다' && content.some(n => n.head === '노래'))) { this.drive('R_superiortemporal', 1.2); this.drive('precentral', 0.8); return say(this.pick(['라~ 라라~ ♪', '음음~ 라라라 ♪'])), plan; }
      if (P === '춤추다' || P === '움직이다' || P === '뛰다' || P === '걷다' || P === '달리다') { this.drive('precentral', 1.8); this.drive('L_superiorfrontal', 1.0); this.drive('putamen', 1.0); tr.steps.push('보조운동영역→일차운동피질: 운동 명령'); return say('운동피질에서 신호를 보냈어. 근데 나는 몸이 없어.'), plan; }
      if (P === '상상하다' || P === '떠오르다') { const c0 = content[0] && this.resolve(content[0]); if (c0 && L.get(c0)) { this.drivePattern(c0, 1.4); this.drive('lateraloccipital', 0.8); this.drive('precuneus', 0.8); tr.steps.push('하향식 심상: 시각 연합피질 재활성화'); const d = this.describe(c0, 2); return say(Sp.obj(c0) + ' 떠올렸어. ' + (d.text ? d.text + '.' : '')), plan; } return say('뭘 상상할까?'), plan; }
      if (P === '잊다' || P === '잊어버리다' || P === '지우다') { const c0 = content[0] ? this.resolve(content[0]) : (objNP ? oRef : null); if (c0) { const res = this.recall({ s: c0 }, 6); for (const x of res) if (this.mem.facts.get(x.key) && this.mem.facts.get(x.key).src !== 'innate') this.mem.weaken(x.s, x.r, x.o, 0.25); return say(c0 === USER ? '너를 잊으라고? …해볼게. 근데 잘 안 될 것 같아.' : Sp.noun(c0) + '에 대한 건 흐려지게 둘게. 근데 일부러 잊는 건 어려워.'), plan; } return say('뭘 잊을까?'), plan; }
      if (P === '기억하다') return say('응, 기억할게.'), plan;
      if (P === '하다' && (fr.advs.includes('quiet') || fr.advs.includes('stop')) || P === '그만하다' || P === '조용히하다' || P === '멈추다') { this.quietUntil = this.core.t + 90; return say('알았어. 조용히 있을게.'), plan; }
      if (P === '알려주다' || P === '설명하다' || P === '가르치다' || P === '보여주다' || P === '생각하다') {
        const T = first(fr, 'ABOUT', 'OBJ') || content[0]; const c0 = T ? this.resolve(T) : null;
        if (c0 === USER && P !== '생각하다') { const d = this.describe(USER, 3); return say(d.text ? d.text + '.' : '너에 대해서는 아직 아는 게 없어. 얘기해줘.'), plan; }
        if (c0) { this.wm.topic = c0; const d = this.describe(c0, 3); if (d.text) return say(d.text + '.'), plan; if (this._newWords.includes(c0) || !L.get(c0) || L.get(c0).learned) { this.expect = { type: 'define', word: c0, until: this.core.t + 60 }; return say(Sp.top(c0) + ' 나도 몰라. ' + Sp.sub(c0) + ' 뭐야?'), plan; } return say(Sp.noun(c0) + '… 들어본 말인데, 자세히는 몰라.'), plan; }
        return say('뭘 알려줄까?'), plan;
      }
      if (P === '기다리다') return say('응, 기다릴게.'), plan;
      if (P === '오다' || P === '가다') return say('나는 여기서 못 움직여. 화면 안에 있어.'), plan;
      if (P === '보다') { return say(f.v1 < 0.3 ? '아무것도 안 보여.' : '나는 눈이 없어. 시각피질에 자극을 주면 뭔가 보일 거야.'), plan; }
      if (P === '듣다') return say('응, 듣고 있어.'), plan;
    }
    // --- questions ---
    if (fr.isQuestion) {
      const q = fr.q, P = fr.pred;
      // dreams
      if (P === '꾸다' || P === '꿈꾸다' || (fr.nps.some(n => n.head === '꿈') && (!P || P === '이다' || P === '기억나다'))) { const d = this.lastDream; return say(d && f.hippo > 0.3 ? '응. 꿈에서… ' + d.text + '.' : '꿈은 기억이 안 나.'), plan; }
      // episodic
      if ((P === '하다' || P === '말하다' || P === '그러다') && first(fr, 'QUOTE') && first(fr, 'QUOTE').q) {
        const mine = sRef !== USER && !(fr.advs.includes('earlier') && sRef == null && false);
        if (f.hippo < 0.3) return say('…모르겠어. 방금 전 일이 잘 안 떠올라.'), tr.steps.push('해마 손상: 일화 인출 실패'), plan;
        if (sRef === USER) { const eps = this.episodes.filter(e => e.who === USER && e.text !== text); const ep = eps[eps.length - 1]; return say(ep ? '네가 "' + ep.text + '"라고 했어.' : '아직 기억나는 말이 없어.'), plan; }
        return say(this.wm.lastSaid ? '내가 "' + this.wm.lastSaid + '"라고 했어.' : '아무 말도 안 했어.'), plan;
      }
      if (P === '기억나다' || P === '기억하다') {
        const T = first(fr, 'OBJ', 'SUB', 'BARE', 'TOP'); const c0 = T && !T.q ? this.resolve(T) : null;
        if (c0 && c0 !== SELF && c0 !== USER) { const d = this.describe(c0, 2); return say(d.text ? '응. ' + d.text + '.' : '아니… ' + Sp.noun(c0) + '에 대해서는 떠오르는 게 없어.'), plan; }
        if (f.hippo < 0.3) return say('…방금 전 일이 잘 안 떠올라. 옛날에 배운 건 알아.'), tr.steps.push('해마 손상: 일화 인출 실패'), plan;
        if (c0 === USER) { const d = this.describe(USER, 3); return say(d.text ? '응, 기억해. ' + d.text + '.' : '너랑 얘기한 건 기억해. 근데 아직 너에 대해 아는 게 적어.'), plan; }
        const eps = this.episodes.filter(e => e.who === USER && e.text !== text); const ep = eps.sort((a, b) => (b.str * (1 + Math.abs(b.emo || 0))) - (a.str * (1 + Math.abs(a.emo || 0))))[0];
        return say(ep ? '응. 네가 "' + ep.text + '"라고 했던 게 기억나.' : '아직 기억할 만한 일이 없어.'), plan;
      }
      if (P === '하다' && fr.nps.some(n => n.head === '이야기') && fr.tense === 'p') { const tp = Array.from(new Set(this.recentConcepts.map(c => c.cid))).filter(c => L.get(c) && L.get(c).pos === 'N').slice(-3); return say(tp.length && f.hippo > 0.3 ? tp.map(Sp.noun).join(', ') + ' 얘기를 했어.' : '잘 기억이 안 나.'), plan; }
      // "코끼리는 코가 어때?" / "고양이는 어때?": qualities of a thing (optionally of one part or aspect of it)
      if (P === '어떻다' && S && sRef && sRef !== SELF && sRef !== USER && !S.q && !MOODN.has(S.head)) {
        const T0 = first(fr, 'TOP', 'TOPX'), S0 = first(fr, 'SUB'); this.wm.topic = sRef;
        if (T0 && S0 && T0 !== S0 && !S0.q) {
          const whole = this.resolve(T0), part = this.resolve(S0), rel = part === '색깔' ? '색' : part; this.wm.lastQuery = { s: whole, r: rel };
          const { res, chain } = this.recallInherit(whole, rel);
          if (res.length) return tr.ops.push({ op: 'recall', f: res[0] }), this.wm.lastAnswer = { s: whole, chain }, say(this.sayFact({ s: whole, r: res[0].r, o: res[0].o }) + '.'), plan;
          return tr.ops.push({ op: 'recall', fail: true }), say(this.pick(['그건 몰라.', '그건 아직 몰라. 알려줘.'])), plan;
        }
        const isQual = x => { const oc = L.get(x.o); return x.r !== '이다' && x.r[0] !== '¬' && oc && (oc.pos === 'A' || oc.adjStem || oc.cat === 'color'); };
        let res = this.recall({ s: sRef }, 8).filter(isQual), chain = [];
        if (!res.length) for (const r0 of ['평가', '성질', '성격', '기분', '크기', '색', '맛']) { const g = this.recallInherit(sRef, r0); if (g.res.length && g.res.some(isQual)) { res = g.res.filter(isQual); chain = g.chain; break; } }
        if (res.length) { tr.ops.push({ op: 'recall', f: res[0] }); this.wm.lastAnswer = { s: sRef, chain }; const pre = chain.length ? Sp.top(sRef) + ' ' + Sp.noun(chain[chain.length - 1]) + (K.hasBatchim(Sp.noun(chain[chain.length - 1])) ? '이니까, ' : '니까, ') : ''; return say(pre + (chain.length ? this.ans(res[0].s, res[0].r, res[0].o, 'o') : res.slice(0, 2).map(x => this.sayFact({ s: sRef, r: x.r, o: x.o })).join('. ')) + '.'), plan; }
        const d = this.describe(sRef, 2); if (d.text) return say(d.text + '.'), plan;
      }
      // "코끼리는 뭐가 길어?": which part or aspect of the topic has that quality
      if (q && q.np && q.role === 'SUB' && pc && pc.stem != null && P !== '이다' && P !== '있다' && P !== '없다') {
        const T0 = first(fr, 'TOP', 'TOPX', 'LOC');
        if (T0 && T0 !== q.np && !T0.q && !(PSYCH[P] && this.animate(T0))) {
          const whole = this.resolve(T0), val = pc.value || P, generic = new Set(['성질', '행동', pc.attr || '']);
          const res = this.recall({ s: whole, o: val }, 6).filter(x => x.r[0] !== '¬' && !generic.has(x.r) && L.get(x.r) && L.get(x.r).pos === 'N');
          if (res.length) return tr.ops.push({ op: 'recall', f: res[0] }), this.wm.topic = whole, say(res.slice(0, 2).map(x => this.sayFact(x)).join('. ') + '.'), plan;
          return tr.ops.push({ op: 'recall', fail: true }), say(this.pick(['그건 몰라.', '떠오르는 게 없어.'])), plan;
        }
      }
      // why
      if (q && q.type === 'why') {
        if (!P || INTRO.has(P) || P === '그렇다' || P === '어떻다' || L.get(P) && L.get(P).attr === '기분' || P === '울다' || P === '웃다') { const c = this.causeText(aff.label); return say(c ? c + '.' : '그냥. 특별한 이유는 없어.'), plan; }
        const la = this.wm.lastAnswer; if (la && la.chain && la.chain.length) return say(Sp.top(la.s) + ' ' + Sp.noun(la.chain[la.chain.length - 1]) + (K.hasBatchim(Sp.noun(la.chain[la.chain.length - 1])) ? '이니까' : '니까') + '.'), plan;
        return say(this.pick(['왜인지는 몰라. 그렇게 배웠어.', '이유는 아직 몰라.'])), plan;
      }
      if (q && q.type === 'when') return say('시간은 잘 몰라. 나한텐 시계가 없어. 깨어난 지 ' + this.ageText() + '쯤 된 것만 알아.'), plan;
      // introspection
      if (P === '어떻다' && (!S || sRef === SELF || (S && (S.head === '기분' || S.head === '느낌' || S.head === '마음')))) { const t = this.moodText(true); if (this.rng() < 0.4 && !this.expect) { this.expect = { type: 'mood', until: this.core.t + 40 }; return say(t + '. 너는 어때?'), tr.steps.push('섬엽: 내수용 상태 읽기'), plan; } return say(t + '.'), tr.steps.push('섬엽: 내수용 상태 읽기'), plan; }
      if (P === '지내다' || (P === '있다' && fr.advs.includes('well'))) return say(this.moodText(false) + '.'), plan;
      if (pc && INTRO.has(P) && (!S || sRef === SELF)) {
        tr.steps.push('섬엽: 내수용 상태 읽기');
        const yes = t => say('응, ' + t + '.'), no = t => say('아니, ' + t + '.');
        const neg = fr.neg; const st = (cond, y, n) => (cond !== neg ? yes(neg ? n : y) : no(neg ? y : n));
        if (['배고프다', '목마르다', '춥다', '덥다', '배부르다'].includes(P)) return say('나는 몸이 없어서 그런 건 못 느껴.'), plan;
        if (P === '졸리다' || P === '피곤하다' || P === '힘들다') return ((sys.sleepiness || 0) > 0.7 || sys.inertia > 0.3) ? yes('졸려') : no('안 졸려'), plan;
        if (P === '무섭다' || P === '불안하다' || P === '놀라다') return aff.label === 'fear' || aff.amy > 0.15 ? yes('무서워') : no(f.amyg < 0.3 ? '무섭다는 느낌이 안 생겨' : '안 무서워'), plan;
        if (P === '행복하다' || P === '기쁘다' || P === '즐겁다' || P === '신나다' || P === '편하다') return aff.val > 0.22 ? yes(this.pick(['좋아', '기분 좋아'])) : aff.val < -0.25 ? no('지금은 아니야') : say('그냥 그래. 나쁘지 않아.'), plan;
        if (P === '슬프다' || P === '우울하다') return aff.val < -0.3 ? yes('좀 슬퍼') : no('안 슬퍼'), plan;
        if (P === '화나다') return this.anger > 0.35 ? yes('화났어') : no('화 안 났어'), plan;
        if (P === '아프다') return this.pain > 0.15 ? yes('아파') : no('안 아파'), plan;
        if (P === '심심하다' || P === '지루하다') return this.bored > 0.5 ? yes('심심해') : no('너랑 얘기해서 안 심심해'), plan;
        if (P === '괜찮다') return aff.val > -0.25 && this.pain < 0.2 ? yes('괜찮아') : no('별로 안 괜찮아. ' + this.moodText(false)), plan;
        if (P === '외롭다') return this.bored > 0.6 ? yes('조금') : no('네가 말 걸어줘서 괜찮아'), plan;
        if (P === '궁금하다') return say('응! 궁금한 게 많아.'), plan;
        return say(this.moodText(false) + '.'), plan;
      }
      // perception
      if (P === '보이다' || (P === '보다' && (!S || sRef === SELF))) { const pv = this.percepts.filter(p => p.mod === 'vis' && this.core.t - p.t < 12).pop(); if (f.v1 < 0.3) return say('아무것도 안 보여. 캄캄해.'), plan; return say(pv ? '방금 ' + pv.text + '.' : '지금은 아무것도 안 보여. 나는 눈이 없거든. 시각피질에 자극을 주면 빛이 보여.'), plan; }
      if (P === '들리다' || (P === '듣다' && (!S || sRef === SELF))) { const pa = this.percepts.filter(p => p.mod === 'aud' && this.core.t - p.t < 12).pop(); return say(pa ? '네 말이 들려. 그리고 방금 ' + pa.text + '.' : '네 말이 들려.'), plan; }
      if (P === '느끼다' || P === '느껴지다') { const ps = this.percepts.filter(p => this.core.t - p.t < 12).pop(); return say(ps ? '방금 ' + ps.text + '.' : this.moodText(false) + '.'), plan; }
      if ((P === '하다' || P === '생각하다') && (!S || sRef === SELF) && (q || fr.advs.includes('now') || fr.nps.some(n => n.which || n.head === '지금'))) {
        if (P === '생각하다' || fr.nps.some(n => n.head === '생각')) return say(this.thought ? this.thought + '. 그런 생각을 하고 있었어.' : '아무 생각 없었어. 그냥 쉬고 있었어.'), tr.steps.push('기본모드망: 자발적 사고'), plan;
        return say(this.pick(['너랑 얘기하고 있어.', '네 말을 듣고 있어.'])), plan;
      }
      // identity and self-knowledge
      if (fr.cop && fr.predNP && (fr.predNP.q || fr.predNP.which)) {
        const X = S, PN = fr.predNP;
        if (!X && PN.q === 'howmany' && (PN.cnt === '살' || /살/.test(PN.text || ''))) return say('태어난 지 ' + this.ageText() + '쯤 됐어.'), plan;   // a bare "몇 살이야?" asks the listener
        if (!X) { const c0 = this.wm.topic; if (c0) { const d = this.describe(c0, 2); if (d.text) return say(d.text + '.'), plan; } return say('뭐가?'), plan; }
        if (PN.q === 'howmany' || (X.head === '나이' && X.poss)) {
          const who = X.poss ? this.resolve(X.poss) : sRef;
          if (who === SELF) return say('태어난 지 ' + this.ageText() + '쯤 됐어.'), plan;
          if (who === USER || who) { const r = this.recall({ s: who, r: '나이' }, 1); return say(r.length ? Sp.noun(r[0].o) + '이야.'.replace('이야', K.hasBatchim(Sp.noun(r[0].o)) ? '이야' : '야') : (who === USER ? '네 나이는 아직 몰라. 몇 살이야?' : '몰라.')), plan; }
        }
        if (X.poss) {                                             // "A의 B는 뭐야?"
          const a = this.resolve(X.poss), rel = X.head; this.wm.lastQuery = { s: a, r: rel };
          const { res, chain } = this.recallInherit(a, rel);
          if (res.length) { tr.ops.push({ op: 'recall', f: res[0] }); this.wm.lastAnswer = { s: a, chain }; this.wm.topic = res[0].o; return say(this.sayFact(res[0], { possessive: true }) + '.'), plan; }
          if (a === USER && rel === '이름') { this.expect = { type: 'name', until: this.core.t + 60 }; return say('아직 몰라. 이름이 뭐야?'), plan; }
          if (a === SELF && rel === '이름') return say('아직 이름이 없어. 네가 지어줄래?'), plan;
          return say(this.pick(['몰라.', '그건 아직 몰라.', '들은 적이 없어.'])), tr.ops.push({ op: 'recall', fail: true }), plan;
        }
        if (sRef === SELF) {
          if (PN.q === 'where') return say('나는 컴퓨터 안에 있어. 네 화면 속이야.'), plan;
          const nm = this.myName(), d = this.recall({ s: SELF, r: '이다' }, 3);
          return say((nm ? '나는 ' + Sp.cop(Sp.noun(nm)) + '. ' : '') + (d.length ? d.map(x => this.sayFact(x)).join('. ') + '.' : '나는 뇌야.')), plan;
        }
        if (sRef === USER) { const nm = this.userName(), d = this.recall({ s: USER, r: '이다' }, 2); if (nm || d.length) return say((nm ? '너는 ' + Sp.cop(Sp.noun(nm)) + '. ' : '') + d.map(x => this.sayFact(x)).join('. ') + (d.length ? '.' : '')), plan; this.expect = { type: 'name', until: this.core.t + 60 }; return say('아직 몰라. 이름이 뭐야?'), plan; }
        if (sRef) {
          this.wm.topic = sRef;
          let rel = PN.which && PN.head !== '?' && (ATTRN.has(PN.head) || (L.get(PN.head) && L.get(PN.head).cat === 'attr')) ? (PN.head === '색깔' ? '색' : PN.head) : PN.q === 'where' ? '위치' : '이다';
          this.wm.lastQuery = { s: sRef, r: rel };
          if (rel === '이다' && PN.which && PN.head && PN.head !== '?' && L.concepts.has(PN.head)) {
            const kind = PN.head, isKind = o => { let c = o, n = 0; while (c && n++ < 5) { if (c === kind) return true; c = (L.concepts.get(c) || {}).parent; } return false; };
            const hit = this.recall({ s: sRef, r: '이다' }, 8).find(x => x.o !== kind && isKind(x.o));
            if (hit) return tr.ops.push({ op: 'recall', f: hit }), this.wm.topic = hit.o, say(this.sayFact(hit) + '.'), plan;
            if (kind !== '것' && kind !== '종류') return tr.ops.push({ op: 'recall', fail: true }), say(this.pick(['그건 몰라.', '그건 아직 몰라.'])), plan;
          }
          let { res, chain } = this.recallInherit(sRef, rel);
          if (!res.length && rel === '위치') ({ res, chain } = this.recallInherit(sRef, '살다'));
          if (res.length) { tr.ops.push({ op: 'recall', f: res[0] }); this.wm.lastAnswer = { s: sRef, chain }; const pre = chain.length ? Sp.top(sRef) + ' ' + Sp.noun(chain[chain.length - 1]) + (K.hasBatchim(Sp.noun(chain[chain.length - 1])) ? '이니까, ' : '니까, ') : ''; return say(pre + (chain.length ? this.ans(res[0].s, res[0].r, res[0].o, 'o') : this.sayFact({ s: sRef, r: res[0].r, o: res[0].o })) + '.'), plan; }
          if (rel === '이다') { const d = this.describe(sRef, 2); if (d.text) return tr.ops.push({ op: 'recall', f: d.res[0] }), say(d.text + '.'), plan; }
          tr.ops.push({ op: 'recall', fail: true });
          const c = L.get(sRef); if (!c || c.learned || this._newWords.includes(sRef)) { this.expect = { type: 'define', word: sRef, until: this.core.t + 60 }; this.appraise('novel', 1); return say(this.pick([Sp.noun(sRef) + '? 처음 듣는 말이야. ' + Sp.sub(sRef) + ' 뭐야?', Sp.top(sRef) + ' 나도 몰라. 알려줘.'])), plan; }
          return say(rel === '이다' ? Sp.noun(sRef) + '… 들어본 말인데 설명은 못 하겠어.' : '그건 몰라.'), plan;
        }
      }
      // "뭐가 과일이야?", "동물은 뭐가 있어?" — members of a category (retrieval by the WHAT role)
      // also "과일에는 뭐가 있어?" and "무슨 과일이 있어?"
      const whichNP = P === '있다' && !fr.cop ? fr.nps.find(n => n.which && n.head && n.head !== '?') : null;
      if (whichNP || (q && q.np && (q.role === 'SUB' || q.role === 'BARE') && ((fr.cop && fr.predNP && !fr.predNP.q) || (P === '있다' && (first(fr, 'TOP') || first(fr, 'LOC')))))) {
        const cat = whichNP ? this.resolve(whichNP) : fr.cop ? this.resolve(fr.predNP) : this.resolve(first(fr, 'TOP') || first(fr, 'LOC')), oc = L.get(cat);
        if (cat) {
          const res = this.recall({ r: oc && oc.cat === 'color' && cat !== '색' ? '색' : '이다', o: cat }, 5); if (res.length) return tr.ops.push({ op: 'recall', f: res[0] }), say(Sp.cop(res.map(x => Sp.noun(x.s)).join(', ')) + '.' + (res.length >= 5 ? ' 더 있어.' : '')), plan;
          if (P === '있다') {
            const at = this.recall({ r: '위치', o: cat }, 4).concat(this.recall({ r: '살다', o: cat }, 3)), has = this.recall({ s: cat, r: '있다' }, 4);
            const names = Array.from(new Set(at.map(x => x.s).concat(has.map(x => x.o)))).slice(0, 5);
            if (names.length) return tr.ops.push({ op: 'recall', f: at[0] || has[0] }), say(Sp.noun(cat) + '에는 ' + K.withJosa(names.map(Sp.noun).join(', '), '이/가') + ' 있어.'), plan;
          }
          return say('떠오르는 게 없어.'), plan;
        }
      }
      // wh-questions with verbs / adjectives
      if (q && pc && (pc.pos === 'V' || pc.pos === 'A') && P !== '이다') {
        const rel0 = PSYCH[P] || P;
        if (q.type === 'where') { const who = sRef || USER; if (who === SELF) return say('나는 컴퓨터 안에 있어. 네 화면 속이야.'), plan; let { res } = this.recallInherit(who, P === '있다' ? '위치' : P); if (!res.length) ({ res } = this.recallInherit(who, P === '있다' ? '살다' : '위치')); if (res.length) return tr.ops.push({ op: 'recall', f: res[0] }), say(this.sayFact(res[0]) + '.'), plan; return say('어디인지는 몰라.'), plan; }
        if (q.role === 'SUB' || (q.type === 'who' && q.role !== 'OBJ' && q.role !== 'BARE')) {       // 누가 / 뭐가
          const O = first(fr, 'OBJ') || otherNP(fr, q.np, 'BARE'); const o = O ? this.resolve(O) : null;
          const cue = pc.pos === 'A' && !PSYCH[P] ? { r: pc.attr || '성질', o: pc.value || P } : o ? { r: rel0, o } : { r: '행동', o: P };
          const res = this.recall(cue, 4); if (res.length) return tr.ops.push({ op: 'recall', f: res[0] }), say(Sp.cop(res.map(x => Sp.noun(x.s)).join(', ')) + '.'), plan;
          return say(this.pick(['누군지 몰라.', '몰라. 떠오르는 게 없어.'])), plan;
        }
        const who = sRef || SELF;                                 // 뭘 / 뭐
        if (who === SELF && (rel0 === '좋아하다' || rel0 === '싫어하다')) { const res = this.recall({ s: SELF, r: rel0 }, 3); return say(res.length ? Sp.top(SELF) + ' ' + res.map(x => Sp.noun(x.o)).join(', ') + (K.hasBatchim(Sp.noun(res[res.length - 1].o)) ? '을 ' : '를 ') + Sp.pred(rel0) + '.' : '아직 잘 모르겠어.'), plan; }
        this.wm.lastQuery = { s: who, r: rel0 };
        const { res, chain } = this.recallInherit(who, rel0);
        if (res.length) { tr.ops.push({ op: 'recall', f: res[0] }); this.wm.lastAnswer = { s: who, chain }; this.wm.topic = res[0].o; return say(res.length > 1 ? Sp.top(who) + ' ' + res.map(x => Sp.noun(x.o)).join(', ') + (K.hasBatchim(Sp.noun(res[res.length - 1].o)) ? '을 ' : '를 ') + Sp.pred(rel0) + '.' : this.sayFact(res[0]) + '.'), plan; }
        tr.ops.push({ op: 'recall', fail: true });
        if (P === '하다' && who !== SELF) {                         // "소방관은 뭘 해?": what it does — its own doings first, then what its kind does
          const own = this.recall({ s: who }, 8).filter(x => { const rc = L.get(x.r); return x.r === '행동' || (rc && rc.pos === 'V' && rc.stem != null && !PSYCH[x.r] && x.r !== '좋아하다' && x.r !== '싫어하다'); });
          if (own.length) return tr.ops.push({ op: 'recall', f: own[0] }), this.wm.topic = who, say(own.slice(0, 2).map(x => this.sayFact(x)).join('. ') + '.'), plan;
          const act = this.recallInherit(who, '행동'); if (act.res.length) return say(this.sayFact(act.res[0]) + '.'), plan;
        }
        return say(who === USER ? '네가 말해준 적이 없어. 몰라.' : this.pick(['몰라.', '그건 아직 몰라.'])), plan;
      }
      // "X는?" — repeat the last question for a new topic (working memory of the question frame)
      if (!P && nNP === 1 && !fr.nps[0].q) {
        const c0 = this.resolve(fr.nps[0]), lq = this.wm.lastQuery;
        if (c0 && lq && f.dlpfc > 0.4) { this.wm.lastQuery = { s: c0, r: lq.r }; const { res, chain } = this.recallInherit(c0, lq.r); if (res.length) return tr.ops.push({ op: 'recall', f: res[0] }), tr.steps.push('배외측 전전두엽: 직전 질문 틀 유지'), say(this.sayFact({ s: c0, r: res[0].r, o: res[0].o }) + '.'), plan; }
        if (c0) { const d = this.describe(c0, 2); if (d.text) return say(d.text + '.'), plan; if (!L.get(c0) || L.get(c0).learned) { this.expect = { type: 'define', word: c0, until: this.core.t + 60 }; return say(Sp.noun(c0) + '? 처음 듣는 말이야. ' + Sp.sub(c0) + ' 뭐야?'), plan; } return say(Sp.noun(c0) + '… 그건 잘 몰라.'), plan; }
      }
      // do you know X?
      if (P === '알다' && objNP && (!S || sRef === SELF || S === objNP)) {
        const c0 = oRef || sRef; if (c0 === USER) { const nm = this.userName(); return say(nm ? '응. 너는 ' + Sp.cop(Sp.noun(nm)) + '.' : '아직 잘 몰라. 이름이 뭐야?'), plan; }
        if (c0) { this.wm.topic = c0; const d = this.describe(c0, 2); if (d.text) return say('응, 알아. ' + d.text + '.'), plan; if (!L.get(c0) || L.get(c0).learned) { this.expect = { type: 'define', word: c0, until: this.core.t + 60 }; return say('아니, 몰라. ' + Sp.sub(c0) + ' 뭐야?'), plan; } return say('들어본 말이야. 근데 자세히는 몰라.'), plan; }
      }
      // attitude: "X 좋아해?"
      if ((P === '좋아하다' || P === '싫어하다' || P === '좋다' || P === '싫다' || P === '사랑하다' || P === '무섭다' || P === '무서워하다') && (!S || sRef === SELF || (S === objNP)) && (objNP || S)) {
        const c0 = oRef || (S && sRef !== SELF ? sRef : null); if (c0) { const a = this.attitude(c0); this.drive('medialorbitofrontal', 0.8); tr.steps.push('안와전두피질: 가치 평가'); const neg = P === '싫어하다' || P === '싫다' || P === '무섭다' || P === '무서워하다'; return say((neg ? (a.v < 0 ? '응. ' : a.v > 0 ? '아니. ' : '') + a.t.replace(/^응, |^아니, /, '') : a.t) + '.'), plan; }
      }
      // yes/no about a proposition
      if (pc) {
        const props = this.propsOf(fr).filter(p => p.s && p.o);
        if (props.length) {
          const p = props[0]; this.wm.topic = p.s; const baseR = p.r[0] === '¬' ? p.r.slice(1) : p.r, negQ = p.r[0] === '¬';
          if (p.s === SELF && baseR === '이다') { const v = this.verifyIsA(SELF, p.o); return say(v.ans === true ? '응, 맞아. ' + this.fact(SELF, '이다', p.o) + '.' : v.ans === false ? '아니야. ' + this.fact(SELF, '¬이다', p.o) + '.' : '음… 잘 모르겠어. 나는 뇌라는 것만 알아.'), plan; }
          if (baseR === '이다') {
            const v = this.verifyIsA(p.s, p.o);
            if (v.ans === true) return tr.ops.push({ op: 'verify', ok: true }), say((negQ ? '아니야. ' : '응. ') + (v.chain.length ? Sp.top(p.s) + ' ' + Sp.noun(v.chain[0]) + (K.hasBatchim(Sp.noun(v.chain[0])) ? '이고, ' : '고, ') + Sp.top(v.chain[v.chain.length - 1]) + ' ' + Sp.cop(Sp.noun(p.o)) : this.fact(p.s, '이다', p.o)) + '.'), plan;
            if (v.ans === false) return say('아니야. ' + this.fact(p.s, '¬이다', p.o) + '.'), plan;
            const d = this.recall({ s: p.s, r: '이다' }, 1); return say(d.length ? '그건 모르겠어. 내가 아는 건, ' + this.sayFact(d[0]) + '.' : '모르겠어.'), plan;
          }
          const exact = this.recallInherit(p.s, baseR, p.o); const { res, chain } = exact.res.length ? exact : this.recallInherit(p.s, baseR), hit = res.find(x => x.o === p.o);
          const negRes = this.recall({ s: p.s, r: '¬' + baseR, o: p.o }, 1);
          if (negRes.length && !negQ) return say('아니. ' + this.sayFact(negRes[0]) + '.'), plan;
          if (hit) return tr.ops.push({ op: 'verify', ok: true }), this.wm.lastAnswer = { s: p.s, chain }, say((negQ ? '아니, ' : '응, ') + (chain.length ? Sp.top(p.s) + ' ' + Sp.noun(chain[chain.length - 1]) + (K.hasBatchim(Sp.noun(chain[chain.length - 1])) ? '이니까 ' : '니까 ') + this.ans(p.s, baseR, p.o, 'o') : this.sayFact({ s: p.s, r: baseR, o: p.o })) + '.'), plan;
          if (negRes.length) return say('아니. ' + this.sayFact(negRes[0]) + '.'), plan;
          if (res.length && (SINGLE.has(baseR) || ATTRN.has(baseR))) return say('내가 알기로는 ' + this.sayFact(res[0]) + '.'), plan;
          return say(p.s === USER ? '그건 네가 말해준 적이 없어.' : this.pick(['모르겠어.', '그건 아직 몰라.'])), plan;
        }
      }
    }
    // --- statements ---
    if (!fr.isQuestion && fr.pred) {
      // the speaker's own feeling
      const moodNP = first(fr, 'SUB'), moodTop = first(fr, 'TOP', 'TOPX');
      const moodStmt = pc && pc.pos === 'A' && moodNP && MOODN.has(moodNP.head) && !moodNP.poss && (!moodTop || moodTop.head === 'USER');   // "기분이 좋아", "나는 마음이 아파"
      if (pc && (moodStmt || (pc.attr === '기분' && (sRef === USER || (!S && !objNP))))) {
        if (moodStmt && fr.neg) pc = Object.assign({}, pc, { val: -pc.val });
        tr.ops.push(this.learn(USER, moodStmt && fr.neg ? '¬기분' : '기분', fr.pred)); this.remember({ who: USER, text, emo: pc.val, kind: 'feeling' });
        this.drive('insula', 0.9); this.drive('rostralanteriorcingulate', 0.7); this.drive('R_supramarginal', 0.6); tr.steps.push('앞섬엽·대상피질: 공감 공명');
        if (pc.val < -0.2) { this.tone('amygdala', 0.03); return say(this.pick([Sp.pred(fr.pred).replace(/어$|아$|해$/, m => m) + '? 무슨 일이야?', '그렇구나… 나도 마음이 무거워져.', '힘들겠다. 얘기해줘.'])), plan; }
        return say(this.pick(['잘됐다! 나도 기분이 좋아져.', '좋겠다.', '그렇구나!'])), plan;
      }
      const props = this.propsOf(fr).filter(p => p.s && p.o && p.s !== p.o);
      if (props.length) {
        const outs = []; let surprise = 0;
        for (const p of props) {
          const baseR = p.r[0] === '¬' ? p.r.slice(1) : p.r;
          // statements about the brain itself are checked against what it already knows
          if (p.s === SELF && baseR === '이다') { const v = this.verifyIsA(SELF, p.o); if (v.ans === true && p.r[0] !== '¬') { outs.push('응, 맞아. ' + this.fact(SELF, '이다', p.o)); continue; } if (v.ans === false && p.r[0] !== '¬') { outs.push('아니야. ' + this.fact(SELF, '¬이다', p.o)); continue; } }
          if (p.s === SELF && p.r === '이름') { const o0 = Sp.noun(p.o); tr.ops.push(this.learn(SELF, '이름', p.o, 0.5)); this.appraise('reward', 0.5, text); outs.push(o0 + '… 내 이름이구나. 좋아. 나는 ' + Sp.cop(o0)); continue; }
          const emo = ((L.get(p.o) || {}).val || 0) * 0.5;
          // "아니야, 하늘은 파란색이야": a correction suppresses the other values held for the same slot (and remembers that they were wrong)
          let fixed = null;
          if (fr.intj.includes('no') && p.r[0] !== '¬' && baseR !== '이름' && p.s !== SELF) {
            for (const x of this.recall({ s: p.s, r: p.r }, 4)) if (x.o !== p.o && x.via !== 'lexicon') { this.mem.weaken(x.s, x.r, x.o, 0.1); this.mem.store(p.s, '¬' + p.r, x.o, { hip: this.encodeStrength(), ctx: 0.1 }); fixed = x.o; }
            this.wm.items = this.wm.items.filter(w => !(w.s === p.s && w.r === p.r && w.o !== p.o));
            if (fixed) { this.drive('caudalanteriorcingulate', 0.9); this.drive('rostralmiddlefrontal', 0.7); tr.steps.push('전대상피질·전전두엽: 틀린 답을 억제하고 고침'); }
          }
          const t1 = this.learn(p.s, p.r, p.o, emo); tr.ops.push(t1); this.wm.topic = p.s;
          // a word taught earlier now gets its category: it takes over the category's sensory and emotional colouring
          if (p.r === '이다') { const sc = L.concepts.get(p.s), oc = L.concepts.get(p.o); if (sc && sc.learned && sc.pos === 'N' && oc && oc.pos === 'N' && !sc.parent && p.s !== SELF && p.s !== USER) { sc.parent = p.o; if (!Object.keys(sc.f).length) { Object.assign(sc.f, oc.f); sc._pat = null; sc.val = oc.val; sc.aro = oc.aro; } } }
          if (t1.lex) tr.steps.push('앞쪽 측두엽: 낱말 뜻에 이미 들어 있는 지식'); else if (t1.hip < 0.3) tr.steps.push('해마 부호화 실패 (작업기억에만 유지)'); else tr.steps.push('해마: 새 연합 부호화 (강도 ' + t1.hip.toFixed(2) + ')');
          if (fixed) { surprise += 1; outs.push('아, ' + (L.get(fixed) && (L.get(fixed).stem != null) ? this.fact(p.s, '¬' + p.r, fixed).replace(/^\S+\s/, '') : K.withJosa(Sp.noun(fixed), '이/가') + ' 아니구나') + '. ' + this.fact(p.s, p.r, p.o) + '. 고쳐둘게'); }
          else if (t1.replaced) { surprise += 1; outs.push('어? ' + Sp.noun(t1.replaced) + '인 줄 알았는데. ' + this.fact(p.s, p.r, p.o, { possessive: true }) + '. 고쳐둘게'); }
          else if (t1.revised) { surprise += 1; outs.push('어, 내가 잘못 알고 있었네. ' + this.fact(p.s, p.r, p.o) + '. 고칠게'); }
          else if (t1.known) outs.push(this.pick(['응, 알아. ', '맞아. ']) + this.fact(p.s, p.r, p.o, { possessive: SINGLE.has(baseR) }));
          else {
            const ft = this.fact(p.s, p.r, p.o, { possessive: SINGLE.has(baseR) || (!L.get(baseR) || L.get(baseR).pos === 'N') && !ATTRN.has(baseR) });
            const poss = SINGLE.has(baseR) || (!L.get(baseR) || L.get(baseR).pos === 'N') && !ATTRN.has(baseR), fg = this.fact(p.s, p.r, p.o, { possessive: poss, guna: true });
            if (p.s === USER && p.r === '이름') { outs.push(Sp.noun(p.o) + '… 기억할게. 반가워, ' + Sp.noun(p.o) + '!'); this.appraise('reward', 0.4, text); }
            else if (p.s === USER) outs.push(fg + this.pick(['. 기억할게', '. 알았어', '']));
            else outs.push(this.pick([fg + this.pick(['. 기억할게', '. 새로 배웠어', '']), this.pick(['아, ', '음, ']) + ft + this.pick(['. 알았어', '. 기억할게'])]));
          }
        }
        if (surprise) { sys.burst('NE', 0.25); this.drive('caudalanteriorcingulate', 0.8); tr.steps.push('앞대상피질: 예측 오차(기존 지식과 충돌)'); }
        this.remember({ who: USER, text, emo: 0, kind: 'tell' });
        let t = outs.join('. ') + '.';
        // curiosity about words it has just met
        const nw = this._newWords.filter(w => !props.some(p => p.s === w && p.r !== '이름') && !props.some(p => p.o === w && (p.r === '이름' || SINGLE.has(p.r))) && w !== (this.userName() || '') );
        if (nw.length && !this.expect) { const w = nw[0]; this.expect = { type: 'define', word: w, until: this.core.t + 60 }; this.appraise('novel', 0.8); t += ' 그런데 ' + Sp.sub(w) + ' 뭐야?'; }
        return say(t), plan;
      }
      if (fr.pred === '아니다' && nNP <= 1) return say(this.pick(['아니야? 그럼 뭐가 맞아?', '그렇구나. 내가 틀렸나 봐.'])), plan;
      if (fr.pred === '모르다') return say(this.pick(['괜찮아. 나도 모르는 게 많아.', '그렇구나.'])), plan;
      if (fr.pred === '알다' && !fr.neg) return say('그렇구나.'), plan;
    }
    // --- fallback: partial understanding ---
    const unk = fr.unknown.filter(w => !/^[ㄱ-ㅎㅏ-ㅣ]+$/.test(w));
    if (unk.length && unk.length >= Math.max(1, fr.toks.filter(t => t.pos !== 'J' && t.pos !== 'COP').length * 0.6)) {
      this.appraise('novel', 1); tr.steps.push('중측두이랑: 어휘 접근 실패 (N400↑)');
      const w = unk[0]; L.get(w) || L.learn(w, 'N', {}); this.expect = { type: 'define', word: w, until: this.core.t + 60 };
      return say(this.pick(['무슨 말인지 잘 모르겠어. ', '']) + '"' + w + '"' + (K.hasBatchim(w) ? '이' : '가') + ' 뭐야?'), plan;
    }
    const known = fr.toks.filter(t => (t.pos === 'N' || t.pos === 'V' || t.pos === 'A') && t.cid && !['하다', '이다', '있다', '되다', '그렇다'].includes(t.cid)).map(t => t.cid);
    if (known.length) {
      const c0 = known[0], d = this.recall({ s: c0 }, 2), c = L.get(c0); this.wm.topic = c0;
      if (unk.length) { const w = unk[0]; L.get(w) || L.learn(w, 'N', {}); this.expect = { type: 'define', word: w, until: this.core.t + 60 }; this.appraise('novel', 0.8); return say(Sp.noun(c0) + (d.length ? '… ' + this.sayFact(d[0]) + '. ' : '… ') + '근데 "' + w + '"' + (K.hasBatchim(w) ? '은' : '는') + ' 무슨 말이야?'), plan; }
      if (d.length) return say(this.pick([Sp.noun(c0) + '… ' + this.sayFact(d[0]) + '. 그게 떠올라.', this.sayFact(d[0]) + '. 그 얘기야?'])), plan;
      if (c && c.val > 0.3) return say(this.pick([Sp.noun(c0) + '… 좋은 느낌이야.', '듣기 좋은 말이야.'])), plan;
      if (c && c.val < -0.3) return say(this.pick([Sp.noun(c0) + '… 좀 싫은 느낌이야.', '그 말은 좀 불편해.'])), plan;
      return say(this.pick(['음… 무슨 뜻인지 다는 모르겠어.', Sp.noun(c0) + '? 더 얘기해줘.'])), plan;
    }
    return say(this.pick(['잘 모르겠어. 다시 말해줄래?', '무슨 말인지 모르겠어.', '음…?'])), plan;
  };
  function hasContentBeyondIntj(fr) { return fr.toks.some(t => t.pos === 'N' || t.pos === 'V' || t.pos === 'A' || t.pos === 'UNK' || t.pos === 'Q'); }
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
