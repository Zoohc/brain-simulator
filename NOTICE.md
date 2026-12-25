# 다른 연구진의 자료와 사용 조건

이 저장소의 `out/braindata.json`과 `dist/braindata.json`은 아래 공개 자료를 가공해 만든 것입니다(`scripts/process_data.py`). 가공 내용: 영역 순서 통일, 정규화, 반올림, 표면 좌표의 정수화와 피질 아래 표면의 단순화. 원자료 파일 자체는 이 저장소에 들어 있지 않습니다.

## 이 저장소 데이터 파일의 라이선스

`out/braindata.json`과 `dist/braindata.json`은 아래 3번 자료(CC BY-NC-SA 4.0)를 가공한 내용을 담고 있으므로, 이 두 파일은 **Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)** 으로 배포합니다. 비영리로만 쓸 수 있고, 아래 출처를 밝혀야 하며, 고쳐서 배포할 때도 같은 라이선스를 적용해야 합니다. https://creativecommons.org/licenses/by-nc-sa/4.0/

그 밖의 파일(코드와 문서)에는 아직 라이선스를 정하지 않았습니다.

## 1. ENIGMA Toolbox (BSD 3-Clause)

- 가져온 것: HCP 구조 연결망 행렬(피질 68 + 피질 아래 14 영역), Desikan-Killiany 구획의 fsaverage5 꼭짓점 라벨, fsaverage5 피질 표면, 피질 아래 구조 표면
- 데이터 파일의 항목: `labels`, `cent`, `SC`, `dist`, `mesh.L`, `mesh.R`, `sub`
- 출처: https://github.com/MICA-MNI/ENIGMA (Larivière 등 2021, Nature Methods)

```
BSD 3-Clause License

Copyright (c) 2020, saratheriver
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this
   list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice,
   this list of conditions and the following disclaimer in the documentation
   and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its
   contributors may be used to endorse or promote products derived from
   this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

## 2. Human Connectome Project

위 연결망 행렬과 아래 MEG 대역 세기는 Human Connectome Project 자료에서 나온 것입니다.

> Data were provided [in part] by the Human Connectome Project, WU-Minn Consortium (Principal Investigators: David Van Essen and Kamil Ugurbil; 1U54MH091657) funded by the 16 NIH Institutes and Centers that support the NIH Blueprint for Neuroscience Research; and by the McDonnell Center for Systems Neuroscience at Washington University.

HCP 자료와 거기서 나온 자료를 다시 배포할 때는 HCP의 Open Access Data Use Terms(humanconnectome.org)를 따라야 합니다.

## 3. Hansen 등 2022, hansen_receptors (CC BY-NC-SA 4.0)

- 가져온 것: 19종 신경전달물질 수용체·수송체의 PET 밀도 지도, HCP MEG 대역별 세기, Neurosynth 용어 123개의 연관 지도
- 데이터 파일의 항목: `rec`, `recn`, `meg`, `ns`, `terms`
- 출처: https://github.com/netneurolab/hansen_receptors
- 논문: Hansen 등 (2022). Mapping neurotransmitter systems to the structural and functional organization of the human neocortex. Nature Neuroscience. https://doi.org/10.1038/s41593-022-01186-3
- 라이선스: Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International. https://creativecommons.org/licenses/by-nc-sa/4.0/

바꾼 점: 영역 순서를 ENIGMA 순서로 맞추고, 값의 범위를 정규화하고, 자릿수를 줄였습니다. 위 항목을 포함한 `braindata.json`에는 맨 위에 적은 대로 같은 라이선스를 적용합니다.

Neurosynth 지도의 원출처: Yarkoni 등 (2011). Large-scale automated synthesis of human functional neuroimaging data. Nature Methods.

## 4. 표면과 구획의 원출처

- fsaverage5 표면과 피질 아래 구획: FreeSurfer (Fischl 2012)
- 피질 구획: Desikan 등 (2006). An automated labeling system for subdividing the human cerebral cortex on MRI scans into gyral based regions of interest. NeuroImage.

## 5. NFTsim (Apache-2.0)

코드는 가져오지 않았습니다. 피질–시상 모형의 설정값 일부(느린 억제의 시간 상수 등)를 NFTsim의 예제 설정에서 참고했습니다. https://github.com/BrainDynamicsUSYD/nftsim

상태별 고리 이득은 Abeysuriya, Rennie, Robinson (2015)의 값을 Babaie-Janvier, Robinson (2021)의 표 2에서 옮겼습니다.
