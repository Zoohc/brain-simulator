// ============================================================================
// lexicon.js — the brain's innate mental lexicon.
// Each concept carries hand-assigned experiential attributes in the spirit of
// Binder et al. (2016) "brain-based componential semantic representation";
// attributes map onto cortical/subcortical regions (Neurosynth meta-analytic
// maps via Hansen et al. 2022, plus anatomical anchors: Pulvermüller 2005,
// Huth et al. 2016).  No embeddings, no corpus statistics.
// ============================================================================
(function (NS) {
  'use strict';
  const K = NS.K;
  // ---- experiential attributes -> brain regions --------------------------------
  // reg: DK region (both hemispheres unless prefixed L_/R_), sub: subcortical node, ns: Neurosynth term blended in
  const FMAP = {
    vis: { reg: { pericalcarine: 1, cuneus: .8, lingual: .8, lateraloccipital: .9, fusiform: .5 }, ns: 'visual_perception' },
    col: { reg: { lingual: 1, fusiform: .9, lateraloccipital: .4 } },
    aud: { reg: { transversetemporal: 1, superiortemporal: .8 }, ns: 'listening' },
    som: { reg: { postcentral: 1, supramarginal: .5, insula: .5 } },
    gus: { reg: { insula: 1, lateralorbitofrontal: .7, medialorbitofrontal: .4 }, sub: { amygdala: .2, accumbens: .3 }, ns: 'eating' },
    mot: { reg: { precentral: 1, paracentral: .6, caudalmiddlefrontal: .6, superiorfrontal: .4, superiorparietal: .4 }, sub: { putamen: .5, cerebellum: .5 }, ns: 'movement' },
    mou: { reg: { L_precentral: .8, L_parsopercularis: .8, superiortemporal: .4 }, ns: 'speech_production' },
    spa: { reg: { parahippocampal: .9, superiorparietal: .8, precuneus: .7, isthmuscingulate: .6 }, sub: { hippocampus: .5 }, ns: 'navigation' },
    num: { reg: { inferiorparietal: .9, superiorparietal: .9, L_supramarginal: .4, rostralmiddlefrontal: .4 } },
    soc: { reg: { R_bankssts: .9, L_bankssts: .6, temporalpole: .7, medialorbitofrontal: .6, superiorfrontal: .5, inferiorparietal: .4, posteriorcingulate: .4 }, ns: 'social_cognition' },
    slf: { reg: { medialorbitofrontal: .9, rostralanteriorcingulate: .8, posteriorcingulate: .9, precuneus: .8 } },
    pos: { reg: { medialorbitofrontal: .8, rostralanteriorcingulate: .5 }, sub: { accumbens: 1, VTA: .8 }, ns: 'reward_anticipation' },
    neg: { reg: { insula: .7, caudalanteriorcingulate: .7, lateralorbitofrontal: .5 }, sub: { amygdala: 1 }, ns: 'fear' },
    cog: { reg: { rostralmiddlefrontal: .9, frontalpole: .6, inferiorparietal: .6, caudalmiddlefrontal: .4, parstriangularis: .4 }, ns: 'reasoning' },
    mem: { reg: { parahippocampal: .7, entorhinal: .8, posteriorcingulate: .5, precuneus: .5 }, sub: { hippocampus: 1 }, ns: 'episodic_memory' },
    fac: { reg: { fusiform: 1, inferiortemporal: .5, bankssts: .5 }, sub: { amygdala: .3 }, ns: 'face_recognition' },
    obj: { reg: { inferiortemporal: .9, lateraloccipital: .8, fusiform: .6, L_supramarginal: .5, L_caudalmiddlefrontal: .3 }, ns: 'object_recognition' },
    ani: { reg: { fusiform: .8, inferiortemporal: .7, bankssts: .6, lateraloccipital: .5 }, sub: { amygdala: .2 } },
    nat: { reg: { parahippocampal: .9, lingual: .7, lateraloccipital: .5, isthmuscingulate: .5 } },
    lng: { reg: { L_superiortemporal: .8, L_middletemporal: .9, L_parsopercularis: .7, L_parstriangularis: .7, L_bankssts: .7 }, ns: 'language' },
    pain: { reg: { caudalanteriorcingulate: 1, insula: 1, postcentral: .5, supramarginal: .4 }, sub: { thalamus: .6, amygdala: .4 }, ns: 'pain' },
  };
  const FEATS = Object.keys(FMAP).concat(['aro']);
  const FNAME = { vis: '시각', col: '색', aud: '청각', som: '촉각·신체', gus: '맛·냄새', mot: '운동', mou: '입·말하기', spa: '공간', num: '수량', soc: '사회', slf: '자기', pos: '긍정 정서', neg: '부정 정서', cog: '추상·사고', mem: '기억', fac: '얼굴', obj: '사물', ani: '동물', nat: '자연·장면', lng: '언어', pain: '통증', aro: '각성' };

  // ---- noun categories: parent concept + default attributes ---------------------
  const CATS = {
    animal: ['동물', 'ani.9 vis.6 mot.3'], fruit: ['과일', 'gus.9 vis.5 col.5 obj.3 pos.3'], food: ['음식', 'gus.9 obj.3 pos.3'], drink: ['음료', 'gus.8 pos.2'], veg: ['채소', 'gus.7 vis.4 col.4'],
    body: ['몸', 'som.7 vis.4 slf.3'], person: ['사람', 'soc.9 fac.6'], family: ['가족', 'soc.9 fac.6 pos.4 mem.3'], job: ['직업', 'soc.7 cog.4'],
    nature: ['자연', 'nat.9 vis.6'], weather: ['날씨', 'nat.7 vis.5 som.3'], season: ['계절', 'nat.6 cog.3 mem.3'], place: ['장소', 'spa.9 vis.4 nat.3'], country: ['나라', 'spa.8 soc.4 cog.3'], city: ['도시', 'spa.9 soc.3'],
    object: ['물건', 'obj.9 vis.5'], tool: ['도구', 'obj.9 mot.5 vis.4'], vehicle: ['탈것', 'obj.8 mot.4 spa.4 aud.2'], machine: ['기계', 'obj.8 cog.4 vis.3'], clothes: ['옷', 'obj.7 som.4 vis.4'], furniture: ['가구', 'obj.8 spa.3 vis.4'],
    abstract: ['', 'cog.8'], feelpos: ['감정', 'pos.9 slf.4 aro.5'], feelneg: ['감정', 'neg.9 slf.4 aro.6'], time: ['시간', 'cog.5 mem.4'], number: ['숫자', 'num.9'], color: ['색', 'col.9 vis.7'],
    sound: ['소리', 'aud.9'], lang: ['', 'lng.8 cog.4'], mind: ['', 'cog.7 slf.5 mem.3'], brainpart: ['뇌', 'cog.5 slf.5 som.2'], art: ['', 'pos.4 cog.4'], play: ['놀이', 'pos.6 mot.4'], attr: ['', 'cog.5'], sci: ['', 'cog.8 num.3'],
  };
  // ---- nouns: "cat: word[=override feats] word …"  -----------------------------
  const NOUNS = `
animal: 개 강아지=pos.5 고양이=pos.4 새=aud.3 물고기 생선=gus.6 소 돼지 닭 토끼=pos.3 호랑이=neg.4,aro.5 사자=neg.4,aro.5 곰=neg.2 코끼리 원숭이 뱀=neg.6,aro.5 쥐=neg.2 펭귄=pos.3 고래 상어=neg.5,aro.5 나비=pos.3,col.4 벌=neg.3,aud.3 개미 공룡=aro.4 거미=neg.5 오리 양 늑대=neg.4 여우 개구리 거북이 벌레=neg.3 동물=ani.9
fruit: 사과 바나나 포도 딸기 수박 오렌지 귤 복숭아 레몬 과일
food: 밥 빵 고기 김치 라면 국수 떡볶이 치킨 피자 햄버거 계란 사탕=pos.5 초콜릿=pos.6 케이크=pos.6 아이스크림=pos.6,som.3 과자=pos.4 음식 소금 설탕=pos.3 꿀=pos.4 떡 국 반찬 간식=pos.4
drink: 물=nat.3,som.3 우유 커피=aro.4 주스 술=neg.2 맥주 음료
veg: 채소 당근 토마토 감자 양파 오이 배추 마늘 버섯
body: 머리 얼굴=fac.9 눈=vis.8,fac.5 코=gus.5 입=mou.8,gus.4 귀=aud.8 손=mot.8 발=mot.6 팔=mot.6 다리=mot.7 배=gus.3 심장=aro.4 몸 피=neg.3 뼈 이빨 혀=gus.7,mou.6 목 어깨 손가락=mot.8 머리카락 피부=som.9 등 무릎 날개=mot.5,ani.4 꼬리=ani.5 털=som.6,ani.3 부리=ani.4 발톱=ani.3 뿔=ani.4
brainpart: 뇌 뉴런 시냅스 신경 해마=mem.8 편도체=neg.5 피질 시상 뇌파 도파민=pos.5 세로토닌=pos.3 전두엽 측두엽 후두엽=vis.5 두정엽 소뇌=mot.5
person: 사람 인간 친구=pos.6 아기=pos.5 아이 어른 남자 여자 사용자 주인 손님 이웃 누군가
family: 엄마 아빠 어머니 아버지 부모 가족 형 누나 오빠 언니 동생 할머니 할아버지 딸 아들 남편 아내
job: 선생님 학생 의사 과학자 왕 경찰 요리사 가수 화가 작가 간호사 군인 농부 개발자 직업
nature: 하늘=col.4 땅 바다=col.3,aud.2 강 산 숲 나무 꽃=col.6,pos.4,gus.3 풀 해=som.4,pos.3 태양=som.4 달 별=pos.3 구름 불=som.7,neg.3,aro.5 얼음=som.8 돌=som.4 흙 모래 우주=cog.5,spa.6 지구=spa.5 세상=spa.4,cog.3 공기 번개=aud.5,neg.3,aro.6 무지개=col.8,pos.5 자연 식물 호수 섬 동굴 화산=neg.3,aro.5 파도=aud.4 그림자 빛=vis.9 어둠=vis.6,neg.3
weather: 날씨 비=aud.4,som.4 바람=som.5,aud.3 눈보라 안개 천둥=aud.8,neg.3,aro.5 태풍=neg.4,aro.5
season: 봄=pos.3 여름=som.4 가을 겨울=som.5 계절
time: 낮 밤=vis.3 아침 저녁 오늘 내일 어제 시간 지금 아까 나중 미래=cog.6 과거=mem.7 옛날=mem.6 날 주말=pos.3 생일=pos.6,soc.4 순간 하루
place: 집=pos.4,mem.4 방 학교=soc.4,cog.4 병원=neg.3,som.3 회사 가게 식당=gus.5 공원=nat.5,pos.3 화장실 부엌=gus.5 길 남극=som.5,nat.6 사막=som.4,nat.6 동물원=ani.5 장소 여기 거기 저기 교실 도서관=cog.5,lng.4 시장 극장 바닷가=nat.6,pos.3 마을 고향=mem.7,pos.4 천국=pos.6 지옥=neg.7
country: 나라 한국=slf.2 미국 일본 중국 영국 프랑스 독일
city: 도시 서울 부산 뉴욕 도쿄 파리
object: 책=lng.6,cog.4 종이 문 창문 공=mot.5,pos.3 장난감=pos.5,mot.3 돈=num.5,pos.4 컵 그릇 시계=num.4,cog.3 안경=vis.5 사진=mem.6,fac.4 선물=pos.7,soc.4 약=gus.3,neg.2 물건 상자 가방 열쇠 거울=fac.4,slf.3 우산 인형=pos.4,fac.3 병 접시 비누 수건 촛불 풍선=pos.4,col.4 편지=lng.6,soc.4 지도=spa.8 깃발 반지 보석=pos.4,col.5 쓰레기=neg.4
tool: 연필=lng.4 칼=neg.4,aro.4 숟가락=gus.3 젓가락=gus.3 망치=aud.3 가위 붓 도구 총=neg.7,aro.7,aud.5 바늘=pain.4 못 삽
vehicle: 자동차 기차 비행기 자전거 버스 지하철 트럭 오토바이 로켓=aro.4 탈것 택시
machine: 컴퓨터=cog.6 휴대폰 폰 핸드폰 전화=aud.5,soc.4 텔레비전 카메라=vis.6 로봇=cog.5 기계 인터넷=cog.5,soc.3 화면=vis.7 키보드=mot.5 스피커=aud.7 냉장고=gus.3,som.3
clothes: 옷 신발 모자 바지 치마 양말 장갑 외투
furniture: 의자 책상 침대=pos.3 소파 식탁 가구
color: 색 색깔 빨강 파랑 노랑 초록 하양 검정 보라 분홍 주황 갈색 회색 금색 은색
sound: 소리 음악=pos.5 노래=pos.5,mou.5,lng.3 목소리=soc.5,lng.4 소음=neg.4 박수=pos.4,mot.4 종소리 침묵=aud.3 멜로디=pos.4 리듬=mot.4 피아노=mot.4,obj.4 기타=mot.4,obj.4 북=mot.4
lang: 말=mou.6 단어 언어 질문 대답 이야기=mem.4 뜻 의미 이름=slf.3,soc.4 글 글자=vis.4 문장 한국어 영어 거짓말=neg.4 진실=pos.2 비밀=soc.4 농담=pos.5 소식 인사=soc.6 약속=soc.6 칭찬=pos.7,soc.5 욕=neg.7,soc.4
mind: 생각 마음=pos.2 기억=mem.9 감정 느낌=som.4 기분 꿈=vis.5,mem.5 의식=slf.7 영혼 상상=vis.5 지식=cog.8 지능 호기심=pos.4,aro.4 주의 의지 정신 자아=slf.9 성격=soc.4 습관=mot.4,mem.4
feelpos: 사랑=soc.7 행복 기쁨 즐거움 웃음=mou.3,soc.4 희망 평화=aro.1 자유 용기 재미 감사=soc.5 안심=aro.1 만족 자랑 우정=soc.8 믿음=soc.5 설렘
feelneg: 슬픔=aro.3 화 분노=aro.9 공포=aro.9 두려움=aro.8 걱정 불안=aro.7 고통=pain.9 통증=pain.9,som.5 아픔=pain.8 외로움=soc.5,aro.3 미움=soc.5 전쟁=aro.8,soc.4 죽음=aro.6 병=som.5 스트레스=aro.7 실망 후회=mem.5 질투=soc.6 부끄러움=soc.6,slf.5 지루함=aro.1 피로=aro.1,som.4 상처=pain.6,som.5 눈물=som.3,fac.3 악몽=vis.4,aro.7 위험=aro.8 문제=cog.5 사고=aro.7,pain.3
abstract: 이유 생명=pos.3 삶=mem.4 일=mot.3 공부=lng.4 종류 것 수도=spa.7,soc.3 힘=mot.5 건강=pos.4,som.4 규칙 방법 사실 예 차이 시작 끝 변화 결과 원인 목적 계획=cog.9 선택 기회 능력 경험=mem.7 역사=mem.6 문화=soc.6 사회=soc.9 세계=spa.5 법 정의 운=pos.2 가치
attr: 맛=gus.9 냄새=gus.8 모양=vis.7 크기=vis.5,num.4 나이=num.6,slf.3 온도=som.8 무게=som.6,num.4 길이=vis.4,num.5 높이=spa.5,num.4 속도=mot.5,num.4 거리=spa.8,num.4 취미=pos.5,mot.3 성별=soc.4,slf.3 키=num.4,slf.2 값=num.8 수=num.9 숫자=num.9 개수=num.9
sci: 과학 수학=num.9 인공지능=slf.3 언어모델=lng.5 시뮬레이션=slf.4 실험 논문=lng.5 연구 데이터=num.5 기술 프로그램 코드=lng.4 전기=aro.3,som.3 에너지 원자 세포=som.3 유전자 진화=ani.3 물리 화학 생물=ani.4 의학=som.4 심리학=slf.4,soc.4 철학=slf.5 종교=soc.5 예술=pos.5,vis.4
art: 그림=vis.8,col.5 영화=vis.7,aud.5,pos.4 사진기 춤=mot.8,aud.4,pos.4 시=lng.7 소설=lng.7,mem.3 만화=vis.7,pos.4
play: 게임=pos.6,mot.4,cog.4 놀이 운동=mot.9,som.4 축구=mot.9 야구=mot.8 수영=mot.8,som.5 여행=spa.8,pos.6,mem.4 산책=mot.6,nat.5,pos.4 낚시 요리=gus.8,mot.5 쇼핑=pos.4,obj.4 파티=soc.8,pos.7,aud.4 휴식=pos.4,aro.1 잠=aro.0,pos.3 낮잠=aro.0,pos.3
`;
  // surface variants -> canonical noun concept
  const NOUN_ALIAS = `빨간색=빨강 빨강색=빨강 붉은색=빨강 파란색=파랑 파랑색=파랑 푸른색=파랑 노란색=노랑 노랑색=노랑 초록색=초록 녹색=초록 하얀색=하양 흰색=하양 하양색=하양 검은색=검정 검정색=검정 까만색=검정 보라색=보라 분홍색=분홍 핑크=분홍 핑크색=분홍 주황색=주황 오렌지색=주황
스마트폰=휴대폰 TV=텔레비전 티비=텔레비전 AI=인공지능 에이아이=인공지능 차량=자동차 아버님=아버지 어머님=어머니 맘=마음 두뇌=뇌 사람들=사람 애=아이 애기=아기 멍멍이=강아지 야옹이=고양이 햇님=해 햇빛=빛 얘기=이야기 컬러=색 넋=영혼 PC=컴퓨터 노트북=컴퓨터 숫자들=숫자 먹을것=음식 마실것=음료 LLM=언어모델 엘엘엠=언어모델 챗봇=언어모델 챗GPT=언어모델 지피티=언어모델 GPT=언어모델 chatgpt=언어모델 llm=언어모델 gpt=언어모델 ai=인공지능`;

  // ---- predicates: "lemma[/cls] POS feats [@attr=value-noun]" -------------------
  // V verb, A adjective.  @attr: attribute type this predicate is a value of (색, 맛, 온도 …)
  const PREDS = `
이다 A cog.2
아니다 A cog.3
있다 A cog.2 spa.2
없다 A cog.2 neg.1
하다 V mot.4
되다 V cog.3
가다 V mot.7 spa.5
오다 V mot.6 spa.4
먹다 V gus.8 mou.6 mot.3 pos.2
마시다 V gus.7 mou.6
보다 V vis.9
듣다/d V aud.9
말하다 V mou.9 lng.7 soc.3
알다 V cog.7 mem.5
모르다/reu V cog.5 neg.1
좋아하다 V pos.8 slf.3
싫어하다 V neg.7 slf.3
사랑하다 V pos.9 soc.7 aro.5
미워하다 V neg.8 soc.6 aro.5
생각하다 V cog.9 slf.3
기억하다 V mem.9 cog.4
잊다 V mem.7 neg.2
잊어버리다 V mem.7 neg.2
배우다 V cog.7 mem.6 pos.2
가르치다 V cog.6 soc.5 lng.4
알려주다 V lng.5 soc.5 cog.4
자다 V aro.0 pos.2
일어나다 V mot.6 aro.4
깨다 V aro.5
깨어나다 V aro.5
잠들다 V aro.0
살다 V spa.5 pos.2 slf.2
죽다 V neg.8 aro.6
죽이다 V neg.9 aro.9 mot.4
태어나다 V pos.4 slf.3 mem.3
만들다 V mot.7 obj.5 cog.4
주다 V soc.6 mot.4 pos.3
받다 V soc.5 pos.3
사다 V obj.4 num.3 pos.2
팔다 V obj.4 num.3 soc.3
쓰다 V mot.6 lng.6
읽다 V lng.9 vis.6
그리다 V vis.7 mot.6 col.4
부르다/reu V mou.7 aud.5 soc.3
노래하다 V mou.8 aud.7 pos.5
춤추다 V mot.9 aud.4 pos.5
놀다 V pos.7 mot.5 soc.4
일하다 V mot.5 cog.5
공부하다 V cog.8 lng.5 mem.5
쉬다 V aro.1 pos.4
걷다/d V mot.9 spa.4
달리다 V mot.9 aro.5
뛰다 V mot.9 aro.5
날다 V mot.7 spa.7
수영하다 V mot.8 som.5
헤엄치다 V mot.8 som.5
앉다 V mot.5 som.3
서다 V mot.5
눕다/b V mot.4 aro.1
웃다 V pos.8 mou.5 soc.5 fac.4
울다 V neg.7 mou.3 fac.4 aro.5
화내다 V neg.8 aro.8 soc.4
무서워하다 V neg.9 aro.8
느끼다 V som.7 slf.5
만지다 V som.9 mot.6
때리다 V neg.8 mot.7 pain.6 aro.7
아프게하다 V neg.8 pain.7
열다 V mot.6 obj.3
닫다 V mot.6 obj.3
켜다 V mot.4 vis.4
끄다 V mot.4 neg.2
시작하다 V cog.4 mot.3
끝나다 V cog.3
끝내다 V cog.4
기다리다 V cog.4 mem.3
만나다 V soc.8 fac.5 pos.3
돕다/bo V soc.8 pos.5 mot.3
도와주다 V soc.8 pos.5
원하다 V pos.5 slf.4 aro.4
필요하다 A cog.4 slf.3
믿다 V soc.6 cog.5 pos.3
묻다/d V lng.6 soc.4 cog.3
물어보다 V lng.6 soc.4 cog.3
대답하다 V lng.7 mou.5 soc.4
짖다 V aud.8 ani.5 mou.3
자라다 V nat.4 cog.2
피다 V nat.6 col.4 pos.3
내리다 V mot.4 spa.4
뜨다 V vis.4 spa.4
타다 V mot.6 spa.4
입다 V som.5 mot.4
신다 V som.4 mot.4
씻다 V som.7 mot.5
움직이다 V mot.9
멈추다 V mot.5 cog.3
상상하다 V vis.7 cog.7
꿈꾸다 V vis.6 mem.5 aro.1
감다 V vis.3 mot.3
따라하다 V mou.7 lng.5 mot.4
세다 V num.9 lng.3
기뻐하다 V pos.9 aro.5
슬퍼하다 V neg.7 aro.3
지내다 V slf.3 mem.2
보이다 V vis.9
들리다 V aud.9
떠오르다/reu V mem.7 cog.4
찾다 V vis.5 cog.5 mot.3
잃다 V neg.5 mem.3
이기다 V pos.7 aro.6 soc.4
지다 V neg.5 soc.4
싸우다 V neg.7 aro.8 mot.6 soc.5
안아주다 V pos.8 som.7 soc.7
칭찬하다 V pos.7 soc.6 lng.4
혼내다 V neg.6 soc.6 aro.5
놀라다 V aro.9 neg.2
걱정하다 V neg.6 cog.4 aro.5
이해하다 V cog.9 lng.4 soc.3
설명하다 V lng.8 cog.6 soc.3
보여주다 V vis.6 soc.5
가지다 V obj.4 slf.3
버리다 V mot.4 neg.3
바꾸다 V cog.4 mot.3
고치다 V mot.5 cog.5 obj.4
부수다 V neg.5 mot.7 aud.4 aro.5
숨다 V spa.5 neg.3
도망가다 V mot.8 neg.6 aro.8
지키다 V soc.5 pos.3 aro.4
약속하다 V soc.7 lng.5
거짓말하다 V neg.5 lng.6 soc.5
사과하다 V soc.7 lng.4 neg.2
용서하다 V soc.7 pos.5
존재하다 V slf.6 cog.5
변하다 V cog.4
느껴지다 V som.7 slf.4
흐르다/reu V nat.5 mot.4
빛나다 V vis.8 pos.3 col.3
웃기다 V pos.7 soc.4
좋다 A pos.8 @평가
나쁘다 A neg.7 @평가
싫다 A neg.7 slf.3
크다 A vis.5 num.4 @크기
작다 A vis.5 num.4 @크기
많다 A num.8
적다 A num.7
길다 A vis.5 num.4 @길이
짧다 A vis.5 num.4 @길이
높다 A spa.6 num.3 @높이
낮다 A spa.6 num.3 @높이
빠르다/reu A mot.7 aro.5 @속도
느리다 A mot.5 aro.1 @속도
뜨겁다/b A som.9 pain.3 aro.4 @온도
차갑다/b A som.9 @온도
덥다/b A som.8 neg.2 @온도
춥다/b A som.8 neg.3 @온도
따뜻하다 A som.8 pos.5 @온도
시원하다 A som.7 pos.4 @온도
달다 A gus.9 pos.5 @맛
짜다 A gus.9 @맛
맵다/b A gus.9 pain.4 aro.5 @맛
시다 A gus.9 @맛
쓰다2 A gus.9 neg.3 @맛
맛있다 A gus.9 pos.8 @맛
맛없다 A gus.8 neg.6 @맛
달콤하다 A gus.9 pos.6 @맛
예쁘다 A vis.7 pos.7 fac.3 @평가
귀엽다/b A vis.6 pos.8 soc.3 @평가
멋있다 A vis.6 pos.7 soc.3 @평가
멋지다 A vis.6 pos.7 soc.3 @평가
못생기다 A vis.6 neg.6 fac.4 @평가
아름답다/b A vis.8 pos.8 @평가
무섭다/b A neg.9 aro.8 @평가
즐겁다/b A pos.8 aro.5 @기분
재미있다 A pos.8 aro.5 @평가
재밌다 A pos.8 aro.5 @평가
재미없다 A neg.5 aro.1 @평가
행복하다 A pos.9 slf.4 @기분
슬프다 A neg.8 slf.4 aro.3 @기분
기쁘다 A pos.9 slf.4 aro.5 @기분
화나다 V neg.8 aro.9 @기분
외롭다/b A neg.6 soc.6 aro.2 @기분
피곤하다 A neg.3 som.5 aro.0 @기분
졸리다 A aro.0 som.3 @기분
아프다 A pain.9 neg.7 som.6 @기분
건강하다 A pos.5 som.5 @평가
똑똑하다 A cog.8 pos.6 @평가
멍청하다 A cog.4 neg.7 soc.4 @평가
착하다 A soc.7 pos.7 @평가
친절하다 A soc.8 pos.7 @평가
강하다 A mot.6 pos.3 aro.5 @힘
약하다 A mot.3 neg.3 @힘
무겁다/b A som.7 mot.4 @무게
가볍다/b A som.6 mot.3 @무게
딱딱하다 A som.9 @촉감
부드럽다/b A som.9 pos.4 @촉감
밝다 A vis.9 pos.3 @밝기
어둡다/b A vis.8 neg.3 @밝기
시끄럽다/b A aud.9 neg.4 aro.6 @소리
조용하다 A aud.6 pos.2 aro.1 @소리
깨끗하다 A vis.5 pos.4 som.3 @평가
더럽다/b A vis.5 neg.6 gus.3 @평가
새롭다/b A cog.4 pos.3 aro.4 @평가
젊다 A soc.3 pos.2 @나이
늙다 A soc.3 mem.3 @나이
쉽다/b A cog.4 pos.3 @평가
어렵다/b A cog.7 neg.3 @평가
같다 A cog.5
다르다/reu A cog.5
비슷하다 A cog.5
이상하다 A cog.5 neg.3 aro.4 @평가
신기하다 A cog.5 pos.5 aro.6 @평가
중요하다 A cog.6 aro.4 @평가
맞다 A cog.5 pos.2
틀리다 A cog.5 neg.3
빨갛다/h A col.9 vis.7 aro.3 @색=빨강
파랗다/h A col.9 vis.7 @색=파랑
노랗다/h A col.9 vis.7 @색=노랑
하얗다/h A col.9 vis.7 @색=하양
까맣다/h A col.9 vis.7 @색=검정
푸르다 A col.9 vis.7 nat.3 @색=파랑
붉다 A col.9 vis.7 @색=빨강
희다 A col.9 vis.7 @색=하양
검다 A col.9 vis.7 @색=검정
그렇다/h A cog.2
이렇다/h A cog.2
어떻다/h A cog.3
괜찮다 A pos.4 aro.1 @기분
고맙다/b A pos.7 soc.7
감사하다 A pos.7 soc.7
미안하다 A neg.4 soc.7
죄송하다 A neg.4 soc.7
반갑다/b A pos.7 soc.7 aro.4
배부르다/reu A gus.5 som.5 pos.3 @기분
배고프다 A gus.6 som.5 neg.3 aro.4 @기분
목마르다/reu A gus.6 som.5 neg.3 @기분
궁금하다 A cog.6 pos.3 aro.5 @기분
심심하다 A neg.3 aro.1 @기분
편하다 A pos.5 som.4 aro.1 @기분
불편하다 A neg.5 som.4 @기분
가깝다/b A spa.7 @거리
멀다 A spa.7 @거리
넓다 A spa.6 vis.4 @크기
좁다 A spa.6 vis.4 @크기
둥글다 A vis.7 obj.3 @모양
살아있다 A pos.4 slf.4 ani.3
불안하다 A neg.7 aro.7 slf.3 @기분
우울하다 A neg.8 aro.1 slf.4 @기분
신나다 V pos.9 aro.8 @기분
지루하다 A neg.4 aro.0 @기분
놀랍다/b A aro.8 cog.4 @평가
안전하다 A pos.5 aro.1 @평가
위험하다 A neg.7 aro.8 @평가
소중하다 A pos.8 soc.5 mem.3 @평가
대단하다 A pos.7 aro.5 @평가
훌륭하다 A pos.8 @평가
바보같다 A neg.6 soc.4 @평가
힘들다 A neg.6 som.4 aro.4 @기분
부끄럽다/b A neg.4 soc.6 slf.5 @기분
않다 V cog.1
못하다 V cog.1 neg.1
싶다 A pos.3 slf.3
기억나다 V mem.9
생각나다 V mem.7 cog.4
그만하다 V cog.3 mot.2
말다 V cog.2
조용히하다 V aud.3
꺼지다 V neg.7 soc.5 aro.6
닥치다 V neg.7 soc.5 aro.6
사라지다 V neg.3 vis.3
버리다2 V cog.1
그러다 V cog.1
꾸다 V vis.4 mem.4
맡다 V gus.6
지우다 V neg.4 mem.4
없애다 V neg.6
연구하다 V cog.8
`;
  // nouns used as evaluative labels directed at someone
  const PRAISE = ['천재', '최고', '짱', '멋쟁이', '귀요미', '친구', '착한', '똑똑이'];
  const INSULT = ['바보', '멍청이', '멍청', '쓰레기', '못난이', '찐따', '병신', '등신', '돌대가리', '고물', '깡통'];

  // ---- function words ---------------------------------------------------------------
  // pronouns / deictics -> special referents (resolved by the parser)
  const PRON = { 나: 'USER', 내: 'USER', 저: 'USER', 제: 'USER', 난: 'USER+TOP', 전: 'USER+TOP', 날: 'USER+OBJ', 내가: 'USER+SUB', 제가: 'USER+SUB', 나의: 'USER+GEN', 저의: 'USER+GEN',
    너: 'SELF', 네: 'SELF', 니: 'SELF', 넌: 'SELF+TOP', 널: 'SELF+OBJ', 네가: 'SELF+SUB', 니가: 'SELF+SUB', 너의: 'SELF+GEN', 당신: 'SELF', 자네: 'SELF', 그대: 'SELF',
    우리: 'WE', 저희: 'WE', 이것: 'THIS', 이거: 'THIS', 이건: 'THIS+TOP', 이게: 'THIS+SUB', 그것: 'THAT', 그거: 'THAT', 그건: 'THAT+TOP', 그게: 'THAT+SUB', 저것: 'THAT', 저거: 'THAT', 저건: 'THAT+TOP', 저게: 'THAT+SUB', 이걸: 'THIS+OBJ', 그걸: 'THAT+OBJ', 저걸: 'THAT+OBJ', 걔: 'THAT', 얘: 'THIS' };
  // question words -> slot type
  const QWORD = { 뭐: 'what', 뭘: 'what+OBJ', 뭔: 'what+ADN', 뭐가: 'what+SUB', 뭔가: 'something', 무엇: 'what', 무얼: 'what+OBJ', 뭣: 'what', 머: 'what', 누구: 'who', 누가: 'who+SUB', 누굴: 'who+OBJ', 어디: 'where', 어딘: 'where+TOP', 언제: 'when', 왜: 'why', 어떻게: 'how', 어째서: 'why',
    무슨: 'which', 어떤: 'which', 어느: 'which', 몇: 'howmany', 얼마: 'howmuch', 얼마나: 'howmuch' };
  const ADV = { 안: 'NEG', 못: 'NEG', 잘: 'well', 많이: 'much', 조금: 'little', 좀: 'little', 너무: 'very', 정말: 'really', 진짜: 'really', 아주: 'very', 매우: 'very', 엄청: 'very', 완전: 'very', 다: 'all', 모두: 'all', 또: 'again', 다시: 'again', 더: 'more', 덜: 'less',
    같이: 'together', 함께: 'together', 빨리: 'fast', 천천히: 'slow', 방금: 'justnow', 곧: 'soon', 항상: 'always', 늘: 'always', 가끔: 'sometimes', 자주: 'often', 절대: 'never', 아직: 'yet', 벌써: 'already', 이미: 'already', 그냥: 'just', 혹시: 'maybe', 아마: 'maybe',
    제일: 'most', 가장: 'most', 별로: 'notmuch', 전혀: 'never', 그래서: 'so', 그런데: 'but', 근데: 'but', 그리고: 'and', 하지만: 'but', 그러면: 'then', 그럼: 'then', 왜냐하면: 'because', 계속: 'continue', 이제: 'now', 한번: 'once', 꼭: 'surely', 참: 'really', 되게: 'very', 약간: 'little', 요즘: 'lately', 원래: 'originally', 사실: 'actually', 역시: 'asexpected', 드디어: 'finally', 갑자기: 'suddenly', 대해: 'ABOUT', 대해서: 'ABOUT', 관해: 'ABOUT', 관해서: 'ABOUT', 대한: 'ABOUT', 조용히: 'quiet', 가만히: 'quiet', 그만: 'stop', 열심히: 'hard', 오래: 'long', 먼저: 'first', 아까: 'earlier', 나중에: 'later', 지금: 'now', 오늘: 'today', 어제: 'yesterday', 내일: 'tomorrow', 여기: 'here', 거기: 'there', 저기: 'there', 이리: 'here', 혼자: 'alone', 서로: 'eachother', 왠지: 'somehow', 일단: 'first', 매일: 'everyday', 언젠가: 'someday', 어쩌면: 'maybe', 물론: 'ofcourse', 특히: 'especially', 거의: 'almost', 만약: 'if' };
  const INTJ = { 안녕: 'greet', 안녕하세요: 'greet', 안뇽: 'greet', 하이: 'greet', 헬로: 'greet', 헬로우: 'greet', 여보세요: 'greet', 반가워: 'greet', 반갑습니다: 'greet', 반가워요: 'greet', 굿모닝: 'greet', 응: 'yes', 어: 'yes', 네: 'yes', 예: 'yes', 넵: 'yes', 웅: 'yes', 그래: 'yes', 맞아: 'yes', 맞아요: 'yes', 오케이: 'yes', 알았어: 'yes', 알겠어: 'yes', 좋아: 'yes',
    아니: 'no', 아니야: 'no', 아니요: 'no', 아뇨: 'no', 싫어: 'no', 노: 'no', 음: 'hmm', 흠: 'hmm', 글쎄: 'hmm', 와: 'wow', 우와: 'wow', 오: 'wow', 헐: 'wow', 대박: 'wow', 아야: 'ouch', 앗: 'oops', 에이: 'aw', 휴: 'sigh',
    고마워: 'thanks', 고맙다: 'thanks', 고마워요: 'thanks', 감사: 'thanks', 감사해: 'thanks', 감사합니다: 'thanks', 땡큐: 'thanks', 미안: 'sorry', 미안해: 'sorry', 미안해요: 'sorry', 죄송: 'sorry', 죄송해요: 'sorry', 죄송합니다: 'sorry',
    잘자: 'goodnight', 굿나잇: 'goodnight', 잘가: 'bye', 바이: 'bye', 빠이: 'bye', 안녕히: 'bye', 화이팅: 'cheer', 파이팅: 'cheer', 축하해: 'congrats', 사랑해: 'love', 사랑해요: 'love', 여기: null };
  delete INTJ['여기'];
  // particles (조사) -> role
  const JOSA = { 은: 'TOP', 는: 'TOP', 이: 'SUB', 가: 'SUB', 을: 'OBJ', 를: 'OBJ', 의: 'GEN', 에: 'LOC', 에서: 'LOC', 에게: 'DAT', 한테: 'DAT', 께: 'DAT', 로: 'DIR', 으로: 'DIR', 와: 'AND', 과: 'AND', 랑: 'AND', 이랑: 'AND', 하고: 'AND',
    도: 'ALSO', 만: 'ONLY', 보다: 'THAN', 처럼: 'LIKE', 같이: 'LIKE', 부터: 'FROM', 까지: 'UNTIL', 마다: 'EVERY', 밖에: 'ONLY', 이나: 'OR', 나: 'OR', 야: 'VOC', 아: 'VOC', 들: 'PL', 님: 'HON', 씨: 'HON', 에서는: 'LOC', 에서도: 'LOC', 에는: 'LOC', 에도: 'LOC', 에게는: 'DAT', 한테는: 'DAT', 이란: 'TOP', 란: 'TOP', 이라는: 'QUOTE', 라는: 'QUOTE', 께서: 'SUB', 이라고: 'QUOTE', 라고: 'QUOTE', 고: 'QUOTE', 요: 'POL', 이요: 'POL' };
  // copula endings (after a noun)
  const COPULA = { 이야: {}, 야: {}, 이에요: {}, 예요: {}, 에요: {}, 입니다: {}, 이다: {}, 다: {}, 이니: { m: 'q' }, 니: { m: 'q' }, 이냐: { m: 'q' }, 냐: { m: 'q' }, 이지: { tag: 1 }, 지: { tag: 1 }, 이네: {}, 네: {}, 인데: { c: 'but' }, 이었어: { t: 'p' }, 였어: { t: 'p' }, 이었다: { t: 'p' }, 였다: { t: 'p' },
    일까: { m: 'q' }, 인가: { m: 'q' }, 인지: { m: 'q' }, 이고: { c: 'and' }, 고: { c: 'and' }, 이구나: {}, 구나: {}, 이잖아: {}, 잖아: {}, 이거든: {}, 거든: {}, 이죠: { tag: 1 }, 죠: { tag: 1 }, 입니까: { m: 'q' }, 이래: {}, 래: {}, 임: {}, 인: { a: 1 }, 이라서: { c: 'cause' }, 라서: { c: 'cause' }, 이니까: { c: 'cause' }, 니까: { c: 'cause' }, 일거야: { t: 'f' }, 이면: { c: 'if' }, 면: { c: 'if' }, 인가요: { m: 'q' }, 이군: {}, 군: {} };
  const DET = { 이: 'this', 그: 'that', 저: 'that', 모든: 'all', 다른: 'other', 새: 'new', 여러: 'many', 각: 'each', 온: 'all', 그런: 'such', 이런: 'such', 저런: 'such', 어떤: 'which', 무슨: 'which', 어느: 'which', 한: 'one', 두: 'two', 세: 'three' };
  // question word fused with a copula ending
  const QFUSED = { 뭔데: ['뭐', '인데'], 뭘까: ['뭐', '일까'], 뭡니까: ['뭐', '입니까'], 뭔지: ['뭐', '인지'], 뭔가요: ['뭐', '인가요'], 뭐예요: ['뭐', '예요'], 뭐에요: ['뭐', '예요'], 뭐였어: ['뭐', '였어'], 뭐였지: ['뭐', '였어'], 누군지: ['누구', '인지'], 누굴까: ['누구', '일까'], 누군데: ['누구', '인데'], 누구예요: ['누구', '예요'], 어딘지: ['어디', '인지'], 어딘데: ['어디', '인데'], 어디예요: ['어디', '예요'], 어딜까: ['어디', '일까'], 왜지: ['왜', '지'], 왜죠: ['왜', '죠'], 왤까: ['왜', '일까'], 몇이야: ['몇', '이야'], 얼마야: ['얼마', '야'], 얼마예요: ['얼마', '예요'], 언제야: ['언제', '야'], 언젠데: ['언제', '인데'] };
  const NATIVE_NUM = { 하나: 1, 한: 1, 둘: 2, 두: 2, 셋: 3, 세: 3, 넷: 4, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10, 스물: 20, 스무: 20, 서른: 30, 마흔: 40, 쉰: 50, 백: 100, 천: 1000 };
  const SINO = { 영: 0, 공: 0, 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
  const COUNTERS = ['살', '개', '명', '마리', '번', '시', '분', '초', '년', '월', '일', '원', '권', '잔', '대', '층', '쪽', '센티', '킬로', '미터', '도', '배', '등', '위', '점'];

  // ---- build runtime structures ---------------------------------------------------
  const concepts = new Map();                                  // cid -> concept
  const surface = new Map();                                   // surface -> [{cid, pos, f(form feats)}]
  const kids = new Map();                                      // category noun -> [member nouns]: the lexicon's own is-a knowledge
  const parseFeats = s => { const f = {}; if (!s) return f; for (const tok of s.split(/[ ,]+/)) { if (!tok) continue; const m = tok.match(/^([a-z]+)(\.\d+|\d(?:\.\d+)?)$/); if (m) f[m[1]] = parseFloat(m[2].startsWith('.') ? '0' + m[2] : m[2]); } return f; };
  const sameF = (a, b) => { a = a || {}; b = b || {}; let n = 0; for (const k in a) { if (a[k] !== b[k]) return false; n++; } let m = 0; for (const k in b) m++; return n === m; };
  function addSurface(s, rec) { let arr = surface.get(s); if (!arr) { surface.set(s, [rec]); return; } if (!arr.some(r => r.cid === rec.cid && r.pos === rec.pos && sameF(r.f, rec.f))) arr.push(rec); }
  function addConcept(cid, pos, f, extra) {
    let c = concepts.get(cid);
    if (!c) { c = Object.assign({ cid, pos, f: f || {}, known: true }, extra || {}); concepts.set(cid, c); }
    else { Object.assign(c.f, f || {}); Object.assign(c, extra || {}); }
    c.val = (c.f.pos || 0) - (c.f.neg || 0) - 0.5 * (c.f.pain || 0);
    c.aro = c.f.aro != null ? c.f.aro : Math.min(1, 0.25 + 0.5 * Math.abs(c.val));
    return c;
  }
  // the wider vocabulary (vocab.js) is merged in after the core entries; a word the core already has is left alone
  const VOC = NS.VOCAB || null;
  if (VOC) for (const k in VOC.CATS) if (!CATS[k]) CATS[k] = VOC.CATS[k];
  const catParent = {};
  function addNounLines(text, extra) {
    for (const line of text.trim().split('\n')) {
      const i = line.indexOf(':'); if (i < 0) continue;
      const cat = line.slice(0, i).trim(), [parent, defF] = CATS[cat], base = parseFeats(defF);
      for (const w of line.slice(i + 1).trim().split(/\s+/)) {
        const [word, ov] = w.split('='); if (!word) continue;
        if (extra && (concepts.has(word) || surface.has(word))) continue;
        const f = Object.assign({}, base, parseFeats(ov));
        addConcept(word, 'N', f, { cat, parent: parent && parent !== word ? parent : (concepts.get(word) || {}).parent });
        addSurface(word, { cid: word, pos: 'N' });
      }
      catParent[cat] = parent;
    }
  }
  addNounLines(NOUNS, false);
  for (const pair of NOUN_ALIAS.trim().split(/\s+/)) { const [a, b] = pair.split('='); if (concepts.has(b)) addSurface(a, { cid: b, pos: 'N' }); }
  if (VOC) addNounLines(VOC.NOUNS, true);
  for (const c of concepts.values()) if (c.pos === 'N' && c.parent && concepts.has(c.parent)) { let a = kids.get(c.parent); if (!a) kids.set(c.parent, a = []); a.push(c.cid); }

  // predicates: every surface form is generated by the conjugation rules in korean.js
  const preds = [];
  function addPred(lem, cls, pos, f, extra) {
    const stem = lem.replace(/2$/, '').slice(0, -1); cls = cls || '';
    const c = addConcept(lem, pos, f, Object.assign({ stem, cls }, extra || {}));
    preds.push(lem);
    if (lem === '이다') return c;                               // copula handled separately
    // a verb that only occurs after a subject ("냄새가 나다") must not swallow pronoun forms such as 나야 / 나라
    const skip = c.bound ? (s => concepts.has(s) || (PRON[stem] && s.startsWith(stem) && COPULA[s.slice(stem.length)] != null)) : null;
    const put = (s, ff) => { if (!(skip && skip(s))) addSurface(s, { cid: lem, pos, f: ff }); };
    for (const [s, ff] of K.forms(stem, cls, pos)) put(s, ff);
    if (pos === 'V') {                                           // fused auxiliary constructions: 말해봐, 알려줘, 가지마, 먹고싶어 …
      const I = K.inf(stem, cls);
      const AUXF = [[I + '봐', { aux: 'try' }], [I + '봐요', { aux: 'try' }], [I + '보세요', { aux: 'try', m: 'i' }], [I + '줘', { aux: 'please' }], [I + '줘요', { aux: 'please' }], [I + '주세요', { aux: 'please', m: 'i' }], [I + '줄래', { aux: 'please', m: 'q' }], [I + '줄게', { aux: 'offer', t: 'f' }],
        [I + '버려', { aux: 'compl' }], [I + '버렸어', { aux: 'compl', t: 'p' }], [I + '버릴거야', { aux: 'compl', t: 'f' }], [I + '버릴게', { aux: 'compl', t: 'f' }], [stem + '지마', { aux: 'neg', m: 'i' }], [stem + '지말아', { aux: 'neg', m: 'i' }], [stem + '지마세요', { aux: 'neg', m: 'i' }],
        [stem + '고싶어', { aux: 'want' }], [stem + '고싶다', { aux: 'want' }], [stem + '고있어', { aux: 'prog' }], [stem + '고있니', { aux: 'prog', m: 'q' }], [I + '도돼', { aux: 'may', m: 'q' }]];
      for (const [s, ff] of AUXF) put(s, ff);
    }
    return c;
  }
  for (const line of PREDS.trim().split('\n')) {
    const m = line.trim().match(/^(\S+)\s+([VA])\s*(.*)$/); if (!m) continue;
    let [lem, cls] = m[1].split('/');
    const pos = m[2]; let rest = m[3], attr = null, value = null;
    const am = rest.match(/@(\S+)/); if (am) { [attr, value] = am[1].split('='); rest = rest.replace(/@\S+/, ''); }
    addPred(lem, cls, pos, parseFeats(rest), { attr, value });   // 쓰다2 keeps its own id
  }
  const skippedLight = [];                                       // "X하다" verbs left to the derivation rule below
  if (VOC) for (const line of VOC.PREDS.trim().split('\n')) {
    const bar = line.indexOf('|'); if (bar < 0) continue;
    const hm = line.slice(0, bar).trim().match(/^([VA])\s*(.*)$/); if (!hm) continue;
    const pos = hm[1]; let rest = hm[2], attr = null;
    const am = rest.match(/@(\S+)/); if (am) { attr = am[1]; rest = rest.replace(/@\S+/, ''); }
    const f = parseFeats(rest);
    for (const w of line.slice(bar + 1).trim().split(/\s+/)) {
      const [lc, value] = w.split('='), [lem, cls] = lc.split('/'); if (!lem || concepts.has(lem)) continue;
      if (pos === 'V' && lem.length > 2 && lem.endsWith('하다')) { const b = concepts.get(lem.slice(0, -2)); if (b && b.pos === 'N') { skippedLight.push(lem); continue; } }
      addPred(lem, cls, pos, Object.assign({}, f), Object.assign({ attr, value: value || null }, lem === '나다' ? { bound: 'SUB' } : null));
    }
  }
  if (VOC) for (const line of VOC.ADV.trim().split('\n')) {
    const i = line.indexOf(':'); if (i < 0) continue; const tag = line.slice(0, i).trim();
    for (const w of line.slice(i + 1).trim().split(/\s+/)) if (w && ADV[w] == null && !concepts.has(w)) ADV[w] = tag;
  }
  // noun + 하다 is a productive rule (청소 -> 청소하다): such a verb is created the first time it is needed
  function deriveLight(cid) {
    if (typeof cid !== 'string' || cid.length < 3 || !cid.endsWith('하다')) return undefined;
    const b = concepts.get(cid.slice(0, -2)); if (!b || b.pos !== 'N') return undefined;
    const f = Object.assign({}, b.f); f.mot = Math.max(f.mot || 0, 0.3);
    return addConcept(cid, 'V', f, { stem: cid.slice(0, -1), cls: '', derived: true, base: b.cid, learned: !!b.learned });
  }
  for (const s of ['마', '마라', '마요', '마세요', '말아', '말아요', '말아줘', '말라고']) addSurface(s, { cid: '말다', pos: 'V', f: { m: 'i' } });
  for (const [s, c] of [['어떠니', '어떻다'], ['어떠냐', '어떻다'], ['어떤가', '어떻다'], ['어떠세요', '어떻다'], ['그러니', '그렇다'], ['그러냐', '그렇다']]) addSurface(s, { cid: c, pos: 'A', f: { m: 'q' } });
  for (const [s, f] of [['아니야', {}], ['아냐', {}], ['아니에요', {}], ['아니예요', {}], ['아닙니다', {}], ['아니지', { tag: 1 }], ['아닌', { a: 1 }], ['아닌데', { c: 'but' }], ['아니고', { c: 'and' }], ['아니라', { c: 'and' }], ['아니었어', { t: 'p' }], ['아니니', { m: 'q' }], ['아니잖아', {}], ['아니거든', {}], ['아닐까', { m: 'q' }], ['아니네', {}], ['아니구나', {}], ['아니라고', {}]]) addSurface(s, { cid: '아니다', pos: 'A', f });
  for (const w of PRAISE) addConcept(w, 'N', { pos: .8, soc: .6 }, { label: 'praise' }), addSurface(w, { cid: w, pos: 'N' });
  for (const w of INSULT) addConcept(w, 'N', { neg: .8, soc: .6, aro: .7 }, { label: 'insult' }), addSurface(w, { cid: w, pos: 'N' });
  // a few colour concepts need the adjective to produce "빨개" and the noun to produce "빨간색"
  const COLOR_FORM = { 빨강: ['빨갛', 'h', '빨간색'], 파랑: ['파랗', 'h', '파란색'], 노랑: ['노랗', 'h', '노란색'], 하양: ['하얗', 'h', '하얀색'], 검정: ['까맣', 'h', '검은색'], 초록: [null, '', '초록색'], 보라: [null, '', '보라색'], 분홍: [null, '', '분홍색'], 주황: [null, '', '주황색'], 갈색: [null, '', '갈색'], 회색: [null, '', '회색'], 금색: [null, '', '금색'], 은색: [null, '', '은색'] };
  for (const c in COLOR_FORM) { const k = concepts.get(c); if (k) { k.adjStem = COLOR_FORM[c][0]; k.adjCls = COLOR_FORM[c][1]; k.nounForm = COLOR_FORM[c][2]; k.attr = '색'; } }

  const Lex = {
    FMAP, FEATS, FNAME, CATS, concepts, surface, PRON, QWORD, ADV, INTJ, JOSA, COPULA, DET, QFUSED, NATIVE_NUM, SINO, COUNTERS, PRAISE, INSULT, preds, catParent, kids, skippedLight,
    get(cid) { return concepts.get(cid) || deriveLight(cid); },
    // learn a new word form (a noun unless told otherwise)
    learn(word, pos, f) { const c = addConcept(word, pos || 'N', f || {}, { learned: true, known: false }); addSurface(word, { cid: word, pos: pos || 'N' }); return c; },
    // learn a new verb or adjective from its dictionary form; every conjugated form then follows from the rules
    learnPred(lemma, pos, cls, f, extra) { if (concepts.has(lemma)) return concepts.get(lemma); return addPred(lemma, cls || '', pos === 'A' ? 'A' : 'V', f || {}, Object.assign({ learned: true, known: false }, extra || {})); },
    // drop every word that was taught at run time (used by "forget everything")
    forgetLearned() {
      const gone = new Set(); for (const [cid, c] of Array.from(concepts.entries())) if (c.learned) { gone.add(cid); concepts.delete(cid); }
      if (!gone.size) return;
      for (const [s, arr] of Array.from(surface.entries())) { if (!arr.some(r => gone.has(r.cid))) continue; const keep = arr.filter(r => !gone.has(r.cid)); if (keep.length) surface.set(s, keep); else surface.delete(s); }
      for (let i = preds.length - 1; i >= 0; i--) if (gone.has(preds[i])) preds.splice(i, 1);
    },
    // members of a category according to the lexicon itself (innate nouns only)
    kidsOf(cid) { return kids.get(cid) || []; },
    // run the conjugation rules backwards: which dictionary forms could have produced this surface form?
    guessPred(w) {
      if (!/^[가-힣]{2,9}$/.test(w)) return [];
      const out = [], seen = new Set(), com = K.com, dec = K.dec;
      const tryStem = (stem, cls, rank) => {
        if (!stem || stem.length > 6 || !/^[가-힣]+$/.test(stem)) return;
        for (const pos of ['V', 'A']) {
          const key = stem + '/' + cls + '/' + pos; if (seen.has(key)) continue; seen.add(key);
          let hit = null; try { for (const [s, ff] of K.forms(stem, cls, pos)) if (s === w) { hit = ff; break; } } catch (e) { hit = null; }
          if (!hit) continue;
          // a stem that still carries an ending (뒹굴었-, 뒹굴어-) is a worse reading than a bare one (뒹굴-)
          const ls = stem[stem.length - 1], lt = K.JONG[dec(ls)[2]];
          const lv = K.JUNG[dec(ls)[1]];
          const pen = (lt === 'ㅆ' || ls === '겠' ? 2 : 0) + (stem.length > 1 && /[어아여워와]/.test(ls) ? 1.5 : 0) + (stem.length === 1 ? 0.5 : 0)
            + (!lt && stem.length > 1 && /[ㅕㅝㅘㅙ]/.test(lv) ? 1 : 0)                  // -려, -춰 at the end of a "stem" is usually 리+어, 추+어
            + (lt === 'ㄹ' && hit.t === 'f' ? 0.2 : 0);                               // 거릴거야: 거리+ㄹ거야 before 거릴+거야
          out.push({ lemma: stem + '다', stem, cls, pos, f: hit, rank: rank + pen });
        }
      };
      for (let k = 1; k <= w.length; k++) {
        const pre = w.slice(0, k), head = pre.slice(0, -1), last = pre[k - 1], [c, v, t] = dec(last), V = K.JUNG[v], T = K.JONG[t];
        tryStem(pre, '', pre.endsWith('하') ? 0 : 1);                                  // 먹+어, 하+고
        if (t) { tryStem(head + com(c, v, 0), '', 1); }                               // 간 = 가+ㄴ, 갔 = 가+ㅆ
        if (!t || T === 'ㄴ' || T === 'ㅂ') tryStem(head + com(c, v, K.JONG.indexOf('ㄹ')), '', 2);   // 아는 = 알+는, 압니다 = 알+ㅂ니다
        if (V === 'ㅐ' && K.CHO[c] === 'ㅎ') tryStem(head + '하', '', 0);              // 해 = 하+여
        const un = { ㅘ: 'ㅗ', ㅝ: 'ㅜ', ㅕ: 'ㅣ', ㅙ: 'ㅚ', ㅓ: 'ㅡ', ㅏ: 'ㅡ' }[V];
        if (un) tryStem(head + com(c, K.JUNG.indexOf(un), 0), '', un === 'ㅡ' ? (K.CHO[c] === 'ㅇ' ? 4.5 : 2) : 1); // 봐 = 보+아, 배워 = 배우+어, 마셔 = 마시+어, 써 = 쓰+어
        if (head) {
          const [hc, hv, ht] = dec(head[head.length - 1]), HT = K.JONG[ht], hh = head.slice(0, -1);
          if (HT === 'ㄹ' && K.CHO[c] === 'ㄹ' && (V === 'ㅏ' || V === 'ㅓ')) tryStem(hh + com(hc, hv, 0) + '르', 'reu', 0.5);          // 몰라 = 모르+아
          if (K.CHO[c] === 'ㅇ' && !ht) {
            if (V === 'ㅝ' || V === 'ㅜ') tryStem(hh + com(hc, hv, K.JONG.indexOf('ㅂ')), 'b', 3);      // 귀여워 = 귀엽+어, 더운 = 덥+은
            if (V === 'ㅘ') tryStem(hh + com(hc, hv, K.JONG.indexOf('ㅂ')), 'bo', 3);                   // 도와 = 돕+아
            if (V === 'ㅓ' || V === 'ㅏ' || V === 'ㅡ') tryStem(hh + com(hc, hv, K.JONG.indexOf('ㅅ')), 's', 4);   // 지어 = 짓+어
          }
          if (K.CHO[c] === 'ㅇ' && HT === 'ㄹ' && (V === 'ㅓ' || V === 'ㅏ' || V === 'ㅡ')) tryStem(hh + com(hc, hv, K.JONG.indexOf('ㄷ')), 'd', 4);   // 들어 = 듣+어
        }
        if (!t && (V === 'ㅐ' || V === 'ㅒ' || V === 'ㅔ')) { const base = { ㅐ: 'ㅏ', ㅒ: 'ㅑ', ㅔ: 'ㅓ' }[V]; tryStem(head + com(c, K.JUNG.indexOf(base), K.JONG.indexOf('ㅎ')), 'h', 4); }   // 동그래 = 동그랗+아
      }
      // one analysis per dictionary form; the regular reading first
      const best = new Map(); for (const g of out) { const k = g.lemma + '/' + g.cls; const cur = best.get(k); if (!cur || (g.pos === 'V' && cur.pos !== 'V')) best.set(k, Object.assign({}, g, { both: !!cur || out.some(o => o !== g && o.lemma === g.lemma && o.cls === g.cls) })); }
      return Array.from(best.values()).sort((a, b) => a.rank - b.rank || a.stem.length - b.stem.length);
    },
    // how many words the lexicon holds, by part of speech (derived "X하다" verbs and words taught at run time are counted apart)
    stats() {
      const n = { N: 0, V: 0, A: 0, learned: 0, derived: 0 };
      for (const c of concepts.values()) { if (c.derived || c.cid.indexOf(' ') >= 0) n.derived++; else if (c.learned) n.learned++; else n[c.pos] = (n[c.pos] || 0) + 1; }   // "책상 위" is a phrase, not a word
      n.ADV = Object.keys(ADV).length;
      n.func = Object.keys(PRON).length + Object.keys(QWORD).length + Object.keys(INTJ).length + Object.keys(JOSA).length + Object.keys(DET).length + Object.keys(NATIVE_NUM).length + Object.keys(SINO).length + COUNTERS.length;
      n.total = n.N + n.V + n.A + n.ADV; n.forms = surface.size;
      return n;
    },
    lookup(s) { return surface.get(s) || null; },
    // regional activation pattern for a concept: Float32Array(89) (68 cortex + 14 subcortex + 7 extra)
    pattern(cid) {
      const c = concepts.get(cid); if (!c) return null;
      if (c._pat) return c._pat;
      const p = new Float32Array(89), R = NS.R, data = NS._data;
      const addReg = (name, w) => { if (name.startsWith('L_') || name.startsWith('R_')) { if (R[name] != null) p[R[name]] += w; } else { if (R['L_' + name] != null) { p[R['L_' + name]] += w; p[R['R_' + name]] += w; } else if (R[name] != null) p[R[name]] += w; else if (name === 'cerebellum') { p[R.cerebellumL] += w; p[R.cerebellumR] += w; } } };
      for (const k in c.f) {
        const fm = FMAP[k], w = c.f[k]; if (!fm || w <= 0) continue;
        for (const r in fm.reg) addReg(r, w * fm.reg[r]);
        if (fm.sub) for (const r in fm.sub) addReg(r, w * fm.sub[r]);
        if (fm.ns && data && data.terms) { const j = data.terms.indexOf(fm.ns); if (j >= 0) for (let i = 0; i < 82; i++) { const z = data.ns[i][j]; if (z > 1.5) p[i] += 0.08 * w * Math.min(z, 8); } }
      }
      let mx = 0; for (let i = 0; i < 89; i++) if (p[i] > mx) mx = p[i];
      if (mx > 0) for (let i = 0; i < 89; i++) p[i] /= mx;
      c._pat = p; return p;
    },
  };
  NS.Lex = Lex;
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
