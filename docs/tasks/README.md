# HAR 담당자와 작업 경로

| 담당자 | 브랜치 | 업무 | 담당 폴더 |
| --- | --- | --- | --- |
| [우서현](seohyun-backend.md) | `feature/backend` | 백엔드·학사 관리 | `academic/` |
| [심유진](yujin-analysis.md) | `feature/analysis` | AI·학습 분석 | `analysis/` |
| [김민주](minju-recommendation.md) | `feature/recommendation` | 추천·로드맵 | `recommendation/` |
| [이상언](sangeon-frontend.md) | `feature/frontend` | 프론트엔드·UI/UX | `frontend/src` 화면·스타일·API·상태 |

위 세 도메인 폴더는 다음 세 경로에 같은 이름으로 있다.

- `backend/src/main/java/kr/ac/hansung/har/` 아래는 Spring 계산
- `frontend/src/domain/` 아래는 브라우저 계산
- `data/` 아래는 도메인별 입력

서현은 Java의 `api/`, `catalog/`, `config/`, `roadmap/`(공개 저장), `advisor/SchoolImportPreview.java`도 맡는다. 공개 추천 순위와 학기 배치는 민주가 맡는다. 새 로그인·학생 저장 기능은 서현이 `auth/`, `student/` 아래에 추가한다.

공통 경로는 `advisor/AdvisorContext.java`, `advisor/NativeAdvisorEngine.java`, `domain/core.js`, `domain/engine.js`, `domain/student-context.js`, `frontend/src/data/`, 학교 원본과 빌드 도구다. 공통 변경은 관련 담당자와 리뷰한다.

## 일정

- 12/24 각자 가상 학생으로 기능 시연 및 데이터 형식 확인
- 12/27 전체 연결 테스트 목표
- 12/31 기능 개발 마무리
- 1/1~3 보고서·시연 점검, 1/4 제출

[데이터 전달 예제](../contracts/README.md) · [협업 방법](../../CONTRIBUTING.md)
