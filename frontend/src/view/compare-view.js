// 트랙 비교 화면의 조합과 달라지는 과목을 정리한다.
import { TRACKS, courseMap, passedGrade } from "../domain/engine.js";
import { studentContext } from "../domain/student-context.js";
import { graduationTracks } from "./graduation-view.js";
import { nameKey } from "./records.js";
import { chosenPair, fieldOf, trackPairs } from "./student-view.js";
import { learns, suits, trackCourses } from "./track-guide.js";
import { nearTracks } from "./track-options.js";

export const pairKey = (p) => `${p.primary}+${p.secondary || ""}`;
const samePair = (a, b) =>
  [a.primary, a.secondary].sort().join() ===
  [b.primary, b.secondary].sort().join();
export const tracksOf = (p) =>
  [...new Set([p.primary, p.secondary])].filter(Boolean);
const has = (p, id) => tracksOf(p).includes(id);

/* 한 트랙에 짝지어 볼 만한 트랙. 제2트랙으로만 고를 수 있으면 뒤에 놓는다. */
function around(id, not = []) {
  if (TRACKS[id].secondOnly)
    return ["management", "web", "visualdesign"].map((x) => ({
      primary: x,
      secondary: id,
    }));
  return nearTracks(id)
    .filter((x) => !not.includes(x))
    .map((x) => ({ primary: id, secondary: x }));
}
/* 처음 놓을 두 조합과 목록에서 고를 조합. 빈칸 없이 시작한다. */
export function startPairs(state, advice, track) {
  const c = studentContext(state),
    unique = (list) =>
      list.filter((p, i) => list.findIndex((x) => samePair(x, p)) === i);
  if (!c.firstYear) {
    const mine = graduationTracks(state, advice.roadmap),
      now = { primary: mine[0], secondary: mine[1] || null, now: true },
      near = around(mine[0], mine),
      asked =
        TRACKS[track] && !mine.includes(track)
          ? [{ primary: mine[0], secondary: track }]
          : [];
    return {
      now,
      first: now,
      second: asked[0] || near[0],
      list: unique([...asked, ...near]).slice(0, 5),
    };
  }
  const field = fieldOf(state),
    chosen = chosenPair(state),
    fit = trackPairs(field, state.homeUnit).map(({ primary, secondary }) => ({
      primary,
      secondary,
    })),
    asked = TRACKS[track]
      ? unique([...fit.filter((p) => has(p, track)), ...around(track)])
      : [],
    start = asked.length
      ? asked
      : unique([
          ...(chosen ? [chosen] : []),
          ...fit,
          ...around(chosen?.primary || fit[0]?.primary || "data"),
        ]);
  return {
    now: null,
    first: start[0],
    second: start[1],
    list: unique([...start.slice(0, 2), ...fit, ...asked]).slice(0, 5),
  };
}
/* 두 조합에 모두 있는 트랙. */
export const commonTrack = (a, b) =>
  tracksOf(a).find((id) => has(b, id)) || null;
const LINES = {
  "data+web": "분석한 결과를 웹 서비스로 만드는 법까지 배웁니다.",
  "data+businessanalytics": "데이터로 경영의 문제를 푸는 법까지 배웁니다.",
  "data+mobile": "분석한 결과를 모바일 앱에 담는 법까지 배웁니다.",
  "data+industrialdata": "데이터로 생산 현장의 문제를 푸는 법까지 배웁니다.",
};
/* 두 조합에서 달라지는 쪽의 트랙. 같은 트랙이 없으면 제2트랙을 본다. */
export const changing = (pair, common) =>
  tracksOf(pair).find((id) => id !== common) || pair.primary;
export const pairLearns = (pair, common) =>
  LINES[`${pair.primary}+${pair.secondary}`] || learns(changing(pair, common));
export const pairSuits = (pair, common) => suits(changing(pair, common));

/* 겹치는 과목 수. 과목 번호가 달라도 이름이 같으면 같은 과목으로 센다. */
export function overlap(pair) {
  const [a, b] = tracksOf(pair).map(
      (id) => new Set(trackCourses(id).map((c) => c.key)),
    ),
    both = b ? [...a].filter((k) => b.has(k)).length : 0;
  return {
    first: a.size - both,
    both,
    second: b ? b.size - both : 0,
    all: a.size + (b ? b.size - both : 0),
    single: !b,
  };
}
const needed = (id) => trackCourses(id).filter((c) => c.category !== "전선");
/* 꼭 듣는 과목을 학년마다 나란히 놓고, 두 조합이 모두 듣는 과목은 따로 모은다. */
export function differences(a, b) {
  const common = commonTrack(a, b),
    column = (pair) =>
      tracksOf(pair)
        .filter((id) => id !== common)
        .flatMap(needed)
        .filter((c, i, l) => l.findIndex((x) => x.key === c.key) === i),
    [left, right] = [column(a), column(b)],
    keys = (list) => new Set(list.map((c) => c.key)),
    [inLeft, inRight] = [keys(left), keys(right)],
    shared = [
      ...(common ? needed(common) : []).filter(
        (c) => !inLeft.has(c.key) && !inRight.has(c.key),
      ),
      ...left.filter((c) => inRight.has(c.key)),
    ],
    only = (list, other) => (year) =>
      list.filter((c) => c.year === year && !other.has(c.key));
  return {
    years: [1, 2, 3, 4]
      .map((year) => ({
        year,
        left: only(left, inRight)(year),
        right: only(right, inLeft)(year),
      }))
      .filter((y) => y.left.length || y.right.length),
    shared: shared.sort((x, y) => x.year - y.year),
  };
}

/* ---------- 2학년부터: 이어지는 학점 ---------- */
const major = (r) => !["교필", "선필교", "자율"].includes(r.category);
/* 이수한 전공을 조합의 두 트랙에 한 번씩만 나눈다. 원래 트랙이 조합에 있으면 그대로 둔다.
   현재 조합은 졸업요건과 같은 숫자가 나오도록 기록된 트랙으로만 센다. */
function assign(ids, pair, unitOf) {
  const units = tracksOf(pair),
    out = Object.fromEntries(units.map((u) => [u, []]));
  for (const id of ids) {
    const course = courseMap.get(id),
      own = unitOf(id) || course?.unit,
      unit = units.includes(own)
        ? own
        : pair.now
          ? null
          : units.find((u) => course?.units?.includes(u));
    if (unit) out[unit].push(course);
  }
  return out;
}
const credits = (list) => list.reduce((n, c) => n + c.credits, 0);
export function carried(pair, state) {
  const records = state.records.filter((r) => passedGrade(r.grade) && major(r)),
    units = assign(
      [...new Set(records.map((r) => r.course))],
      pair,
      (id) => records.find((r) => r.course === id)?.unit,
    ),
    parts = tracksOf(pair)
      .map((id) => ({ id, credits: credits(units[id]) }))
      .filter((p) => p.credits > 0);
  return {
    total: parts.reduce((n, p) => n + p.credits, 0),
    text: parts.length
      ? `${parts.map((p) => `${TRACKS[p.id].name} ${p.credits}학점`).join(", ")}입니다.`
      : "이어지는 전공 학점이 아직 없습니다.",
  };
}
/* 바뀌는 트랙의 전공필수와 전공선택(36학점)을 얼마나 채웠는지. 한 전공만 이수하면 78학점이다. */
export function progressOf(pair, unit, state, plan) {
  const single = tracksOf(pair).length === 1,
    records = state.records.filter((r) => passedGrade(r.grade) && major(r)),
    counts = (course) =>
      single ||
      !trackCourses(unit).some(
        (c) => c.category === "전기" && c.key === nameKey(course.name),
      ),
    sum = (ids, unitOf) =>
      credits(
        (assign([...new Set(ids)], pair, unitOf)[unit] || []).filter(counts),
      ),
    target = single ? 78 : 36,
    value = Math.min(
      target,
      sum(
        records.map((r) => r.course),
        (id) => records.find((r) => r.course === id)?.unit,
      ),
    ),
    planned = Math.min(
      target - value,
      sum(
        plan.terms.flatMap((t) => t.courses),
        (id) => plan.terms.find((t) => t.units?.[id])?.units[id],
      ),
    );
  return { value, planned, target, left: target - value - planned, single };
}
