// 분야 탐색, 트랙 자세히, 트랙 비교에 쓰는 설명과 정리. 과목 자료는 학교 교육과정을 그대로 읽고,
// 설명 문장만 학교 소개를 쉬운 말로 줄여 쓴 것이다.
import {
  FIELDS,
  JOBS,
  TRACKS,
  courseMap,
  membership,
  passedGrade,
} from "../domain/engine.js";
import { majorCategory } from "../domain/recommendation/restrictions.js";
import { coursesIn, seasonsOf } from "./added-courses.js";
import { courseName } from "./graduation-view.js";
import { nameKey } from "./records.js";

export const FIELD_LINES = {
  data: "숫자에서 답을 찾고 싶다면.",
  ai: "스스로 배우는 기술에 관심 있다면.",
  web: "웹이나 앱을 직접 만들고 싶다면.",
  design: "보기 좋고 쓰기 편한 것에 눈이 간다면.",
  human: "역사와 이야기를 좋아한다면.",
  business: "기업과 사회가 궁금하다면.",
  engineering: "기계나 도시를 설계하고 싶다면.",
  arts: "그림이나 춤을 즐긴다면.",
  global: "다른 언어와 문화에 끌린다면.",
  life: "나만의 전공이나 사업을 꿈꾼다면.",
};
/* [배우는 내용, 이런 사람에게] */
const GUIDE = {
  data: [
    "데이터를 쌓고 분석하는 법부터 AI까지 배웁니다.",
    "숫자에서 답을 찾고 싶다면.",
  ],
  businessanalytics: [
    "경영에 필요한 데이터를 분석하는 법을 배웁니다.",
    "회사의 결정이 어떻게 내려지는지 궁금하다면.",
  ],
  industrialdata: [
    "생산과 산업 현장의 문제를 데이터로 푸는 법을 배웁니다.",
    "공장과 물류의 문제에 끌린다면.",
  ],
  digitalhuman: [
    "인문 자료를 디지털로 정리하고 분석하는 법을 배웁니다.",
    "책과 기록을 디지털로 살리고 싶다면.",
  ],
  ai: [
    "인공지능을 배우고 여러 분야에 응용합니다.",
    "스스로 배우는 기술에 관심 있다면.",
  ],
  web: [
    "웹 서비스를 설계하고 만드는 법을 배웁니다.",
    "결과를 눈에 보이는 서비스로 만들고 싶다면.",
  ],
  vr: [
    "게임과 가상현실 콘텐츠를 만드는 법을 배웁니다.",
    "가상의 세계를 직접 만들고 싶다면.",
  ],
  mobile: [
    "모바일 앱을 만드는 법을 배웁니다.",
    "손안에서 쓰는 앱에 관심 있다면.",
  ],
  security: [
    "정보와 시스템을 지키는 법을 배웁니다.",
    "해킹을 막는 기술이 궁금하다면.",
  ],
  design: [
    "사용자를 조사해 화면과 서비스를 설계합니다.",
    "쓰기 편한 서비스에 눈이 간다면.",
  ],
  visualdesign: [
    "글자와 그래픽, 브랜드를 디자인합니다.",
    "글자와 이미지로 말하는 것을 좋아한다면.",
  ],
  media: [
    "움직이는 그래픽과 화면 경험을 디자인합니다.",
    "화면 속 움직임에 눈이 간다면.",
  ],
  animation: [
    "영상과 캐릭터, 애니메이션을 만듭니다.",
    "이야기를 영상으로 보여 주고 싶다면.",
  ],
  gamegraphic: [
    "게임의 캐릭터와 배경을 디자인합니다.",
    "게임 속 세계를 그리고 싶다면.",
  ],
  interior: [
    "실내 공간을 기획하고 디자인합니다.",
    "머무는 공간을 바꾸고 싶다면.",
  ],
  vmd: [
    "매장과 전시 공간을 기획하고 디자인합니다.",
    "눈길을 끄는 매장과 전시가 궁금하다면.",
  ],
  fashiondesign: ["옷의 구성과 디자인을 배웁니다.", "옷을 직접 만들고 싶다면."],
  fashioncreative: [
    "스타일링과 미디어로 패션 콘텐츠를 만듭니다.",
    "패션을 화면과 무대로 보여 주고 싶다면.",
  ],
  historycuration: [
    "역사 자료와 문화유산을 조사하고 전시로 엮는 법을 배웁니다.",
    "박물관과 전시를 즐겨 찾는다면.",
  ],
  historycontent: [
    "역사를 이야기와 영상 콘텐츠로 만드는 법을 배웁니다.",
    "역사 속 이야기에 끌린다면.",
  ],
  knowledge: [
    "정보를 모으고 정리해 이용자에게 전하는 법을 배웁니다.",
    "책과 정보를 정리하는 것을 좋아한다면.",
  ],
  literature: [
    "문학을 읽고 문화 콘텐츠로 만드는 법을 배웁니다.",
    "글과 이야기를 좋아한다면.",
  ],
  trade: [
    "국제경제와 무역 실무, 물류를 배웁니다.",
    "나라 사이를 오가는 물건이 궁금하다면.",
  ],
  globalbusiness: [
    "해외 시장을 이해하고 국제경영을 배웁니다.",
    "해외에서 일하는 모습을 그린다면.",
  ],
  economic: [
    "경제 이론으로 기업과 정책을 분석하는 법을 배웁니다.",
    "경제 뉴스의 속뜻이 궁금하다면.",
  ],
  finance: ["금융과 투자, 보험의 원리를 배웁니다.", "돈의 흐름을 읽고 싶다면."],
  public: [
    "행정 조직과 재정, 공공문제를 푸는 법을 배웁니다.",
    "공공의 문제를 풀고 싶다면.",
  ],
  law: [
    "헌법과 행정법, 정책을 분석하는 법을 배웁니다.",
    "법과 제도가 만들어지는 과정이 궁금하다면.",
  ],
  realestate: [
    "부동산의 경제와 법, 투자와 개발을 배웁니다.",
    "땅과 건물의 가치가 궁금하다면.",
  ],
  management: [
    "마케팅과 인사, 전략까지 기업경영을 두루 배웁니다.",
    "회사를 이끄는 법에 관심 있다면.",
  ],
  accounting: [
    "재무제표와 세무, 재무관리를 배웁니다.",
    "숫자로 회사를 읽고 싶다면.",
  ],
  fashionmarketing: [
    "패션 시장을 이해하고 상품을 기획하는 법을 배웁니다.",
    "잘 팔리는 옷의 이유가 궁금하다면.",
  ],
  urban: [
    "도시와 교통을 계획하는 법을 배웁니다.",
    "살기 좋은 도시를 그리고 싶다면.",
  ],
  electronics: [
    "전자회로와 통신, 전자 시스템 설계를 배웁니다.",
    "전자기기의 속이 궁금하다면.",
  ],
  semiconductor: [
    "반도체 소자와 공정, 회로 설계를 배웁니다.",
    "작은 칩이 움직이는 원리가 궁금하다면.",
  ],
  mechanical: [
    "역학과 설계 도구로 기계를 설계하는 법을 배웁니다.",
    "움직이는 기계를 설계하고 싶다면.",
  ],
  robotics: [
    "AI로 움직이는 로봇을 설계하고 제어합니다.",
    "로봇을 직접 움직여 보고 싶다면.",
  ],
  industrial: [
    "생산과 품질, 안전을 다루며 산업 시스템을 개선합니다.",
    "더 나은 방법을 찾는 것을 즐긴다면.",
  ],
  mobility: [
    "미래의 이동 수단과 관련 기술을 배웁니다.",
    "자동차의 다음 모습이 궁금하다면.",
  ],
  orientalart: [
    "동양화의 재료와 표현을 배우며 작품을 만듭니다.",
    "먹과 한지의 느낌을 좋아한다면.",
  ],
  westernart: [
    "서양화의 재료와 표현을 배우며 작품을 만듭니다.",
    "물감으로 표현하는 것을 즐긴다면.",
  ],
  koreandance: [
    "한국무용의 기본부터 무대 공연까지 배웁니다.",
    "우리 춤의 선에 끌린다면.",
  ],
  moderndance: [
    "현대무용의 기본부터 무대 공연까지 배웁니다.",
    "몸으로 자유롭게 표현하고 싶다면.",
  ],
  ballet: ["발레의 기본부터 무대 공연까지 배웁니다.", "발레 무대를 꿈꾼다면."],
  englishcontent: [
    "영미 문학과 문화를 읽고 콘텐츠로 만드는 법을 배웁니다.",
    "영어로 된 이야기를 좋아한다면.",
  ],
  englishlanguage: [
    "영어의 구조와 언어 데이터를 다루는 법을 배웁니다.",
    "언어가 움직이는 원리가 궁금하다면.",
  ],
  koreaneducation: [
    "한국어를 가르치는 법과 교재 만드는 법을 배웁니다.",
    "한국어를 알려 주는 모습을 그린다면.",
  ],
  beautymanagement: [
    "뷰티 디자인과 매장 경영을 함께 배웁니다.",
    "아름다움을 다루는 분야에 끌린다면.",
  ],
  entrepreneur: [
    "아이디어를 사업으로 키우는 법을 배웁니다.",
    "내 사업을 꿈꾼다면.",
  ],
  selfdesigned: [
    "배우고 싶은 과목을 직접 골라 전공을 설계합니다.",
    "정해진 전공에 담기지 않는 관심이 있다면.",
  ],
};
export const learns = (id) =>
  GUIDE[id]?.[0] || `${TRACKS[id].keywords} 분야를 배웁니다.`;
export const suits = (id) => GUIDE[id]?.[1] || "";

/* 신청할 때 확인할 것. 고를 수 있는지는 판정하지 않는다. */
const GRADE = ["data", "web", "mobile", "vr"],
  SELECTED = ["ai", "security", "mobility", "literature"];
export const condition = (id) =>
  GRADE.includes(id)
    ? "성적 확인 필요"
    : SELECTED.includes(id)
      ? "선발 필요"
      : TRACKS[id].secondOnly
        ? "제2트랙만 가능"
        : "";
export const conditionNote = (id) =>
  GRADE.includes(id)
    ? "2023학번부터 컴퓨터프로그래밍 B0 이상이 필요합니다. 신청 조건은 학교 공지에서 확인해 주세요."
    : "신청할 수 있는 트랙은 소속과 선발 조건에 따라 다릅니다.";

/* ---------- 과목 ---------- */
const TYPES = [
  ["전기", "전공기초"],
  ["전필", "전공필수"],
  ["전선", "전공선택"],
];
const when = (seasons) => `${seasons.join("·")}학기`;
/* 트랙의 과목. 번호만 다르고 이름이 같은 과목은 한 번만 센다. */
const lists = new Map();
export function trackCourses(unit) {
  if (lists.has(unit)) return lists.get(unit);
  const found = new Map();
  for (const course of coursesIn(unit)) {
    const m = membership(course, unit),
      key = nameKey(course.name),
      same = found.get(key),
      seasons = seasonsOf(course, unit);
    if (same) {
      same.ids.push(course.id);
      same.seasons = [...new Set([...same.seasons, ...seasons])].sort();
      continue;
    }
    found.set(key, {
      key,
      id: course.id,
      ids: [course.id],
      name: courseName(course),
      credits: course.credits,
      category: majorCategory(m),
      year: m.year || 1,
      seasons,
    });
  }
  const list = [...found.values()]
    .map((c) => ({ ...c, when: when(c.seasons) }))
    .sort((a, b) => a.year - b.year || a.seasons[0] - b.seasons[0]);
  lists.set(unit, list);
  return list;
}
export const firstCourse = (unit) =>
  trackCourses(unit).find((c) => c.category === "전기") || null;
/* 과목마다 이수했는지, 로드맵에 있는지. */
export function courseStatus(state, plan) {
  const done = new Set(
      state.records
        .filter((r) => passedGrade(r.grade))
        .map((r) => nameKey(courseMap.get(r.course)?.name)),
    ),
    planned = new Map(
      (plan?.terms || []).flatMap((t) =>
        t.courses.map((id) => [nameKey(courseMap.get(id)?.name), t.semester]),
      ),
    );
  return (course) =>
    done.has(course.key)
      ? "done"
      : planned.has(course.key)
        ? planned.get(course.key) === state.semester
          ? "now"
          : "planned"
        : "";
}
/* 학년마다 전공기초, 전공필수, 전공선택으로 나눈다. 이수했거나 로드맵에 있는 선택 과목은 밖에 꺼내 둔다. */
export function yearSections(unit, statusOf) {
  const all = trackCourses(unit),
    open = all.length <= 10;
  return [1, 2, 3, 4].map((year) => ({
    year,
    groups: TYPES.map(([category, title]) => {
      const mine = all.filter(
          (c) => c.year === year && c.category === category,
        ),
        withStatus = mine.map((c) => ({ ...c, status: statusOf(c) })),
        fold = category === "전선" && !open;
      return {
        title,
        required: category !== "전선",
        shown: fold ? withStatus.filter((c) => c.status) : withStatus,
        folded: fold ? withStatus.filter((c) => !c.status) : [],
      };
    }).filter((g) => g.shown.length || g.folded.length),
  }));
}
/* 접은 줄에 적을 말. 이름이 짧으면 세 개, 길면 하나나 둘만 적는다. */
export function shortNames(courses, room = 26) {
  const names = [];
  for (const c of courses) {
    if (
      names.length &&
      (names.length === 3 || [...names, c.name].join(", ").length > room)
    )
      break;
    names.push(c.name);
  }
  const rest = courses.length - names.length;
  return names.join(", ") + (rest ? ` 외 ${rest}과목` : "");
}
export const bySeason = (courses) =>
  [
    ["1학기", courses.filter((c) => c.seasons.join() === "1")],
    ["2학기", courses.filter((c) => c.seasons.join() === "2")],
    ["1·2학기", courses.filter((c) => c.seasons.length === 2)],
  ].filter(([, list]) => list.length);

/* ---------- 이어지는 진로 ---------- */
const JOB_LINES = {
  culture: "문화와 이야기로 새로운 콘텐츠를 만듭니다.",
  archive: "흩어진 정보를 모아 찾기 쉽게 정리합니다.",
  language: "언어와 문화를 가르치고 소통을 돕습니다.",
  global: "해외 시장을 살펴 거래와 사업을 넓힙니다.",
  finance: "숫자와 시장의 흐름으로 결정을 돕습니다.",
  management: "시장과 고객을 살펴 사업과 마케팅을 계획합니다.",
  public: "사회의 문제를 살펴 공공서비스를 만듭니다.",
  urban: "도시와 공간이 쓰이는 방식을 계획합니다.",
  fashion: "옷과 상품을 기획하고 디자인합니다.",
  visual: "브랜드와 영상을 보기 좋게 만듭니다.",
  spatial: "사람이 머무는 공간과 전시를 설계합니다.",
  game: "게임과 가상 경험을 만듭니다.",
  electronics: "회로와 반도체를 설계하고 시험합니다.",
  robot: "움직이는 기계와 로봇을 설계합니다.",
  industrial: "생산 과정을 살펴 더 나은 방법을 찾습니다.",
  arts: "작품과 무대를 만들어 선보입니다.",
  data: "데이터에서 의미를 찾아 더 나은 결정을 돕습니다.",
  frontend: "사용자가 보는 화면을 쓰기 편하게 만듭니다.",
  ai: "모델과 알고리즘으로 새로운 기능을 만듭니다.",
  product: "사용자의 문제를 찾아 서비스의 방향을 정합니다.",
};
/* 창업·사업개발은 직무 분석에서 빼기로 해서 이어지는 진로에도 적지 않는다. */
export const careersOf = (id) =>
  Object.entries(JOBS)
    .filter(([key, j]) => JOB_LINES[key] && j.tracks.includes(id))
    .map(([key, j]) => ({ id: key, name: j.name, text: JOB_LINES[key] }));

/* ---------- 분야 ---------- */
const NEAR = {
  ai: {
    title: "AI를 배우는 트랙",
    ids: ["data", "robotics"],
    note: "IT공과대학 학생은 제1트랙으로 고를 수 있습니다.",
  },
  arts: {
    title: "그림과 영상을 배우는 트랙",
    ids: ["visualdesign", "animation"],
  },
};
const ORDER = [
  "data",
  "businessanalytics",
  "industrialdata",
  "digitalhuman",
  "web",
  "vr",
  "mobile",
  "design",
  "visualdesign",
  "media",
  "animation",
  "gamegraphic",
  "interior",
  "vmd",
  "fashiondesign",
  "fashioncreative",
];
const place = (id) => (ORDER.indexOf(id) + 1 || 99) - 1;
/* 한 분야의 트랙. 학과와 전공은 신청하는 방법이 달라 따로 묶는다. */
export function fieldGroups(field) {
  const own = Object.entries(TRACKS)
      .filter(([, t]) => t.field === field && !t.legacy && !t.special)
      .map(([id]) => id)
      .sort((a, b) => place(a) - place(b)),
    of = (kind) => own.filter((id) => TRACKS[id].kind === kind),
    name = FIELDS[field].name,
    groups = [
      { ids: of("트랙"), count: "트랙" },
      { ids: of("전공"), count: "전공" },
      {
        ids: of("학과"),
        count: "학과",
        note: of("학과").some((id) => SELECTED.includes(id))
          ? "다른 단과대 학생은 제2트랙으로 신청할 수 있습니다."
          : "",
      },
    ].filter((g) => g.ids.length);
  groups.forEach((g, i) => {
    g.title = i ? `${name}의 ${g.count}` : name;
    g.count = `${g.count} ${g.ids.length}${g.count === "학과" ? "곳" : "개"}`;
  });
  if (NEAR[field])
    groups.push({
      ...NEAR[field],
      count: `다른 분야에 있는 트랙 ${NEAR[field].ids.length}개`,
    });
  return groups;
}
export const hasTracks = (field) =>
  Object.values(TRACKS).some(
    (t) => t.field === field && t.kind === "트랙" && !t.legacy,
  );
