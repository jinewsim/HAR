// 팀 자체 기준(학교 자료 아님): 과목명으로 별도 신청·선발이 필요한 과목을 찾는다.
// IPP(일학습병행), 인턴십·프리인턴십, 현장실습, 상상더학기 과목이 해당한다.
// backend RoadmapPlanner.RESTRICTED와 같은 규칙이다.
export const RESTRICTED_PATTERN = /IPP|인턴십|현장실습|상상더학기/i;
export const restrictedCourse = (c) => RESTRICTED_PATTERN.test(c?.name || "");
export const RESTRICTED_TEXT = {
  placed:
    "전공필수라 계획에 넣었지만 별도 신청·선발이 필요해요. 학과 공지를 확인해 주세요.",
  excluded:
    "별도 신청·선발이 필요한 과목이라 자동 배치에서 뺐어요. 원하면 직접 추가해 주세요.",
};

// 학과 홈페이지 원본은 이수 구분을 "전공필수"처럼 풀어 쓴 곳이 있다(AI응용학과).
// 추천 순위와 점검에서는 줄임말로 맞춰 읽는다. 원본 데이터는 바꾸지 않는다.
const CATEGORY_ALIASES = {
  전공필수: "전필",
  전공기초: "전기",
  전공선택: "전선",
  "전선(상호)": "전선",
};
export const majorCategory = (m) =>
  CATEGORY_ALIASES[m?.category] || m?.category || "";
