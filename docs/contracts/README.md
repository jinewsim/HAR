# HAR 데이터 전달 기준 v1.1

12월 24일 회의에서 네 명이 함께 확인할 기준이다. 현재 실행되는 `POST /api/v1/advice`와 학생 상태 `version: 3`을 유지한다. 실행 중에는 JSON 파일을 서로 전달할 필요 없이 한 요청에서 계산한다. 파일은 독립 개발과 테스트용이다.

| 순서 | 담당 | 입력 또는 출력 | 사용처 |
| --- | --- | --- | --- |
| 1 | 우서현 | [student-profile.json](../../data/academic/student-profile.json) | 이상언이 `{state}` 본문으로 전송한다. 서버에서 상태를 검증한다. |
| 2 | 심유진 | [analysis-result.json](analysis-result.json) | 김민주가 `analysis.gaps`를 추천에 사용하고 이상언이 현재와 목표 점수를 표시한다. |
| 3 | 김민주 | [roadmap-result.json](roadmap-result.json) | 우서현이 졸업·포인트 계산에 사용하고 이상언이 학기별 계획을 표시한다. |
| 4 | 우서현·이상언 | [API 명세](../api/openapi.json) | HTTP 응답의 `data`에 analysis, roadmap, graduation, points, pointPlan, projection이 있다. `api.advice`는 이미 data를 꺼내 반환한다. |

### 연결 규칙

- `state.job`은 직무 ID, `track`과 `secondaryTrack`은 트랙 ID다. 실제 재학 정보와 비교용 선택을 구분한다. `records[].course`, `roadmap.terms[].courses[]`는 공통 과목 ID(예 `hsu-V024003`)다. 동명 과목을 이름으로 연결하지 않는다.
- `scores`, `target`, `gaps`는 숫자 5개 배열이다. 순서는 전공 기초 → 분석·문제해결 → 실무·도구 → 기획·창의 → 협업·소통이다. 부족분은 `max(0, target - scores)`다. `completed`는 JSON에서 배열이고 UI 계산 시 Set으로 변환한다.
- `semester`는 1~8, `calendarTerm`은 문자열(예 `"20262"`)이다. `terms`는 현재 학기부터 8학기까지다. `units`는 과목 ID별 인정 트랙이다. 추천할 비교과가 없으면 `program`을 생략한다.
- (v1.1 추가) `roadmap.restricted[]`는 IPP·인턴십·현장실습·상상더학기처럼 별도 신청·선발이 필요한 과목이다. `{ course, semester, placed, text }`이며, 전공필수·졸업필수라 계획에 넣었으면 `placed: true`와 배치 학기, 선택 과목이라 자동 배치에서 뺐으면 `placed: false`, `semester: null`이다. 이 필드를 쓰지 않는 소비자는 무시해도 된다. 신청·운영이 끝난 비교과(`deadline` 또는 `end`가 오늘 이전)는 `program`으로 추천하지 않는다.
- `state.planning.email`은 포트폴리오에 적는 이메일이다. 선택 필드인 문자열이며 최대 254자다. 키가 없으면 빈 문자열로 읽고, 지울 때는 키를 빼지 않고 `""`를 보낸다. 이메일을 문서에 넣을지는 화면에서 고르며 학생 기록에 저장하지 않는다. 예를 들어 `student-a@example.com`을 적은 뒤 '이메일'을 해제하면 학생 기록에는 `{ "planning": { "email": "student-a@example.com" } }`이 그대로 남고 PDF와 웹 문서에는 주소가 들어가지 않는다.
- 예제는 2026-12-01 고정 시점, 4학기 가상 학생이다. `analysis.tracks`는 id·fit·priority만 발췌했다. 실제 날짜에 따라 비교과와 학기 코드가 바뀔 수 있다. 오류 시 HTTP 상태와 `code`, `message`를 확인한다.

### 데이터 편집

- 심유진은 [skills.json](../../data/analysis/skills.json)에 과목 또는 비교과 ID별 가중치 5개를 넣는다. 예시 `{"hsu-V024003":[8,26,26,8,6]}`. 이 숫자는 형식 설명용이다.
- 김민주는 [prerequisites.json](../../data/recommendation/prerequisites.json)에 과목 ID별 공식 선수과목 ID 배열을 넣는다. 근거가 없으면 키를 생략한다. 이 파일은 카탈로그에 반영되며 수강 제약 적용은 별도 개발 항목이다.
- 두 파일은 빈 객체로 시작한다. 키가 없으면 학교 스냅샷의 기존 값을 유지한다. `npm.cmd run prepare:data`로 합친다. 가중치와 선수 조건은 출처·판단 근거를 해당 폴더에 기록한다.
- 로그인, 상세 근거, 재설계 차이 등 [확장 초안](drafts/README.md)은 현재 API에 포함되지 않는다.

### 과목 분류와 직무 데이터 (v1.1)

과목별 지식 영역, 직무 87개, 관심 분야 연결표의 형식은 [analysis-data.md](analysis-data.md)에 있다. 기존 [요청](../../data/academic/student-profile.json)으로 [응답](analysis-result.json)의 experience를 받는다. 직무 준비 화면은 이수 근거와 세부 직무를 조합한다. scores·target·gaps는 기존 로드맵 계산과의 호환을 위해 유지한다.

### 전교 검증용 초안

[과목 가중치](drafts/course-competency.json)의 generator와 method는 생성·검토 이력 예시다. [직무 분석](drafts/gap-result.json)의 okOtherCollege와 [재설계](drafts/recommendation.json)는 화면 설계에 활용한다. 이 예시들은 실행 결과 검증용 v1 파일과 구분한다. data와 ai는 트랙과 직무 양쪽에 쓰이므로 필드별로 해석한다.

### 합의와 변경

1. 같은 예제를 사용해 점수와 GAP, 추천 트랙, 학점, 이수 과목 제외를 확인한다. `npm.cmd test`가 서버와 브라우저 예제를 검증한다.
2. 12/24에 네 명이 키·타입·누락 처리와 새 필드 필요 여부를 검토한다. 계약 PR에 승인 기록을 남긴다.
3. 호환되는 필드 추가는 부 버전, 삭제·이름·타입 변경은 주 버전을 올린다. 생산자와 소비자 양쪽의 코드, 문서, 테스트를 같은 변경에 포함한다.
