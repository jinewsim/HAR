# HAR API 계약

기준은 현재 구현한 로컬 Spring Boot입니다. 기계가 읽는 원본은 `api/openapi.json`이며, 이 문서는 호출 목적과 예외를 설명합니다. API 변경 시 계약과 테스트를 함께 수정합니다.

기본 주소: `http://127.0.0.1:8080/api/v1`. Vite 프록시 주소는 `http://127.0.0.1:5173/api/v1`입니다. `GET /api/openapi.json`으로 원본 명세를 읽을 수 있습니다.

| 메서드 | 경로             | 동작                                 | React 사용                                         |
| ------ | ---------------- | ------------------------------------ | -------------------------------------------------- |
| GET    | /health          | 서비스·저장·외부 연결 상태           | 앱 시작 시 로컬 연결 확인                          |
| GET    | /catalog         | 출처·직무·역량·분류·개수             | 독립 클라이언트용, 현재 화면은 번들 공개 자료 사용 |
| GET    | /tracks          | 트랙·전공·학과 검색                  | 독립 클라이언트용                                  |
| GET    | /tracks/{id}     | 원문 출처와 상세                     | 독립 클라이언트용                                  |
| GET    | /courses         | 공식 교과 검색                       | 독립 클라이언트용                                  |
| GET    | /programs        | 수집 시점 비교과 공고 32개           | 독립 클라이언트용                                  |
| POST   | /analysis        | 현재 역량·GAP·평점·이수학점          | 통합 /advice로도 제공                              |
| POST   | /roadmaps        | 학기별 두 전공 교과 추천             | 통합 /advice로도 제공                              |
| POST   | /graduation      | 전공·교양·포인트 참고 현황           | 통합 /advice로도 제공                              |
| POST   | /advice          | 분석·추천·졸업·포인트·예상 지표 묶음 | 상태 변경 시 사용                                  |
| POST   | /imports/preview | 학교 내역 연결·경고·선택 초안        | 현재 검토창은 브라우저에서 계산                    |

## 입력과 응답

분석 요청은 `{ "state": ... }`입니다. 전체 합성 예시는 `api/examples/advice-request.json`입니다. 미리보기는 `state`, `capture`, 선택 `defaultTerm`을 받습니다. `StudentState`와 `SchoolCapture` 정의는 OpenAPI에 있습니다. 실제 학번·비밀번호·쿠키를 넣지 않습니다.

성공 형식은 `{ "data": 결과, "meta": { "apiVersion": "1.0", "basis": "HAR rule-based prototype" } }`입니다. 내부 Set인 `completed`는 HTTP에서 문자열 배열로 반환합니다. GPA는 반올림하지 않은 계산값이며 화면에서 소수 둘째 자리까지 버립니다.

`/tracks`는 `q`, `college`, `kind`, `page`, `pageSize`를 받습니다. `/courses`는 `q`, `track`, `page`, `pageSize`를 받습니다. 페이지는 1부터, 기본 크기는 50, 최대 100입니다. 응답은 `items`, `page`, `pageSize`, `total`입니다. 일치 결과가 없으면 200과 빈 배열입니다. 없는 상세 트랙은 404입니다. `kind=트랙`은 기존 트랙 자료도 포함하므로 `legacy`를 확인합니다.

## 오류

오류는 `{ "status": 422, "code": "INVALID_STATE", "message": "..." }` 형식입니다. 화면 분기는 `code`를 사용합니다.

| 상태 | 코드·상황                                             |
| ---- | ----------------------------------------------------- |
| 400  | MALFORMED_JSON, INVALID_PAGINATION, INVALID_PARAMETER |
| 403  | ORIGIN_DENIED, INVALID_HOST                           |
| 404  | NOT_FOUND, TRACK_NOT_FOUND                            |
| 405  | METHOD_NOT_ALLOWED                                    |
| 413  | BODY_TOO_LARGE · 2MiB 초과                            |
| 415  | UNSUPPORTED_MEDIA_TYPE · JSON 필요                    |
| 422  | INVALID_STATE, INVALID_INPUT                          |
| 500  | INTERNAL_ERROR                                        |

## 인증·저장·외부 연동

현재 API는 로컬 개발용이며 127.0.0.1에 바인딩합니다. JWT·세션·사용자 계정·DB·학생 레코드 CRUD는 미구현입니다. 기존 허용 Origin은 127.0.0.1/localhost의 5173과 8080입니다. 포트를 바꾸면 Vite와 필터도 함께 수정합니다. 인증이 없는 서버를 외부에 공개하는 배포 구성은 포함하지 않습니다.

학교 공식 API와 LLM API를 호출하지 않습니다. 현재 학교 내역은 사용자가 복사한 표와 저장한 HAR JSON으로 가져옵니다. 개인 데이터를 보내는 외부 API 예시는 제공하지 않습니다.
