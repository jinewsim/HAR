# HAR 개발 안내

현재 로컬 React·Spring Boot 구현의 구조, 실행, 데이터, 학교 내역 가져오기와 검증 기준을 정리합니다. API 세부 계약은 [API.md](API.md), 기계가 읽는 원본은 [OpenAPI](api/openapi.json)입니다.

## 기능 범위의 우선순위

1순위 필수 기능을 서비스의 기반으로 완성하고, 그 위에 HAR 고유 기능을 유지합니다. 둘 중 하나를 제거하는 범위 축소를 하지 않습니다.

| 유지할 HAR 기능       | 필수 기능과 연결되는 역할                                 |
| --------------------- | --------------------------------------------------------- |
| 학습 리플레이         | 과거 교과·성적·학습 시간·활동에서 학습 패턴과 강점을 확인 |
| 희망 직무 역량 GAP    | 목표 직무와 현재 기록의 차이와 보완 이유를 설명           |
| 맞춤형 전공·학업 추천 | 두 트랙 조합, 교과와 비교과를 학년·학기별 로드맵으로 연결 |
| 동적 재설계           | 이력·희망 직무·트랙 변경 시 분석과 권장 로드맵 갱신       |

현재 로컬에 8학기 통합 계획, 교외활동 구분·성과·증빙 링크, 저장한 교과·활동 계획 대비 이행 모니터링, 대표 로드맵과 HTML·인쇄용 포트폴리오를 연결했습니다. 학교 공식 자동 연계에는 승인된 인터페이스 확인이 필요하며 수동 가져오기와 동일하게 표현하지 않습니다.

리플레이와 GAP 화면은 유지합니다. 메뉴를 합치더라도 해당 기능에 접근할 수 있어야 합니다. 중복 UI·도구·불필요한 임시 파일을 정리하되 개인 학업 기록을 지우지 않습니다.

## 현재 화면과 계획 상태

주 메뉴는 대시보드·모니터링, 학습 리플레이, 직무 역량 분석, 전공·진로 로드맵, 이수·활동 기록, 졸업요건, 포트폴리오, 학교 내역 가져오기입니다. 전체 트랙·교육과정 탐색은 로드맵 안에, 비교과 포인트·공고는 이수·활동 기록 안에 유지합니다.

planning에는 goal, reflection, 1~8학기 semesterGoals, 활동 tasks, activePlanId를 브라우저에 저장합니다. 활동 계획은 비교과·교외·상담·기타로 구분하며 학기·기한·준비 내용을 받습니다. 실제 활동은 type, semester, organization, description, evidenceUrl, planTaskId를 기록합니다. 증빙은 HTTPS 링크이고 파일 업로드는 없습니다.

대표 로드맵을 저장하면 교과 terms와 함께 plannedActivities, semesterGoals, careerGoal을 고정합니다. 초안 수정이 저장된 기준을 바꾸지 않습니다. 모니터링은 통과 성적과 planTaskId로 연결된 활동 기록으로 집계하며, 과목 확인 체크나 F·NP는 완료로 계산하지 않습니다. 활동 기록을 삭제하면 해당 계획은 다시 미완료가 됩니다. 기한이 지났고 기록이 없는 활동은 화면에 안내합니다.

대표 예시는 HAR가 공식 교과로 구성하는 편집 가능한 탐색안이며 학교 승인 표준안이 아닙니다. 기존 학생 이력·희망 직무·트랙 변경에 따른 추천 재계산, 학습 리플레이와 GAP 설명은 유지합니다. 새 활동의 역량 가중치는 분야·시간 기반의 HAR 탐색용 추정치이며 학교 공식 역량 평가가 아닙니다. 기존 활동의 사용자 입력 가중치는 보존합니다.

포트폴리오는 선택한 대표 로드맵과 실제 이수·활동·포인트·졸업요건 참고 현황·성찰을 HTML로 저장하거나 브라우저 인쇄에서 PDF로 저장할 수 있습니다. 내용에 개인 기록이 포함되며 학교 증명서나 졸업 판정을 대신하지 않습니다. 학교 공식 자동 연계·서버 DB·실제 AI API는 여전히 미구현입니다.

## 구조와 실행 흐름

React가 화면·입력·브라우저 저장을 맡고 Spring이 공개 자료 조회와 Java 분석을 수행합니다. Spring은 Node·JavaScript 런타임·외부 분석 프로세스를 실행하지 않습니다.

```mermaid
flowchart LR
  School[학교에서 복사한 표 또는 HAR JSON] --> Review[React 검토]
  Review --> Local[브라우저 localStorage]
  Local --> React[React 화면]
  React -->|로컬 Vite 프록시| Spring[Spring API]
  Spring --> Catalog[공개 카탈로그]
  Spring --> Java[Java 분석·추천·졸업 현황]
```

| 위치                    | 책임                                                            |
| ----------------------- | --------------------------------------------------------------- |
| frontend/src/pages      | 8개 주 메뉴와 통합 도구                                         |
| frontend/src/components | 레이아웃·공통 UI·프로필                                         |
| frontend/src/api        | Spring 요청·오류 변환                                           |
| frontend/src/state      | 저장·상태 갱신·API 응답 반영                                    |
| frontend/src/domain     | 브라우저 계산·학교 표/JSON 파싱·검토·적용                       |
| frontend/src/data       | 전공·직무·공식 교과 모듈                                        |
| frontend/tests          | 브라우저 로직 회귀 테스트                                       |
| backend/.../api         | HTTP 경로·공통 오류                                             |
| backend/.../catalog     | 공개 자료 검색·페이지 나눔                                      |
| backend/.../advisor     | Java 상태 검증·GAP·평점·추천·포인트·졸업 현황·가져오기 미리보기 |
| data                    | 원본 구조화 자료·백엔드 카탈로그 입력                           |
| pipeline                | 공개 자료 검증과 갱신                                           |
| scripts                 | 개발 실행·검사 도구                                             |

개발 모드는 React 5173과 Spring 8080을 사용하며 Vite가 `/api`를 전달합니다. React는 브라우저 계산값을 먼저 표시하고, 동일 상태의 API 응답을 받으면 교체합니다. 이전 상태의 늦은 응답은 현재 화면에 적용하지 않습니다. 정적 프론트만 호스팅할 때는 브라우저 계산을 사용합니다.

Java 엔진은 요청별 과목 Map을 사용하므로 서로 다른 사용자의 가져온 교과가 섞이지 않습니다. 본문은 2MiB로 제한하며 개인 기록을 서버 DB·파일에 저장하지 않습니다.

## 설치와 개별 실행

전체 실행은 루트 [README](../README.md)를 따릅니다. React에는 Node.js 22.12 이상과 npm, 백엔드에는 JDK 21이 필요합니다. Gradle Wrapper 8.14.3과 frontend/package-lock.json으로 환경을 재현합니다.

```powershell
# 터미널 A: Node 없이 Spring만 실행
Set-Location C:HSU-ADVISORackend
.gradlew.bat test bootJar --console=plain
java -jar build/libs/hsu-advisor-backend-1.1.0.jar

# 터미널 B: React 개발 서버
Set-Location C:HSU-ADVISOR
npm.cmd --prefix frontend ci
npm.cmd run prepare:data
Set-Location frontend
npm.cmd run dev
```

카탈로그와 OpenAPI는 JAR 리소스이므로 JAR 실행 위치에 의존하지 않습니다. 루트 시작 도구는 공개 자료 준비와 JAR 빌드 후 두 서버를 실행하며 Ctrl+C로 자신이 시작한 서버를 함께 종료합니다.

## 설정과 문제 해결

Spring 기본 설정은 backend/src/main/resources/application.yaml입니다. 프로세스 환경변수로 변경합니다. `.env.example`은 설명용이며 Spring이 자동으로 읽는 파일이 아닙니다.

| 환경변수         | 기본값                 | 의미                                      |
| ---------------- | ---------------------- | ----------------------------------------- |
| HAR_API_PORT     | 8080                   | Spring 포트                               |
| HAR_CATALOG_PATH | classpath:catalog.json | 공개 카탈로그. 외부 파일은 file: URI 사용 |
| HAR_OPENAPI_PATH | classpath:openapi.json | API 명세                                  |

Vite 포트·프록시를 바꾸면 frontend/vite.config.js와 LocalRequestFilter의 허용 Origin을 같이 수정합니다. 기본 허용 Origin은 127.0.0.1/localhost의 5173과 8080입니다. Node 엔진 실행 경로나 브리지 설정은 없습니다.

- 8080/5173 사용 중: 해당 서버를 종료한 뒤 실행합니다.
- 로컬에 개인 기록이 안 보임: 브라우저 저장소는 주소별입니다. 기존 사이트에서 JSON을 내보내 로컬에 가져옵니다.
- 공식 자료 변경: 아래 갱신 명령 후 서버 JAR도 다시 빌드합니다.

## 데이터와 갱신

2026-12-01 조사 기준 현재 트랙 40개·예술 전공 5개·학과 21개와 기존 트랙 자료 16개를 구분해 82개 항목을 제공합니다. 교과 1,123개는 교과목 코드로 중복을 정리했고 비교과 공고는 32개 스냅샷입니다.

| 파일                               | 역할                           |
| ---------------------------------- | ------------------------------ |
| data/hansung-official.json         | 공식 자료의 구조화 원본        |
| frontend/src/data/official-data.js | 브라우저용 생성 모듈, Git 제외 |
| data/advisor-catalog.json          | 백엔드용 공개 입력, Git 포함   |

```powershell
# 원본 JSON 또는 전공·직무 매핑 수정 후 루트에서 실행
npm.cmd run prepare:data
npm.cmd test
npm.cmd run build
```

Gradle은 advisor-catalog.json을 catalog.json으로, docs/api/openapi.json을 openapi.json으로 JAR에 포함합니다. 데이터 갱신 도구에 Node를 사용하지만 백엔드 단독 빌드·실행은 이를 호출하지 않습니다.

주요 원문은 [2026 학업이수가이드](https://www.hansung.ac.kr/bbs/hansung/2127/60429/download.do), [전공 이수체계](https://www.hansung.ac.kr/hansung/6218/subview.do), [교양 이수체계](https://www.hansung.ac.kr/hansung/6219/subview.do), [졸업·학위](https://www.hansung.ac.kr/hansung/6234/subview.do), [비교과 운영](https://www.hansung.ac.kr/hansung/6220/subview.do), [시간표](https://info.hansung.ac.kr/jsp_21/student/kyomu/siganpyo_aui.jsp), [스마트자기관리](https://hsportal.hansung.ac.kr/)입니다. 개별 트랙의 sources에 직접 링크를 보관합니다.

2027학년도 개편을 혼합하지 않았습니다. 기존 트랙 자료가 신규 선택 가능함을 뜻하지 않습니다. 외국인·성인학습자·재직자·계약학과는 별도 대상으로 표시합니다. 교과 구조를 확보하지 못한 7개 항목은 빈 자료임을 표시하며 없는 조건을 만들지 않습니다. 미래 개설·대체·중복 인정과 학번별 예외는 학교 확인이 필요합니다. 직무 연결·역량 가중치는 학교 공식 평가가 아닌 HAR 해석입니다.

## 개인 학업 상태

현재 영구 저장은 localStorage의 `har-academic-replay-v2` JSON입니다. version 2·3을 읽고 현재 입력은 3입니다. 서버 DB 테이블은 없습니다.

| 필드                                    | 의미                                                                                                                      |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| name, entryYear, entryType, semester    | 이름·입학연도·신입/편입·재학학기 1~8                                                                                      |
| job, track, secondaryTrack, creditLimit | 직무·두 전공·학기별 권장 학점 상한                                                                                        |
| records[]                               | id, course, grade, semester, hours, 선택 unit/category/schoolTerm                                                         |
| generalCredits, generalBreakdown        | 교과 기록에 넣지 않은 별도 학점·교양 분류                                                                                 |
| activities[]                            | id, name, date, hours, 분야 track, 5개 skills 가중치                                                                      |
| pointEntries[], pointBaseline           | 활동별 지급 내역·별도 기존 누적                                                                                           |
| schoolPointCarry                        | 학교 확인 이월 학기·포인트·출처                                                                                           |
| schoolCourses[], schoolImports[]        | 별도 가져온 과목·반영 일시/출처/건수                                                                                      |
| savedPlans[]                            | 최대 10개 계획. id, created, label, job, track, primary, secondary, creditLimit, terms, totalCredits, readiness, forecast |
| checked[], graduationChecks[]           | 계획 교과 확인·별도 졸업인증 확인                                                                                         |

공식 과목 ID는 `hsu-교과코드`, 가져온 과목은 `school-해시`입니다. 같은 과목은 한 건만 인정하고 재수강은 검토에서 한 시도를 고릅니다. A0/B0는 A/B, D+는 1.5입니다. P는 학점만 취득하며 P/NP는 평점 분모에서 제외합니다. 표시 평점은 소수 둘째 자리까지 버립니다.

포인트는 approved=true만 누적합니다. 원장 번호 ledgerKey가 있으면 번호로 중복을 판단하고, 수기 기록은 활동명·학기·포인트 조합을 사용합니다. 학교 확인 이월은 이번 학기 계획 한도에 반영하며 누적에 다시 더하지 않습니다. 프로필의 별도 학점과 포인트는 활동별 기록과 중복되지 않게 입력합니다.

향후 DB 도입 시 Student, CourseRecord, LearningActivity, PointEntry, RoadmapSnapshot, ImportAudit로 나눌 수 있지만, 학생 소유권과 인증 방식이 확정된 뒤 설계합니다. 현재 학번·학교 계정·OAuth 토큰 저장 컬럼이나 SQL 마이그레이션은 없습니다.

## 학교 내역 가져오기

1. 학교에서 사용자가 직접 로그인하고 본인 내역을 엽니다.
2. 열 제목과 행을 포함해 표를 복사합니다. 여러 페이지는 각 페이지를 확인합니다.
3. HAR의 학교 내역 가져오기에서 출처·학기·표를 입력합니다.
4. 원본과 건수·합계·재수강·트랙·승인 상태를 대조합니다.
5. 선택한 항목만 명시적으로 적용합니다.

저장한 har.school.capture v1 형식의 HAR 학교 내역 JSON도 지원합니다. 임의의 학교 JSON을 자동 해석하지 않습니다. 파서는 frontend/src/domain/school-parser.js, 검토·적용은 school-import.js, 화면은 Connect.jsx입니다.

비밀번호·쿠키·학번·전체 페이지를 입력하지 않습니다. 학업 열만 파싱하며 추가 식별자 열은 내역에 넣지 않습니다. A0/B0/D+/P/NP, 누락된 마지막 셀, 복학으로 생긴 학기 공백을 지원합니다. 공식 과목과 불일치하면 별도 schoolCourses에 보관하고 전공 인정이나 미확인 역량을 만들지 않습니다. 가져온 새 과목의 학습 시간은 0입니다. 확장 프로그램·자동 로그인·학교 API·SSO는 없습니다.

## 검증

| 명령                       | 확인 범위                                                                     |
| -------------------------- | ----------------------------------------------------------------------------- |
| npm run test:core          | 브라우저 로직 38개: 트랙·과목 배정·성적·P/NP·승인·중복·이월·표/JSON 검토·적용 |
| npm run test:backend       | Spring 테스트 9개: 계약·입력·출처·용량·Java 계산·미리보기 비저장              |
| npm test                   | 위 두 검사와 카탈로그 검증                                                    |
| npm run build              | 공개 자료 준비·React 프로덕션 빌드                                            |
| node scripts/smoke-api.mjs | 두 서버 실행 후 실제 HTTP·Vite 프록시·요청 격리·계산 일치                     |

Java 동등성 테스트 한 개는 2026-12-01로 날짜를 고정한 합성 사례 43개를 비교합니다. 현재 트랙 40개와 성적·포인트 예외 3개를 다룹니다. 계산 기준 변경 시 Java와 브라우저 구현 및 동등성 자료를 함께 검토합니다.

2026-12-01 검증 기록: 프론트 로직 38개·Spring 9개·React 빌드 통과, 실제 HTTP 검사 16개 통과. Node 없는 PATH에서 Gradle 빌드와 JAR의 분석·카탈로그 API를 확인했습니다. 사용자 흐름 점검에서는 8개 메뉴, 합성 TSV 2과목의 5학점/GPA 4.50, 10pt 입력, 로드맵 저장·재접속 유지를 확인했습니다. 이후 폴더 통합은 회귀 테스트와 빌드로 검증했습니다.

모든 테스트 자료는 합성 데이터이며 실제 개인 이력을 넣지 않습니다. 공개 교과 데이터로 정적 JavaScript 번들이 약 1.25MB이고 Vite가 크기 안내를 표시합니다. 운영 DB·학교 API·SSO·외부 AI는 검증 범위가 아닙니다.

## 현재 범위와 팀 역할

구현한 범위는 React 8개 주 메뉴와 통합 도구, Spring v1 API 11개, Java 분석·추천·졸업 참고 현황, 브라우저 저장·HAR JSON/표 가져오기입니다. 학교 공식 API·SSO·JWT·서버 DB·실제 AI API·모든 학번별 졸업 예외·최종 졸업 판정은 미구현입니다. 기존 정적 배포 사이트에 새 Java 서버를 연결한 상태도 아닙니다.

| 역할          | 수정 위치·완료 기준                                                                      |
| ------------- | ---------------------------------------------------------------------------------------- |
| 프론트엔드    | pages/components/api/state. 폼·오류·저장·모바일 흐름                                     |
| 백엔드        | backend. OpenAPI·경로·오류 일치, Java 계산·비저장                                        |
| 데이터        | data/pipeline. 공식 출처·수집일·중복·누락·예외 확인                                      |
| 추천 알고리즘 | backend/.../advisor, frontend/src/domain, 관련 테스트. 가중치·추천 이유·중복 방지·동등성 |

계약 수정 → 담당 코드 수정 → 자동 검사 → 실제 HTTP → 사용자 흐름 확인 순서로 작업합니다. 개인 자료·.env·내보낸 기록은 Git에 넣지 않습니다.

## 참고와 최상위 파일 정리 기준

[AppBTI](https://github.com/LATE-BL00MER/AppBTI)의 프론트·백엔드·파이프라인·API 계약 분리 방식을 참고했습니다. 확인 기준 커밋은 243229f9355a44c04af4e9c00fa9e4f4e3b948a2입니다. 서비스 로직·기관 데이터·설문·팀원 지침은 복제하지 않았습니다. HAR 프론트는 JSX입니다.

| 항목                            | 필요 여부                                                                |
| ------------------------------- | ------------------------------------------------------------------------ |
| .git                            | Git 이력·저장소 연결에 필요. 유지                                        |
| frontend, backend, data         | 현재 기능과 백엔드 리소스 빌드에 필요                                    |
| docs                            | API 명세가 JAR·테스트 입력으로도 사용됨. 유지                            |
| pipeline, scripts, package.json | 현재 루트 실행·갱신·검사 명령에서 사용. 그대로 삭제하면 명령이 깨짐      |
| .gitignore                      | 생성물·의존성·개인 설정이 Git에 들어가지 않도록 유지                     |
| README.md                       | 실행·문서 진입 안내. 유지                                                |
| .env.example                    | 선택. 실제 실행은 읽지 않으며 설정은 이 문서와 application.yaml에도 있음 |
| 실행-HAR.cmd                    | 선택. Windows 바로가기이며 npm start로 대체 가능                         |
| .gitattributes                  | 실행에는 필수 아님. Windows/Linux 줄바꿈 일관성을 위해 유지 권장         |

현재 핵심 폴더 중 사용하지 않는 것은 없습니다. 위 선택 항목은 편의·안내 용도이며 제거 여부와 무관하게 핵심 소스는 유지해야 합니다.
