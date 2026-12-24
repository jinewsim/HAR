import assert from "node:assert/strict";
import test from "node:test";
import { TRACKS } from "../src/domain/engine.js";
import {
  homeUnitGroups,
  sharedCourses,
  trackGroups,
} from "../src/view/track-options.js";

const id = (name) => Object.keys(TRACKS).find((k) => TRACKS[k].name === name);
const all = (groups) => groups.flatMap((g) => g.options.map((o) => o.value));

test("제2트랙은 제1트랙과 공통 과목이 많은 트랙부터 보여 준다", () => {
  const data = id("빅데이터트랙"),
    [top] = trackGroups({ second: true, other: data });
  assert.equal(top.label, "제1트랙과 가까운 트랙");
  assert.ok(top.options.some((o) => o.value === id("웹공학트랙")));
  const counts = top.options.map((o) => sharedCourses(data, o.value));
  assert.deepEqual(
    counts,
    [...counts].sort((a, b) => b - a),
  );
  assert.match(top.options[0].hint, /^공통 과목 \d+개$/);
});
test("제1트랙은 소속 학부의 트랙을 먼저 보여 준다", () => {
  const [top] = trackGroups({ homeUnit: "컴퓨터공학부" });
  assert.equal(top.label, "내 소속에서 고르는 트랙");
  assert.ok(
    top.options.every((o) => TRACKS[o.value].faculty === "컴퓨터공학부"),
  );
});
test("고른 트랙이 추천에 없으면 추천 바로 위에 따로 보여 준다", () => {
  const other = id("빅데이터트랙"),
    far = id("AI응용학과"),
    groups = trackGroups({ second: true, other, current: far, legacy: false });
  assert.deepEqual(
    groups.slice(0, 2).map((g) => g.label),
    ["지금 고른 트랙", "제1트랙과 가까운 트랙"],
  );
  assert.equal(all(groups).filter((v) => v === far).length, 1);
  const close = groups[1].options[0].value;
  assert.equal(
    trackGroups({ second: true, other, current: close })[0].label,
    "제1트랙과 가까운 트랙",
  );
});
test("소속이 없으면 기록한 과목으로 찾고, 아무 자료도 없으면 추천을 만들지 않는다", () => {
  const [plain] = trackGroups({});
  assert.notEqual(plain.label, "기록한 과목과 가까운 트랙");
  assert.equal(plain.options[0].hint, undefined);
});
test("모든 트랙이 한 번씩만 나오고 고를 수 없는 트랙은 빠진다", () => {
  for (const second of [false, true])
    for (const other of ["", ...Object.keys(TRACKS)])
      for (const homeUnit of ["", "사회과학부", "없는 학부"]) {
        const list = all(
          trackGroups({ second, other, homeUnit, current: id("AI응용학과") }),
        );
        assert.equal(new Set(list).size, list.length);
        assert.ok(!other || !list.includes(other));
        const wanted = Object.keys(TRACKS).filter(
          (k) => k !== other && (second || !TRACKS[k].secondOnly),
        );
        assert.equal(list.length, wanted.length);
      }
});
test("소속 목록은 예전에 적은 이름도 잃지 않는다", () => {
  assert.ok(all(homeUnitGroups("컴퓨터공학부")).includes("컴퓨터공학부"));
  assert.equal(
    all(homeUnitGroups("컴공")).filter((v) => v === "컴공").length,
    1,
  );
  const list = all(homeUnitGroups(""));
  assert.equal(new Set(list).size, list.length);
});
