# 심유진 · AI·학습 분석

`feature/analysis`에서 작업하고 `develop`으로 PR을 보낸다.

과목·비교과 역량, 직무별 목표와 추천 직무, 학습 리플레이 통계 및 설명을 담당한다. 재학 트랙 정보와 추천 직무를 구분한다.

## 담당 경로

- `backend/src/main/java/kr/ac/hansung/har/analysis/LearningAnalysis.java`
- `frontend/src/domain/analysis/`에서 브라우저 계산을 함께 관리한다.
- `data/analysis/` 및 같은 이름의 Java 테스트 패키지

## 12월 24일 중간 시연

- [ ] 같은 학생의 직무를 두 번 바꿔 현재 점수는 유지되고 목표와 GAP이 달라지는지 보여준다. 기록이 없는 학생도 확인한다.
- [ ] [공통 예제](../contracts/README.md)로 입출력과 오류 상황을 확인한다.

## 12월 31일 완료 기준

- [ ] 가중치의 출처와 추정 근거를 기록한다. 리플레이 하이라이트와 GAP 설명을 검증하고 근거가 부족하면 판단을 보류한다.
- [ ] 테스트 결과, 데이터 출처, 직접 만든 값과 한계를 결과보고서에 남긴다.

## 전달할 내용

민주에게 scores·target·gaps, 상언에게 분석 통계와 설명을 전달한다. 분석용 가중치는 data/analysis/skills.json에 작성한다.
