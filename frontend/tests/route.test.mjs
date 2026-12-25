import test from "node:test";
import assert from "node:assert/strict";
import {
  firstEntry,
  insideSteps,
  nextEntry,
  origin,
  sameStep,
  stepEntry,
  swapEntry,
  typedEntry,
  wayOut,
} from "../src/view/route.js";
import { submenuOf } from "../src/view/student-view.js";

let n = 0;
const id = () => `e${++n}`,
  go = (now, view, more) => nextEntry(now, { id: id(), view, ...more });

test("화면 안의 단계는 같은 화면으로 세고, 나갈 때 한 번에 건너뛴다", () => {
  const home = firstEntry("home", id()),
    job = go(home, "competency"),
    role = stepEntry(job, id(), { role: "a" }),
    other = stepEntry(role, id(), { role: "b" });
  assert.equal(insideSteps(job), 0);
  assert.equal(insideSteps(other), 2);
  assert.deepEqual(origin(other), { view: "home", far: 3 });
  assert.equal(other.page, job.page);
  assert.ok(sameStep(other.trail.at(-1).step, { role: "a" }));
});
test("열린 창은 한 칸을 쓰고, 다른 화면으로 가면 그 칸을 이어받는다", () => {
  const home = firstEntry("home", id()),
    points = go(home, "points"),
    open = { ...points, layer: true };
  assert.equal(origin(open).far, 2);
  const programs = go(open, "programs");
  assert.equal(programs.layer, undefined);
  assert.equal(programs.trail.length, 2);
  // 주소를 직접 바꾸면 창의 칸이 그대로 남는다.
  const typed = typedEntry(open, { id: id(), view: "records" });
  assert.equal(typed.trail.length, 3);
  assert.deepEqual(origin(typed), { view: "points", far: 1 });
});
test("나가는 곳은 들어온 화면이고, 메뉴로 들어왔으면 상위 화면이다", () => {
  const goal = go(firstEntry("roadmap", id()), "goal"),
    compare = go(goal, "compare");
  assert.equal(wayOut(compare, "roadmap"), "goal");
  assert.equal(
    wayOut(go(goal, "compare", { menu: true }), "roadmap"),
    "roadmap",
  );
  assert.equal(wayOut(firstEntry("goal", id()), "roadmap"), "roadmap");
  assert.equal(
    wayOut(go(firstEntry("login", id()), "goal"), "roadmap"),
    "roadmap",
  );
});
test("화면을 바꿔 넣으면 앞의 기록은 그대로다", () => {
  const goal = go(firstEntry("home", id()), "goal"),
    roadmap = swapEntry(goal, { id: id(), view: "roadmap" });
  assert.deepEqual(roadmap.trail, goal.trail);
  assert.equal(origin(roadmap).view, "home");
});
test("펼친 상세 메뉴의 첫 줄은 그 메뉴의 화면이고, 학년에 없는 화면은 빠진다", () => {
  const ids = (id, semester) => submenuOf(id, { semester }).map(([to]) => to);
  assert.deepEqual(ids("roadmap", 1), []);
  for (const semester of [3, 5, 7])
    assert.equal(ids("roadmap", semester)[0], "roadmap");
  for (const semester of [1, 3, 5, 7])
    assert.equal(ids("records", semester)[0], "records");
  assert.ok(ids("roadmap", 5).includes("tracks"));
  assert.ok(!ids("roadmap", 7).includes("tracks"));
});
