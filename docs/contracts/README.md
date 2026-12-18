# 팀 데이터 계약 (초안)

팀원끼리 주고받는 JSON의 모양을 예시 파일로 고정해 둔 폴더예요. 말로 정한 형식은 꼭 어긋나기 때문에, **여기 있는 예시가 곧 약속**이에요. 각자 만든 결과물은 이 예시와 같은 필드 이름·타입·범위로 내보내고, 받는 쪽은 이 예시만 보고 개발해요.

> 지금 값은 모두 초안이에요. 숫자는 현재 엔진(`frontend/src/domain/engine.js`)을 데모 학생에게 돌린 결과와 예시 가중치로 채웠고, 각 소유자가 실제 값으로 바꿔요. 각 파일의 버전은 `_contract.version`을 봐요.
>
> **범위는 한성대 전체예요.** 형식은 트랙과 상관없이 같고, 예시는 컴퓨터공학부와 다른 단과대(기업경영·시각디자인·역사콘텐츠) 과목을 함께 보여줘요.

## 파일과 담당

| 파일                     | 만드는 사람 | 받는 사람  | 언제 쓰나                                          |
| ------------------------ | ----------- | ---------- | -------------------------------------------------- |
| `course-competency.json` | 민주        | 서현       | 과목별 역량 가중치. 추천 점수 계산의 재료          |
| `gap-result.json`        | 민주        | 서현, 상언 | 학생 한 명의 직무별 부족 역량과 근거 문장          |
| `recommendation.json`    | 서현        | 유진, 상언 | 학기별 추천 과목, 추천 이유, 재설계 변경 전후 차이 |
| `api-responses.json`     | 유진        | 상언       | 로그인·내 정보·학업 기록·로드맵 API 응답           |

흐름: `course-competency` → (민주 분석) → `gap-result` → (서현 추천) → `recommendation` → (유진 저장·API) → `api-responses` → (상언 화면)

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

## course-competency.json (민주 → 서현)

| 필드                                     | 타입            | 범위·값                     | 의미                                                     |
| ---------------------------------------- | --------------- | --------------------------- | -------------------------------------------------------- |
| `scale`                                  | object          | min 0, max 40, 정수         | 가중치 단위 설명                                         |
| `competencies[]`                         | object          | 5개 고정                    | 역량 키·인덱스·라벨                                      |
| `generator`                              | object          | `method`, `model`, `inputs[]`, `generatedAt` | 가중치를 만든 방법. `method`는 `llm` / `embedding` / `manual` |
| `tracks[]`                               | object          | 실제 파일은 66개            | 이 파일이 다루는 트랙                                    |
| `courses[].courseId`                     | string          | `hsu-…`                     | 과목 ID                                                  |
| `courses[].code` / `name` / `credits`    | string / number | 공식 자료와 같음            | 확인용. 공식 자료가 기준                                 |
| `courses[].tracks`                       | string[]        | trackId                     | 이 과목이 속한 트랙 (공식 자료의 `memberships[].unit`)   |
| `courses[].weights.<key>`                | integer         | 0~40                        | A+로 이수했을 때 그 역량에 더해지는 원점수               |
| `courses[].tags`                         | string[]        | 자유                        | 화면·근거 문장용 키워드                                  |
| `courses[].basis`                        | string          | 한 문장                     | 가중치를 이렇게 준 이유와 무엇을 보고 정했는지           |
| `courses[].method`                       | string          | `auto` / `reviewed`         | 자동 생성 그대로인지, 사람이 확인·수정했는지             |
| `courses[].status`                       | string          | `draft` / `confirmed`       | 과목별 확정 여부                                         |

- 단위를 0~40으로 둔 이유: 현재 엔진의 `course.skills`, `activity.skills`와 같은 단위라 값만 바꿔 넣으면 돼요. 엔진은 `원점수 × (평점/4.5)`를 더한 뒤 `100 × (1 − e^(−합/145))`로 0~100 점수를 만들어요.
- **지금 문제**: 공식 자료의 `skills`는 트랙 분야마다 정해진 값이라 1,123과목에 조합이 14가지뿐이에요(컴공 63과목 중 46개가 `[26, 8, 26, 8, 6]`). 그래서 과목 간 차이가 거의 없어요. 이 파일이 그 값을 대체해요.
- 예시에는 컴공 21개와 다른 단과대 4개 과목만 넣었어요. 실제 파일은 민주가 **1,123과목 전체**를 같은 방법으로 자동 생성해서 `data/`에 둬요.
- 공식 자료에는 과목 설명이 없어서, 지금 쓸 수 있는 입력은 과목명·학점·트랙·이수 구분·권장 학년·트랙 키워드예요. 설명을 모으면 `generator.inputs`에 더해요.

## gap-result.json (민주 → 서현, 상언)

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
- 같은 학생의 여러 직무를 `jobs[]`에 함께 넣어요. 서현이 직무별 추천 차이를 비교할 때 써요.
- 예시: `ok`(컴공 학생), `insufficientData`(기록 부족), `okOtherCollege`(기업경영트랙 학생).

## recommendation.json (서현 → 유진, 상언)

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

- **지금 문제**: 현재 엔진은 데모 학생에게 `data`(데이터 분석가)와 `ai`(AI 엔지니어)를 넣으면 추천 과목이 완전히 같아요. 예시의 redesign은 서현이 만들 **목표 결과**예요.
- 공식 자료의 `prereq`는 지금 모두 비어 있어서, 예시의 `prereqs`는 서현이 채울 형태를 보여주는 값이에요.
- `category`는 공식 자료에서 그 과목이 `track`에 속한 이수 구분과 같아야 해요. 그 트랙의 전공필수는 `reason.code = REQUIRED`로 먼저 넣어요.

## api-responses.json (유진 → 상언)

아직 구현 전인 엔드포인트예요. 이 파일을 확정한 뒤 유진이 구현하고 `docs/api/openapi.json`, `docs/API.md`에 옮겨요.

- 성공 응답은 기존 API와 같이 `{ "data": …, "meta": { "apiVersion": "1.0", "basis": "…" } }`, 오류는 `{ "status", "code", "message" }`예요. 화면은 `code`로 분기해요.
- 로그인 뒤 요청은 `Authorization: Bearer <accessToken>`.
- 학업 기록 필드는 기존 `CourseRecord`를 따르되 이름만 맞췄어요: `course` → `courseId`, `unit` → `track`. 화면 편의를 위해 `name`, `credits`를 붙여 줘요.
- 로드맵 응답의 `recommendation`, `gap`, `redesign`에는 위 두 파일의 예시 형식이 그대로 들어가요. 예시 파일에는 중복을 피하려고 `"<… 형식>"`으로 적었어요.

| 엔드포인트                  | 설명                         | 새 오류 코드                                   |
| --------------------------- | ---------------------------- | ---------------------------------------------- |
| `POST /auth/login`          | 이메일·비밀번호 로그인       | `INVALID_CREDENTIALS`                          |
| `GET /me`, `PATCH /me`      | 내 정보 조회·수정            | `UNAUTHORIZED`                                 |
| `GET /me/records`           | 학업 기록 목록·학점·평점     |                                                |
| `POST /me/records`          | 기록 추가                    | `COURSE_NOT_FOUND`, `DUPLICATE_RECORD`         |
| `DELETE /me/records/{id}`   | 기록 삭제 (204)              | `RECORD_NOT_FOUND`                             |
| `GET /me/roadmap`           | 저장된 최신 로드맵           | `ROADMAP_NOT_FOUND`                            |
| `POST /me/roadmap`          | 로드맵 새로 만들기·재설계    | `INSUFFICIENT_DATA`                            |

## 확정 절차

1. 소유자가 이 폴더의 자기 파일을 고쳐 PR을 올려요.
2. 받는 사람을 리뷰어로 넣어요. 받는 사람이 "이거면 쓸 수 있다"고 승인하면 `_contract.status`를 `confirmed`로 바꿔요. 병합은 유진이 승인하면 바로 할 수 있어요.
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

- 리플레이에 들어갈 하이라이트 데이터(민주 → 상언) 형식. `gap-result`에 넣을지 별도 파일로 둘지 회의에서 정해요.
- 기록 부족 기준(통과 과목 3개)과 GAP level 구간(15, 30).
- 서현의 추천 결과를 서버(Spring)에서 계산할지, 서현이 만든 파일을 유진이 읽어서 쓸지. 전체 트랙·직무 조합을 미리 파일로 만들기는 어려워서 Spring 계산이 현실적이에요.
- 어느 직무의 추천 트랙에도 없는 29개 트랙·학과 학생에게 맞는 직무를 더할지 ([tasks README](../tasks/README.md) "아직 정할 것").
