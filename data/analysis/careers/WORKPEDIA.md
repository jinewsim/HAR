# 비IT 계열 직업정보 보강 v3

[한국직업정보시스템 안내](https://www.work.go.kr/consltJobCarpa/srch/jobInfoSrch/srchJobInfo.do)에서 연결하는 [임금직업포털 워크피디아](https://www.wagework.go.kr/pt/b/a/retrieveOccpSrchByJobCare.do)의 직업별 하는 일과 업무특성 지식 탭을 사용했다. 고용24 채용공고나 기업별 요구 빈도는 수집하지 않았다. 지식 중요도와 수준 백분위는 포털에서 제공하는 직업 정보다. 학생 점수나 필수 지식의 합격선으로 사용하지 않는다.

## 범위와 결과

기존 87개 직무 중 소프트웨어·데이터를 제외한 72개를 검색했다. 검색 결과의 직업명과 업무를 검토해 [HAR 직무 54개와 공식 직업 60개](workpedia-roles.csv)를 연결했다. 일부 직업은 직무의 일부만 대표한다. 수행직무 493개 구간은 원문 줄바꿈 등에 따라 분리한 수다. 직업마다 지식 33개의 설명과 중요도·수준 백분위를 수집했다. 지식 중요도 상위 세 항목은 참고용이며 동점에서는 원래 순서를 따른다.

2026년 1·2학기 교과목 1,123개 중 원문 1,108개를 분석했다. [팀의 연결 표현](workpedia-terms.txt)은 공식 직업코드 뒤 네 자리, 수행직무 표현, 수업 표현, 과목명·공통 해설·해당 분반 맥락 순이다. 단서가 양쪽에 있는 경우에만 MiniLM 코사인 유사도 0.38 이상에서 가장 높은 근거 한 쌍을 남겼다. 지식명만으로 연결하지 않는다. 이 규칙은 일부 업무만 포괄하므로 미검출을 역량 부족으로 해석할 수 없다.

- 28개 HAR 직무에서 115과목에 공식 직업 근거 120건을 연결했다. 서로 다른 과목·HAR 직무 쌍 119건 중 신규 77건, 기존 근거 보완 42건이다.
- 전체 후보 과목은 230개에서 293개로 늘었다. 나머지 815개는 원문에서 근거를 찾지 못했고 15개는 원문이 없다.
- v2의 links와 status를 보존했다. v3에서 workpedia는 별도 직업 근거이며 화면용 통합 상태는 combinedStatus다. 신규 연결에 NCS 코드를 임의로 부여하지 않았다.

## 검증

[사전 선정한 12과목 24쌍](workpedia-check.csv)에서 관련 주제 7/12가 12/12로 늘고 비관련 12쌍은 모두 제외됐다. [추가 AI 검토](workpedia-review.csv)는 첫 125개 직업 연결 중 위 표본 과목을 제외한 신규 후보 20건을 시드 245로 추출했다. 13건은 관련, 4건은 부분 근거, 3건은 제외로 판단했다. 공간 배치와 시각 편집, 발레 음악 활용과 실연, 일반 네일케어와 제거 시술을 구분하도록 수정했다. 같은 기준이 적용된 다른 후보도 재계산했다. 선정과 판정에 AI가 참여했으므로 사람의 독립 평가와 전체 정확도 추정은 남아 있다.

## 재실행

기존 분석 환경, ncs-map-v2.json 및 학교 자료를 사용한다. 저장소 루트에서 PowerShell로 실행한다. 수집기는 기존 로컬 응답을 재사용한다.

1. ./pipeline/analysis/workpedia.ps1
2. ./pipeline/analysis/workpedia.ps1 -Details
3. python pipeline/analysis/workpedia.py
4. python pipeline/analysis/check_workpedia.py

outputs/analysis/careers 아래 workpedia-jobs.csv, workpedia-knowledge.csv, workpedia-links.csv, workpedia-check.csv 및 ncs-map-v3.csv와 JSON을 생성한다. 원문과 생성물은 로컬에 유지한다. 공개 페이지의 자료가 갱신되면 표본과 직업코드 연결을 다시 검토한다.
