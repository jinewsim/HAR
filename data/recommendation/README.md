# 추천·로드맵 입력과 자체 규칙 (김민주)

이 폴더는 추천 계산(`backend/.../recommendation/RoadmapPlanner.java`, `frontend/src/domain/recommendation/`)이 쓰는 입력과 자체 기준을 기록한다. 학교 자료와 팀 추정치를 구분한다.

## 학교 자료

- `prerequisites.json`: 과목 ID별 **공식** 선수과목 ID 배열. 근거가 없으면 키를 생략한다. 현재 학교 원본(`data/hansung-official.json`)의 선수과목 목록은 모두 비어 있어 빈 객체다. 권장 순서를 공식 선수 조건으로 넣지 않는다.

## 팀 자체 기준 (학교 자료 아님, 2026-12-21 추가)

### 직무 연관도

재학 트랙이 고정된 학생은 목표 직무를 바꿔도 같은 트랙 과목을 추천받았다. 학교 자료의 과목 역량 가중치가 트랙 분야마다 같아서 직무 GAP만으로는 과목이 구분되지 않기 때문이다. 그래서 과목명에 다음 단어가 들어 있으면 추천 순위 점수를 더한다.

| 단어 출처 | 더하는 점수 |
| --- | --- |
| 직무 이름(예 `AI 엔지니어` → `ai`)과 직무의 첫 번째 대표 트랙 키워드 | 300 |
| 직무의 두 번째 대표 트랙 키워드 | 150 |

- 직무 이름의 역할 단어(엔지니어, 기획자, 전문가, 분석가, 개발자, 담당자, 디자이너 등)와 한 글자 단어는 뺀다. 트랙 키워드는 카탈로그의 `tracks[].keywords`를 `·`로 나눈 값이다.
- 기존 순위 점수(졸업필수 5000, 전필 3000, 전기 2500, 그 밖 1000)보다 작아서 같은 이수 구분 안의 순서만 바꾼다. 학기 학점 상한, 권장 학년·개설 학기, 트랙 목표 학점 규칙은 그대로다.
- 한계: 과목명만 보므로 `데이터통신`처럼 이름만 비슷한 과목도 연관 과목으로 본다. 유진의 `data/analysis/skills.json` 과목별 가중치가 채워지면 GAP 점수가 더 정확해지고 이 규칙의 비중은 다시 검토한다.
- 구현: `frontend/src/domain/recommendation/job-focus.js`, `RoadmapPlanner.jobKeywords/jobFocus` (두 계산이 같아야 하며 `NativeParityTest`가 43개 상태로 확인한다).

### 동명 과목 중복 방지

과목 ID가 달라도 공백을 뺀 이름이 같은 과목(예 `확률및통계`와 `확률 및 통계`, 학과마다 따로 개설된 `데이터베이스`)은 한 번만 추천한다. 이미 이수한 과목과 이름이 같은 과목도 추천하지 않는다. 과목 연결은 여전히 ID로 하며, 이름 비교는 중복 추천을 막는 데만 쓴다.

## 계획 점검과 재설계 비교 (`redesign.js`)

현재 API 응답(roadmap v1)은 바꾸지 않는다. 같은 roadmap 객체를 읽어 확인한다.

- `checkRoadmap(state, roadmap)` → `{ ok, issues: [{ code, semester, courseId, text }] }`. `code`는 `DUPLICATE_COMPLETED`(이수 과목 재추천), `DUPLICATE_PLANNED`(학기 간 중복), `DUPLICATE_NAME`(동명 과목), `CREDIT_LIMIT`(학기 상한 초과), `CREDIT_SUM`(학기 학점 합계 불일치), `UNIT_MISMATCH`(인정 트랙 오류), `NOT_OFFERED`(권장 개설 학기 불일치), `RECOMMENDED_YEAR`(권장 학년 이전 배치), `UNKNOWN_COURSE`.
- `compareRoadmaps(base, next)` → `changes[]`(`added`/`removed`/`moved`, `fromSemester`, `toSemester`, `reason`)와 `summary`(개수, `kept`). 형식은 [재설계 초안](../../docs/contracts/drafts/recommendation.json)의 `redesign`을 따른다.
- `redesignForJob(state, job)` → `trigger`(`JOB_CHANGED`), 두 계획, 각 점검 결과, 변경 목록, 예상 준비도 전후.

## 12/24 시연 결과 (가상 학생, 2026-12-01 기준)

같은 학생의 목표 직무만 바꿨을 때. 재학 트랙은 유지된다.

| 학생 | 재학 트랙 | 직무 변경 | 추가 | 삭제 | 이동 | 추천 학점 | 예상 준비도 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| it | 빅데이터트랙+AI응용학과 | 데이터 분석가 → AI 엔지니어 | 4 | 4 | 1 | 69 → 69 | 99 → 100 |
| business | 기업경영트랙+회계·재무경영트랙 | 경영·마케팅 기획자 → 금융·재무 분석가 | 5 | 5 | 0 | 72 → 72 | 90 → 92 |
| design | 시각디자인트랙+역사콘텐츠트랙 | 브랜드·영상 디자이너 → 문화콘텐츠 기획자 | 4 | 4 | 0 | 66 → 66 | 97 → 98 |

- it: AI 엔지니어로 바꾸면 `Physical AI & 모빌리티 시뮬레이션`, `안전·신뢰 AI 구현` 등이 들어오고 `데이터통신`, `데이터베이스` 등이 빠진다. 이전 엔진에서는 차이가 0과목이었다.
- business: 금융·재무 분석가로 바꾸면 `관리회계`, `금융기관론`, `고급회계` 등이 들어오고 `조직행동론`, `하이테크마케팅` 등이 빠진다. 이전 엔진에서는 차이가 0과목이었다.
- 세 학생 × 21개 직무 × 학점 상한 6·12·18에서 이수 과목 중복, 학기 간 중복, 동명 과목, 학점 초과, 개설 학기 불일치가 없다(`frontend/tests/recommendation-plan.test.mjs`, `RoadmapPlannerTest`).

## 남은 일 (12/31)

- IPP 등 신청 제한 과목 처리(현재 it 학생의 AI 엔지니어 계획에 `SW설계 및 테스트(IPP)`가 들어간다), 마감된 비교과, 재설계 사유 문장 고도화.
- 대표 5개 교육과정의 전공필수·개설 학기·상한·미배치 사유 대조와 보고서 기록.
