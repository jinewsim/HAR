import test from "node:test";
import assert from "node:assert/strict";
import { JOBS, defaultState } from "../src/domain/engine.js";
import {
  courseExperience,
  roleExperience,
} from "../src/domain/analysis/experience.js";
import { CAREER_DATA, COURSE_AREAS } from "../src/data/official-data.js";
import {
  GOAL_ROLES,
  areaRows,
  areasReady,
  goalFor,
  josa,
  learnedRoles,
  ownRoles,
  roleFamilies,
  roleFields,
  searchRoles,
  strongAreas,
  strongRoles,
  taskText,
} from "../src/view/job-view.js";

const enrolled = (primary, secondary, more = {}) => ({
  ...defaultState(),
  semester: 4,
  enrollment: {
    primary,
    secondary,
    source: "manual",
    confirmedAt: "2026-12-01T00:00:00Z",
  },
  ...more,
});
const role = (id) => CAREER_DATA.roles.find((r) => r.id === id);

test("조사는 받침과 숫자를 읽는 소리에 맞춘다", () => {
  assert.equal(josa("해석", "을", "를"), "해석을");
  assert.equal(josa("설계", "을", "를"), "설계를");
  assert.equal(josa("객체지향언어1", "이", "가"), "객체지향언어1이");
  assert.equal(josa("객체지향언어2", "이", "가"), "객체지향언어2가");
  assert.ok(CAREER_DATA.roles.every((r) => taskText(r).endsWith("다룹니다.")));
});
test("이어지는 직무는 트랙이면 둘로, 한 전공이면 이름표 없이 묶는다", () => {
  const two = ownRoles(enrolled("data", "web"));
  assert.deepEqual(
    two.groups.map((g) => g.label.text),
    ["제1트랙", "제2트랙"],
  );
  const mixed = ownRoles(enrolled("data", "ai"));
  assert.equal(mixed.home, "트랙");
  const one = ownRoles(enrolled("ai", "ai"));
  assert.equal(one.home, "전공");
  assert.equal(one.groups.length, 1);
  assert.equal(one.groups[0].label, null);
});
test("이어지는 직무가 없으면 까닭을 알려 준다", () => {
  const none = { ...defaultState(), semester: 4, enrollment: undefined };
  assert.match(ownRoles({ ...none, homeUnit: "" }).reason, /재학 트랙/);
  assert.match(
    ownRoles({ ...none, homeUnit: "", track: "selfdesigned" }).reason,
    /자기설계전공/,
  );
  const first = { ...none, semester: 1, homeUnit: "컴퓨터공학부" };
  const own = ownRoles({ ...first, track: "auto", secondaryTrack: "auto" });
  assert.deepEqual(own.groups, []);
  assert.match(own.reason, /고르기 전/);
});
test("직무를 확정할 때 가까운 로드맵 목표가 다르면 함께 바꿀지 묻는다", () => {
  const ids = Object.values(GOAL_ROLES).flat();
  assert.ok(Object.keys(GOAL_ROLES).every((id) => JOBS[id]));
  assert.ok(ids.every((id) => role(id)));
  assert.equal(new Set(ids).size, ids.length);
  const s = enrolled("data", "web", { job: "data" });
  assert.equal(goalFor(role("front"), s), "frontend");
  assert.equal(goalFor(role("data"), s), null);
  // 가까운 목표가 없거나, 내 트랙에서 고를 수 없거나, 1학년이면 묻지 않는다.
  assert.equal(goalFor(role("hotel"), s), null);
  assert.equal(goalFor(role("fd"), s), null);
  assert.equal(goalFor(role("front"), { ...s, enrollment: undefined }), null);
  assert.equal(goalFor(role("front"), { ...s, semester: 1 }), null);
});
test("전체 직무와 관심 분야는 빠지는 직무 없이 묶는다", () => {
  const ids = roleFamilies().flatMap((f) => f.roles.map((r) => r.id));
  assert.equal(ids.length, CAREER_DATA.roles.length);
  assert.equal(new Set(ids).size, ids.length);
  const fields = roleFields(
    enrolled("data", "web", { interests: ["소프트웨어"] }),
  );
  assert.equal(fields[0].name, "소프트웨어");
  assert.ok(fields[0].chosen);
  assert.equal(
    new Set(fields.flatMap((f) => f.roles.map((r) => r.id))).size,
    CAREER_DATA.roles.length,
  );
  const beauty = fields.filter((f) => f.roles.some((r) => r.id === "hair"));
  assert.deepEqual(
    beauty.map((f) => f.name),
    ["서비스·창업"],
  );
  const mine = new Set(CAREER_DATA.pathways.web);
  assert.ok(mine.has(fields[0].roles[0].id));
});
test("직무 찾기는 이름이 맞는 것을 먼저, 같으면 내 트랙을 앞에 둔다", () => {
  const data = role("data");
  assert.equal(searchRoles("분석", [data])[0], data);
  assert.equal(searchRoles("데이터 분석")[0], data);
  assert.deepEqual(searchRoles("  "), []);
  assert.deepEqual(searchRoles("없는직무이름"), []);
});

const [main, side] = Object.entries(COURSE_AREAS).find(
    ([, a]) => a.length > 1,
  )[1],
  course = Object.keys(COURSE_AREAS).find(
    (id) => COURSE_AREAS[id][0] === main && COURSE_AREAS[id].includes(side),
  ),
  sample = { ...role("data"), areas: [main, side, "없는 영역"] },
  record = { id: "r1", course, semester: 2, grade: "A" },
  state = { ...defaultState(), records: [record] },
  experience = courseExperience([course]);

test("영역마다 단계에 맞는 문장과 과목을 보여 준다", () => {
  const rows = areaRows(roleExperience(experience, sample, []), state);
  assert.deepEqual(
    rows.map((r) => r.stage),
    ["이수", "접함", "미확인"],
  );
  assert.match(rows[0].text, /에서 배웠습니다\.$/);
  assert.match(rows[0].done[0].text, /^1학년 2학기 · 이 영역을 주로/);
  assert.match(rows[1].text, /에서 함께 다뤘습니다\.$/);
  assert.equal(rows[2].text, "관련 수업 기록이 없습니다.");
  assert.equal(rows[2].done.length + rows[2].next.length, 0);
});
test("앞으로 들을 과목은 로드맵의 학기와 함께 보여 준다", () => {
  const terms = [{ semester: 7, courses: [course] }],
    rows = areaRows(roleExperience(courseExperience([]), sample, terms), state);
  assert.match(rows[0].text, /[이가] 로드맵에 있습니다\.$/);
  assert.equal(rows[0].next[0].text, "4학년 1학기에 들을 예정입니다.");
});
test("배운 것과 잘했던 과목으로 찾기는 영역 자료가 있는 직무만 센다", () => {
  const roles = [sample, { ...role("start"), areas: undefined }];
  assert.equal(areasReady([roles[1]]), false);
  assert.equal(areasReady(roles), true);
  const learned = learnedRoles(experience, roles);
  assert.equal(learned.length, 1);
  assert.equal(learned[0].count, 1);
  assert.deepEqual(strongAreas(state), [main]);
  assert.equal(
    strongAreas({ records: [{ ...record, grade: "B+" }] }).length,
    0,
  );
  assert.equal(strongRoles([main], roles).length, 1);
});
