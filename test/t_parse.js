['util', 'korean', 'systems', 'vocab', 'lexicon', 'parse'].forEach(f => require('../src/' + f + '.js'));
const NS = globalThis.NS; NS._data = require('../out/braindata.json');
const show = (s) => {
  const fr = NS.Parse.parse(s);
  const toks = fr.toks.map(t => t.s + '/' + t.pos + (t.cid && t.cid !== t.s ? '(' + t.cid + ')' : '') + (t.role ? ':' + t.role : '') + (t.ref ? ':' + t.ref : '') + (t.q ? ':' + t.q : '')).join(' ');
  const nps = fr.nps.map(n => '[' + (n.poss ? n.poss.head + "'s " : '') + (n.mods.length ? n.mods.join('+') + ' ' : '') + (n.which ? 'which ' : '') + n.head + (n.cnt ? n.cnt : '') + ' ' + n.role + (n.q ? ' q=' + n.q : '') + (n.unk ? ' UNK' : '') + ']').join(' ');
  console.log(s.padEnd(26), '|', toks, '\n' + ' '.repeat(28) + nps, '=> pred:', fr.pred, fr.cop ? '(cop)' : '', fr.neg ? 'NEG' : '', fr.tense || '', fr.mood || '', fr.aux.join(','), fr.isQuestion ? 'Q' : '', fr.intj.join(','), fr.labels.join(','));
};
const sents = process.argv.slice(2).length ? process.argv.slice(2) : ['안녕', '안녕하세요', '사과는 과일이야', '사과는 빨개', '하늘은 파란색이야', '내 이름은 제이미야', '나는 제이미야', '너는 누구야?', '네 이름이 뭐야?', '내 이름이 뭐야?', '기분이 어때?', '사과가 뭐야?', '사과는 무슨 색이야?', '고양이는 생선을 좋아해', '나는 커피를 좋아해', '나는 서울에 살아', '펭귄은 어디 살아?', '누가 생선을 좋아해?', '고양이는 뭘 좋아해?', '사과는 과일이 아니야', '나는 커피를 안 좋아해', '나는 커피를 좋아하지 않아', '한국의 수도는 서울이야', '한국의 수도가 어디야?', '새는 날개가 있어', '불은 뜨거워', '잘 자', '일어나', '눈 감아', '눈 떠봐', '말해봐', '따라해 사과', '뭐해?', '무슨 생각해?', '뭐가 보여?', '왜?', '왜 무서워?', '너 바보야', '넌 정말 똑똑해', '사랑해', '고마워', '나 슬퍼', '블라블라는 음식이야', '블라블라가 뭐야', '나는 30살이야', '내 나이는 삼십살이야', '몇 살이야?', '사과 좋아해?', '나는 고양이가 좋아', '빨간 사과는 맛있어', '사과에 대해 알려줘', '아까 내가 뭐라고 했지?', '기억나?', '졸려?', '너 이름 뭐야', '강아지는 동물이고 귀여워', '사과는 과일이지?', '바나나는?', '이건 뭐야?', '제이미라고 불러줘', '너를 뇌돌이라고 부를게', '나는 밥을 먹었어', '밥 먹었어?', '무서워하지 마', '웃어봐', '조용히 해', '노래해줘', '철수가 영희를 좋아해', '사과는 달고 맛있어', '오늘 날씨가 좋아', '죽여버릴거야', '꺼져', '너 못생겼어', 'ㅋㅋㅋㅋ', '뭐 좋아해?', '고양이는 귀여워?', '내가 뭘 좋아한다고 했지?'];
sents.forEach(show);
