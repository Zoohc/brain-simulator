// ============================================================================
// regions.js — Korean names and one-line roles for the 89 simulated nodes
// (Desikan-Killiany cortex ×68, FreeSurfer aseg ×14, brainstem / hypothalamus / cerebellum ×7).
// The role lines summarise textbook functional anatomy; they are labels for the
// reader, not parameters of the model.
// ============================================================================
(function (NS) {
  'use strict';
  const CTX = {
    superiorfrontal: ['상전두회', '보조운동영역 포함. 말과 행동을 시작하게 한다', 'F'],
    rostralmiddlefrontal: ['배외측 전전두피질', '작업기억, 추론, 주의 통제', 'F'],
    caudalmiddlefrontal: ['중전두회 뒷부분', '전두안구영역. 주의를 옮기고 행동을 계획한다', 'F'],
    parsopercularis: ['브로카 영역 (덮개부)', '말소리 순서와 문법을 짠다', 'F'],
    parstriangularis: ['브로카 영역 (삼각부)', '문장을 구성하고 낱말을 고른다', 'F'],
    parsorbitalis: ['하전두회 안와부', '여러 뜻 가운데 맞는 뜻을 고른다', 'F'],
    lateralorbitofrontal: ['외측 안와전두피질', '보상과 처벌의 가치를 매긴다', 'F'],
    medialorbitofrontal: ['복내측 전전두피질', '가치 판단과 기분, 자기와 관련된 생각', 'F'],
    precentral: ['일차운동피질', '몸을 움직인다. 말할 때는 입과 혀', 'F'],
    paracentral: ['중심곁소엽', '다리와 발의 운동과 감각', 'F'],
    frontalpole: ['전두극', '먼 계획과 여러 목표의 조율', 'F'],
    postcentral: ['일차체감각피질', '촉각과 몸의 감각', 'P'],
    superiorparietal: ['상두정소엽', '공간 주의, 손 뻗기', 'P'],
    inferiorparietal: ['하두정소엽 (각회)', '뜻의 통합, 수, 몸의 위치감', 'P'],
    supramarginal: ['연상회', '말소리 단기기억, 소리와 뜻의 연결', 'P'],
    precuneus: ['쐐기앞소엽', '자기 인식과 심상. 기본상태망의 중심', 'P'],
    superiortemporal: ['상측두회 (베르니케 영역)', '말소리를 알아듣는다', 'T'],
    middletemporal: ['중측두회', '낱말의 뜻을 찾는다', 'T'],
    inferiortemporal: ['하측두회', '사물의 형태를 알아본다', 'T'],
    bankssts: ['상측두구 둑', '목소리, 표정, 움직임을 하나로 묶는다', 'T'],
    fusiform: ['방추상회', '얼굴과 글자를 알아본다', 'T'],
    transversetemporal: ['일차청각피질', '소리가 피질에 처음 닿는 곳', 'T'],
    entorhinal: ['내후각피질', '해마로 들어가는 관문', 'T'],
    temporalpole: ['측두극', '개념이 모이는 허브. 사람과 이름', 'T'],
    parahippocampal: ['해마곁이랑', '장소와 장면의 기억', 'T'],
    lateraloccipital: ['외측 후두피질', '사물의 모양과 움직임', 'O'],
    lingual: ['설회', '시각 (위쪽 시야), 색', 'O'],
    cuneus: ['쐐기소엽', '시각 (아래쪽 시야)', 'O'],
    pericalcarine: ['일차시각피질 (V1)', '빛이 피질에 처음 닿는 곳', 'O'],
    rostralanteriorcingulate: ['전대상피질 앞부분', '감정 조절과 기분', 'C'],
    caudalanteriorcingulate: ['전대상피질 뒷부분', '갈등 감지, 통증의 괴로움', 'C'],
    posteriorcingulate: ['후대상피질', '혼자 하는 생각과 회상. 기본상태망', 'C'],
    isthmuscingulate: ['대상회 협부', '기억과 길찾기를 잇는다', 'C'],
    insula: ['섬엽', '몸 안의 느낌, 통증, 역겨움, 맛', 'C'],
  };
  const SUB = {
    thalamus: ['시상', '감각을 피질로 중계한다. 의식과 수면 리듬의 중심', 'S'],
    hippocampus: ['해마', '새 기억을 만든다. 잠잘 때 그 기억을 다시 튼다', 'S'],
    amygdala: ['편도체', '위협을 알아채고 공포를 학습한다', 'S'],
    caudate: ['꼬리핵', '목표를 향한 행동과 학습', 'S'],
    putamen: ['조가비핵', '움직임과 습관', 'S'],
    pallidum: ['창백핵', '기저핵의 출력. 움직임을 누르거나 풀어 준다', 'S'],
    accumbens: ['측좌핵', '보상과 의욕', 'S'],
  };
  const EXTRA = {
    VTA: ['배쪽피개영역', '도파민. 기대보다 좋으면 터지고 나쁘면 멎는다', 'B'],
    raphe: ['솔기핵', '세로토닌. 기분과 참을성', 'B'],
    LC: ['청반', '노르아드레날린. 각성과 놀람', 'B'],
    NBM: ['마이네르트 기저핵', '아세틸콜린. 주의와 기억 부호화', 'B'],
    hypothalamus: ['시상하부', '잠과 깸을 바꾸는 스위치, 생체 시계', 'B'],
    cerebellumL: ['왼쪽 소뇌', '균형과 타이밍, 말의 리듬', 'B'],
    cerebellumR: ['오른쪽 소뇌', '균형과 타이밍, 말의 리듬', 'B'],
  };
  const GROUPS = [['F', '전두엽'], ['P', '두정엽'], ['T', '측두엽'], ['O', '후두엽'], ['C', '대상회와 섬엽'], ['S', '피질 아래'], ['B', '뇌간, 시상하부, 소뇌']];
  // node index -> { key, name, role, group, side }
  const info = [];
  for (let r = 0; r < 89; r++) {
    let key, m, side = '';
    if (r < 68) { key = NS.DK[r % 34]; m = CTX[key]; side = r < 34 ? '왼쪽' : '오른쪽'; }
    else if (r < 82) { key = NS.SUBN[(r - 68) % 7]; m = SUB[key]; side = r < 75 ? '왼쪽' : '오른쪽'; }
    else { key = NS.EXTRA[r - 82]; m = EXTRA[key]; }
    m = m || [key, '', 'B'];
    info.push({ r, key, name: m[0], role: m[1], group: m[2], side });
  }
  NS.regionInfo = info; NS.regionGroups = GROUPS;
  NS.regionLabel = r => { const x = info[r]; return x ? (x.side ? x.side + ' ' : '') + x.name : '?'; };
  // approximate MNI positions (mm) of the nodes that have no surface in the atlas data (drawn as simple shapes)
  NS.extraShapes = [
    { r: 82, c: [[-4, -16, -14], [4, -16, -14]], s: [4, 4, 4] },            // VTA
    { r: 83, c: [[0, -29, -19]], s: [3.5, 3.5, 7] },                        // dorsal / median raphe
    { r: 84, c: [[-5, -37, -27], [5, -37, -27]], s: [3, 3, 5] },            // locus coeruleus
    { r: 85, c: [[-20, -3, -11], [20, -3, -11]], s: [6, 5, 4] },            // nucleus basalis of Meynert
    { r: 86, c: [[0, -4, -11]], s: [6, 7, 5] },                             // hypothalamus
    { r: 87, c: [[-24, -64, -36]], s: [24, 22, 15] },                       // cerebellar hemispheres (schematic ellipsoids)
    { r: 88, c: [[24, -64, -36]], s: [24, 22, 15] },
  ];
})(typeof globalThis !== 'undefined' ? (globalThis.NS = globalThis.NS || {}) : (window.NS = window.NS || {}));
