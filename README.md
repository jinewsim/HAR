# HAR HSU Academic Replay

[팀별 담당 폴더](docs/tasks/README.md) · [전달 형식과 예제](docs/contracts/README.md) · [브랜치와 PR](CONTRIBUTING.md) · [AI 작업 지침](AGENTS.md)

한성대학교의 학습 이력, 전공트랙 탐색, 직무 역량 GAP과 두 전공 로드맵을 제공하는 **React + Spring Boot 웹앱 프로토타입**입니다. 개인 기록은 브라우저에 저장하며, 사용자가 검토해 공개한 로드맵 구조만 로컬 서버에 별도로 저장합니다. 서버의 분석·추천·졸업요건 계산은 Java이며 백엔드 실행에 Node가 필요하지 않습니다.

## 구현 목표와 유지할 차별성

개발 목표는 진로로드맵 1순위 필수 기능을 완성하는 것입니다. 이 과정에서 HAR의 원래 차별성을 유지합니다.

- 필수 기반: 1~4학년 로드맵, 교과·비교과·교외활동과 이수내역, 졸업요건, 학기 모니터링, 대표 로드맵과 최종 포트폴리오.
- HAR 차별성: 학습 리플레이, 희망 직무 역량 GAP과 설명, 맞춤형 전공트랙·교과·비교과 추천, 이력·목표 변경에 따른 동적 재설계.
- 정리 대상: 중복 메뉴·중복 코드·사용하지 않는 코드·임시 산출물. 리플레이·GAP·맞춤 추천 기능을 단순히 필수 요구 목록에 없다는 이유로 삭제하지 않습니다.

현재 전체 요구사항이 완료된 것은 아닙니다. 구현 상태와 남은 범위는 개발 안내를 따릅니다. 실제 AI API·학교 공식 시스템 자동 연계도 별도 미구현 항목으로 구분합니다.

## 실행

전체 개발 환경은 Node.js 22.12 이상과 JDK 21이 필요합니다. 최초 설치에는 npm·Gradle 저장소에 접속할 수 있어야 합니다.

```powershell
Set-Location C:\HSU-ADVISOR
npm.cmd --prefix frontend ci
npm.cmd start
```

React: http://127.0.0.1:5173 · Spring: http://127.0.0.1:8080/api/v1/health

종료는 Ctrl+C입니다. `실행-HAR.cmd`는 같은 시작 명령의 Windows 바로가기입니다.

백엔드는 JDK 21만으로 독립 실행할 수 있습니다. Gradle Wrapper를 포함하며 공개 카탈로그와 OpenAPI를 JAR에 넣습니다.

```powershell
Set-Location C:\HSU-ADVISOR\backend
.\gradlew.bat test bootJar
java -jar build/libs/hsu-advisor-backend-1.1.0.jar
```

## 구조

```text
frontend/  React 화면·상태·브라우저 계산·데이터 모듈·테스트
backend/   Spring Boot API·Java 분석·추천·졸업요건·테스트
data/      공식 자료 원본과 백엔드 공개 카탈로그
pipeline/  공개 자료 검증·브라우저 모듈·서버 카탈로그 갱신
scripts/   전체 실행·테스트·Gradle 호출·HTTP 확인 도구
docs/      개발 안내·API 계약·OpenAPI·합성 요청 예시
```

## 검사와 빌드

```powershell
npm.cmd test               # 프론트 로직 + Spring 테스트
npm.cmd run build          # 공개 자료 준비 + React 빌드
node scripts/smoke-api.mjs # 두 서버 실행 후 실제 HTTP·프록시 확인
```

현재 자료는 2026-12-01 조사 기준 **82개 탐색 항목·교과 1,123개·비교과 공고 32개**입니다. 학교 내역은 표 붙여넣기 또는 HAR JSON을 검토해 가져옵니다. 학교 공식 API·SSO·서버 DB·실제 AI API는 미구현이며, 추천은 탐색용 규칙 모델입니다. 최종 졸업 판정은 학교에서 확인합니다.

- [개발 안내](docs/DEVELOPMENT.md): 구조·데이터·학교 가져오기·환경·테스트·역할·현재 범위
- [API 계약](docs/API.md): 엔드포인트·입출력·오류·인증 범위
- [OpenAPI](docs/api/openapi.json) · [실행 가능한 HTTP 예시](docs/api/requests.http)

폴더와 API·문서 분리 방식은 [AppBTI](https://github.com/LATE-BL00MER/AppBTI)를 참고했습니다. 서비스 로직은 HAR 기준으로 작성했습니다.

진로로드맵 공개·추천은 직무별 HAR 예시와 사용자 공개 계획의 탐색·추천·미리보기·개인화 적용을 제공합니다. 대표 계획 공개는 명시적으로 검토·동의한 후 등록하며 로컬 서버 범위에서 공유됩니다.

1학년은 관심 트랙 탐색, 2학년부터는 프로필에 직접 등록한 재학 트랙 기준으로 추천·전공 현황을 제공합니다. 희망 직무나 비교 트랙을 바꿔도 재학 트랙은 유지됩니다. 미등록 트랙은 자동 추정하지 않으며 학교 로그인 연동은 아직 없습니다.
