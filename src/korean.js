// ============================================================================
// korean.js — Hangul jamo arithmetic, particle selection, verb/adjective conjugation.
// Rule-based morphology (no statistical model, no external dictionary).
// ============================================================================
(function (NS) {
  'use strict';
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
  const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  const isSyl = ch => { const c = ch.charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3; };
  const dec = ch => { const c = ch.charCodeAt(0) - 0xAC00; return [Math.floor(c / 588), Math.floor((c % 588) / 28), c % 28]; };
  const com = (c, j, t) => String.fromCharCode(0xAC00 + c * 588 + j * 28 + t);
  const J = name => JUNG.indexOf(name), T = name => JONG.indexOf(name), C = name => CHO.indexOf(name);
  const last = s => s[s.length - 1], head = s => s.slice(0, -1);
  // does the word end in a consonant sound? (drives 은/는, 이/가, 을/를 …)
  function hasBatchim(w) {
    if (!w) return false; const ch = last(w);
    if (isSyl(ch)) return dec(ch)[2] !== 0;
    if (/[0-9]/.test(ch)) return '013678'.includes(ch);
    if (/[a-zA-Z]/.test(ch)) return /[lmnLMN]/.test(ch);       // rough: l, m, n read with a final consonant
    return false;
  }
  const endsInRieul = w => { const ch = last(w); return isSyl(ch) && dec(ch)[2] === 8; };
  // josa('사과', '은/는') -> '는'
  function josa(w, pair) {
    const [a, b] = pair.split('/');
    if (pair === '으로/로') return hasBatchim(w) && !endsInRieul(w) ? '으로' : '로';
    return hasBatchim(w) ? a : b;
  }
  const withJosa = (w, pair) => w + josa(w, pair);
  const setJong = (syl, t) => { const d = dec(syl); return com(d[0], d[1], t); };
  const BRIGHT = new Set([J('ㅏ'), J('ㅗ'), J('ㅑ')]);

  // ---- conjugation -----------------------------------------------------------
  // classes: '' regular, 'b' ㅂ-irregular, 'bo' (돕/곱), 'd' ㄷ-irregular, 's' ㅅ-irregular, 'h' ㅎ-irregular, 'reu' 르-irregular
  // (하다, ㄹ-final and 으-final stems are detected automatically)
  const NOCONTRACT = new Set(['피', '기', '비', '띠']);          // one-syllable ㅣ stems normally written uncontracted
  function inf(stem, cls) {                                   // the 아/어 form
    const l = last(stem), h = head(stem);
    if (!isSyl(l)) return stem + '어';
    const [c, j, t] = dec(l);
    if (l === '하') return h + '해';
    if (cls === 'reu' && l === '르' && h) { const p = last(h), pd = dec(p); return head(h) + com(pd[0], pd[1], 8) + (BRIGHT.has(pd[1]) ? '라' : '러'); }
    if (cls === 'b') return h + com(c, j, 0) + '워';
    if (cls === 'bo') return h + com(c, j, 0) + '와';
    if (cls === 'd') return h + com(c, j, 8) + (BRIGHT.has(j) ? '아' : '어');
    if (cls === 's') return h + com(c, j, 0) + (BRIGHT.has(j) ? '아' : '어');
    if (cls === 'h') { const nj = j === J('ㅑ') ? J('ㅒ') : j === J('ㅕ') ? J('ㅖ') : J('ㅐ'); return h + com(c, nj, 0); }
    if (t === 0) {
      if (j === J('ㅡ')) { const bright = h && isSyl(last(h)) && BRIGHT.has(dec(last(h))[1]); return h + com(c, bright ? J('ㅏ') : J('ㅓ'), 0); }
      if (j === J('ㅏ') || j === J('ㅓ') || j === J('ㅐ') || j === J('ㅔ') || j === J('ㅕ')) return stem;
      if (j === J('ㅗ')) return h + com(c, J('ㅘ'), 0);
      if (j === J('ㅜ')) return h + com(c, J('ㅝ'), 0);
      if (j === J('ㅣ')) return NOCONTRACT.has(stem) ? stem + '어' : h + com(c, J('ㅕ'), 0);   // 마셔, 져 — but 피어, 비어
      if (j === J('ㅚ')) return h + com(c, J('ㅙ'), 0);
      return stem + '어';
    }
    return stem + (BRIGHT.has(j) ? '아' : '어');
  }
  const past = (stem, cls) => { const i = inf(stem, cls); return head(i) + setJong(last(i), T('ㅆ')); };
  // stem variant used before 으-type endings; returns {b: base, v: vowelFinal}
  function euBase(stem, cls) {
    const l = last(stem), h = head(stem); if (!isSyl(l)) return { b: stem, v: false };
    const [c, j, t] = dec(l);
    if (cls === 'b' || cls === 'bo') return { b: h + com(c, j, 0) + '우', v: true };
    if (cls === 'd') return { b: h + com(c, j, 8), v: false, eu: true };
    if (cls === 's') return { b: h + com(c, j, 0), v: false, eu: true, sIrr: true };
    if (cls === 'h') return { b: h + com(c, j, 0), v: true };
    if (t === 8) return { b: stem, v: false, l: true };       // ㄹ-final
    return { b: stem, v: t === 0 };
  }
  // attach an ending that starts with (으) + consonant-syllable, e.g. '면', '니까', '세요', '려고'
  function eu(stem, cls, ending) {
    const e = euBase(stem, cls);
    if (e.l) { if ('ㄴㅅ'.includes(CHO[dec(ending[0])[0]])) return head(e.b) + setJong(last(e.b), 0) + ending; return e.b + ending; }
    if (e.v) return e.b + ending;
    return e.b + '으' + ending;
  }
  // attach a batchim-type ending: ㄴ (adnominal), ㄹ (future adnominal), ㅂ (formal)
  function jongEnd(stem, cls, jong, tail) {
    const e = euBase(stem, cls), t = T(jong);
    if (jong === 'ㅂ') {                                        // 습니다 / ㅂ니다 attach to the plain stem
      const l = last(stem), d = isSyl(l) ? dec(l) : [0, 0, 1];
      if (d[2] === 8) return head(stem) + com(d[0], d[1], t) + tail;
      if (d[2] === 0) return head(stem) + com(d[0], d[1], t) + tail;
      return stem + '습' + tail;
    }
    if (e.l) return head(e.b) + setJong(last(e.b), t) + tail;
    if (e.v) return head(e.b) + setJong(last(e.b), t) + tail;
    return e.b + (jong === 'ㄴ' ? '은' : '을') + tail;
  }
  // ㄹ drops before ㄴ-initial consonant endings (는, 네, 니, 나)
  const nEnd = (stem, ending) => endsInRieul(stem) ? head(stem) + setJong(last(stem), 0) + ending : stem + ending;

  // All recognised surface forms of a predicate.  pos: 'V' | 'A'.  Returns [[surface, feats], …]
  // feats: t tense (p past, f future), m mood (q question, i imperative, s suggestion), c connective, a adnominal, n nominal
  function forms(stem, cls, pos) {
    const out = [], add = (s, f) => out.push([s, f || {}]);
    const I = inf(stem, cls), P = past(stem, cls), isV = pos === 'V', vLike = isV || /(있|없)$/.test(stem);
    add(stem + '다', { dict: 1 });
    const addIP = (I, P) => {
      add(I); add(I + '서', { c: 'cause' }); add(I + '도', { c: 'even' }); add(I + '야', { c: 'must' }); add(I + '라', { m: 'i' });
      add(P + '어', { t: 'p' }); add(P + '다', { t: 'p' }); add(P + '지', { t: 'p', tag: 1 }); add(P + '네', { t: 'p' }); add(P + '니', { t: 'p', m: 'q' }); add(P + '냐', { t: 'p', m: 'q' });
      add(P + '는데', { t: 'p', c: 'but' }); add(P + '습니다', { t: 'p' }); add(P + '습니까', { t: 'p', m: 'q' }); add(P + '구나', { t: 'p' }); add(P + '잖아', { t: 'p' }); add(P + '던', { t: 'p', a: 1 }); add(P + '을까', { t: 'p', m: 'q' }); add(P + '나', { t: 'p', m: 'q' }); add(P + '고', { t: 'p', c: 'and' }); add(P + '지만', { t: 'p', c: 'but' }); add(P + '거든', { t: 'p' }); add(P + '음', { t: 'p', n: 1 });
    };
    addIP(I, P);
    add(stem + '겠어', { t: 'f' }); add(stem + '겠다', { t: 'f' }); add(stem + '겠네', { t: 'f' }); add(stem + '겠지', { t: 'f', tag: 1 }); add(stem + '겠습니다', { t: 'f' }); add(stem + '겠니', { t: 'f', m: 'q' });
    add(stem + '고', { c: 'and' }); add(stem + '지', { tag: 1 }); add(stem + '지만', { c: 'but' }); add(stem + '게', { c: 'adv' }); add(stem + '기', { n: 1 }); add(stem + '거든'); add(stem + '잖아'); add(stem + '더라'); add(stem + '죠', { tag: 1 }); add(stem + '던', { a: 1 });
    add(nEnd(stem, '네')); add(nEnd(stem, '니'), { m: 'q' }); add(stem + '냐', { m: 'q' }); add(nEnd(stem, '나'), { m: 'q', rare: 1 });
    add(jongEnd(stem, cls, 'ㅂ', '니다')); add(jongEnd(stem, cls, 'ㅂ', '니까'), { m: 'q' });
    add(jongEnd(stem, cls, 'ㄹ', ''), { a: 1, t: 'f' }); add(jongEnd(stem, cls, 'ㄹ', '까'), { m: 'q', t: 'f' }); add(jongEnd(stem, cls, 'ㄹ', '거야'), { t: 'f' }); add(jongEnd(stem, cls, 'ㄹ', '지'), { m: 'q', t: 'f' });
    if (vLike) { add(jongEnd(stem, cls, 'ㄹ', '게'), { t: 'f' }); add(jongEnd(stem, cls, 'ㄹ', '래'), { t: 'f' }); }   // promise / intention: verbs only
    add(jongEnd(stem, cls, 'ㄴ', ''), isV ? { a: 1, t: 'p' } : { a: 1 });
    add(eu(stem, cls, '면'), { c: 'if' }); add(eu(stem, cls, '니까'), { c: 'cause' }); add(eu(stem, cls, '세요'), { m: 'i' }); if (vLike) { add(eu(stem, cls, '려고'), { c: 'intend' }); add(eu(stem, cls, '러'), { c: 'intend' }); }   // purpose: verbs only
    if (vLike) {
      add(nEnd(stem, '는'), { a: 1 }); add(nEnd(stem, '는데'), { c: 'but' }); add(nEnd(stem, '는지'), { m: 'q' }); add(nEnd(stem, '는구나'));
    } else {
      add(jongEnd(stem, cls, 'ㄴ', '데'), { c: 'but' }); add(jongEnd(stem, cls, 'ㄴ', '가'), { m: 'q' }); add(jongEnd(stem, cls, 'ㄴ', '지'), { m: 'q' }); add(stem + '구나');
    }
    // stems in bare ㅣ are understood in both spellings: 피어 / 피었어 and 펴 / 폈어, 마셔 and 마시어
    { const l0 = last(stem), d0 = isSyl(l0) ? dec(l0) : null;
      if (d0 && d0[2] === 0 && JUNG[d0[1]] === 'ㅣ' && !cls) {
        if (I !== stem + '어') { add(stem + '어'); add(stem + '어서', { c: 'cause' }); add(stem + '었어', { t: 'p' }); add(stem + '었다', { t: 'p' }); }
        else addIP(head(stem) + com(d0[0], J('ㅕ'), 0), head(stem) + com(d0[0], J('ㅕ'), T('ㅆ')));
      } }
    if (isV) {
      add(stem + '자', { m: 's' });
      const l = last(stem), d = isSyl(l) ? dec(l) : [0, 0, 1];
      add(d[2] === 0 || d[2] === 8 ? head(stem) + com(d[0], d[1], T('ㄴ')) + '다' : stem + '는다');
    }
    return out;
  }
  // production helper: informal declarative / question form (해체)
  const plain = (stem, cls) => inf(stem, cls);
  // adnominal (modifier) form: 빨간, 좋은, 먹는
  const adnom = (stem, cls, pos) => pos === 'V' ? nEnd(stem, '는') : jongEnd(stem, cls, 'ㄴ', '');

  // split a Hangul string into jamo (for fuzzy matching)
  function jamo(s) { let o = ''; for (const ch of s) { if (isSyl(ch)) { const d = dec(ch); o += CHO[d[0]] + JUNG[d[1]] + JONG[d[2]]; } else o += ch; } return o; }
  function editDistance(a, b) {
    const m = a.length, n = b.length; if (Math.abs(m - n) > 2) return 9;
    let prev = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
    return prev[n];
  }
  NS.K = { isSyl, dec, com, hasBatchim, josa, withJosa, inf, past, forms, plain, adnom, eu, jongEnd, nEnd, jamo, editDistance, CHO, JUNG, JONG, setJong, last, head };
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
