# 이상언: 프론트엔드

## 담당 범위

- **화면 전체**: 메인 흐름 리플레이 → GAP → 로드맵을 한 줄로 이어지게 개편.
- **리플레이 카드**: 연말결산식으로 한 장씩 넘기는 리플레이 카드와 애니메이션.
- **로그인과 서버 저장 연결**: 지금 브라우저(localStorage)에 저장하는 기록을 유진의 API로 옮겨요.

부담을 나누려고 **리플레이에 들어갈 문구와 하이라이트 수치는 민주가 만들어 넘겨요.** 상언은 화면과 애니메이션에 집중해요. 데이터가 오기 전엔 가짜 데이터로 만들어요.

## 손댈 파일·폴더

| 위치                                                            | 할 일                                                               |
| --------------------------------------------------------------- | ------------------------------------------------------------------- |
| `frontend/src/pages/Replay.jsx`                                 | 리플레이 카드 화면으로 개편 (지금은 지표·차트 한 페이지)            |
| `frontend/src/pages/Competency.jsx`                             | GAP 화면. `gap-result`의 `reason`·`evidence` 보여주기               |
| `frontend/src/pages/Roadmap.jsx`, `components/RoadmapTable.jsx` | 추천 이유, `unplaced`, 재설계 변경 카드(추가·삭제·이동과 이유)      |
| `frontend/src/pages/Dashboard.jsx`, `components/Layout.jsx`     | 메인 흐름(리플레이 → GAP → 로드맵) 진입과 메뉴 정리                 |
| `frontend/src/pages/` (새 `Login.jsx`)                          | 로그인 화면                                                         |
| `frontend/src/api/client.js`                                    | `/auth/login`, `/me`, `/me/records`, `/me/roadmap` 호출과 토큰 헤더 |
| `frontend/src/state/useHarState.js`                             | localStorage 저장을 서버 저장으로 바꾸거나 같이 쓰기                |
| `frontend/src/pages/Records.jsx`                                | 기록 추가·삭제를 API로 연결                                         |
| `frontend/src/styles/`                                          | 카드·애니메이션 스타일                                              |
| `frontend/tests/`                                               | 바꾼 도메인 로직이 있으면 테스트 갱신                               |

`frontend/src/domain/engine.js`는 상언 폴더지만, 유진이 `activitySemester`(비교과 날짜 문제)를 고칠 예정이라 리뷰를 부탁해요.

## 24일 중간회의까지 가져올 것

- [ ] **리플레이 카드 화면** (가짜 데이터로 OK, 넘기는 애니메이션 포함)
- [ ] **메인 흐름 시안**: 리플레이 → GAP → 로드맵으로 넘어가는 화면
- [ ] 계약 예시 파일을 그대로 읽어 그린 GAP·로드맵 화면 (진짜 API 연결 전)

## 31일까지 할 일

**12/19~21 합의와 뼈대**

- [ ] `api-responses.json`(유진), `gap-result.json`(민주), `recommendation.json`(서현)을 받는 사람으로 검토·승인
- [ ] 리플레이 하이라이트 형식을 민주와 정하기 (`gap-result`에 넣을지 별도 파일인지)
- [ ] 메인 흐름 화면 구성 스케치

**12/22~27 핵심 구현**

- [ ] 리플레이 카드 컴포넌트와 애니메이션
- [ ] GAP 화면: 역량별 현재·목표·GAP, 이유 문장과 근거 과목, `insufficient_data`일 때 안내
- [ ] 로드맵 화면: 학기별 추천 과목과 이유, 못 넣은 과목
- [ ] 재설계 변경 카드: 직무를 바꾸면 무엇이 왜 바뀌었는지
- [ ] 로그인 화면

**12/28~31 통합과 시연 준비**

- [ ] 가짜 데이터를 유진의 API로 교체, `code`로 오류 분기 (`UNAUTHORIZED`, `INSUFFICIENT_DATA` 등)
- [ ] 서로 다른 단과대 데모 학생으로 시연 흐름 끝까지 돌려 보기, 화면 버그 잡기 (트랙·과목 이름이 길어도 카드가 깨지지 않는지)
- [ ] 시연 시나리오에 맞춰 직무 변경 장면 다듬기
- [ ] 보고서용 화면 캡처

## 주고받는 데이터

| 계약                                                    | 방향              | 내 역할                                |
| ------------------------------------------------------- | ----------------- | -------------------------------------- |
| [api-responses.json](../contracts/api-responses.json)   | 유진 → 상언       | 받아요. 로그인·내 정보·기록·로드맵 API |
| [gap-result.json](../contracts/gap-result.json)         | 민주 → 서현, 상언 | 받아요. GAP 화면 문구                  |
| [recommendation.json](../contracts/recommendation.json) | 서현 → 유진, 상언 | 받아요. 로드맵·재설계 변경 카드        |
| 리플레이 하이라이트 (형식 미정)                         | 민주 → 상언       | 받아요. 리플레이 카드 내용             |

형식 설명은 [contracts README](../contracts/README.md)에 있어요.
