# 김민주 · 추천·로드맵

`feature/recommendation`에서 작업하고 `develop`으로 PR을 보낸다.

전공 조합, 수강 제한, 개설 학기, 과목·비교과 추천과 재설계 이유를 담당한다. 학교 자료와 자체 권장 순서를 구분한다.

## 담당 경로

- `backend/src/main/java/kr/ac/hansung/har/recommendation/RoadmapPlanner.java`
- `frontend/src/domain/recommendation/`에서 브라우저 계산을 함께 관리한다.
- `data/recommendation/` 및 같은 이름의 Java 테스트 패키지

## 12월 24일 중간 시연

- [x] 같은 학생의 목표 직무를 바꿔 추천 과목과 학기 배치의 차이를 시연한다. 이수 과목 중복과 학점 초과를 확인한다.
- [x] [공통 예제](../contracts/README.md)로 입출력과 오류 상황을 확인한다.
- 결과와 자체 규칙: [추천 기록](../../data/recommendation/README.md)

## 12월 31일 완료 기준

- [ ] 각 학기 학점 상한, 실제 재학 트랙 유지, 마감된 비교과, IPP 등 신청 제한, 재설계 전후 차이를 검증한다.
- [ ] 테스트 결과, 데이터 출처, 직접 만든 값과 한계를 결과보고서에 남긴다.

## 전달할 내용

유진의 gaps와 서현의 학생 상태를 받아 roadmap을 상언과 서현에게 넘긴다. 공식 선수과목만 data/recommendation/prerequisites.json에 기록한다.

## 전교 적용 점검

- [ ] 대표 5개 교육과정에서 전공필수, 개설 학기, 상한, 중복과 미배치 사유를 대조한다. 현재 원본의 선수과목 목록은 모두 비어 있다. 권장 순서를 공식 선수 조건으로 강제하지 않는다. 재설계 시 기존 계획과 비교해 추가·삭제·이동을 구분한다.
