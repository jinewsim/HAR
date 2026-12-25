# HAR API 계약

기준은 현재 구현한 로컬 Spring Boot입니다. 기계가 읽는 원본은 `api/openapi.json`이며, 이 문서는 호출 목적과 예외를 설명합니다. API 변경 시 계약과 테스트를 함께 수정합니다.

기본 주소: `http://127.0.0.1:8080/api/v1`. Vite 프록시 주소는 `http://127.0.0.1:5173/api/v1`입니다. `GET /api/openapi.json`으로 원본 명세를 읽을 수 있습니다.

| 메서드 | 경로               | 동작                                 | React 사용                                         |
| ------ | ------------------ | ------------------------------------ | -------------------------------------------------- |
| GET    | /health            | 서비스·저장·외부 연결 상태           | 앱 시작 시 로컬 연결 확인                          |
| GET    | /catalog           | 출처·직무·역량·분류·개수             | 독립 클라이언트용, 현재 화면은 번들 공개 자료 사용 |
| GET    | /tracks            | 트랙·전공·학과 검색                  | 독립 클라이언트용                                  |
| GET    | /tracks/{id}       | 원문 출처와 상세                     | 독립 클라이언트용                                  |
| GET    | /courses           | 공식 교과 검색                       | 독립 클라이언트용                                  |
| GET    | /programs          | 수집 시점 비교과 공고 32개           | 독립 클라이언트용                                  |
| GET    | /course-areas      | 과목별 지식 영역 검색                | 아직 화면에 연결하지 않음                          |
| GET    | /course-areas/{id} | 과목 하나의 지식 영역                | 아직 화면에 연결하지 않음                          |
| GET    | /career-fields     | 관심 분야 10개와 연결된 직무 ID      | 아직 화면에 연결하지 않음                          |
| GET    | /career-jobs       | 직무 87개, 분야별 조회               | 아직 화면에 연결하지 않음                          |
| POST   | /analysis          | 현재 역량·GAP·평점·이수학점          | 통합 /advice로도 제공                              |
| POST   | /roadmaps          | 학기별 두 전공 교과 추천             | 통합 /advice로도 제공                              |
| POST   | /graduation        | 전공·교양·포인트 참고 현황           | 통합 /advice로도 제공                              |
| POST   | /advice            | 분석·추천·졸업·포인트·예상 지표 묶음 | 상태 변경 시 사용                                  |
| POST   | /imports/preview   | 학교 내역 연결·경고·선택 초안        | 현재 검토창은 브라우저에서 계산                    |

## 입력과 응답

분석 요청은 `{ "state": ... }`입니다. 전체 합성 예시는 `api/examples/advice-request.json`입니다. 미리보기는 `state`, `capture`, 선택 `defaultTerm`을 받습니다. `StudentState`와 `SchoolCapture` 정의는 OpenAPI에 있습니다. 실제 학번·비밀번호·쿠키를 넣지 않습니다.

AdvisorController의 성공 형식은 `{ "data": 결과, "meta": { "apiVersion": "1.1", "basis": "HAR rule-based prototype" } }`입니다. 내부 Set인 `completed`는 HTTP에서 문자열 배열로 반환합니다. GPA는 반올림하지 않은 계산값이며 화면에서 소수 둘째 자리까지 버립니다.

`POST /analysis` 결과 및 `POST /advice`의 analysis와 projection에 experience를 추가했습니다. [요청 예시](../data/academic/student-profile.json)와 [분석 응답의 data 예시](contracts/analysis-result.json)를 참고하세요. primary와 secondary는 지식 영역별 과목 ID 배열이고 held는 보류 과목 ID 배열입니다. projection은 계획 과목을 포함하므로 실제 경험에는 analysis만 사용합니다.

`/tracks`는 `q`, `college`, `kind`, `page`, `pageSize`를 받습니다. `/courses`는 `q`, `track`, `page`, `pageSize`를 받습니다. 페이지는 1부터, 기본 크기는 50, 최대 100입니다. 응답은 `items`, `page`, `pageSize`, `total`입니다. 일치 결과가 없으면 200과 빈 배열입니다. 없는 상세 트랙은 404입니다. `kind=트랙`은 기존 트랙 자료도 포함하므로 `legacy`를 확인합니다.

### 과목 분류와 직무

값의 의미는 [과목 분류와 직무 데이터](contracts/analysis-data.md)를 따릅니다. 정적 조회 API는 원본을 읽고, 분석 엔진은 카탈로그에 반영한 분류를 사용합니다.

- `/course-areas`는 `ids`, `track`, `area`, `q`, `page`, `pageSize`를 받습니다. `ids`는 쉼표로 구분한 과목 ID이며 학생이 들은 과목을 한 번에 조회할 때 씁니다. 없는 ID는 결과에서 빠집니다. `area`는 대표 영역(`primary`) 이름과 일치하는 과목만 찾습니다. 조건은 모두 만족해야 합니다.
- `hasPractice`와 `evidence`의 `null`은 아직 정해지지 않았다는 뜻입니다. 회의용 후보 값(`practiceCandidates`)은 응답에 넣지 않습니다.
- `/career-fields`의 `status`가 `proposed`면 분야 연결표가 아직 제안 단계입니다. `/career-jobs?field=web`은 그 분야의 직무만 반환합니다.
- `/career-jobs`의 직무 ID는 `state.job`에 쓰는 직무 21개와 다른 목록입니다. 이 값을 `state.job`에 넣지 않습니다.

## 오류

오류는 `{ "status": 422, "code": "INVALID_STATE", "message": "..." }` 형식입니다. 화면 분기는 `code`를 사용합니다.

| 상태 | 코드·상황                                                     |
| ---- | ------------------------------------------------------------- |
| 400  | MALFORMED_JSON, INVALID_PAGINATION, INVALID_PARAMETER         |
| 403  | ORIGIN_DENIED, INVALID_HOST                                   |
| 404  | NOT_FOUND, TRACK_NOT_FOUND, COURSE_NOT_FOUND, FIELD_NOT_FOUND |
| 405  | METHOD_NOT_ALLOWED                                            |
| 413  | BODY_TOO_LARGE · 2MiB 초과                                    |
| 415  | UNSUPPORTED_MEDIA_TYPE · JSON 필요                            |
| 422  | INVALID_STATE, INVALID_INPUT                                  |
| 500  | INTERNAL_ERROR                                                |

## 인증·저장·외부 연동

두 프로파일은 로컬 127.0.0.1에서 실행합니다.

- 기본 프로파일(8080)은 학생 상태를 서버에 저장하지 않습니다. 공개 로드맵은 로컬 파일과 관리 토큰으로 관리합니다.
- `student-demo`(8094)는 세션으로 본인을 확인하고 MySQL 7개 테이블에 학생 기록과 계정에 연결된 공개 로드맵을 저장합니다. 공개 목록은 로그인 없이 읽을 수 있으며 등록·철회에는 로그인 세션이 필요합니다. 통합 명세는 `/v3/api-docs`에서 확인합니다.

선택 필드 `state.roleId`와 `savedPlans[].roleId`는 미선택 시 생략합니다. 계산 요청은 `^[a-z0-9_-]{1,64}$` 형식을 검사하고, 학생 기록 저장 시에는 세부 직무 87개 중 하나인지도 확인합니다. 현행 학과·전공은 `primary == secondary`인 심화·단일전공(78학점)을 지원합니다.

학교 공식 API와 LLM API를 호출하지 않습니다. 현재 학교 내역은 사용자가 복사한 표와 저장한 HAR JSON으로 가져옵니다. 개인 데이터를 보내는 외부 API 예시는 제공하지 않습니다.

## 진로로드맵 공개·추천

다음 등록·철회 절차는 기본 프로파일 기준입니다.

`GET /public-roadmaps`는 `{items, scope:"local-server"}`를 반환합니다. 관리 토큰은 반환하지 않습니다. `POST /public-roadmaps`는 OpenAPI의 PublicRoadmapInput을 받습니다. id(UUID)와 작성 브라우저가 생성한 64~128자 manageToken, 제목·소개·직무·두 트랙·학점 상한·학기별 공식 교과 ID·선택한 활동 이름/구분/학기만 허용합니다. 이름·성적·이수 원본·학번·증빙·성찰 등 추가 필드는 422로 거부합니다.

등록 결과는 로컬 서버의 `backend/.local/public-roadmaps.json`에 영구 저장하며 Git에서 제외합니다. HAR_PUBLIC_ROADMAPS_PATH로 경로를 바꿀 수 있습니다. 관리 토큰은 SHA-256 해시로만 저장합니다. 최대 100개이며 초과하면 409/PUBLIC_LIMIT입니다. 같은 id·토큰의 재요청은 기존 항목을 반환하므로 응답 유실 후 재시도할 수 있습니다. 다른 토큰으로 같은 ID를 쓰면 409/PUBLIC_ID_CONFLICT입니다.

`POST /public-roadmaps/{id}/withdraw`에 `{manageToken}`을 보내면 공개 목록에서 제외합니다. 토큰 불일치는 403/PUBLIC_OWNER_DENIED, 없는 ID는 404/PUBLIC_NOT_FOUND입니다. 데이터는 비공개로 보관하고 동일 id·토큰으로 재등록하면 다시 공개합니다. 파일 쓰기 실패는 503/PUBLIC_STORE_UNAVAILABLE입니다. 작성 권한은 브라우저의 별도 관리 저장소에 보관되며 개인 기록 JSON 내보내기에 포함하지 않습니다. 계정 복구·중앙 사용자 인증은 없습니다.

추천순 정렬은 브라우저에서 직무 일치, 추천 트랙 중복, GAP 보완 교과를 비교합니다. 확률·취업률·인기도를 생성하지 않습니다. HAR 예시는 직무별 공식 교과 기반 탐색안이며 실제 학생 사례·학교 승인 표준안과 구분합니다. ‘내 이력에 맞춰 적용’은 직무·트랙·학점 상한만 가져오고 교과를 재추천합니다. 개인 이수·활동·목표·저장 계획을 덮어쓰지 않습니다. 공개 범위는 같은 로컬 서버이며 인터넷 공개 배포는 포함하지 않습니다.

StudentState의 enrollment는 직접 입력한 재학 트랙을 뜻합니다. 1~2학기는 탐색, 3학기부터 등록된 재학 트랙 기준이 기본입니다. trackScenario=compare는 후보 조합으로 추천하되 graduation.major는 재학 트랙 기준을 유지합니다. 기존 track/secondaryTrack은 관심·비교 후보이며 재학 트랙을 자동 변경하지 않습니다. source=school-login 등 구현되지 않은 출처는 422로 거부합니다.

자동 제2트랙 추천은 제1트랙과 같은 단과대학을 우선합니다. 명시한 secondaryTrack과 enrollment는 임의 변경하지 않습니다. 공개 목록 API는 전체 공개 자료를 제공하며, HAR 추천 단계에서는 2학년 이상의 재학 두 트랙 조합 일치를 강제합니다.
