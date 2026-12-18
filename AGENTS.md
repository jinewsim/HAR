# HAR 작업 지침

작업 전에 `git status -sb`로 브랜치와 기존 변경을 확인한다. [분담표](docs/tasks/README.md)와 해당 담당자의 체크리스트, [데이터 계약](docs/contracts/README.md)을 읽는다. 기존 사용자 변경을 보존한다.

## 소유 범위

- `feature/backend` 우서현 — academic, Spring API·저장·배포, 학생 예제, 학교 내역, 졸업·포인트
- `feature/analysis` 심유진 — analysis, 직무·역량, GAP, 리플레이와 분석 근거
- `feature/recommendation` 김민주 — recommendation, 트랙·과목·비교과 추천, 학기 배치, 재설계
- `feature/frontend` 이상언 — React 화면·상태·스타일·API 연결

도메인 코드는 Java의 `kr/ac/hansung/har/<도메인>`, `frontend/src/domain/<도메인>`, `data/<도메인>`에 둔다. Java `roadmap/`은 공개 저장 API다. 새 추천 계산은 `recommendation/`에 둔다.
공통 엔진은 연결과 검증에 사용한다. 다른 담당자의 코드를 바꿀 때 필요한 변경만 하고 PR에 영향 범위와 리뷰 대상을 적는다.

## 구현 및 검증

- 분석·학사·추천 변경은 Java와 브라우저 계산을 함께 검증한다. UI에서 같은 공식을 다시 만들지 않는다.
- 학교 원본, 팀 추정치, 가상 학생을 구분한다. 실제 학번, 성적표, 비밀번호, 토큰을 커밋하지 않는다. 출처 URL과 기준 학기를 기록한다.
- `frontend/src/data/official-data.js`와 `data/advisor-catalog.json`은 생성 파일이다. 원본을 바꾸고 `npm.cmd run prepare:data`로 재생성한다. 추적 중인 카탈로그 변경도 함께 검토한다.
- 계약 변경은 요청·응답 예제, 관련 테스트, API 문서를 함께 수정한다. `drafts/`는 미구현 설계다. 테스트를 통과시키기 위해 결과 예시를 임의로 바꾸지 않는다.
- 최초 설치는 Node 22.12 이상과 JDK 21에서 `npm.cmd --prefix frontend ci`를 사용한다. 검증은 루트에서 `npm.cmd test`와 `npm.cmd run build`로 한다. 새 Node 테스트 파일은 `scripts/check.mjs`에도 등록한다.
- 기능 브랜치에서 `develop`으로 PR을 보낸다. `main`에 직접 푸시하거나 배포하지 않는다. 리뷰 및 병합은 [협업 규칙](CONTRIBUTING.md)을 따른다.
