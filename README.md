# 뇌 시뮬레이터

사람 뇌의 실제 연결망, 피질 표면, 수용체 지도 위에서 돌아가는 뇌 시뮬레이터입니다. 3D 뇌의 영역을 눌러 자극하거나 병변을 만들고, 빛·소리·통증을 주고, 재우고 깨울 수 있습니다. 한국어로 말을 걸면 **언어 모델 없이** 문법 규칙과 뉴런 집합 기억만으로 대답합니다.

웹 페이지 하나(`dist/index.html`)와 데이터 파일 하나(`dist/braindata.json`)로 되어 있고, 휴대폰에서도 돌아갑니다. 서버도, 외부 라이브러리도 쓰지 않습니다.

**바로 열어 보기: https://zoohc.github.io/brain-simulator/**

<p>
  <img src="docs/mobile.png" width="270" alt="휴대폰 화면: 왼쪽 배외측 전전두피질에 펄스 자극을 준 직후">
  <img src="docs/desktop.png" width="560" alt="데스크톱 화면: 3D 뇌와 8채널 뇌파, 스펙트럼">
</p>

## 열어 보기

```bash
cd dist
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000
```

`index.html`을 파일로 바로 열면 `braindata.json`을 읽지 못하므로, 위처럼 아무 정적 서버로 `dist/`를 띄워야 합니다. 정적 호스팅(GitHub Pages 등)에는 `dist/` 두 파일만 올리면 됩니다.

## 할 수 있는 것

- **자극**: 뇌를 눌러 영역을 고르고 펄스 자극, 지속 자극, 억제, 병변을 겁니다. 깊은 구조(해마, 편도체, 시상 등)는 「유리」 보기에서 고릅니다.
- **감각과 상태**: 빛, 소리, 촉감, 통증, 보상, 위협을 넣습니다. 재우기와 깨우기, 눈 감기기, 카페인·프로포폴·사이키델릭·벤조디아제핀, 도파민·세로토닌·노르아드레날린·아세틸콜린 수준을 바꿉니다.
- **대화**: 「기린은 뭐가 길어?」, 「펭귄은 날 수 있어?」처럼 묻거나 「두리안은 과일이야」처럼 가르칩니다. 대답 아래 「어떻게 답했나」에 기억 회상 경로가 나옵니다.
- **낱말 배우기**: 모르는 명사는 무엇인지 되묻고, 모르는 동사·형용사는 활용 규칙을 거꾸로 적용해 기본형을 찾아 새 낱말로 올립니다(「깡충거려」 → 「깡충거리다」). 「깡충거리다는 뛰다와 비슷한 말이야」처럼 뜻도 알려 줄 수 있습니다.
- **저장**: 배운 낱말과 사실은 브라우저에 자동으로 저장됩니다. 기억 탭에서 파일로 내보내고 다른 기기에서 가져올 수 있습니다.
- **병변 실험**: 브로카 영역(전보식 말), 베르니케 영역(이해 실패), 해마(새로 들은 것이 수십 초 뒤 사라짐), 편도체(공포 학습 실패)를 직접 확인할 수 있습니다.
- **신호**: 8채널 모의 뇌파, 스펙트럼, 수면 단계, 신경조절물질, 기분, 스파이킹 뉴런 400개의 래스터.

## 어떻게 만들어졌나

뉴런 860억 개를 하나씩 돌리지 않습니다. 피질 68개 영역(Desikan-Killiany), 피질 아래 구조 14개, 뇌간·시상하부·소뇌 7개를 마디로 삼고 마디마다 뉴런 집단의 평균 활동을 계산합니다.

| 층 | 내용 | 파일 |
|---|---|---|
| 동역학 | 피질–시상 고리를 푸는 신경장 이론(Robinson 연구실). 상태별 고리 이득은 실제 뇌파에 맞춰 발표된 값 | `src/engine.js` |
| 배선 | HCP 확산 MRI 구조 연결망, 거리만큼의 전도 지연, 좌우 대응 영역 보강 | `src/engine.js` |
| 조절계 | 도파민·세로토닌·노르아드레날린·아세틸콜린 핵, 수면 두 과정 모형, PET 수용체 지도에 비례한 약물 효과 | `src/systems.js` |
| 기억 | 낱말마다 512개 중 14개 뉴런의 집합, 해마 색인층, 헵 학습 시냅스, CA3식 되돌이 점화, 수면 중 재생 | `src/memory.js` |
| 언어 | 한국어 형태소 분석과 활용, 격틀 해석, 문장 생성. 전부 규칙. 낱말 3,059개(명사 2,014 · 동사 585 · 형용사 460)와 부사 222개 | `src/korean.js` `src/lexicon.js` `src/vocab.js` `src/parse.js` `src/speech.js` |
| 마음 | 듣기–이해–회상–말하기의 시간 흐름, 감정 평가, 보상 예측 오차, 조건화, 혼잣생각과 꿈 | `src/mind.js` `src/mind2.js` `src/mind3.js` |
| 뉴런 보기 | Izhikevich 스파이킹 뉴런 400개. 영역 활동을 받아 그리기만 함 | `src/micro.js` |
| 화면 | WebGL 뇌(fsaverage5 표면), 뇌파·스펙트럼 등 캔버스 그림, 페이지 | `ui/` |

## 낱말과 문법

낱말은 `src/lexicon.js`(처음 870개)와 `src/vocab.js`(추가분)에 품사, 갈래, 활용 부류와 함께 적혀 있습니다. 문장을 읽고 만드는 일은 모두 규칙이 합니다.

- **활용**: 동사·형용사는 기본형만 적혀 있고, 「먹어, 먹었어, 먹는, 먹을까」 같은 꼴 약 6만 개는 `src/korean.js`의 규칙이 만듭니다. 규칙 활용과 ㅂ·ㄷ·ㅅ·ㅎ·르 불규칙, 으 탈락, ㄹ 탈락, 「하다」를 구분합니다. 형용사에는 명령·의도 어미를 붙이지 않습니다.
- **조사**: 앞말의 받침에 맞는 꼴을 고릅니다(책**은** / 사과**는**, 책**이야** / 사과**야**). 읽을 때도 맞지 않는 꼴은 낮게 칩니다.
- **명사 + 하다**: 「청소하다, 운동하다」처럼 명사에 「하다」가 붙은 동사는 목록에 두지 않고 규칙으로 만듭니다.
- **같은 꼴 가려 읽기**: 「물은 음료야」의 「물은」(물 + 은)과 「물은 사람」의 「물은」(묻다), 「길을 걸어」(걷다)와 「옷을 걸어」(걸다)처럼 꼴이 같은 말은 문장 안의 자리와 딸린 성분으로 가립니다.
- **구문**: 이중 주어(「코끼리는 코가 길어」), 능력(「날 수 있어 / 없어」), 위치 표현(「책상 위에」), 수량(「스무 살」), 고쳐 말하기(「아니야, 하늘은 파란색이야」).
- **갈래 지식**: 「참새는 새, 새는 동물」 같은 갈래는 낱말에 딸린 지식이라 연합 기억을 쓰지 않습니다. 연합 기억(해마와 피질 시냅스)은 그 밖의 사실과 새로 배운 것에 씁니다.

검사 결과(`node test/t_vocab.js`): 명사 2,014개를 여섯 가지 문장 틀에 넣은 12,084문장 가운데 15문장, 활용형 63,857개 가운데 467개가 다른 낱말로 읽혔습니다. 대부분 「길이」(길 + 이 / 길이), 「걸어」(걷다 / 걸다)처럼 실제로 꼴이 같은 경우입니다. 낱말을 늘리기 전의 문장 11만 개를 다시 분석했을 때는 354개가 달라졌습니다(형용사에 잘못 붙던 명령·의도 어미를 없애서 달라진 2,255개는 따로). 무리별로 살펴본 바로는 고쳐진 쪽이지만 354개를 하나씩 다 확인하지는 않았습니다.

## 실제 뇌와 맞춰 본 결과

- 눈을 감기면 뒤통수 쪽 알파파(약 10 Hz)가 뚜렷해지고 O1 진폭이 1.5~2배가 됩니다.
- 재우면 N1, N2, N3, 렘이 차례로 돌고 밤이 깊을수록 N3가 줄고 렘이 길어집니다. N2에서 12~13 Hz 방추파가 나옵니다.
- 모의 fMRI 기능 연결성과 실제 사람 평균의 상관은 r = 0.40~0.44입니다(좌우 대응 연결 보강 시. 보강 없이는 0.33). 높은 값은 아닙니다. 기록은 `out/fc_*.txt`.
- 기억은 사실 1,000개까지 전부 맞게 떠올렸고 거짓 기억은 없었습니다. 2,000개에서 98%, 3,000개에서 59%.
- 공포 조건화에서 편도체 병변은 겁만, 해마 병변은 사건 기억만 없앱니다.

## 맞지 않거나 지어낸 부분

- 의식 수준 지표(PCI)의 깸/잠 차이와 발작(3 Hz 극서파)은 재현하지 못해 화면에서 뺐습니다. 시도한 코드는 `src/pci.js`, `test/t_pci.js`, `test/t_seiz*.js`에 있습니다.
- 자극했을 때 뇌가 하는 말(섬광, 손 움찔, 이유 없는 공포 등)은 사람 뇌 전기자극 문헌의 보고를 영역별로 옮겨 적은 것입니다(`src/mind3.js`의 표). 모형이 스스로 만들어 낸 것이 아닙니다.
- 기분은 변연계 마디 활동을 쾌·불쾌와 각성 축에 읽어 낸 값입니다. 이 프로그램이 무언가를 느낀다는 뜻이 아닙니다.
- 아는 낱말은 3천 개쯤이고 짧은 문장 위주입니다. 추가한 낱말 대부분은 갈래(무엇의 한 가지인지)와 감각·정서 특징만 알고, 그 밖의 사실은 345가지만 처음부터 압니다. 나머지는 가르쳐야 합니다.
- 새 동사·형용사의 기본형은 꼴만 보고 짐작하므로 틀릴 수 있습니다. 「키워」가 「키우다」인지 「킵다」인지는 목적어가 있는지로 정합니다.
- 수면 압력의 속도, 감정 평가의 세기 등 일부 값은 문헌을 참고해 정했습니다.
- 소뇌와 뇌간 핵은 표면 데이터가 없어 타원체로 그렸습니다.
- 교육과 탐구용입니다. 진단이나 치료 판단에 쓸 수 없습니다.

## 빌드와 테스트

```bash
python3 scripts/build.py          # src/ + ui/ + out/braindata.json → dist/

node test/chat.js "안녕" "사과는 무슨 색이야?"     # 대화 (명령: @sleep @wake @lesion 이름 @stim 이름 @sense 종류 @adv 초)
node test/t_parse.js              # 구문 분석
node test/t_vocab.js              # 모든 낱말과 활용형이 문장 안에서 제대로 읽히는지
node test/t_learn.js              # 새 낱말 배우기 → 내보내기 → 지우기 → 가져오기
node test/t_fuzz.js 1 500         # 무작위 문장 500개를 넣어 내부 오류가 없는지
node test/t_mem.js                # 기억 용량과 거짓 기억
node test/t_sleep.js              # 압축된 하룻밤
node test/t_fc.js                 # 기능 연결성 (오래 걸림)
```

브라우저 테스트는 `dist/`를 8765 포트로 띄운 뒤 실행합니다.

```bash
(cd dist && python3 -m http.server 8765) &
cd test/browser && npm install
node run.js boot      # 또는 chat, stim, tabs, sleep, memory, wide, final, learn
node persist.js       # 저장, 병변, 지우기
```

`out/braindata.json`을 원자료에서 다시 만들려면 ENIGMA Toolbox와 hansen_receptors 저장소를 받아 둔 뒤 실행합니다(`pip install numpy scipy nibabel pyfqmr`).

```bash
python3 scripts/process_data.py <ENIGMA 폴더> <hansen_receptors 폴더> out/braindata.json
```

## 데이터와 사용 조건

`out/braindata.json`과 `dist/braindata.json`에는 다른 연구진이 공개한 자료를 가공한 값이 들어 있습니다. 출처와 조건은 [NOTICE.md](NOTICE.md)에 있습니다. 수용체·MEG·Neurosynth 자료가 CC BY-NC-SA 4.0이므로 이 두 데이터 파일은 **CC BY-NC-SA 4.0**으로 배포합니다. 비영리로만 쓸 수 있고, 다시 배포할 때도 출처 표시와 같은 라이선스를 지켜야 합니다. 코드와 문서의 라이선스는 아직 정하지 않았습니다.

## 참고 문헌

- Abeysuriya, Rennie, Robinson (2015). Physiologically based arousal state estimation and dynamics. J Neurosci Methods. https://doi.org/10.1016/j.jneumeth.2015.06.002
- Babaie-Janvier, Robinson (2021). Front Hum Neurosci. https://doi.org/10.3389/fnhum.2021.642479
- Hansen 등 (2022). Nat Neurosci. https://doi.org/10.1038/s41593-022-01186-3
- Messé 등 (2014). PLoS Comput Biol. https://doi.org/10.1371/journal.pcbi.1003530
- Momi, Wang, Griffiths (2023). eLife. https://doi.org/10.7554/eLife.83232
- Bensaid 등 (2019). Front Syst Neurosci. https://doi.org/10.3389/fnsys.2019.00059
- Casali 등 (2013). Sci Transl Med. https://doi.org/10.1126/scitranslmed.3006294
- Fox 등 (2020). Nat Hum Behav. https://doi.org/10.1038/s41562-020-0910-1
- Selimbeyoglu, Parvizi (2010). Front Hum Neurosci. https://doi.org/10.3389/fnhum.2010.00046
- Binder 등 (2016). Cogn Neuropsychol. https://doi.org/10.1080/02643294.2016.1147426
- Papadimitriou 등 (2020). Brain computation by assemblies of neurons. PNAS
- Mitropolsky, Collins, Papadimitriou (2021). https://arxiv.org/abs/2108.02189
- Mitropolsky, Papadimitriou (2023). https://arxiv.org/abs/2306.15364
- d'Ascoli 등, Meta FAIR (2026). TRIBE v2. https://arxiv.org/abs/2605.04326
- Lévy 등, Meta FAIR (2025). Brain2Qwerty. https://arxiv.org/abs/2502.17480
- Lu 등 (2024). Nat Comput Sci. https://doi.org/10.1038/s43588-024-00731-3
- Shiu 등 (2024). Nature. https://doi.org/10.1038/s41586-024-07763-9
- Izhikevich (2003). Simple model of spiking neurons. IEEE Trans Neural Netw
