# 과목 분류와 직무 데이터 (제안 v0.1.0)

과목이 어떤 지식 영역을 다루는지, 관심 분야를 고르면 어떤 직무로 이어지는지를 담은 정적 파일이다. 서버의 `/course-areas`, `/career-fields`, `/career-jobs`가 이 값을 보내 준다([API](../API.md)). 아직 화면에 연결하지 않았고, 현재 `analysis.scores` 계산도 바꾸지 않는다. 담당은 심유진이고 서현·민주·상언이 받아서 쓴다.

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

## 정해진 뒤 바꾸는 값

`data/analysis/settings.json`을 고치고 `node pipeline/build-analysis-data.mjs`를 실행하면 두 생성 파일에 반영된다.

| 정할 것 | 바꿀 값 |
| --- | --- |
| 실습 판정 기준 | `practice.rule`을 `"A"`, `"B1"`, `"B2"`, `"C"` 중 하나로. B1과 B2는 결과 파일을 먼저 `--practice=<CSV>`(열: `code,B1,B2`)로 넣어야 한다 |
| 창업·사업개발을 GAP에서 제외 | 빼면 `gapExclusion.decided`를 `true`로, 넣으면 `gapExclusion.jobs`를 `[]`로 |
| 근거 문장 공개 | 센터 확인 후 `evidence.publish`를 `true`로 바꾸고 `--courses=<분류 CSV>`를 붙여 실행 |

분류를 새로 만들었을 때는 `--courses=<CSV>`, 직무 표를 바꿨을 때는 `--roles=<CSV>`를 붙인다. `course-areas.json`의 `meta` 버전과 날짜는 스크립트에서 함께 고친다.

## 저장소에 올리지 않는 것

저장소가 공개라서 고용24·KNOW 원자료와 직업별 지식 중요도, 강의계획서 문장, 검토 메모와 검토자 정보, 분류 원본 CSV는 커밋하지 않는다.
