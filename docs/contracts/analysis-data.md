# 과목 분류와 직무 데이터

서버의 `/course-areas`, `/career-fields`, `/career-jobs`는 [정적 분류](../API.md)를 제공한다. 직무 준비 화면은 번들에 포함한 교육과정별 진로와 학생의 `analysis.experience`를 사용한다.

## 12월 24일 회의 반영

[회의록](https://app.notion.com/p/2026-12-24-43f994eadb7a81848892ff00ea72b36a) 기준으로 실습 판정은 사용하지 않는다. 창업·사업개발은 탐색과 과목 안내만 한다. 비교과와 교외 기록은 교과 집계에서 분리한다.

1. `WORK24_JOB_INFO_KEY`를 환경변수 또는 backend/.env에 설정한 환경에서 `node pipeline/analysis/work24-areas.mjs`를 실행한다. [고용24](https://www.work24.go.kr/) 직업정보 API의 직업 간 지식 중요도 33개를 확인하고, 86개 직무의 상위 8개 영역명만 outputs/analysis/work24/role-areas.json에 저장한다. 여러 직업은 동일 비중, 동점은 영역 목록 순으로 처리한 HAR 기준이다.
2. `npm.cmd run prepare:data` 또는 앱 시작 시점에 영역명을 반영한다. 새 체크아웃에 로컬 파일이 없으면 직무 비교를 보류하고 이수 과목의 대표 영역을 표시한다. 직업별 원점수와 인증키는 번들에도 포함하지 않는다.
3. Java와 브라우저는 P를 포함한 이수 과목 ID별로 한 번씩 집계한다. 1,123개 중 미분류 14개, 저신뢰 미검토 6개와 분류표 밖의 과목은 held로 보낸다. 대표 영역은 수강, 보조 영역만 있으면 접함, 이수 근거가 없는 영역은 미확인으로 표시하는 시안이다. 수강과 접함을 합쳐 한 영역당 한 번 센다.
4. 브라우저의 `roleExperience(experience, role)`가 rows, covered, missing을 반환한다. missing은 중요도 순으로 수업 기록이 확인되지 않은 영역을 담는다. 세부 직무는 이 화면의 비교용이며 기존 state.job과 분리한다. 교육과정 선택은 진로 탐색용이고 실제 신청 자격은 학사 규칙에서 판정한다.

| 파일 (`data/analysis/`) | 내용 | 고치는 방법 |
| --- | --- | --- |
| `course-areas.json` | 과목 1,123개의 지식 영역 (분류 1,109개, 판단 보류 14개) | 생성 파일. 직접 고치지 않는다 |
| `jobs.json` | 직무 87개와 분류 11개 | 생성 파일. 직접 고치지 않는다 |
| `field-jobs.json` | 앱의 관심 분야 10개와 직무를 잇는 표 (제안) | 직접 고친다 |
| `settings.json` | 회의나 확인이 끝나야 정해지는 값 | 직접 고치고 아래 명령을 다시 실행한다 |

## course-areas.json

`courses`의 키는 공통 과목 ID(예 `hsu-V024003`)다. `areas`는 지식 영역 33개의 이름이다.

| 필드 | 값 | 의미 |
| --- | --- | --- |
| `status` | `classified` / `on_hold` | `on_hold`는 강의계획서 등 근거가 부족해 분류하지 않은 과목 |
| `primary` | 영역 이름 / null | 대표 영역 1개. 학점 집계는 이 값만 쓴다 |
| `secondary` | 영역 이름 0~2개 | 함께 다루는 영역 |
| `confidence` | `high` / `low` / null | AI가 세 번 판정한 결과의 일치 여부. AI 판정이 없으면 null |
| `method` | `ai` / `human` / null | 분류를 마지막으로 정한 쪽 |
| `reviewed` | true / false / null | 사람이 확인했는지. `low`이면서 false면 화면에서 판단 보류로 다룬다 |
| `hasPractice` | true / false / null | 실습 여부. **null은 "실습 없음"이 아니라 아직 모름**이다 |
| `practiceCandidates` | A, B1, B2, C별 true / false / null | 회의에서 비교할 후보 결과. 화면에서 직접 쓰지 않는다 |
| `evidence` | 문장 / null | 강의계획서 근거 한 문장이 들어갈 자리. 지금은 모두 null |

`evidence`가 null이면 근거 문장 칸을 숨긴다. 문장이 있으면 그대로 보여 주고 '출처: 강의계획서'를 붙인다.

## jobs.json

`family`는 직무 분류 11개, `work24Match`는 고용24 직업과의 연결 정도(`direct` 직접, `similar` 근사, `weak` 약함)다. `inGap`은 직무 GAP 분석에 넣는지이며 null은 미정이다.

`jobs[].id`는 현재 엔진의 `JOBS` 키 21개와 다른 목록이다. `data`, `product`, `visual`, `game`, `robot`은 두 목록에 모두 있지만 범위가 달라서 `state.job`에 그대로 넣으면 안 된다.

## field-jobs.json

키는 `FIELDS`의 분야 ID다. `families`에 적힌 분류의 모든 직무에 `jobs`의 직무를 더한다. 한 직무가 여러 분야에 나올 수 있고, 87개 직무는 모두 한 분야 이상에 들어 있다.

```js
const link = fieldJobs.fields[fieldId];
const list = jobs.filter(
  (job) => link.families.includes(job.family) || link.jobs.includes(job.id),
);
```

## 생성 설정

`data/analysis/settings.json`을 고치고 `node pipeline/build-analysis-data.mjs`를 실행하면 두 생성 파일에 반영된다.

| 항목 | 설정 |
| --- | --- |
| 실습 판정 | `practice.rule`은 null로 유지 |
| 창업·사업개발을 GAP에서 제외 | `gapExclusion.decided`는 true, `gapExclusion.jobs`는 ["start"] |
| 근거 문장 공개 | 센터 확인 후 `evidence.publish`를 `true`로 바꾸고 `--courses=<분류 CSV>`를 붙여 실행 |

분류를 새로 만들었을 때는 `--courses=<CSV>`, 직무 표를 바꿨을 때는 `--roles=<CSV>`를 붙인다. `course-areas.json`의 `meta` 버전과 날짜는 스크립트에서 함께 고친다.

## 저장소에 올리지 않는 것

저장소가 공개라서 고용24·KNOW 원자료와 직업별 지식 중요도, 강의계획서 문장, 검토 메모와 검토자 정보, 분류 원본 CSV는 커밋하지 않는다.
