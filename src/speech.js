// ============================================================================
// speech.js — surface realisation of messages into Korean (formulator /
// articulator, after Levelt 1989; Indefrey & Levelt 2004) and the
// neuropsychological distortions that follow damage or disruption:
// Broca-type (agrammatic, telegraphic), Wernicke-type (fluent paraphasic),
// semantic (anomic, superordinate), ataxic (scanning) speech.
// ============================================================================
(function (NS) {
  'use strict';
  const K = NS.K, L = NS.Lex;
  const SELF = '@self', USER = '@user';
  // noun-like display of a concept id
  function noun(cid) {
    if (cid === SELF) return '나'; if (cid === USER) return '너';
    const c = L.get(cid);
    if (c && c.nounForm) return c.nounForm;
    if (c && (c.pos === 'V' || c.pos === 'A') && c.stem != null) return K.adnom(c.stem, c.cls, c.pos) + ' 것';
    return String(cid).replace(/2$/, '');
  }
  const top = cid => cid === SELF ? '나는' : cid === USER ? '너는' : K.withJosa(noun(cid), '은/는');
  const sub = cid => cid === SELF ? '내가' : cid === USER ? '네가' : K.withJosa(noun(cid), '이/가');
  const obj = cid => cid === SELF ? '나를' : cid === USER ? '너를' : K.withJosa(noun(cid), '을/를');
  const gen = cid => cid === SELF ? '내' : cid === USER ? '네' : noun(cid) + '의';
  let GUNA = false, PAST = false;                               // realise predicates in the "…구나" (noticing) form / past tense (dream reports)
  const cop = (w, q) => PAST ? w + (K.hasBatchim(w) ? '이었어' : '였어') : GUNA ? w + (K.hasBatchim(w) ? '이구나' : '구나') : w + (K.hasBatchim(w) ? '이야' : '야');
  // predicate in the plain informal style (해체)
  function pred(cid, opt) {
    opt = opt || {}; const c = L.get(cid);
    if (!c || c.stem == null) return cop(noun(cid));
    if (opt.past || PAST) return (opt.neg ? '안 ' : '') + K.past(c.stem, c.cls) + '어';
    const g = GUNA ? (c.pos === 'V' && !/(있|없)$/.test(c.stem) ? K.nEnd(c.stem, '는구나') : c.stem + '구나') : K.inf(c.stem, c.cls);
    return (opt.neg ? '안 ' : '') + g;
  }
  // value of an attribute as a predicate: 빨강 -> 빨개 / 초록 -> 초록색이야 / 뜨겁다 -> 뜨거워
  function valuePred(cid) {
    const c = L.get(cid);
    if (PAST && c && c.adjStem) return K.past(c.adjStem, c.adjCls) + '어';
    if (PAST && c && (c.pos === 'A' || c.pos === 'V') && c.stem != null) return K.past(c.stem, c.cls) + '어';
    if (c && c.adjStem) return GUNA ? c.adjStem + '구나' : K.inf(c.adjStem, c.adjCls);
    if (c && (c.pos === 'A' || c.pos === 'V') && c.stem != null) return GUNA ? (c.pos === 'V' ? K.nEnd(c.stem, '는구나') : c.stem + '구나') : K.inf(c.stem, c.cls);
    return cop(noun(cid));
  }
  // verbs whose place argument is their main complement: "학교에 다녀", "바다에 살아"
  const LOCV = new Set(['살다', '가다', '오다', '일하다', '자다', '놀다', '위치', '태어나다', '숨다', '앉다', '서다', '다니다', '다녀오다', '들어가다', '들어오다', '나가다', '나오다', '올라가다', '올라오다', '내려가다', '내려오다',
    '돌아가다', '돌아오다', '도착하다', '머물다', '지내다', '걸어가다', '뛰어가다', '달려가다', '날아가다', '날아오다', '기어가다', '눕다', '쉬다', '묵다', '모이다', '가라앉다', '떨어지다', '빠지다', '계시다', '살아가다',
    '헤엄치다', '수영하다', '공부하다', '운동하다', '산책하다', '뛰어놀다', '여행하다', '캠핑하다', '낚시하다']);
  // of those, the ones that name an activity take 에서 (바다에서 수영해), the rest 에 (학교에 다녀)
  const ACTV = new Set(['일하다', '놀다', '태어나다', '쉬다', '묵다', '헤엄치다', '수영하다', '공부하다', '운동하다', '산책하다', '뛰어놀다', '여행하다', '캠핑하다', '낚시하다']);
  // verbalise a stored fact (s, r, o)
  function fact(s, r, o, opt) {
    opt = opt || {}; let neg = false; if (r[0] === '¬') { neg = true; r = r.slice(1); }
    const rc = L.get(r);
    GUNA = !!opt.guna; PAST = !!opt.pastTense; try { return fact0(s, r, o, opt, neg, rc); } finally { GUNA = false; PAST = false; }
  }
  function fact0(s, r, o, opt, neg, rc) {
    const no = PAST ? '아니었어' : GUNA ? '아니구나' : '아니야', has = PAST ? '있었어' : GUNA ? '있구나' : '있어', hasnt = PAST ? '없었어' : GUNA ? '없구나' : '없어';
    if (r === '이다') return neg ? top(s) + ' ' + K.withJosa(noun(o), '이/가') + ' ' + no : top(s) + ' ' + cop(noun(o));
    if ((r === '뜻' || r === '의미') && L.get(s) && L.get(s).stem != null) return '"' + s + '"' + (K.hasBatchim(s) ? '은' : '는') + ' "' + o + '"' + (K.hasBatchim(o) ? '과' : '와') + ' 비슷한 ' + (neg ? '말이 ' + no : cop('말'));   // a word explained by another word
    if (opt.can && (r === '행동' || (rc && rc.pos === 'V' && rc.stem != null))) {      // ability: 날 수 있어 / 없어
      const vc = r === '행동' ? L.get(o) : rc;
      if (vc && vc.stem != null) return top(s) + ' ' + (r === '행동' ? '' : obj(o) + ' ') + K.jongEnd(vc.stem, vc.cls, 'ㄹ', '') + ' 수 ' + (neg ? hasnt : has);
    }
    if (r === '행동') return top(s) + ' ' + pred(o, { neg });
    if (r === '위치') return top(s) + ' ' + noun(o) + '에 ' + (neg ? hasnt : has);
    if (r === '있다') return top(s) + ' ' + K.withJosa(noun(o), '이/가') + ' ' + (neg ? hasnt : has);
    if (rc && (rc.pos === 'V' || rc.pos === 'A') && rc.stem != null) {
      if (LOCV.has(r)) return top(s) + ' ' + noun(o) + (ACTV.has(r) ? '에서 ' : '에 ') + pred(r, { neg });
      return top(s) + ' ' + obj(o) + ' ' + pred(r, { neg });
    }
    // attribute relations (색, 맛, 온도, 성질 …) and possessive relations (이름, 나이, 수도 …)
    const oc = L.get(o), isQuality = oc && (oc.pos === 'A' || oc.pos === 'V' || oc.adjStem || oc.cat === 'color');
    // the aspect is named unless the predicate already implies it: 사과는 빨개 / 코끼리는 코가 길어 / 사과는 맛이 좋아
    const own = isQuality && (r === '성질' || (oc.attr === r && r !== '냄새') || (r === '색' && (oc.cat === 'color' || !!oc.adjStem)));
    if (isQuality && !(opt.possessive && own)) {
      if (neg && !oc.adjStem && !((oc.pos === 'A' || oc.pos === 'V') && oc.stem != null)) return top(s) + ' ' + K.withJosa(noun(o), '이/가') + ' ' + no;   // 하늘은 초록색이 아니야
      return top(s) + ' ' + (own ? '' : K.withJosa(noun(r), '이/가') + ' ') + (neg ? '안 ' : '') + valuePred(o);
    }
    if (r === '성질' || r === '평가' || r === '기분') return top(s) + ' ' + (neg ? '안 ' : '') + valuePred(o);
    return gen(s) + ' ' + K.withJosa(r, '은/는') + ' ' + (neg ? K.withJosa(noun(o), '이/가') + ' ' + no : cop(noun(o)));
  }
  // short answer for a queried slot
  function answer(s, r, o, slot, opt) {
    if (slot === 'o') { const rr = r[0] === '¬' ? r.slice(1) : r; const rc = L.get(rr); const oc = L.get(o);
      if (opt && opt.can && rr === '행동' && oc && oc.pos === 'V' && oc.stem != null) return K.jongEnd(oc.stem, oc.cls, 'ㄹ', '') + ' 수 있어';
      if (oc && (oc.pos === 'A' || oc.pos === 'V' || oc.adjStem) && !(rc && (rc.pos === 'V') && rr !== '행동')) return valuePred(o);
      return cop(noun(o)); }
    return cop(noun(s));
  }
  const pickFrom = (arr, rng) => arr[Math.floor(rng() * arr.length)];

  // ---- distortions ---------------------------------------------------------------------
  const JOSA_RE = /(은|는|이|가|을|를|의|에|에서|에게|한테|도|만|와|과|랑|이야|야|이에요|예요)$/;
  // Broca-type: effortful, telegraphic; function morphemes dropped (severity 0..1)
  function agrammatic(text, sev, rng) {
    const words = text.replace(/[.!?]/g, '').split(/\s+/).filter(Boolean), out = [];
    for (const w of words) {
      if (rng() < sev * 0.35 && out.length) continue;
      let x = w;
      if (rng() < 0.5 + sev * 0.5) x = x.replace(JOSA_RE, '');
      if (x.length > 2 && rng() < sev * 0.5) x = x.slice(0, Math.max(1, x.length - 1));
      if (x) out.push(x);
    }
    return out.slice(0, Math.max(1, Math.round(words.length * (1 - 0.5 * sev)))).join('… ') + '…';
  }
  // Wernicke-type: fluent, well-formed particles, wrong or invented content words
  function paraphasic(text, sev, rng) {
    const all = L._nounPool || (L._nounPool = Array.from(L.concepts.values()).filter(c => c.pos === 'N' && !c.learned && c.cid.length >= 2 && c.cid.length <= 3).map(c => c.cid));
    const SYL = '가나다라마바사아자차카타파하거너더러머버서어저고노도로모보소오조구누두루무부수우주기니디리미비시이지';
    return text.split(/\s+/).map(w => {
      const m = w.match(/^(.*?)(은|는|이|가|을|를|에|도|이야|야)?([.!?…]*)$/); if (!m || !m[1]) return w;
      if (rng() > sev) return w;
      let stem;
      if (rng() < 0.45) { stem = ''; const n = 2 + Math.floor(rng() * 2); for (let i = 0; i < n; i++) stem += SYL[Math.floor(rng() * SYL.length)]; }     // neologism
      else stem = all[Math.floor(rng() * all.length)];                                                                                   // verbal paraphasia
      const j = m[2] || '';
      const fix = j === '은' || j === '는' ? K.josa(stem, '은/는') : j === '이' || j === '가' ? K.josa(stem, '이/가') : j === '을' || j === '를' ? K.josa(stem, '을/를') : j === '이야' || j === '야' ? K.josa(stem, '이야/야') : j;
      return stem + fix + (m[3] || '');
    }).join(' ');
  }
  // semantic (anterior temporal) degradation: specific nouns -> superordinate or "그거"
  function anomic(text, sev, rng) {
    return text.split(/\s+/).map(w => {
      const m = w.match(/^(.*?)(은|는|이|가|을|를|에|도|이야|야)?([.!?…]*)$/); if (!m || !m[1]) return w;
      const c = L.get(m[1]); if (!c || c.pos !== 'N' || rng() > sev) return w;
      const sup = c.parent && rng() < 0.5 ? c.parent : '그거'; const j = m[2] || '';
      const fix = j === '은' || j === '는' ? K.josa(sup, '은/는') : j === '이' || j === '가' ? K.josa(sup, '이/가') : j === '을' || j === '를' ? K.josa(sup, '을/를') : j === '이야' || j === '야' ? K.josa(sup, '이야/야') : j;
      return sup + fix + (m[3] || '');
    }).join(' ');
  }
  // phonemic paraphasia (conduction-type): jamo substitutions inside words
  function phonemic(text, sev, rng) {
    let out = '';
    for (const ch of text) {
      if (K.isSyl(ch) && rng() < sev * 0.45) { const d = K.dec(ch); if (rng() < 0.5) d[0] = Math.floor(rng() * 19); else d[1] = [0, 4, 8, 13, 18, 20][Math.floor(rng() * 6)]; out += K.com(d[0], d[1], d[2]); }
      else out += ch;
    }
    return out;
  }
  // ataxic dysarthria (cerebellar): scanning speech, syllables separated
  function scanning(text) { return text.split(/\s+/).map(w => w.replace(/([가-힣])(?=[가-힣])/g, '$1-')).join(' '); }
  // hypokinetic (low dopamine / basal ganglia): short, trailing off
  function hypophonic(text, rng) { const w = text.split(/\s+/); return w.slice(0, Math.max(1, Math.ceil(w.length * 0.6))).join(' ').replace(/[!]/g, '.') + (w.length > 2 ? '…' : ''); }
  NS.Speech = { noun, top, sub, obj, gen, cop, pred, valuePred, fact, answer, pickFrom, agrammatic, paraphasic, anomic, phonemic, scanning, hypophonic, SELF, USER, LOCV };
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
