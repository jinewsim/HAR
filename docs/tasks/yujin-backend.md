# 심유진: 백엔드 + 통합

## 담당 범위

- **백엔드**: 간단한 로그인, 학업 기록·로드맵을 저장하는 DB와 API. 테이블은 4~5개만 만들어요.
- **통합**: 28일부터 팀 전체 결과물을 합쳐서 전체 흐름이 도는지 확인해요. merge는 승인 1명이면 누구나 해요.
- **데모 데이터**: 시연용 학생 계정과 학업 기록.
- **보고서·시연**: 결과보고서 정리와 시연 시나리오.

백엔드 범위를 줄인 대신 주인이 없던 데모 데이터·보고서·통합을 맡아요.

## 손댈 파일·폴더

| 위치                                                                     | 할 일                                                                       |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| `backend/build.gradle`                                                   | DB·보안 의존성 추가 (예: Spring Data JPA, H2 파일 DB)                       |
| `backend/src/main/resources/application.yaml`                            | DB 연결 설정 추가                                                           |
| `backend/src/main/java/kr/ac/hansung/har/auth/` (새로)                   | 로그인, 토큰 발급·검사                                                      |
| `backend/src/main/java/kr/ac/hansung/har/user/` (새로)                   | 사용자 엔티티, `GET/PATCH /me`                                              |
| `backend/src/main/java/kr/ac/hansung/har/record/` (새로)                 | 학업 기록 엔티티, `GET/POST/DELETE /me/records`                             |
| `backend/src/main/java/kr/ac/hansung/har/roadmap/`                       | 로드맵 저장 추가 (`PublicRoadmapService.java` 옆에), `GET/POST /me/roadmap` |
| `backend/src/main/java/kr/ac/hansung/har/api/ApiErrors.java`             | 새 오류 코드 (`INVALID_CREDENTIALS`, `UNAUTHORIZED` 등)                     |
| `backend/src/main/java/kr/ac/hansung/har/config/LocalRequestFilter.java` | 인증 헤더 처리와 충돌 없는지 확인                                           |
| `backend/src/test/java/kr/ac/hansung/har/ApiContractTest.java`           | 새 엔드포인트 응답 형식 테스트                                              |
| `docs/api/openapi.json`, `docs/API.md`, `docs/api/requests.http`         | 구현한 API 옮겨 적기                                                        |
| `docs/contracts/api-responses.json`                                      | 계약 소유자. 상언 승인받아 `confirmed`로                                    |

## 24일 중간회의까지 가져올 것

- [ ] ERD (테이블 4~5개: 사용자, 학업 기록, 로드맵, 필요하면 활동·세션)
- [ ] API 명세: `docs/contracts/api-responses.json` 확정본 + `docs/api/openapi.json` 반영
- [ ] 로그인과 학업 기록 저장이 **실제로 동작하는 상태** (`requests.http`로 시연 가능)

## 31일까지 할 일

**12/19~21 합의와 뼈대**

- [ ] `api-responses.json`을 상언과 맞춰 `confirmed`로 바꾸기
- [ ] 서현과 결정: 추천을 Spring에서 계산할지, 서현이 만든 결과 파일을 읽을지 (contracts README "아직 정하지 않은 것")
- [ ] DB 선택과 ERD 초안
- [ ] 다른 사람 계약 PR(`course-competency`, `gap-result`, `recommendation`) 리뷰
- [ ] 시연 환경 결정: Vercel은 프론트만 배포하니 Spring·DB를 시연 노트북에서 띄울지 따로 호스팅할지 정하기. 호스팅하면 `LocalRequestFilter`(localhost만 허용)와 CORS도 같이 바꿔야 해요

**12/22~27 핵심 구현**

- [ ] `POST /auth/login` (간단한 세션 또는 토큰)
- [ ] `GET /me`, `PATCH /me` (희망 직무 `jobId`, 트랙, 학기당 학점 상한)
- [ ] `GET /me/records`, `POST /me/records`, `DELETE /me/records/{id}`
- [ ] `GET /me/roadmap`, `POST /me/roadmap` (서현의 추천 결과를 저장·반환, 재설계 시 `redesign` 포함)
- [ ] 기록 부족이면 `INSUFFICIENT_DATA` 오류로 응답
- [ ] `ApiContractTest`에 새 엔드포인트 테스트 추가, `npm test` 통과

**12/28~31 통합과 시연 준비**

- [ ] 민주·서현·상언 결과물을 `main`에 합치고 전체 흐름(로그인 → 리플레이 → GAP → 로드맵) 확인
- [ ] 비교과 활동 날짜가 엉뚱한 학기로 들어가는 문제 해결 (`frontend/src/domain/engine.js`의 `activitySemester`, 상언에게 리뷰 요청)
- [ ] 데모 학생 데이터 채우기: **서로 다른 단과대** 학생 2~3명(예: 빅데이터트랙, 기업경영트랙, 시각디자인트랙), 직무를 바꾸면 로드맵이 확실히 달라지는 학생 1명 포함. 실제 이름·학번은 쓰지 않아요
- [ ] 시연 시나리오 확정 (직무 변경 → 로드맵 재설계 장면, 다른 단과대 학생으로 바꿔도 되는 장면 필수)
- [ ] 결과보고서 초안 (뺀 범위는 "향후 계획"으로). 1/4 마감 전에 다듬기

## 주고받는 데이터

| 계약                                                    | 방향              | 내 역할                                       |
| ------------------------------------------------------- | ----------------- | --------------------------------------------- |
| [api-responses.json](../contracts/api-responses.json)   | 유진 → 상언       | 만들어요. 상언이 화면에서 이 형식만 보고 개발 |
| [recommendation.json](../contracts/recommendation.json) | 서현 → 유진       | 받아서 `/me/roadmap`에 저장·반환              |
| [gap-result.json](../contracts/gap-result.json)         | 민주 → 서현, 상언 | 로드맵 응답의 `gap`에 그대로 넣어요           |

형식 설명은 [contracts README](../contracts/README.md)에 있어요.
