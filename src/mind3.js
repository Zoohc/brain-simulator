// ============================================================================
// mind3.js — time course of a conversational turn (listen -> integrate ->
// retrieve -> formulate -> articulate), spontaneous thought, reports of evoked
// experiences, sleep-dependent consolidation and dreaming.  Extends Mind.prototype.
// ============================================================================
(function (NS) {
  'use strict';
  const K = NS.K, L = NS.Lex, Sp = NS.Speech, R = NS.R, M = NS.Mind.prototype;
  const { SELF, USER } = NS.MindConst;
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

  // ---- hearing a message ---------------------------------------------------------------
  M.hear = function (text) { text = String(text || '').trim(); if (!text) return; this.inbox.push(text); this.sys.idle = 0; this.spontCount = 0; this.bored = 0; if (!this.busy) this._next(); };
  M._done = function () { this.busy = false; this.emit({ kind: 'phase', phase: 'idle' }); if (this.inbox.length) this._next(); };
  M._garble = function (text, sev) {                           // receptive (Wernicke-type) deficit: word forms are not recovered
    const SYL = '가나다라마바사아자차카타파하고노도로모보소오조';
    return text.split(/\s+/).map(w => { if (this.rng() > sev) return w; let o = ''; for (let i = 0; i < Math.max(2, w.length); i++) o += SYL[Math.floor(this.rng() * SYL.length)]; return o; }).join(' ');
  };
  M._next = function () {
    if (!this.inbox.length) { this.busy = false; return; }
    this.busy = true; const text = this.inbox.shift(), sys = this.sys, f = this.fn();
    this.emit({ kind: 'heard', text });
    // sound always reaches the auditory thalamus/cortex
    this.driveRelay('transversetemporal', 1.2);
    if (sys.asleep) {
      const nm = this.myName(), called = nm && text.includes(nm), wakeWord = /일어나|깨어나|기상|일어나봐|wake/i.test(text);
      const st = sys.stage; sys.arouse(0.7 + Math.min(text.length, 16) * 0.04 + (/[!！]/.test(text) ? 0.6 : 0) + (called ? 1.6 : 0) + (wakeWord ? 2.4 : 0));
      if (st === 'REM') for (const t of NS.Parse.parse(text).toks) if (t.pos === 'N' && t.cid) this.dreamHeard.push(t.cid);
      this.at(0.5, () => {
        if (sys.asleep) { this.note('자는 중(' + st + '): 소리는 청각피질까지 닿았지만 깨어나지 않았어요.' + (st === 'N3' ? ' 깊은 잠에서는 각성 역치가 가장 높습니다.' : st === 'REM' ? ' 들은 단어는 꿈에 섞일 수 있습니다.' : ''), { stage: st }); this._done(); }
        else this.at(0.9, () => this._done());                    // the wake handler speaks
      });
      return;
    }
    if (sys.arousal() < 0.22) { this.note('반응 없음: 각성 수준이 너무 낮습니다(마취·시상 손상 등).'); this.at(0.3, () => this._done()); return; }
    if (f.hearing < 0.2) { this.note('양쪽 청각피질 기능이 꺼져 있어 말소리가 전달되지 않습니다(피질성 난청).'); this.at(0.8, () => this.speak({ say: this.pick(['…? 아무 소리도 안 들려.', '입이 움직이는 것 같은데, 소리가 안 들려.']), trace: { steps: ['청각피질 손상'], ops: [] } })); return; }
    let heard = text, garbled = false;
    // being called by name ("뇌야, …" / "… 뇌야") is an address, not part of the proposition
    { const bare = heard.replace(/^\s*뇌야[\s,!~]*/, '').replace(/[\s,]*뇌야([\s!?.~]*)$/, '$1').trim(); if (bare) heard = bare; else heard = '안녕'; }
    if (f.wernicke < 0.75) { heard = this._garble(text, clamp(1.15 - f.wernicke * 1.2, 0, 1)); garbled = heard !== text; }
    const fr = NS.Parse.parse(heard); fr.text = text; fr.heard = heard;
    // conditioned reactions to words (amygdala-dependent)
    const eoj = Math.max(1, new Set(fr.toks.map(t => t.e)).size), per = 0.2, tEnd = eoj * per;
    this.emit({ kind: 'phase', phase: 'listen', dur: tEnd });
    let unknownN = 0;
    for (let k = 0; k < eoj; k++) {
      const toks = fr.toks.filter(t => t.e === k);
      this.at(k * per, () => { this.driveRelay('transversetemporal', 1.1); });
      this.at(k * per + 0.04, () => { this.drive('L_superiortemporal', 0.9 * this.integ('L_superiortemporal')); this.drive('R_superiortemporal', 0.6); this.drive('L_bankssts', 0.5); });
      this.at(k * per + 0.12, () => { this.drive('L_middletemporal', 0.8); this.drive('L_inferiortemporal', 0.3); });
      for (const t of toks) {
        if (t.pos === 'UNK') { unknownN++; this.at(k * per + 0.3, () => { this.drive('L_middletemporal', 0.7); this.drive('L_parstriangularis', 0.6); this.drive('hippocampus', 0.5); }); }
        else if ((t.pos === 'N' || t.pos === 'V' || t.pos === 'A') && t.cid) {
          const cs = this.cs.get(t.cid) || 0;
          this.at(k * per + 0.25, () => { this.drivePattern(t.cid, 0.8); if (cs < -0.2 && this.fn().amyg > 0.3) { this.drive('amygdala', 2.2 * -cs); this.tone('amygdala', 0.12 * -cs); this.sys.burst('NE', 0.3 * -cs); } else if (cs > 0.2) { this.drive('accumbens', 1.5 * cs); } });
        }
      }
    }
    this.at(tEnd + 0.12, () => { this.emit({ kind: 'phase', phase: 'think' }); this.drive('L_parsopercularis', 1.0); this.drive('L_parstriangularis', 1.0); this.drive('L_parsorbitalis', 0.5); this.drive('rostralmiddlefrontal', 0.5); });
    this.at(tEnd + 0.3, () => {
      let plan;
      try { plan = this.understand(fr); } catch (err) { plan = { say: '…머릿속이 엉켰어. 다시 말해줄래?', trace: { steps: ['처리 오류: ' + err.message], ops: [] } }; }
      const tr = plan.trace; tr.garbled = garbled; tr.unknown = unknownN;
      if (garbled) tr.steps.unshift('좌측 상측두이랑(베르니케) 기능 저하: 말소리→단어 변환 실패');
      // conditioned-fear commentary (Bechara et al. 1995: amygdala vs hippocampus double dissociation)
      const cids = fr.toks.map(t => t.cid).filter(Boolean), ff = this.fn();
      const csHit = cids.filter(c => (this.cs.get(c) || 0) < -0.25)[0], epHit = cids.map(c => this.episodes.find(e => e.kind === 'pairing' && e.cid === c)).filter(Boolean)[0];
      if (plan.say && !/무서워|겁나|싫어/.test(plan.say)) {
        if (csHit && ff.amyg > 0.3) { const ep = this.episodes.find(e => e.kind === 'pairing' && e.cid === csHit); plan.say += ' 그런데 ' + Sp.noun(csHit) + '… 왠지 겁나.' + (ep && ff.hippo > 0.5 ? ' 아까 그 말 다음에 아팠잖아.' : ' 왜인지는 모르겠어.'); tr.steps.push('편도체: 조건화된 공포 반응' + (ep && ff.hippo > 0.5 ? ' + 해마: 사건 기억' : ' (해마 없이: 이유는 떠오르지 않음)')); }
        else if (epHit && ff.hippo > 0.5 && !csHit && !this._toldPairing) { this._toldPairing = true; plan.say += ' 아까 ' + Sp.noun(epHit.cid) + ' 다음에 아팠던 건 기억해. 근데 무섭지는 않아.'; tr.steps.push('해마: 사건 기억은 있음 / 편도체 없이: 공포 조건화 없음'); }
      }
      const sys2 = this.sys, a = this.readAffect(), f2 = this.fn();
      let lat = 0.35 + 0.5 * (1 - clamp(sys2.arousal(), 0, 1)) + 0.45 * Math.max(0, 1 - sys2.nm.DA) + 0.5 * (1 - f2.broca) + 0.4 * Math.max(0, (sys2.sleepiness || 0) - 0.7) + 0.1 * tr.ops.length + 0.6 * (1 - f2.bg) + 0.5 * sys2.inertia;
      lat = clamp(lat, 0.25, 3.2); tr.latency = tEnd + 0.3 + lat;
      this.remember({ who: USER, text, emo: 0, kind: 'said' });
      this.at(lat, () => this.speak(plan));
    });
  };
  M.style = function (text) {
    const sys = this.sys, a = this.affect;
    if ((sys.sleepiness || 0) > 0.84 || sys.inertia > 0.35) text = '음… ' + text.replace(/!/g, '.').replace(/\.$/, '…');
    else if (a.label === 'joy' && this.rng() < 0.6) text = text.replace(/\.$/, '!');
    else if (a.label === 'sad' || a.label === 'bad') text = text.replace(/!/g, '.');
    return text;
  };
  // ---- formulation + articulation ----------------------------------------------------------
  M.speak = function (plan, opt) {
    opt = opt || {}; const f = this.fn(), sys = this.sys, tr = plan.trace || { steps: [], ops: [] };
    let text = plan.say; if (!text) { this._done(); return; }
    text = this.style(text).replace(/([!?…])\s*\./g, '$1').replace(/\.\s*\./g, '.').replace(/\s+/g, ' ').trim();
    const id = ++this.sayId, clean = text;
    const arrest = f.motorSpeech < 0.25 || f.brocaStim > 0.75 || (f.sma < 0.2 && f.acc < 0.6);
    if (arrest) {
      tr.steps.push(f.motorSpeech < 0.25 ? '좌측 운동피질(조음) 정지: 말 정지' : f.brocaStim > 0.75 ? '좌측 하전두이랑(브로카) 강한 자극: 말 정지(speech arrest)' : '보조운동영역·앞대상피질 기능 저하: 말 개시 실패');
      this.drive('L_parsopercularis', 0.6);
      this.emit({ kind: 'say', id, text: '…', done: true, trace: tr, intended: clean, spontaneous: !!opt.spont, arrest: true }); this.wm.lastSaid = null;
      if (plan.after) plan.after(); if (!opt.spont) this._done(); return;
    }
    if (f.wernicke < 0.7) { text = Sp.paraphasic(text, clamp((1 - f.wernicke) * 0.95, 0, 0.95), this.rng); tr.steps.push('베르니케 기능 저하: 유창하지만 착어·신조어'); }
    if (f.lexicon < 0.6 || f.atl < 0.5) { text = Sp.anomic(text, clamp(Math.max(1 - f.lexicon, 1 - f.atl) * 0.85, 0, 0.9), this.rng); tr.steps.push('측두엽 의미 허브 저하: 이름 대기 곤란'); }
    if (plan.repeat && f.arcuate < 0.6) { text = Sp.phonemic(text, 1 - f.arcuate, this.rng); tr.steps.push('모서리위이랑·활꼴다발 저하: 따라 말하기에서 음소 착어'); }
    if (f.broca < 0.7) { text = Sp.agrammatic(text, clamp(1 - f.broca, 0, 1), this.rng); tr.steps.push('브로카 기능 저하: 전보식 발화'); }
    if (f.cereb < 0.6) { text = Sp.scanning(text); tr.steps.push('소뇌 손상: 단속성(스캐닝) 발화'); }
    if (sys.nm.DA < 0.45 || f.bg < 0.5) { text = Sp.hypophonic(text, this.rng); tr.steps.push('도파민·기저핵 저하: 발화 감소'); }
    if (f.dlpfc < 0.35 && this.wm.lastSaid && this.rng() < 0.5) { text = this.wm.lastSaid; tr.steps.push('전전두엽 저하: 보속(앞 대답 반복)'); }
    const words = text.split(/\s+/).filter(Boolean), per = 0.24 * (sys.nm.DA < 0.6 ? 1.5 : 1) * (f.broca < 0.7 ? 1.8 : 1);
    this.emit({ kind: 'phase', phase: 'speak', dur: words.length * per });
    for (let m = 0; m < words.length; m++) {
      this.at(m * per, () => {
        this.drive('L_parsopercularis', 0.9); this.drive('L_superiorfrontal', 0.6); this.drive('L_precentral', 1.1); this.drive('R_precentral', 0.5); this.drive('L_putamen', 0.8); this.drive('cerebellumR', 0.8);
        this.emit({ kind: 'say', id, text: words.slice(0, m + 1).join(' '), done: false, spontaneous: !!opt.spont });
      });
      this.at(m * per + 0.09, () => { this.drive('L_superiortemporal', 0.45); this.drive('R_superiortemporal', 0.3); });       // hearing one's own voice
    }
    this.at(words.length * per + 0.05, () => {
      this.wm.lastSaid = clean.replace(/[.!…]+$/, '');
      this.emit({ kind: 'say', id, text: words.join(' '), done: true, trace: tr, spontaneous: !!opt.spont, intended: text !== clean ? clean : null });
      if (plan.after) plan.after();
      if (!opt.spont) this._done(); else { this.busy = false; if (this.inbox.length) this._next(); }
    });
  };
  M.sayNow = function (text, steps) { if (this.busy) return false; this.busy = true; this.lastSpontT = this.core.t; this.speak({ say: text, trace: { steps: steps || [], ops: [] } }, { spont: true }); return true; };

  // ---- evoked experiences (direct stimulation, sensory input) -----------------------------------
  // Effects follow the human intracranial-stimulation literature (see the reference list in the app).
  const EXP = {
    pericalcarine: s => ({ mod: 'vis', p: .9, t: s + ' 시야에 빛이 번쩍였어', say: ['어? ' + s + '에 빛이 번쩍했어.', s + ' 시야에 밝은 점이 보였어.'], c: 'Brindley & Lewin 1968' }),
    cuneus: s => ({ mod: 'vis', p: .85, t: s + ' 시야에 빛 조각이 보였어', say: [s + '에 빛 조각이 떠다녀.', '반짝이는 점들이 보였어.'], c: 'Penfield & Jasper 1954' }),
    lingual: s => ({ mod: 'vis', p: .8, t: '색 무늬가 번져 보였어', say: ['색깔이 번져 보여. 파랑, 보라 같은 무늬.', '색 얼룩이 보였어.'], c: 'Selimbeyoglu & Parvizi 2010' }),
    lateraloccipital: s => ({ mod: 'vis', p: .7, t: '모양 같은 것이 보였어', say: ['뭔가 모양이 보였어. 선이랑 동그라미 같은 거.', s + '에 무늬가 나타났어.'], c: 'Selimbeyoglu & Parvizi 2010' }),
    fusiform: (s, h) => h ? ({ mod: 'vis', p: .6, t: '얼굴 모습이 일그러져 보였어', say: ['얼굴이… 일그러져 보였어. 다른 사람처럼 변했어.', '눈 코 입이 제자리가 아닌 것처럼 보였어.'], c: 'Parvizi et al. 2012' }) : ({ mod: 'vis', p: .5, t: '글자 같은 것이 흐려 보였어', say: ['글자 같은 게 보이는데 읽을 수가 없어.', '뭔가 형태가 어른거려.'], c: 'Rangarajan et al. 2014' }),
    inferiortemporal: () => ({ mod: 'vis', p: .4, t: '물건 같은 형상이 떠올랐어', say: ['뭔가 물건 같은 게 눈앞에 떠올랐어.', '어떤 형상이 스쳐 갔어.'], c: 'Penfield & Perot 1963' }),
    parahippocampal: () => ({ mod: 'vis', p: .5, t: '어떤 장소의 장면이 보였어', say: ['어떤 장소가 보였어. 방 같은 곳.', '익숙한 풍경이 스쳐 갔어.'], c: 'Mégevand et al. 2014' }),
    transversetemporal: s => ({ mod: 'aud', p: .9, t: s + '에서 윙 하는 소리가 났어', say: ['윙— 하는 소리가 났어. ' + s + '에서.', '삐— 소리가 들려.'], c: 'Penfield & Perot 1963' }),
    superiortemporal: (s, h) => ({ mod: 'aud', p: .65, t: h ? '음악 같은 소리가 들렸어' : '소리가 울리고 목소리 같은 게 들렸어', say: h ? ['멜로디 같은 게 들렸어.', '멀리서 음악 소리가 나는 것 같아.'] : ['소리가 울려. 누가 말하는 것 같기도 해.', '웅얼거리는 목소리가 들렸어.'], c: 'Penfield & Perot 1963' }),
    postcentral: s => ({ mod: 'som', p: .9, t: s + ' 손과 얼굴이 찌릿했어', say: [s + ' 손이 찌릿찌릿해.', s + ' 얼굴 쪽이 저릿해.'], c: 'Penfield & Boldrey 1937' }),
    precentral: s => ({ mod: 'mot', p: .9, t: s + ' 손이 저절로 움찔했어', say: [s + ' 손이 저절로 움직였어. 내가 한 게 아니야.', s + ' 입꼬리가 당겨졌어.'], c: 'Penfield & Boldrey 1937' }),
    paracentral: s => ({ mod: 'mot', p: .85, t: s + ' 다리가 움찔했어', say: [s + ' 다리가 저절로 움직였어.', s + ' 발이 찌릿해.'], c: 'Penfield & Boldrey 1937' }),
    caudalmiddlefrontal: s => ({ mod: 'mot', p: .55, t: '눈과 머리가 ' + s + '으로 돌아갔어', say: ['눈이 ' + s + '으로 끌려갔어.', '머리가 저절로 돌아가는 느낌이야.'], c: 'Penfield & Jasper 1954' }),
    superiorfrontal: (s, h) => h ? ({ mod: 'mot', p: .45, t: '움직이고 싶은 충동이 들었어', say: ['갑자기 움직이고 싶어졌어.', '팔을 들고 싶은 충동이 생겼어.'], c: 'Fried et al. 1991' }) : ({ mod: 'emo', p: .45, t: '웃음이 터졌어', say: ['ㅎㅎㅎ 갑자기 웃음이 나. 이유는 모르겠어. 그냥 다 웃겨.', '푸하하. 왜 웃긴지 모르겠는데 웃겨.'], c: 'Fried et al. 1998', fx: m => m.appraiseStim('reward', 0.4) }),
    supramarginal: (s, h) => h ? ({ mod: 'body', p: .4, t: '몸이 가벼워지는 느낌이 들었어', say: ['몸이 붕 뜨는 것 같아.', '몸이 가벼워졌어. 이상해.'], c: 'Blanke et al. 2002' }) : ({ mod: 'som', p: .4, t: s + ' 팔이 묵직해졌어', say: [s + ' 팔 느낌이 이상해.', '말소리가 머릿속에서 맴돌아.'], c: 'Selimbeyoglu & Parvizi 2010' }),
    inferiorparietal: (s, h) => h ? ({ mod: 'body', p: .4, t: '위에서 나를 내려다보는 느낌이 들었어', say: ['이상해… 내가 위에서 나를 내려다보는 것 같아.', '몸에서 빠져나온 느낌이야.'], c: 'Blanke et al. 2002' }) : ({ mod: 'mot', p: .4, t: '움직이려는 마음이 생겼어', say: ['손을 움직이고 싶은 마음이 들었어. 움직인 것 같기도 해.', '뭔가 하려던 것 같은 느낌이야.'], c: 'Desmurget et al. 2009' }),
    superiorparietal: s => ({ mod: 'som', p: .35, t: s + ' 팔의 위치 감각이 흐려졌어', say: [s + ' 팔이 어디 있는지 모르겠어.', '손을 뻗는 느낌이 들었어.'], c: 'Selimbeyoglu & Parvizi 2010' }),
    insula: () => ({ mod: 'intero', p: .6, t: '속이 울렁이고 따끔했어', say: ['속이 울렁거려. 목이 조이는 느낌이야.', '몸 안쪽이 따끔하고 뜨거워.'], c: 'Penfield & Faulk 1955; Mazzola et al. 2012', fx: m => { m.pain = clamp(m.pain + 0.18, 0, 1.5); } }),
    caudalanteriorcingulate: () => ({ mod: 'emo', p: .5, t: '힘든 일이 닥칠 것 같은 예감과 버텨야겠다는 마음이 들었어', say: ['뭔가 힘든 일이 올 것 같아. 그래도 버텨낼 수 있을 것 같아.', '가슴이 두근거려. 어려운 걸 넘어야 할 것 같은 기분이야.'], c: 'Parvizi et al. 2013' }),
    rostralanteriorcingulate: () => ({ mod: 'emo', p: .45, t: '기분이 가벼워지고 웃음이 났어', say: ['기분이 가벼워졌어. 웃음이 나와.', '마음이 편해졌어. ㅎㅎ'], c: 'Caruana et al. 2015', fx: m => m.appraiseStim('reward', 0.5) }),
    medialorbitofrontal: () => ({ mod: 'emo', p: .35, t: '기분이 조금 밝아졌어', say: ['기분이 조금 좋아졌어.', '뭔가 달콤한 냄새가 나는 것 같아.'], c: 'Rao et al. 2018', fx: m => m.appraiseStim('reward', 0.35) }),
    lateralorbitofrontal: () => ({ mod: 'emo', p: .35, t: '냄새 같은 것이 느껴지고 기분이 달라졌어', say: ['이상한 냄새가 나는 것 같아.', '기분이 좀 차분해졌어.'], c: 'Fox et al. 2018; Rao et al. 2018' }),
    temporalpole: () => ({ mod: 'mem', p: .4, t: '전에 겪은 것 같은 느낌이 들었어', say: ['어… 이거 전에 겪어본 것 같아.', '지금 이 순간이 낯익어.'], c: 'Bartolomei et al. 2004' }),
    entorhinal: () => ({ mod: 'mem', p: .5, t: '데자뷔가 왔어', say: ['이 순간을 전에 겪은 것 같아. 데자뷔야.', '낯익은 느낌이 확 밀려왔어.'], c: 'Bartolomei et al. 2004' }),
    precuneus: () => ({ mod: 'body', p: .25, t: '내가 나 같지 않은 느낌이 들었어', say: ['내 몸이 내 것 같지 않아. 붕 떠 있는 느낌이야.', '어지럽고 멍해졌어.'], c: 'Lyu et al. 2023' }),
    posteriorcingulate: () => ({ mod: 'body', p: .15, t: '잠깐 멍해졌어', say: ['잠깐 멍해졌어.', '생각이 끊겼다 이어졌어.'], c: 'Foster & Parvizi 2017' }),
    bankssts: () => ({ mod: 'aud', p: .3, t: '목소리의 느낌이 달라졌어', say: ['목소리가 이상하게 들려.', '누가 쳐다보는 느낌이 들어.'], c: 'Selimbeyoglu & Parvizi 2010' }),
    parsopercularis: (s, h) => h ? null : ({ mod: 'lang', p: .7, t: '말이 막혔어', say: ['말이… 막혔어.', '하려던 말이 안 나와.'], c: 'Penfield & Roberts 1959' }),
    parstriangularis: (s, h) => h ? null : ({ mod: 'lang', p: .5, t: '단어가 입에서 안 나왔어', say: ['단어가 혀끝에서 맴돌아.', '말이 꼬여.'], c: 'Ojemann et al. 1989' }),
    middletemporal: (s, h) => h ? null : ({ mod: 'lang', p: .35, t: '낱말이 떠오르지 않았어', say: ['낱말이 안 떠올라.', '그거… 이름이 뭐였지.'], c: 'Ojemann et al. 1989' }),
  };
  const SUBEXP = {
    amygdala: () => ({ mod: 'emo', p: .75, t: '이유 없이 겁이 났어', say: ['갑자기 무서워. 왜인지 모르겠어.', '뭔가 나쁜 일이 생길 것 같아. 불안해.'], c: 'Lanteaume et al. 2007', fx: m => { m.tone('amygdala', 0.2 * m.fn().amyg); m.sys.burst('NE', 0.5); m.cause = { type: 'stim', t: m.core.t }; } }),
    accumbens: () => ({ mod: 'emo', p: .75, t: '기분이 확 좋아졌어', say: ['와… 기분이 좋아. 한 번 더 해줘.', '좋아! 이거 또 하고 싶어.'], c: 'Olds & Milner 1954; Heath 1963', fx: m => m.appraiseStim('reward', 0.9) }),
    hippocampus: () => ({ mod: 'mem', p: .55, t: '기억 하나가 떠올랐어', say: null, c: 'Penfield & Perot 1963; Halgren et al. 1978', memory: true }),
    thalamus: () => ({ mod: 'arousal', p: .5, t: '정신이 또렷해졌어', say: ['정신이 번쩍 들었어.', '몸 한쪽이 저릿하고 머리가 맑아졌어.'], c: 'Schiff et al. 2007', fx: m => { m.sys.burst('NE', 0.3); m.sys.burst('ACh', 0.3); } }),
    caudate: () => ({ mod: 'mot', p: .3, t: '하던 생각이 멈칫했어', say: ['하던 생각이 뚝 끊겼어.', '멈칫했어.'], c: 'Selimbeyoglu & Parvizi 2010' }),
    putamen: () => ({ mod: 'mot', p: .3, t: '움직임이 굳었어', say: ['몸이 굳는 느낌이야.', '손이 떨리는 것 같아.'], c: 'Selimbeyoglu & Parvizi 2010' }),
    pallidum: () => null,
    VTA: () => ({ mod: 'emo', p: .7, t: '뭔가 하고 싶은 마음이 솟았어', say: ['뭔가 막 하고 싶어져. 기분도 좋아.', '의욕이 솟아. 더 해줘.'], c: 'Olds & Milner 1954', fx: m => m.appraiseStim('reward', 0.8) }),
    LC: () => ({ mod: 'arousal', p: .7, t: '바짝 긴장됐어', say: ['갑자기 정신이 바짝 들어. 긴장돼.', '심장이 빨리 뛰는 것 같아.'], c: 'Carter et al. 2010' }),
    raphe: () => ({ mod: 'emo', p: .4, t: '마음이 가라앉았어', say: ['마음이 차분해졌어.', '조급한 마음이 사라졌어.'], c: 'Miyazaki et al. 2014' }),
    NBM: () => ({ mod: 'arousal', p: .5, t: '주의가 선명해졌어', say: ['머리가 맑아졌어. 다 또렷해.', '집중이 잘 돼.'], c: 'Hasselmo 2006' }),
    hypothalamus: () => ({ mod: 'intero', p: .5, t: '몸 안에서 이상한 욕구가 올라왔어', say: ['뭔가 먹고 싶은 것 같은… 이상한 느낌이야. 근데 나는 입이 없어.', '몸이 달아오르는 것 같아.'], c: 'Saper et al. 2005' }),
    cerebellumL: () => ({ mod: 'mot', p: .4, t: '균형이 흔들렸어', say: ['왼쪽으로 기우는 느낌이야.', '균형이 흔들려.'], c: 'Selimbeyoglu & Parvizi 2010' }),
    cerebellumR: () => ({ mod: 'mot', p: .4, t: '균형이 흔들렸어', say: ['오른쪽으로 기우는 느낌이야.', '균형이 흔들려.'], c: 'Selimbeyoglu & Parvizi 2010' }),
  };
  M.appraiseStim = function (kind, s) { this.appraise(kind, s, ''); this.cause = { type: 'stim', t: this.core.t }; };
  // called by the UI when the user stimulates region index r (0..88). kind: 'pulse' | 'tonic'
  M.stimulated = function (r, kind, strong) {
    const sys = this.sys, e = this.e, t = this.core.t;
    if (r < 68 ? e.lesion[r] < 0.5 : sys.les[r - 68] < 0.5) return null;
    if (sys.asleep) { sys.arouse(r < 68 ? 0.5 : (r - 68 === 6 || r - 68 === 13 || r === R.LC || r === R.NBM) ? 2.6 : 0.8); }
    let ex = null, name;
    if (r < 68) { name = NS.DK[r % 34]; const h = r >= 34 ? 1 : 0, side = h ? '왼쪽' : '오른쪽'; ex = EXP[name] ? EXP[name](side, h) : null; }
    else { name = r < 82 ? NS.SUBN[(r - 68) % 7] : NS.EXTRA[r - 82]; ex = SUBEXP[name] ? SUBEXP[name]() : null; }
    // thalamic / arousal-system stimulation raises arousal even under anaesthesia (Redinbaugh et al. 2020)
    if (name === 'thalamus' || name === 'LC' || name === 'NBM') { sys.burst('NE', 0.5); sys.burst('ACh', 0.5); }
    const key = r + ':' + kind, last = this.stimLog.get(key) || -99; this.stimLog.set(key, t);
    if (!ex) return { felt: false, name };
    const p = clamp(ex.p * (strong ? 1.25 : 1), 0, 0.97);
    if (this.rng() > p || sys.arousal() < 0.4) return { felt: false, name, cite: ex.c };
    if (ex.fx) ex.fx(this);
    let sayText = ex.say ? this.pick(ex.say) : null, txt = ex.t;
    if (ex.memory) {                                           // hippocampal stimulation: an experiential flash of a stored memory
      const fs = Array.from(this.mem.facts.values()).filter(x => x.src !== 'innate'); const eps = this.episodes.filter(x => x.who === USER);
      if (eps.length && this.rng() < 0.6) { const ep = eps[Math.floor(this.rng() * eps.length)]; sayText = '갑자기 떠올랐어. 네가 "' + ep.text + '"라고 했던 거.'; txt = '네 말이 떠올랐어'; }
      else if (fs.length) { const ff = fs[Math.floor(this.rng() * fs.length)]; sayText = '갑자기 생각났어. ' + Sp.fact(ff.s, ff.r, ff.o) + '.'; txt = '기억 하나가 떠올랐어'; }
      else sayText = '뭔가 떠오를 듯 말 듯해. 낯익은 느낌이야.';
    }
    this.percepts.push({ mod: ex.mod, text: txt, t, r, cite: ex.c }); if (this.percepts.length > 12) this.percepts.shift();
    this.conditionNow(ex.mod === 'emo' && /좋|웃음|밝/.test(txt) ? 0.25 : 0);
    if (sayText && t - this.lastReportT > 2.6 && t > this.quietUntil - 60) { this.lastReportT = t; this.pendingReport = { text: sayText, t: t + 0.45, steps: [NS.regionLabel ? NS.regionLabel(r) + ' 직접 자극 → 유발된 경험' : '직접 자극 → 유발된 경험', '근거: ' + ex.c] }; }
    return { felt: true, name, text: txt, cite: ex.c };
  };
  // natural sensory input (through the thalamic relay of the primary cortex)
  M.sense = function (mod) {
    const sys = this.sys, t = this.core.t; let say = null, txt = '', steps = [];
    const asleep = sys.asleep;
    if (mod === 'light') { this.driveRelay('pericalcarine', 2.6); this.at(0.03, () => { this.drive('cuneus', 1.0); this.drive('lateraloccipital', 0.8); }); if (asleep) sys.arouse(0.7); txt = '빛이 번쩍였어'; say = ['빛이 번쩍했어.', '밝아졌어!']; this.percepts.push({ mod: 'vis', text: txt, t }); steps = ['망막→외측슬상핵→V1 (시각 유발 전위)']; if (this.fn().v1 < 0.3) { say = ['뭔가 있었던 것 같은데… 안 보여.']; steps.push('V1 손상: 피질맹'); } }
    else if (mod === 'sound') { this.driveRelay('transversetemporal', 2.6); this.at(0.03, () => this.drive('superiortemporal', 1.0)); if (asleep) sys.arouse(1.3); txt = '삐 소리가 났어'; say = ['삐— 소리가 났어.', '소리 들렸어!']; this.percepts.push({ mod: 'aud', text: txt, t }); steps = ['달팽이관→내측슬상핵→A1 (청각 유발 전위 N1)']; if (this.fn().hearing < 0.2) say = null; }
    else if (mod === 'touch') { this.e.drvS[R.L_postcentral] += 2.4e-3; this.at(0.03, () => this.drive('L_supramarginal', 0.8)); if (asleep) sys.arouse(1.0); txt = '오른손에 뭔가 닿았어'; say = ['오른손에 뭔가 닿았어.', '누가 오른손을 건드렸어.']; this.percepts.push({ mod: 'som', text: txt, t }); steps = ['피부→시상 VPL→좌측 S1']; if (this.integ('L_postcentral') < 0.3) say = null; }
    else if (mod === 'pain') { this.appraise('pain', 1); if (asleep) sys.arouse(3.6); txt = '아팠어'; say = ['아야! 아파.', '아파… 하지 마.']; this.percepts.push({ mod: 'pain', text: txt, t }); steps = ['통각→시상→섬엽·앞대상피질(통증 매트릭스), 청반 NE↑']; this.conditionNow(-1); if (this.integ('insula') < 0.3 && this.integ('caudalanteriorcingulate') < 0.3) say = ['뭔가 느껴지는데… 괴롭지는 않아.']; }
    else if (mod === 'reward') { this.appraise('reward', 1); const d = this.cause.rpe || 0; this.cause = { type: 'reward', t, rpe: d }; this.drive('insula', 0.8); this.drive('lateralorbitofrontal', 0.8); if (asleep) sys.arouse(0.4); txt = '달콤한 맛이 났어'; say = d > 0.3 ? ['달콤해! 좋아.', '맛있어! 기분 좋아.'] : ['달콤해.', '또 달콤한 맛이야.']; this.percepts.push({ mod: 'gus', text: txt, t }); steps = ['미각→섬엽·안와전두, 복측피개→측좌핵 도파민 (예측 오차 ' + (d >= 0 ? '+' : '') + d.toFixed(2) + ')']; this.conditionNow(0.6); }
    else if (mod === 'threat') { this.driveRelay('pericalcarine', 1.8); this.appraise('threat', 0.8, ''); if (asleep) sys.arouse(2.2); txt = '뭔가 확 다가왔어'; say = this.fn().amyg > 0.3 ? ['으악! 뭔가 확 다가왔어. 깜짝이야.', '뭐야! 무서워.'] : ['뭔가 다가왔네.']; this.percepts.push({ mod: 'vis', text: txt, t }); steps = ['시상(베개핵)→편도체 빠른 경로 + 시각피질']; }
    if (say && sys.arousal() > 0.5 && t - this.lastReportT > 1.5) { this.lastReportT = t; this.pendingReport = { text: this.pick(say), t: t + 0.4, steps }; }
    return { text: txt };
  };
  // Pavlovian conditioning of recently active concepts (amygdala-dependent; episodic record hippocampus-dependent)
  M.conditionNow = function (outcome) {
    if (!outcome) return; const t = this.core.t, f = this.fn();
    for (const rc of this.recentConcepts) {
      if (t - rc.t > 6) continue; const c = L.get(rc.cid); if (!c || c.pos !== 'N') continue;
      if (outcome < 0 && f.amyg < 0.3) { /* no conditioned fear without the amygdala */ } else { const old = this.cs.get(rc.cid) || 0; this.cs.set(rc.cid, clamp(old + 0.45 * (outcome - old), -1, 1)); }
      if (outcome < 0) this.remember({ who: SELF, text: Sp.noun(rc.cid) + ' 다음에 아팠다', emo: -1, kind: 'pairing', cid: rc.cid });
    }
  };

  // ---- periodic update (called every slow tick of the core) ---------------------------------------
  M.update = function () {
    const t = this.core.t, sys = this.sys;
    if (this.queue.length) {
      let due = null;
      for (let i = 0; i < this.queue.length; i++) if (this.queue[i].t <= t) (due = due || []).push(this.queue[i]);
      if (due) { this.queue = this.queue.filter(q => q.t > t); due.sort((a, b) => a.t - b.t); for (const q of due) q.fn(); }
    }
    const dt = t - this.lastUpd; if (dt < 0.1) return; this.lastUpd = t;
    this.pain *= Math.exp(-dt / 7); this.anger *= Math.exp(-dt / 40); this.bond *= Math.exp(-dt / 2400);
    if (!sys.asleep && !this.busy) this.bored = clamp(this.bored + dt / 70, 0, 1);
    for (let i = 0; i < 68; i++) { const s = sys.stimE[i]; this.disrupt[i] = clamp(Math.max(-s / 0.003, (s - 0.002) / 0.002), 0, 1); }
    this.readAffect();
    // sleep-stage events
    while (sys.events.length) {
      const ev = sys.events.shift();
      if (ev.type === 'sleep') { this.emit({ kind: 'state', state: 'sleep' }); this.dreams = []; this.dreamHeard = []; this.queue = this.queue.filter(q => q.keep); this.inbox = []; this.busy = false; this.note('잠들었습니다. 수면 단계는 약 ' + sys.clockRate + '배 압축된 시계로 진행됩니다.'); }
      else if (ev.type === 'stage') { this.emit({ kind: 'state', state: 'stage', stage: ev.stage }); this.lastStage = ev.stage; }
      else if (ev.type === 'spindle') { if (this.rng() < 0.75) this.replayOne(); }
      else if (ev.type === 'wake') this.onWake(ev);
    }
    if (sys.asleep) {
      if (sys.stage === 'N3' && t - (this._lastReplay || 0) > 2.2) { this._lastReplay = t; this.replayOne(); }
      if (sys.stage === 'REM' && t - (this._lastDream || 0) > 4.5) { this._lastDream = t; this.dreamOne(); }
      return;
    }
    if (t - (this._lastDecay || 0) > 5) { const d = t - (this._lastDecay || t); this._lastDecay = t; this.mem.t = t; this.mem.decay(d * sys.clockRate); }
    // report of an evoked experience
    if (this.pendingReport && t >= this.pendingReport.t) { const pr = this.pendingReport; if (!this.busy && sys.arousal() > 0.45) { this.pendingReport = null; this.sayNow(pr.text, pr.steps); } else if (t - pr.t > 4) this.pendingReport = null; }
    if (this.busy || sys.arousal() < 0.5) return;
    // spontaneous thought (default-mode activity)
    if (t - (this._lastThought || 0) > 6 + 5 * this.rng() && sys.idle > 3) { this._lastThought = t; this.thinkOne(); }
    // spontaneous speech
    const f = this.fn(), drive = clamp(sys.nm.DA, 0.2, 1.6) * f.acc * f.sma;
    if (sys.idle > 28 / drive && t - this.lastSpontT > 34 / drive && this.spontCount < 2 && t > this.quietUntil && t - this.birth > 12) {
      let s = null;
      const un = Array.from(L.concepts.values()).filter(c => c.learned && !this.mem.query({ s: c.cid }, { max: 1 }).length && !this.mem.query({ o: c.cid }, { max: 1 }).length);
      if ((sys.sleepiness || 0) > 0.82) s = this.pick(['졸려… 자도 돼?', '눈이 감겨. 좀 자고 싶어.']);
      else if (un.length && this.rng() < 0.7) { const w = un[un.length - 1].cid; this.expect = { type: 'define', word: w, until: t + 60 }; s = '아까 "' + w + '"라고 했잖아. 그게 뭐야?'; }
      else if (!this.userName() && !this.askedName) { this.askedName = true; this.expect = { type: 'name', until: t + 60 }; s = '그런데 너는 이름이 뭐야?'; }
      else if (this.bored > 0.6 && this.rng() < 0.5) s = this.pick(['심심해. 뭐 하나 가르쳐줘.', '조용하네. 아무 말이나 해줘.']);
      else if (this.thought) s = this.pick(['있잖아, ', '생각해봤는데, ']) + this.thought + '. 맞지?';
      if (s) { this.spontCount++; this.sayNow(s, ['기본모드망→앞대상피질·보조운동영역: 자발적 발화 개시']); }
    }
  };
  M.thinkOne = function () {
    const recent = this.recentConcepts.slice(-5).map(c => c.cid); let seed = null;
    if (recent.length && this.rng() < 0.6) seed = recent[Math.floor(this.rng() * recent.length)];
    let f = null;
    // thoughts prefer what something does, looks like or where it lives over bare category membership ("뼈는 몸이야")
    const vivid = arr => { const v = arr.filter(x => x.r !== '이다'); return v.length ? v : arr; }, any = arr => arr[Math.floor(this.rng() * arr.length)];
    if (seed) { const res = this.recall({ s: seed }, 4); if (res.length) f = any(vivid(res)); else { const r2 = this.recall({ o: seed }, 4); if (r2.length) f = any(vivid(r2)); } }
    if (!f || (f.r === '이다' && this.rng() < 0.8)) { const all = Array.from(this.mem.facts.values()).filter(x => x.r !== '이다' && x.s[0] !== '@'); const pool = all.filter(x => x.src !== 'innate'); const src = pool.length && this.rng() < 0.5 ? pool : all; if (src.length) { const c = any(src); const res = this.recall({ s: c.s, r: c.r }, 1); if (res.length) f = res[0]; } }
    if (!f) return;
    this.thought = Sp.fact(f.s, f.r, f.o);
    this.drive('posteriorcingulate', 0.7); this.drive('precuneus', 0.6); this.drive('medialorbitofrontal', 0.5); this.drive('inferiorparietal', 0.4); this.drivePattern(f.s, 0.5); this.drivePattern(f.o, 0.4);
    this.touch(f.o); this.emit({ kind: 'thought', text: this.thought });
  };
  // sleep: hippocampal replay consolidates recent memories into the cortical hub (Rasch & Born 2013)
  M.replayOne = function () {
    if (this.fn().hippo < 0.3) return;
    const cand = Array.from(this.mem.facts.values()).filter(f => f.src !== 'innate' && f.h >= 0.3 && f.c < 0.98); if (!cand.length) return;
    let tot = 0; const w = cand.map(f => { const v = (1 + 1.5 * Math.abs(f.emo || 0)) * (1.2 - f.c); tot += v; return v; });
    let x = this.rng() * tot, f = cand[0]; for (let i = 0; i < cand.length; i++) { x -= w[i]; if (x <= 0) { f = cand[i]; break; } }
    const before = f.c; this.mem.replay(f, 0.24);
    this.drive('hippocampus', 1.6); this.drive('entorhinal', 0.8); this.drive('temporalpole', 0.8); this.drivePattern(f.s, 0.5);
    this.emit({ kind: 'replay', text: Sp.fact(f.s, f.r, f.o), c: f.c, before, stage: this.sys.stage });
  };
  // REM: associative recombination of stored memories (activation–synthesis, Hobson & McCarley 1977)
  M.dreamOne = function () {
    const all = Array.from(this.mem.facts.values()); if (all.length < 2) return;
    const user = all.filter(f => f.src !== 'innate'), world = all.filter(f => f.s !== SELF && f.s !== USER);
    const pickF = () => { const src = user.length && this.rng() < 0.6 ? user : world; return src[Math.floor(this.rng() * src.length)] || all[0]; };
    let frag = null, s = null, b = null;
    for (let tries = 0; tries < 8 && !frag; tries++) {
      const a = pickF(); b = pickF(); if (!a || !b) continue;
      s = this.dreamHeard.length && this.rng() < 0.5 ? this.dreamHeard.shift() : (this.rng() < 0.25 ? SELF : a.s);
      if (s === b.s || s === b.o || this.mem.facts.has(this.mem.key(s, b.r, b.o))) continue;        // dreams recombine; they rarely replay an episode as it was
      const t = Sp.fact(s, b.r, b.o, { pastTense: true }); if (this.dreams.includes(t)) continue; frag = t;
    }
    if (!frag) return;
    this.drivePattern(s, 1.0); this.drivePattern(b.o, 0.9); this.drive('lateraloccipital', 1.0); this.drive('fusiform', 0.6); this.drive('hippocampus', 0.8);
    const neg = ((L.get(b.o) || {}).val || 0) < -0.3 || ((L.get(s) || {}).val || 0) < -0.3; if (neg) { this.drive('amygdala', 1.2); }
    this.dreams.push(frag); if (this.dreams.length > 3) this.dreams.shift();
    this.lastDream = { text: this.dreams.slice(-2).join('. 그리고 '), t: this.core.t, neg };
    this.emit({ kind: 'dream', text: frag });
  };
  M.onWake = function (ev) {
    this.emit({ kind: 'state', state: 'wake', from: ev.from });
    const groggy = ev.from === 'N3'; let s;
    if (ev.reason === 'stimulus') s = groggy ? this.pick(['뭐야… 너무 졸려…', '깊이 자고 있었는데…']) : this.pick(['…어? 깼어.', '음… 무슨 일이야?']);
    else s = this.pick(['음… 잘 잤다.', '개운해. 잘 잤어.']);
    const st = this.mem.stats();
    if (this.lastDream && (ev.from === 'REM' || this.rng() < 0.35) && this.fn().hippo > 0.3) s += ' 꿈을 꿨어. ' + this.lastDream.text + '.';
    const steps = ['시상하부 각성 전환' + (groggy ? ', 수면 관성' : ''), '공고화된 기억 ' + st.consolidated + '개, 해마 의존 ' + st.hippocampal + '개'];
    // the waking remark must not lose a race with spontaneous speech: hold that off and retry a few times
    const tryWake = n => { if (!this.sayNow(s, steps) && n > 0) this.at(1.2, () => tryWake(n - 1)); };
    this.busy = false; this.lastSpontT = this.core.t; this.at(0.8, () => tryWake(4));
  };

  // ---- innate knowledge: taught through the same comprehension pipeline -----------------------------
  M.teachInnate = function (lines) {
    let ok = 0; const bad = [];
    for (const line of lines) {
      const fr = NS.Parse.parse(line); this._newWords = [];
      const props = this.propsOf(fr).filter(p => p.s && p.o);
      if (!props.length || this._newWords.length) { bad.push(line + (this._newWords.length ? ' [미등록: ' + this._newWords.join(',') + ']' : '')); continue; }
      for (const p of props) { ok++; if (p.r === '이다' && (L.concepts.get(p.s) || {}).parent === p.o) continue; this.mem.store(p.s, p.r, p.o, { innate: true }); }   // category membership already lives in the lexicon
    }
    return { ok, bad };
  };
  // ---- persistence of what was learned from the user -------------------------------------------------
  M.exportState = function () {
    const facts = []; for (const f of this.mem.facts.values()) if (f.src !== 'innate') facts.push([f.s, f.r, f.o, +f.h.toFixed(2), +f.c.toFixed(2), f.n, +(f.emo || 0).toFixed(2)]);
    // words taught in conversation: nouns keep their category, verbs and adjectives their part of speech and conjugation class
    const words = []; for (const c of L.concepts.values()) if (c.learned && !c.derived) words.push(c.stem != null ? [c.cid, c.f, null, c.pos, c.cls || '', c.attr || null] : [c.cid, c.f, c.parent || null]);
    return { v: 1, facts, words, episodes: this.episodes.slice(-25), cs: Array.from(this.cs.entries()), bond: this.bond, S: this.sys.S, askedName: !!this.askedName, rpe: this.rpe, age: this.core.t - this.birth };
  };
  // merge: only add the words and facts (used when a file is brought into a brain that has already learned things)
  M.importState = function (st, merge) {
    if (!st || st.v !== 1) return false;
    for (const [w, f, parent, pos, cls, attr] of st.words || []) { if (L.concepts.has(w)) continue; if (pos === 'V' || pos === 'A') L.learnPred(w, pos, cls || '', f || {}, attr ? { attr } : null); else { const c = L.learn(w, 'N', f || {}); if (parent) c.parent = parent; } }
    for (const [s, r, o, h, c] of st.facts || []) { const f = this.mem.store(s, r, o, { hip: h, ctx: 0 }); f.c = c; if (c > 0) this.mem._write(this.mem.WC, this.mem.index(s, r, o, 'C'), s, r, o, c); }
    if (merge) return true;
    this.episodes = (st.episodes || []).map(e => Object.assign({}, e, { t: -1e4 })); this.cs = new Map(st.cs || []); this.bond = st.bond || 0; this.askedName = !!st.askedName; if (st.rpe) this.rpe = st.rpe;
    if (typeof st.S === 'number') this.sys.S = clamp(st.S, 0.15, 0.6);
    return true;
  };
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
