## 전체 교과목 자동 매핑 검증

2026년 1·2학기 [학교 공개 시간표](https://info.hansung.ac.kr/jsp_21/student/kyomu/siganpyo_aui.jsp?viewMode=oc)와 교과목 해설, [NCS](https://www.ncs.go.kr/unity/th03/ncsSearchMain.do?tabNo=2) 70개 세분류 1,012개 능력단위를 대조했다. 87개 팀 직무 중 NCS 연결이 있는 72개만 탐색 가능하다. 능력단위 명칭을 기준으로 한 학습 주제 후보이며 수행준거 충족과 학생의 숙련도는 판정하지 않는다.

|결과|수량|
|---|---:|
|카탈로그 고유 과목|1,123|
|원문 없음|15|
|원문 있지만 후보 미확인|893|
|후보 있는 과목|215|
|후보 쌍|306|
|서로 다른 능력단위 / 세분류 / 직무 후보|112 / 40 / 42|

[매핑 코드](../../../pipeline/analysis/ncs_map.py)는 과목 코드·정규화한 이름으로 원문을 연결한다. 공통 해설과 해당 분반만 함께 사용한다. 중복 제거한 25,684개 구간과 분야를 붙인 단위 이름을 다국어 MiniLM으로 벡터화한다. [팀 용어 규칙](../../../pipeline/analysis/ncs_terms.py)으로 분야와 행동의 표현을 좁히고 코사인 유사도 0.38 이상을 우선한다. 완전한 단위명과 실습 등의 표현이 함께 있으면 낮은 유사도라도 별도 표시한다. 표현 일치 213건, 관련 표현 85건, 낮은 유사도 8건이다. 같은 유형에서 유사도 순으로 정렬하고 과목당 최대 5개, 단위당 근거 1개를 남긴다. 이 기준은 실험용이며 유사도는 확률이 아니다. 같은 이름도 단위 코드로 구분한다. roleCandidates는 같은 세분류를 쓰는 직무 후보 목록이다.

### 검증의 범위

- [사전 선정 20쌍](ncs-check.csv)은 기존 15건과 과목이 겹치지 않는다. 1차에서 예상 연결 8/10, 예상 제외 10/10이었다. 목적격 조사 처리와 낮은 유사도 예외를 보완한 뒤 20/20이다. 이제 회귀 검사용이다.
- [추가 후보 20건](ncs-review.csv)은 수정 전 308건 중 앞서 확인한 표본 과목을 제외한 뒤 시드 1231로 추출했다. AI 원문 재검토에서 관련 14, 부분 4, 제외 2였다. UI 요구사항과 DB 요구사항 혼동, 설계를 기반으로 구현하는 경우를 수정했다. 부분 4건은 결과에 표시했다. 이 검토는 사람의 독립 평가를 대체하지 않는다. 미검출 과목과 전체 정확도는 별도 검증이 필요하다.
- [검사 코드](../../../pipeline/analysis/check_ncs.py)는 모든 출력의 과목, 원문 위치, 단위 코드, 직무 연결, 중복, 검토 사례를 대조한다. 미확인을 학습 부족으로 해석하거나 직무 점수에 반영하지 않는다.

### 로컬 재실행

저장소 루트에서 기존 분석 환경과 outputs/analysis의 plans.jsonl, comments.jsonl, careers/units.jsonl, tokenizer.json, model_quint8_avx2.onnx가 필요하다. 모델과 의존성은 [기존 분석 환경](../README.md)을 따른다. 원본 스냅샷과 생성 결과는 로컬에 둔다.

1. python pipeline/analysis/ncs_map.py
2. python pipeline/analysis/check_ncs.py
3. python pipeline/analysis/careers.py --audit

outputs/analysis/careers에 ncs-map.csv, ncs-map.json, ncs-check-results.csv를 생성한다. 원문과 학기, 학교 및 NCS 출처를 함께 기록한다. 공통 해설의 학기는 비어 있다.
[SQF 수행준거 보강 실험과 비교 결과](CRITERIA.md)
[비IT 직업정보와 지식 보강 v3](WORKPEDIA.md)
