import test from "node:test";
import assert from "node:assert/strict";
import { ALL, EXTRA, FULL, PALE, Stream } from "../src/view/stream.js";

const path = (x, y, ends, more) => ({
    x,
    y,
    width: 1129,
    bend: 0.05,
    ends: ends.map(([x, y]) => ({ x, y })),
    ...more,
  }),
  run = (s, seconds, moving = true) => {
    for (let t = 0; t < seconds; t += 0.016) s.step(0.016, moving);
  },
  ready = (grey = false) => {
    const s = new Stream();
    s.tone(grey, "home");
    s.aim(path(300, 90, [[800, 40]]));
    run(s, 3);
    return s;
  },
  part = (s, a, b) => {
    const list = s.points.filter((p) => s.along(p) >= a && s.along(p) < b);
    return list.reduce((sum, p) => sum + p.hue, 0) / list.length;
  },
  seen = (s) => s.points.flatMap((p) => s.place(p) || []);

test("페이지가 바뀌어도 점은 옆으로 움직이지 않고, 새 글자 자리는 바로 비운다", () => {
  const s = ready(),
    points = [...s.points],
    before = points.map((p) => p.u);
  s.aim(path(420, 90, [[800, 60]]));
  assert.ok(points.every((p, i) => p === s.points[i] && p.u === before[i]));
  assert.ok(seen(s).every((at) => at.x > 420));
  // 글이 짧은 화면으로 가면 새로 열린 자리는 천천히 채운다.
  run(s, 1);
  s.aim(path(250, 90, [[800, 60]]));
  assert.ok(seen(s).every((at) => at.x > 420));
  run(s, 1);
  assert.ok(seen(s).some((at) => at.x < 300));
});
test("높이는 지금 자리에서 이어서 옮기고, 도중에 또 바꿔도 튀지 않는다", () => {
  const s = ready(),
    at = () => s.points.map((p) => s.place(p)?.y),
    jump = (a, b) =>
      Math.max(...a.map((y, i) => (y && b[i] ? Math.abs(y - b[i]) : 0)));
  let was = at();
  s.aim(path(300, 220, [[800, 60]]));
  assert.ok(jump(was, at()) < 0.001);
  run(s, 0.15);
  was = at();
  s.aim(path(300, 90, [[800, 40]]));
  assert.ok(jump(was, at()) < 0.001);
  run(s, 2);
  assert.ok(s.points.every((p) => p.d === 0));
  assert.equal(s.reveal.value, 1);
});
test("높이를 옮기는 동안 글자 위에는 점이 지나가지 않는다", () => {
  const s = ready();
  // 홈처럼 길은 글 아래에서 시작하고 제목과 설명은 450까지 이어진다.
  s.aim(path(120, 226, [[800, 60]], { clear: 450, bend: 0.45 }));
  for (let t = 0; t < 1.5; t += 0.016) {
    assert.ok(seen(s).every((at) => at.x > 450 || at.y > 180));
    s.step(0.016);
  }
  assert.ok(seen(s).some((at) => at.x < 200));
});
test("같은 화면에서 확정하면 왼쪽부터 파랗게 번지고, 되돌리면 오른쪽부터 돌아간다", () => {
  const s = ready(true);
  assert.equal(part(s, 0, 1), 0);
  s.tone(false, "home");
  run(s, 0.5);
  assert.ok(part(s, 0, 0.2) > 0.9);
  assert.ok(part(s, 0.7, 1) < 0.1);
  run(s, 2);
  assert.equal(part(s, 0, 1), 1);
  s.tone(true, "home");
  run(s, 0.5);
  assert.ok(part(s, 0.8, 1) < 0.1);
  assert.ok(part(s, 0.05, 0.3) > 0.9);
  run(s, 2);
  assert.equal(part(s, 0, 1), 0);
  run(s, 0.5, false);
  assert.equal(s.busy(), false);
});
test("화면을 옮겨 색이 달라질 때는 번지지 않고 함께 바뀐다", () => {
  const s = ready(true);
  s.tone(false, "points");
  assert.equal(s.front, null);
  run(s, 0.2);
  assert.ok(Math.abs(part(s, 0, 0.3) - part(s, 0.7, 1)) < 0.05);
});
test("회색에서는 점이 적고 파랗게 물든 만큼 나타난다", () => {
  const grey = seen(ready(true)).length,
    blue = seen(ready()).length;
  assert.ok(Math.abs(grey - PALE) < PALE * 0.15);
  assert.ok(Math.abs(blue - FULL) < FULL * 0.15);
});
test("흐름이 없는 화면에서는 바로 사라지고, 이수로 늘어난 점은 되돌리면 사라진다", () => {
  const s = ready(),
    before = seen(s).length;
  s.pulse();
  run(s, 2);
  assert.ok(seen(s).length > before + EXTRA * 0.5);
  s.unpulse();
  run(s, 2);
  assert.equal(s.points.length, ALL);
  s.hide();
  assert.equal(seen(s).length, 0);
  assert.equal(s.busy(), false);
  // 다시 나타날 때는 새 화면의 자리에서 바로 보인다.
  s.aim(path(100, 90, [[700, 40]]));
  assert.ok(s.points.every((p) => p.d === 0));
});
test("움직임을 줄이면 옮기는 과정 없이 끝난 모습만 보인다", () => {
  const s = ready(true);
  s.aim(path(120, 226, [[800, 60]]));
  s.tone(false, "home");
  s.settle();
  assert.equal(s.busy(), false);
  assert.ok(s.points.every((p) => p.d === 0 && p.hue === 1));
  assert.ok(seen(s).length > FULL * 0.8);
});
