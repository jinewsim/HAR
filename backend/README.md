# HAR 백엔드·학사 관리 구현 정리 (`feature/backend`)

한성대 학습·진로 어드바이저(HAR) 프로젝트의 백엔드·학사 관리 영역(`student-demo` 프로파일 및 공통 학사·공개 로드맵 기능) 구현 내역과 API·DB·실행 방법을 정리한 문서입니다.

- **기존 공통 계약 유지**: `POST /api/v1/advice`, 학생 상태 `version: 3`, 타 팀원 도메인(`analysis/`, `recommendation/`), 프론트엔드(`frontend/src/`)는 변경하지 않았습니다.
- **저장 구조**: 실제 시연 서버는 전용 로컬 MySQL(`127.0.0.1:13306`)만 사용하며, H2(`MODE=MySQL`)는 `testImplementation` 테스트 전용입니다.

---

## 1. 주요 변경 및 구현 사항

### ① MySQL 7테이블 스키마 (`src/main/resources/student-demo/schema.sql`)

| 테이블 | 역할 | 관계 |
| --- | --- | --- |
| `students` | 학생 프로필·설정(`job`, `roleId`, `track`, `secondaryTrack`, `trackScenario`, `checked`, `planning`, `interests`), 학교 과목 목록(`schoolCourses`) 및 낙관적 잠금 `revision` | 기준 테이블 (PK `student_id`) |
| `student_accounts` | PBKDF2-HMAC-SHA256 비밀번호 해시, 로그인 실패 횟수·잠금 시각 | `students`와 1:0..1 |
| `course_records` | 교과목 이수 기록·성적·이수 학기 | `students`와 1:N |
| `point_entries` | 비교과 포인트(승인/대기) | `students`와 1:N |
| `activities` | 교내·교외 활동 기록 (v3 원본 JSON 보존) | `students`와 1:N |
| `saved_roadmaps` | 개인 로드맵 및 대표 로드맵(`is_primary` ↔ `planning.activePlanId`) | `students`와 1:N |
| `public_roadmaps` | 공개 로드맵(작성자 `owner_student_id`, `token_hash`, 철회 여부, 개인정보 제외 본문) | `students` 참조 (0..N) |

- 기존 4테이블 DB에서 7테이블로 업그레이드 시 `CREATE TABLE IF NOT EXISTS`로 기존 데이터와 `revision`을 보존합니다.
- 모든 쓰기 작업은 단일 DB 트랜잭션(`TRANSACTION_REPEATABLE_READ`)으로 실행되며 오류 시 롤백됩니다.

### ② 학생 인증 및 기록 저장·복원 (`auth/`, `student/`)

- **가상 학생 6명(1~4학년)**을 `data/academic/demo/*.json`에 구성했습니다. 1학년은 `freshman`(D, 트랙 탐색), 2학년은 `it`(A)·`business`(B)·`design`(C), 3학년은 `junior`(E), 4학년은 `senior`(F)입니다.
- **세션 인증**: HttpOnly 세션 쿠키(30분 미사용 시 만료), 5회 연속 로그인 실패 시 60초 `429 LOGIN_THROTTLED`, 타 학생 경로 접근 시 `403 NOT_OWNER`.
- **v3 완전 호환 저장**:
  - **수정 허용 필드**: `records`, `schoolCourses`(직접 입력 교양 `manual: true` 포함), `pointEntries`, `activities`, `savedPlans`, `planning`(`activePlanId`로 대표 로드맵 지정), `interests`, `job`, `roleId`, `track`, `secondaryTrack`, `trackScenario`, `checked`
  - 기존 로드맵 목표 `job`(21개)을 유지하며 `state.roleId`와 `savedPlans[].roleId`에 확정한 세부 직무 ID(87개)를 저장합니다. 미선택·해제 시 키를 생략합니다. POST /api/v1/advice와 브라우저 validateState()는 roleId의 형식([a-z0-9_-]{1,64})만 검사합니다. POST /api/v1/students/{student}/records는 87개 세부 직무 카탈로그에 등록된 ID인지도 검사합니다. null, 공백, 미등록 ID 등은 `422 INVALID_STATE`로 거부합니다.
  - 현행 학과·전공에서만 `primary == secondary`인 심화·단일전공(78학점)을 허용합니다. 트랙 및 기존 교육과정(`legacy: true`)은 서로 다른 두 단위를 선택합니다(각 39학점). 단일전공은 전공 총학점만 점검하며 세부 영역별 부족 학점은 산정하지 않습니다.
  - **불변 프로필 보호**: `version`, `demo`, `name`, `semester`, `entryYear`, `entryType`, `expectedGraduation`, `homeUnit`, `enrollment`, `creditLimit`, `generalCredits`, `generalBreakdown`, `pointBaseline`, `graduationChecks` 변조 시 `422 INVALID_STATE`
  - **무결성 검증**: 배열별 중복 `id` 차단, `planning.activePlanId`가 존재하지 않는 `savedPlans[].id`를 가리키면 `422 INVALID_STATE`, `savedPlans[].primary`는 v3 1트랙 ID 문자열 유지
  - **왕복 호환**: 저장 후 `GET /api/v1/students/{student}/records`로 복원한 `data.state`를 그대로 `POST /api/v1/advice`와 프론트 `validateState()`에 전달해도 정상 통과합니다.

### ③ 학사·졸업요건·수강 상한 계산 (`academic/`)

- `CreditPolicy.java`: 직전 학기 평점 자동 계산 및 평점 구간별 수강신청 학점 상한(`15` / `18` / `21`학점) 계산
- `GeneralEducation.java`: 학번별 교양 졸업요건(`data/academic/general-rules.json`), 미이수 필수교양, 영역 수, 교양 확보 학점 및 전공 배정 가능 학점 계산
- `AcademicCalculator.java`: 위 정책과 교양 점검 결과를 통합해 `policy`, `academicAudit` 응답 생성

### ④ 공개 로드맵 MySQL + 로그인 계정 연동 (`roadmap/`, `api/`)

- **기본 프로파일(비DB)**: 기존 `.local/public-roadmaps.json` + `manageToken` 방식 100% 하위 호환 유지 (`PublicRoadmapTest` 통과).
- **`student-demo` 프로파일(MySQL)**:
  - `public_roadmaps` 테이블에 영구 저장하고 `POST /api/v1/public-roadmaps`, `POST /api/v1/public-roadmaps/{id}/withdraw` 호출 시 로그인 세션 계정(`owner_student_id`)으로 권한을 검증합니다.
  - 기존 `.local/public-roadmaps.json`이 존재하고 테이블이 비어 있으면 1회 자동 이전하며, 기존 항목은 `manageToken` 검증 일치 시 현재 로그인 계정으로 소유권을 귀속합니다.
  - `GET /api/v1/public-roadmaps` 응답에는 `owner_student_id`, `tokenHash`, `manageToken`, 성적·학번 등 개인정보를 포함하지 않습니다.

### ⑤ 보안·문서화 (`config/`, `api/DemoDocsController.java`, `resources/student-demo/`)

- `LocalRequestFilter.java`: 루프백 전용 접근 제한, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin` (브라우저 HTML 폼 POST 시 `Origin: null` 방지 및 교차 출처 차단).
- `DemoDocsController.java`: Swagger UI(`/swagger-ui.html`), 통합 OpenAPI JSON(`/v3/api-docs`), 7테이블 ERD(`/erd`), 시연 로그인(`/login`) 제공.

---

## 2. API 목록

### ① 인증 API (`student-demo`)

| Method | 경로 | 설명 | 인증 | 주요 오류 코드 |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/auth/login` | `{"studentId","password"}` 검증 후 세션 쿠키 발급 | 불필요 | `400 INVALID_LOGIN`, `401 LOGIN_FAILED`, `429 LOGIN_THROTTLED`, `503 AUTH_UNAVAILABLE` |
| `GET` | `/api/v1/auth/me` | 현재 로그인한 `studentId` 반환 | 세션 쿠키 | `401 LOGIN_REQUIRED` |
| `POST` | `/api/v1/auth/logout` | `{}` 본문으로 현재 세션 종료 | 세션 쿠키 | `401 LOGIN_REQUIRED` |

### ② 학생 기록·로드맵·활동 저장 API (`student-demo`)

| Method | 경로 | 설명 | 인증 | 주요 오류 코드 |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/students/{student}/records` | `studentId`, `revision`, `state`, `graduation`, `points`, `policy`, `academicAudit` 조회 | 본인 세션 | `401 LOGIN_REQUIRED`, `403 NOT_OWNER`, `503 STUDENT_DB_ERROR` |
| `POST` | `/api/v1/students/{student}/records` | `{"revision", "state"}` 저장 후 `revision + 1` 및 재계산 결과 반환 | 본인 세션 | `400 MALFORMED_JSON`, `401 LOGIN_REQUIRED`, `403 NOT_OWNER`, `409 STALE_RECORD`, `413 BODY_TOO_LARGE`, `415 UNSUPPORTED_MEDIA_TYPE`, `422 INVALID_STATE`, `503 STUDENT_DB_ERROR` |

### ③ 공개 로드맵 API (`student-demo`에서 MySQL + 세션 연동)

| Method | 경로 | 설명 | 인증 (`student-demo`) | 주요 오류 코드 |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/public-roadmaps` | 공개 로드맵 목록 조회 (개인정보·소유자 비노출) | 불필요 | `503 PUBLIC_STORE_UNAVAILABLE` |
| `POST` | `/api/v1/public-roadmaps` | 공개 로드맵 등록·재공개 | 세션 쿠키 | `401 LOGIN_REQUIRED`, `409 PUBLIC_ID_CONFLICT`, `409 PUBLIC_LIMIT`, `422 INVALID_PUBLIC_ROADMAP` |
| `POST` | `/api/v1/public-roadmaps/{id}/withdraw` | 본인 공개 로드맵 철회 | 세션 쿠키 | `401 LOGIN_REQUIRED`, `403 PUBLIC_OWNER_DENIED`, `404 PUBLIC_NOT_FOUND` |

### ④ 시연 화면·문서 엔드포인트 (`student-demo`)

| Method | 경로 | 설명 |
| --- | --- | --- |
| `GET` | `/login` | 가상 학생 로그인 페이지 |
| `GET` | `/student-demo` | 학사 기록 독립 시연 페이지 |
| `POST` | `/student-demo/{student}` | 학사 기록 HTML 폼 저장 |
| `GET` | `/erd` | MySQL 7테이블 ERD 뷰 |
| `GET` | `/swagger-ui.html` | Swagger UI (기존 HAR API + 백엔드 확장 API 통합) |
| `GET` | `/v3/api-docs` | 통합 OpenAPI 3 JSON |

### ⑤ 기존 유지 API (미변경)

- 서현 담당: `GET /api/v1/health`, `/catalog`, `/tracks`, `/tracks/{id}`, `/courses`, `/programs`, `/api/openapi.json`, `POST /api/v1/graduation`, `/imports/preview`
- 타 팀원·공통: `POST /api/v1/analysis` (심유진), `POST /api/v1/roadmaps` (김민주), `POST /api/v1/advice` (공통)

---

## 3. 실행 및 검증 방법

사전 요구사항: Windows용 PowerShell 7.2+, Node 22.12+, JDK 21, MySQL Server (기본 경로 다르면 `-MySqlHome` 지정).

```powershell
# 1. 프로젝트 루트에서 최초 설치 후 테스트 및 JAR 빌드
npm.cmd --prefix frontend ci
npm.cmd run prepare:data
.\backend\gradlew.bat -p backend test bootJar

# 2. 전용 로컬 MySQL(13306) + student-demo Spring 서버(8094) 실행
.\backend\start-student-demo.ps1

```

다른 PowerShell 창에서 프로젝트 루트로 이동해 일반 API도 시연 서버로 연결합니다. 인증·학생 API는 기본적으로 8094를 사용합니다. 브라우저에서 `http://127.0.0.1:5173`을 엽니다.

5173에서 공개 로드맵 등록(`POST /api/v1/public-roadmaps`)과 철회도 사용하려면 `frontend/vite.config.js`의 일반 `/api` 규칙 앞에 `"/api/v1/public-roadmaps": student` 프록시를 추가해야 합니다. 현재 `HAR_API`만 설정하면 이 경로의 Origin이 변환되지 않아 `403 ORIGIN_DENIED`가 발생합니다.

```powershell
$env:HAR_API = "http://127.0.0.1:8094"
npm.cmd --prefix frontend run dev
```

```powershell
# (선택) MySQL만 시작 / 실제 MySQL 통합 검증 / 기존 H2 데이터 마이그레이션
.\backend\start-student-demo.ps1 -DatabaseOnly
.\backend\start-student-demo.ps1 -VerifyMySql
.\backend\start-student-demo.ps1 -MigrateH2
```

- **시연 계정 비밀번호**: 최초 실행 시 자동 생성되며 `backend/.local/mysql/student-logins.properties`에 저장됩니다. (`backend/.local/`은 `.gitignore` 대상이며 커밋·공유 금지)
- **로컬 확인 주소**:
  - 로그인: `http://127.0.0.1:8094/login`
  - 학사 기록 시연: `http://127.0.0.1:8094/student-demo`
  - ERD: `http://127.0.0.1:8094/erd`
  - Swagger UI: `http://127.0.0.1:8094/swagger-ui.html`

---

## 4. 검증 범위

- 루트의 `npm.cmd test`는 Node 테스트 14개 파일(116건)과 Gradle 테스트를 실행합니다. Spring API 계약, 학사 계산, H2 기반 학생 저장·복원과 공개 로드맵을 검증합니다.
- 실제 MySQL 연결 테스트는 기본 실행에서 건너뜁니다. 최초 1회 시연 서버를 기동해 전용 DB의 학생과 계정을 초기화한 뒤 `.\backend\start-student-demo.ps1 -VerifyMySql`로 별도 실행합니다.
- `npm.cmd run test:core`는 Node 테스트만 실행합니다. `npm.cmd run build`는 데이터를 생성하고 Vite로 프론트엔드를 빌드합니다. 서버 JAR은 위의 `bootJar`로 생성합니다.

---

## 5. 팀 연동 예정 사항 (12/24 회의 · 12/27 통합)

1. **추천 모듈 연동 (김민주)**: `CreditPolicy`·`GeneralEducation`에서 산출한 학점 상한(`maximumCredits`, `availableMajorCredits`)을 `RoadmapPlanner` 추천 입력에 반영하는 계약 합의
2. **프론트엔드 통합 점검 (이상언)** 로그인·저장·공개 로드맵의 세션 유지와 계정 전환 확인
3. **12/31 보고서 정리**: 학번별 졸업요건·비교과 포인트 규정 출처 및 실제 학교 SSO/포털 연동 한계·확장 방안 정리
