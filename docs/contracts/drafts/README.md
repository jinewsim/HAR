# 팀 데이터 계약 (초안 v0.1.0)

이 폴더는 확장 아이디어 보관용입니다. 실제 구현 기준은 [현재 데이터 계약](../README.md)을 따릅니다.

> 지금 값은 모두 초안이에요. 숫자는 현재 엔진(`frontend/src/domain/engine.js`)을 데모 학생에게 돌린 결과와 예시 가중치로 채웠고, 각 소유자가 실제 값으로 바꿔요.

## 파일과 담당

| 파일                     | 만드는 사람 | 받는 사람  | 언제 쓰나                                          |
| ------------------------ | ----------- | ---------- | -------------------------------------------------- |
| `course-competency.json` | 유진        | 민주       | 과목별 역량 가중치. 추천 점수 계산의 재료          |
| `gap-result.json`        | 유진        | 민주, 상언 | 학생 한 명의 직무별 부족 역량과 근거 문장          |
| `recommendation.json`    | 민주        | 서현, 상언 | 학기별 추천 과목, 추천 이유, 재설계 변경 전후 차이 |
| `api-responses.json`     | 서현        | 상언       | 로그인·내 정보·학업 기록·로드맵 API 응답           |

흐름: `course-competency` → (유진 분석) → `gap-result` → (민주 추천) → `recommendation` → (서현 저장·API) → `api-responses` → (상언 화면)

## 공통 규칙

모든 파일에 적용돼요.

- **맨 위 `_contract`**: `contract`(파일 이름), `version`, `status`(`draft`/`confirmed`), `owner`, `consumers`, `updated`(YYYY-MM-DD), `description`. 실제 데이터를 주고받을 때는 `_contract`를 빼도 돼요.
- **`examples`**: 한 파일에 상황별 예시가 여러 개면 `examples.<상황>` 아래에 둬요. 실제로 주고받는 단위는 예시 하나예요.
- **ID는 기존 코드 그대로 써요.**
  - 과목: `courseId` = `hsu-` + 학교 과목코드 (예: `hsu-V020002`). `data/hansung-official.json`의 `courses[].id`와 같아요.
  - 트랙: `trackId` = `frontend/src/data/catalog.js`의 `TRACKS` 키. 현재 트랙 40개·예술 전공 5개·학과 21개, 모두 66개예요 (예: `data`, `mobile`, `management`, `visualdesign`, `historycontent`).
  - 직무: `jobId` = `frontend/src/domain/engine.js`의 `JOBS` 키 21개 (예: `data`, `ai`, `management`, `visual`, `culture`).
  - `data`, `ai`는 트랙 ID와 직무 ID에 둘 다 있어요. 필드 이름(`trackId`/`track` 대 `jobId`)으로 구분해요.
- **역량 키 5개**는 순서가 고정이에요. 현재 엔진은 길이 5 배열(`skills`, `scores`, `target`, `gaps`)로 쓰고, 계약에서는 읽기 쉽게 키 이름으로 써요. 인덱스가 곧 배열 위치예요.

  | index | key             | 라벨          |
  | ----- | --------------- | ------------- |
  | 0     | `foundation`    | 전공 기초     |
  | 1     | `analysis`      | 분석·문제해결 |
  | 2     | `practice`      | 실무·도구     |
  | 3     | `planning`      | 기획·창의     |
  | 4     | `collaboration` | 협업·소통     |

- **학기**: `semester`는 1~8 (1 = 1학년 1학기). 실제 연도 학기는 `calendarTerm` = `YYYY` + `1`/`2` (예: `20262` = 2026년 2학기). 둘 다 기존 엔진과 같아요.
- **값이 없을 때**: 판단할 수 없는 숫자는 `null`, 항목이 없는 목록은 `[]`. 필드 자체를 빼지 않아요.
- **문장 필드**(`reason`, `text`, `message`)는 화면에 그대로 나가는 한국어 한두 문장, 해요체로 써요.
- **코드 필드**(`code`, `type`, `status`, `level`)는 아래 표에 있는 값만 써요. 새 값이 필요하면 이 README를 먼저 고쳐요.

## course-competency.json (유진 → 민주)

| 필드                                     | 타입            | 범위·값                     | 의미                                                     |
| ---------------------------------------- | --------------- | --------------------------- | -------------------------------------------------------- |
| `scale`                                  | object          | min 0, max 40, 정수         | 가중치 단위 설명                                         |
| `competencies[]`                         | object          | 5개 고정                    | 역량 키·인덱스·라벨                                      |
| `generator`                              | object          | `method`, `model`, `inputs[]`, `generatedAt` | 가중치를 만든 방법. `method`는 `llm` / `embedding` / `manual` |
| `tracks[]`                               | object          | 예시 7개, 목표 66개            | 이 파일이 다루는 트랙                                    |
| `courses[].courseId`                     | string          | `hsu-…`                     | 과목 ID                                                  |
| `courses[].code` / `name` / `credits`    | string / number | 공식 자료와 같음            | 확인용. 공식 자료가 기준                                 |
| `courses[].tracks`                       | string[]        | trackId                     | 이 과목이 속한 트랙 (공식 자료의 `memberships[].unit`)   |
| `courses[].weights.<key>`                | integer         | 0~40                        | A+로 이수했을 때 그 역량에 더해지는 원점수               |
| `courses[].tags`                         | string[]        | 자유                        | 화면·근거 문장용 키워드                                  |
| `courses[].basis`                        | string          | 한 문장                     | 가중치를 이렇게 준 이유와 무엇을 보고 정했는지           |
| `courses[].method`                       | string          | `auto` / `reviewed`         | 자동 생성 그대로인지, 사람이 확인·수정했는지             |
| `courses[].status`                       | string          | `draft` / `confirmed`       | 과목별 확정 여부                                         |

- 단위를 0~40으로 둔 이유: 현재 엔진의 `course.skills`, `activity.skills`와 같은 단위라 값만 바꿔 넣으면 돼요. 엔진은 `원점수 × (평점/4.5)`를 더한 뒤 `100 × (1 − e^(−합/145))`로 0~100 점수를 만들어요.
- **지금 문제**: 공식 자료의 `skills`는 트랙 분야마다 정해진 값이라 1,123과목에 조합이 14가지뿐이에요(컴공 63과목 중 46개가 `[26, 8, 26, 8, 6]`). 그래서 과목 간 차이가 거의 없어요. 이 파일이 가중치 산출 과정을 설명하는 초안이에요. 실제 적용은 검토한 값만 data/analysis/skills.json에 옮겨요.
- 예시에는 컴공 21개와 다른 단과대 4개 과목만 넣었어요. 유진이 **1,123과목 전체**의 가중치 후보를 생성하고 검증하는 것이 목표예요.
- 공식 자료에는 과목 설명이 없어서, 지금 쓸 수 있는 입력은 과목명·학점·트랙·이수 구분·권장 학년·트랙 키워드예요. 설명을 모으면 `generator.inputs`에 더해요.

## gap-result.json (유진 → 민주, 상언)

| 필드                               | 타입           | 범위·값                                     | 의미                                         |
| ---------------------------------- | -------------- | ------------------------------------------- | -------------------------------------------- |
| `status`                           | string         | `ok` / `insufficient_data`                  | 분석 가능 여부                               |
| `studentRef`                       | string         | 임의 ID                                     | 학생 식별자. 이름·학번은 넣지 않아요         |
| `basisSemester`                    | integer        | 1~8                                         | 몇 학기까지의 기록으로 계산했는지            |
| `generatedAt`                      | string         | ISO 8601                                    | 계산 시각                                    |
| `summary`                          | object         |                                             | 이수 과목 수, 활동 수, 학점, 평점(소수 둘째) |
| `message`                          | string         | `insufficient_data`일 때만                  | 화면 안내 문구                               |
| `jobs[].jobId` / `jobName`         | string         |                                             | 직무                                         |
| `jobs[].readiness`                 | integer / null | 0~100                                       | 직무 준비도 (엔진 `readiness`)               |
| `jobs[].topGaps`                   | string[]       | 역량 키, GAP 큰 순                          | 우선 보완할 역량. GAP 0은 빼요               |
| `competencies[].current`           | integer / null | 0~100                                       | 현재 역량 점수 (엔진 `scores`)               |
| `competencies[].target`            | integer        | 0~100                                       | 직무 목표 (엔진 `JOBS[job].target`)          |
| `competencies[].gap`               | integer / null | 0~100                                       | `max(0, target − current)`                   |
| `competencies[].level`             | string         | `none` / `low` / `medium` / `high` / `unknown` | GAP 0 / 1~14 / 15~29 / 30 이상 / 판단 불가 |
| `competencies[].reason`            | string         | 한 문장                                     | 화면에 보여줄 GAP 설명                       |
| `competencies[].evidence[]`        | object[]       | 0개 이상                                    | 근거. 없으면 `[]`                            |
| `evidence[].type`                  | string         | `course` / `activity`                       | 근거 종류                                    |
| `evidence[].courseId` / `name` / `grade` | string   |                                             | 근거 과목                                    |
| `evidence[].text`                  | string         | 한 문장                                     | 근거 문장                                    |

- **기록 부족 처리**: 통과한 과목이 3개 미만이고 활동이 0개면 `status: "insufficient_data"`. 이때 `current`·`gap`·`readiness`는 `null`, `level`은 `unknown`이고 `target`은 그대로 보여줘요. (기준 3개는 초안이라 회의에서 정해요.)
- 같은 학생의 여러 직무를 `jobs[]`에 함께 넣어요. 민주가 직무별 추천 차이를 비교할 때 써요.

- 기업경영트랙 학생의 예시는 ‘okOtherCollege’에 있어요.

## recommendation.json (민주 → 서현, 상언)

`examples.roadmap`은 추천 결과, `examples.redesign`은 직무나 조건을 바꿔 다시 만들었을 때의 차이예요.

**roadmap**

| 필드                                  | 타입           | 범위·값                                                  | 의미                                           |
| ------------------------------------- | -------------- | -------------------------------------------------------- | ---------------------------------------------- |
| `status`                              | string         | `ok` / `insufficient_data`                               | gap-result와 같은 뜻                           |
| `jobId`, `basisSemester`              |                |                                                          | 어떤 직무·학기 기준인지                        |
| `tracks.primary` / `secondary`        | string         | trackId                                                  | 추천 기준 두 트랙 (엔진 `primary`/`secondary`) |
| `constraints.creditLimit`             | integer        | 6, 9, 12, 15, 18                                         | 학기당 추천 학점 상한                          |
| `constraints.minMajorCreditsPerTrack` | integer        | 기본 39                                                  | 트랙별 목표 전공 학점                          |
| `constraints.prereqPolicy`            | string         | `strict` / `warn`                                        | 선수과목 미이수 시 빼는지, 경고만 하는지       |
| `constraints.appliedRules`            | string[]       | `CREDIT_LIMIT`, `PREREQ`, `RECOMMENDED_YEAR`, `NO_DUPLICATE` | 이번 계산에 적용한 규칙                    |
| `terms[].semester` / `calendarTerm` / `label` |        |                                                          | 학기 (label은 "2학년 2학기")                   |
| `terms[].credits`                     | number         | 0~creditLimit                                            | 그 학기 추천 학점 합                           |
| `courses[].courseId` / `name` / `credits` |            |                                                          | 과목                                           |
| `courses[].track`                     | string         | trackId                                                  | 어느 트랙 학점으로 인정할지 (엔진 `units`)     |
| `courses[].category`                  | string         | `전기` / `전필` / `전선` / `일선` / `교필` / `선필교` / `자율` | 이수 구분                                |
| `courses[].reason.code`               | string         | `FILL_GAP` / `REQUIRED` / `TRACK_PATH` / `CAPSTONE`      | 추천 이유 분류                                 |
| `courses[].reason.competency`         | string / null  | 역량 키                                                  | `FILL_GAP`, `CAPSTONE`일 때 보완하는 역량      |
| `courses[].reason.text`               | string         | 한 문장                                                  | 화면 문구                                      |
| `courses[].prereqs`                   | string[]       | courseId                                                 | 이 과목의 선수과목. 없으면 `[]`                |
| `totalCredits`                        | number         |                                                          | 전체 추천 학점                                 |
| `shortfalls[]`                        | object[]       | `{ unit, credits }`                                      | 계획을 다 따라도 모자라는 트랙 학점 (엔진과 같음) |
| `unplaced[]`                          | object[]       | `{ courseId, name, reason: { code, text } }`             | 넣고 싶었지만 못 넣은 과목. code는 `CREDIT_LIMIT` / `PREREQ_NOT_MET` / `NOT_OFFERED` |
| `forecast.readinessBefore` / `After`  | integer        | 0~100                                                    | 계획을 따랐을 때 예상 준비도 (엔진 `projected`) |
| `forecast.scoresAfter.<key>`          | integer        | 0~100                                                    | 계획 후 예상 역량                              |
| `note`                                | string         |                                                          | 안내 문구                                      |

**redesign**

| 필드                       | 타입           | 범위·값                                                  | 의미                                  |
| -------------------------- | -------------- | -------------------------------------------------------- | ------------------------------------- |
| `trigger.type`             | string         | `JOB_CHANGED` / `TRACK_CHANGED` / `RECORD_ADDED` / `CREDIT_LIMIT_CHANGED` | 다시 짠 이유  |
| `trigger.from` / `to`      | string         |                                                          | 바뀐 값                               |
| `basePlan` / `newPlan`     | string         | planId                                                   | 비교한 두 계획                        |
| `changes[].type`           | string         | `added` / `removed` / `moved`                            | 변경 종류                             |
| `changes[].fromSemester` / `toSemester` | integer / null | 1~8                                         | added면 from이 null, removed면 to가 null |
| `changes[].reason`         | string         | 한 문장                                                  | 화면 문구                             |
| `summary`                  | object         |                                                          | 개수, 준비도 변화, 한 줄 요약         |

- **지금 문제**: 현재 엔진은 데모 학생에게 `data`(데이터 분석가)와 `ai`(AI 엔지니어)를 넣으면 추천 과목이 완전히 같아요. 예시의 redesign은 민주가 만들 **목표 결과**예요.
- 공식 자료의 `prereq`는 지금 모두 비어 있어서, 예시의 `prereqs`는 민주가 채울 형태를 보여주는 값이에요.

- 과목별 이수구분은 해당 트랙의 memberships로 확인합니다. 전공필수 추천 사유는 REQUIRED로 표시합니다.

## api-responses.json (서현 → 상언)

PR #7(`student-demo` 프로파일)에 구현된 세션 기반 인증·MySQL 7테이블 기록 저장(대표 로드맵 `planning.activePlanId`·교외활동 `activities`·공개 로드맵 계정 연동 포함) API 초안이에요. 상언님 검토·승인 후 `confirmed`로 확정하고 `docs/api/openapi.json`, `docs/API.md`에 반영해요.

- 성공 응답은 기존 API와 같이 `{ "data": …, "meta": { "apiVersion": "1.0", … } }`, 오류는 `{ "status", "code", "message" }`예요. 화면은 `code`로 분기해요.
- 인증은 HttpOnly 세션 쿠키 방식이에요. 별도 React 개발 서버에서는 Vite 프록시로 같은 출처 호출을 맞춰요.
- **안 A** · 로그인 후 학업 프로필(semester, enrollment 등)은 보기 전용입니다. 변경 시 422 INVALID_STATE를 반환합니다. 1학년은 enrollment가 없습니다.
- 기존 `POST /api/v1/advice`와 학생 상태 `version: 3`을 그대로 유지하면서, 저장 시 `revision` 낙관적 잠금(`409 STALE_RECORD`)으로 수정 충돌을 막아요.
- `savedPlans[].primary`는 v3 계약대로 **1트랙 ID 문자열**을 유지하고, **대표 로드맵 지정은 `state.planning.activePlanId`**로 관리해요.

| 엔드포인트                          | 상태        | 설명                                                                                          | 주요 오류 코드                                                        |
| ----------------------------------- | ----------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `POST /auth/login`                  | 구현 완료   | 시연 학생(`it`/`business`/`design`/`freshman`/`junior`/`senior`) 세션 로그인                                               | `INVALID_LOGIN`, `LOGIN_FAILED`, `LOGIN_THROTTLED`, `AUTH_UNAVAILABLE` |
| `GET /auth/me`                      | 구현 완료   | 현재 로그인한 `studentId` 조회                                                                | `LOGIN_REQUIRED`                                                      |
| `POST /auth/logout`                 | 구현 완료   | 현재 세션 종료 (요청 본문 `{}`)                                                               | `LOGIN_REQUIRED`                                                      |
| `GET /students/{student}/records`   | 구현 완료   | 내 상태(`state`), `revision`, 졸업·포인트·수강상한(`policy`)·교양점검(`academicAudit`) 조회   | `LOGIN_REQUIRED`, `NOT_OWNER`, `STUDENT_DB_ERROR`                     |
| `POST /students/{student}/records`  | 구현 완료   | `revision` + `state` 영구 저장 (`records`, `schoolCourses`(직접 입력 교양 `manual: true` 포함), `pointEntries`, `activities`, `savedPlans`, `planning`, `interests`, `job`, `roleId`, `track`, `secondaryTrack`, `trackScenario`, `checked`) | `MALFORMED_JSON`, `LOGIN_REQUIRED`, `NOT_OWNER`, `STALE_RECORD`, `INVALID_STATE` |

- 공개 로드맵(`GET/POST /public-roadmaps`, `POST /public-roadmaps/{id}/withdraw`)은 `student-demo`에서 MySQL + 로그인 세션 권한 연동 완료(기본 프로파일 하위 호환 유지).
- 12/24 회의 협의 예정(`pendingTeamProposalFor1224`): 학점 상한·교양 확보 학점 제약값을 민주님 `RoadmapPlanner`에 전달하는 필드 형식.

## 확정 절차

1. 소유자가 이 폴더의 자기 파일을 고쳐 PR을 올려요.
2. **받는 사람 전원**이 PR에서 "이거면 쓸 수 있다"고 승인하면 `_contract.status`를 `confirmed`로 바꾸고 병합해요.
3. 목표: 12/19~20 안에 4개 파일 모두 `confirmed`, 24일 중간회의에서 실제 데이터로 한 번 연결해 봐요.

## 변경 규칙

- 형식을 바꾸려면 **코드보다 이 파일을 먼저** 고치고, PR에 받는 사람을 리뷰어로 넣어요.
- `version`은 이렇게 올려요.
  - 필드 추가(받는 쪽이 무시해도 되는 것): 둘째 자리 (0.1.0 → 0.2.0)
  - 필드 이름 변경·삭제, 타입·범위 변경: 첫째 자리 (0.x → 1.0.0). 받는 사람과 먼저 이야기해요.
  - 예시 값·문구만 수정: 셋째 자리 (0.1.0 → 0.1.1)
- 이 README의 표와 예시 파일이 다르면 **예시 파일이 기준**이고, 발견한 사람이 README를 고쳐요.
- 실제 학생 이름·학번·비밀번호를 예시에 넣지 않아요.

## 아직 정하지 않은 것

- 리플레이에 들어갈 하이라이트 데이터(유진 → 상언) 형식. `gap-result`에 넣을지 별도 파일로 둘지 회의에서 정해요.
- 기록 부족 기준(통과 과목 3개)과 GAP level 구간(15, 30).
- 직무에 직접 연결되지 않은 29개 교육과정의 추천 근거와 표시 방식.
