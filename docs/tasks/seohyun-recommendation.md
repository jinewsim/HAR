# 우서현: 추천·로드맵

## 담당 범위

- **직무별로 달라지는 추천**: 같은 학생이라도 희망 직무에 따라 추천 과목이 실제로 달라지게. 트랙 이름으로 분기하지 않고 가중치·GAP·공식 교과 데이터만으로 계산해서, 66개 트랙·전공·학과 어디서나 같은 로직이 돌게 해요.
- **제약 조건**: 학기당 학점 상한, 이미 들은 과목 중복 제외, 선수과목, 권장 학년.
- **재설계 변경 이유**: 직무·트랙·기록·학점 상한이 바뀌었을 때 무엇이 추가·삭제·이동됐고 왜인지.

**민주님 가중치를 기다리지 마세요.** 첫날부터 `course-competency.json`의 예시 값으로 개발하고, 확정 값이 오면 파일만 바꿔요.

## 손댈 파일·폴더

| 위치                                                                    | 할 일                                                                                                                                                                                                            |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/src/main/java/kr/ac/hansung/har/recommendation/` (새로)        | 추천 패키지. CONTRIBUTING에서 서현 담당으로 정한 곳이에요                                                                                                                                                        |
| `backend/.../advisor/NativeAdvisorEngine.java`                          | 지금 추천 로직(`roadmap()`, `Choice`, `automaticSecondary`)이 여기 있어요. 새 패키지로 옮기거나 호출하도록 바꿀 때 유진에게 리뷰 요청                                                                            |
| `backend/.../advisor/AdvisorService.java`, `api/AdvisorController.java` | `POST /roadmaps`가 새 추천을 쓰도록 연결 (유진과 같이)                                                                                                                                                           |
| `backend/src/test/java/kr/ac/hansung/har/` (새 테스트)                  | 직무만 바꿨을 때 결과가 달라지는지 테스트                                                                                                                                                                        |
| `docs/contracts/recommendation.json`                                    | 계약 소유자. 유진·상언 승인받아 확정                                                                                                                                                                             |
| `frontend/src/domain/engine.js`의 `recommend`, `projected`              | 읽기만. 지금 엔진의 동작 참고 (상언 담당 폴더)                                                                                                                                                                   |
| `data/hansung-official.json`의 `prereq`                                 | 지금 1,123과목 전부 비어 있어요. 전체를 손으로 채울 수는 없으니 기본은 `prereqPolicy: "warn"`으로 두고, 공식 로드맵에 나온 것과 이름으로 알 수 있는 것(예: 객체지향언어1 → 2)만 채우는 방법을 민주·유진과 정해요 |

**지금 문제**: 현재 엔진은 데모 학생에게 `data`(데이터 분석가)와 `ai`(AI 엔지니어)를 넣으면 추천 과목이 완전히 같아요.

## 24일 중간회의까지 가져올 것

- [ ] **같은 학생에 직무만 바꿨을 때 추천 과목이 실제로 달라지는 결과표**. [README](README.md)의 대표 트랙 5개에서 각각 직무 2개 이상 (예: `data` ↔ `ai`, `management` ↔ `finance`)
- [ ] 그 결과를 `recommendation.json` 형식(`roadmap`, `redesign`)으로 내보낸 파일
- [ ] 적용한 제약 규칙 목록 (`CREDIT_LIMIT`, `PREREQ`, `RECOMMENDED_YEAR`, `NO_DUPLICATE`)

## 31일까지 할 일

**12/19~21 합의와 뼈대**

- [ ] `course-competency.json`을 민주와 확정 (**12/20까지**), 받는 사람으로 승인
- [ ] `recommendation.json`을 유진·상언과 확정
- [ ] 유진과 결정: 추천을 Spring에서 계산할지, 결과 파일을 유진이 읽을지
- [ ] 예시 가중치로 개발 시작

**12/22~27 핵심 구현**

- [ ] GAP이 큰 역량을 채우는 과목에 점수를 더 주는 추천 점수 (`reason.code = FILL_GAP`)
- [ ] 학점 상한 지키기, 이미 이수한 과목 빼기, 선수과목 미이수면 빼거나 경고(`prereqPolicy`), 그 학기에 열리지 않는 과목 빼기(`offerings`)
- [ ] 못 넣은 과목은 `unplaced[]`에 이유와 함께
- [ ] 과목마다 화면에 보일 추천 이유 한 문장 (`reason.text`, 해요체)
- [ ] 재설계: 이전 계획과 새 계획 비교 → `changes[]` (`added`/`removed`/`moved`)와 이유, 한 줄 요약
- [ ] 계획 후 예상 준비도 `forecast` (지금 `projection()` 활용)

**12/28~31 통합과 시연 준비**

- [ ] 민주의 확정 가중치로 다시 돌려서 결과표 갱신
- [ ] 유진의 `/me/roadmap` 저장과 연결, 상언 화면에서 변경 이유 확인
- [ ] 대표 트랙 5개 결과표를 다시 돌려서 어느 단과대에서도 "직무 변경 → 로드맵 변화"가 나오는지 확인
- [ ] 시연용 데모 학생(서로 다른 단과대 2~3명)에서 변화가 눈에 띄게 나오는지 확인
- [ ] 보고서용 "추천은 이렇게 계산해요" 설명 한 단락

## 주고받는 데이터

| 계약                                                          | 방향              | 내 역할                                   |
| ------------------------------------------------------------- | ----------------- | ----------------------------------------- |
| [course-competency.json](../contracts/course-competency.json) | 민주 → 서현       | 받아요. 추천 점수 재료                    |
| [gap-result.json](../contracts/gap-result.json)               | 민주 → 서현, 상언 | 받아요. `gap`·`level`로 추천 우선순위     |
| [recommendation.json](../contracts/recommendation.json)       | 서현 → 유진, 상언 | 만들어요. 유진이 저장하고 상언이 보여줘요 |

형식 설명은 [contracts README](../contracts/README.md)에 있어요.
