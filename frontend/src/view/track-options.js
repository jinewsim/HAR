import { COURSES, TRACKS } from "../domain/engine.js";
/* 트랙을 고르는 목록의 순서. 관련 있는 트랙을 맨 위에 모으고, 나머지는 가까운 학부부터 보여 준다.
   근거는 학교 교육과정에 함께 들어 있는 과목 수, 소속 학부, 학생이 기록한 과목뿐이다. */
const byId = new Map(COURSES.map((c) => [c.id, c]));
const shared = new Map();
/* 두 트랙의 교육과정에 모두 들어 있는 과목 수. */
export function sharedCourses(a, b) {
  const key = [a, b].sort().join("|");
  if (!shared.has(key))
    shared.set(
      key,
      COURSES.filter((c) => c.units?.includes(a) && c.units.includes(b)).length,
    );
  return shared.get(key);
}
const inUnit = (t, unit) => !!unit && (t.faculty === unit || t.name === unit);
/* 새로 추천할 수 있는 트랙. 예전 트랙과 절차가 따로 있는 전공은 추천하지 않는다. */
const usable = (id, second, from) => {
  const t = TRACKS[id];
  return (
    !t.legacy &&
    id !== "selfdesigned" &&
    (second || !t.secondOnly) &&
    (!t.special || t.college === TRACKS[from]?.college)
  );
};
const option = (id, count, text) => ({
  value: id,
  label: TRACKS[id].name,
  hint: count > 0 ? `${text} ${count}개` : undefined,
});
/* 고른 트랙과 같은 학부이거나 겹치는 과목이 여럿인 트랙. */
function near(from, second, not, max = 5) {
  return Object.keys(TRACKS)
    .filter((id) => id !== from && id !== not && usable(id, second, from))
    .map((id) => ({
      id,
      count: sharedCourses(from, id),
      same: TRACKS[id].faculty === TRACKS[from].faculty,
    }))
    .filter((x) => x.same || x.count >= 2)
    .sort((a, b) => b.count - a.count || b.same - a.same)
    .slice(0, max)
    .map((x) => option(x.id, x.count, "공통 과목"));
}
/* 트랙 비교에서 나란히 볼 만한 트랙. 겹치는 과목이 많은 트랙과 같은 분야의 다른 학부 트랙을 번갈아 놓는다. */
export function nearTracks(from) {
  const ids = Object.keys(TRACKS).filter(
      (id) => id !== from && usable(id, true, from) && !TRACKS[id].secondOnly,
    ),
    deep = near(from, true, "", 4)
      .map((o) => o.value)
      .filter((id) => ids.includes(id)),
    wide = ids.filter(
      (id) =>
        TRACKS[id].field === TRACKS[from].field &&
        TRACKS[id].kind === "트랙" &&
        !deep.includes(id),
    ),
    rest = ids.filter((id) => TRACKS[id].college === TRACKS[from].college),
    out = [];
  for (let i = 0; i < 4; i++) out.push(deep[i], wide[i]);
  return [...new Set([...out, ...rest])].filter(Boolean).slice(0, 5);
}
function recorded(records) {
  const counts = {};
  for (const r of records || [])
    for (const unit of byId.get(r.course)?.units || [])
      if (TRACKS[unit]) counts[unit] = (counts[unit] || 0) + 1;
  return counts;
}
/* 아직 기준이 될 트랙이 없을 때는 소속 학부, 그다음은 기록한 과목을 본다. */
function own({ homeUnit, records, second, not }) {
  const counts = recorded(records),
    ids = Object.keys(TRACKS).filter((id) => id !== not),
    order = (a, b) => (counts[b] || 0) - (counts[a] || 0),
    show = (id) => option(id, counts[id], "기록한 과목"),
    mine = ids.filter(
      (id) =>
        !TRACKS[id].legacy &&
        id !== "selfdesigned" &&
        (second || !TRACKS[id].secondOnly) &&
        inUnit(TRACKS[id], homeUnit),
    );
  if (mine.length) {
    // 기록한 과목 수가 모두 같으면 고르는 데 도움이 되지 않으므로 적지 않는다.
    const same = new Set(mine.map((id) => counts[id] || 0)).size === 1;
    return {
      label: "내 소속에서 고르는 트랙",
      options: mine.sort(order).map((id) => (same ? option(id, 0) : show(id))),
    };
  }
  const top = ids
    .filter((id) => counts[id] >= 2 && usable(id, second))
    .sort(order)
    .slice(0, 4);
  return { label: "기록한 과목과 가까운 트랙", options: top.map(show) };
}
export function trackGroups({
  second = false,
  other = "",
  current = "",
  homeUnit = "",
  records = [],
  empty = false,
  legacy = true,
}) {
  const base = TRACKS[other],
    mine = own({ homeUnit, records, second, not: other });
  let top =
    second && base
      ? { label: "제1트랙과 가까운 트랙", options: near(other, true) }
      : mine;
  if (!top.options.length)
    top = base
      ? {
          label: `${second ? "제1트랙" : "제2트랙"}과 가까운 트랙`,
          options: near(other, second),
        }
      : mine;
  /* 목록은 고른 값이 보이는 자리에서 열린다. 고른 트랙이 아래쪽에 있으면 추천이 가려지므로 맨 위에 둔다. */
  const picked = new Set(top.options.map((o) => o.value)),
    now = TRACKS[current] && !picked.has(current) && current !== other,
    home = Object.values(TRACKS).find((t) => inUnit(t, homeUnit)),
    from = (second && base) || home || base,
    rest = new Map();
  for (const [id, t] of Object.entries(TRACKS)) {
    if (id === other || picked.has(id) || (!second && t.secondOnly)) continue;
    if (now && id === current) continue;
    // 예전 트랙은 지금 그 트랙에 있는 학생에게만 보여 줄 수 있다.
    if (t.legacy && !legacy && id !== current) continue;
    const label = t.legacy ? "예전 트랙" : t.faculty,
      rank = t.legacy
        ? 4
        : t.faculty === from?.faculty
          ? 0
          : t.college === from?.college
            ? 1
            : t.special
              ? 3
              : 2;
    if (!rest.has(label)) rest.set(label, { label, rank, options: [] });
    rest.get(label).options.push({ value: id, label: t.name });
  }
  return [
    ...(empty
      ? [{ label: "", options: [{ value: "", label: "아직 등록하지 않음" }] }]
      : []),
    ...(now
      ? [
          {
            label: "지금 고른 트랙",
            options: [{ value: current, label: TRACKS[current].name }],
          },
        ]
      : []),
    ...(top.options.length ? [top] : []),
    ...[...rest.values()].sort((a, b) => a.rank - b.rank),
  ];
}
/* 소속은 제1트랙 순서를 정하는 기준이라 학교에 있는 이름 가운데서 고르게 한다. */
export function homeUnitGroups(current) {
  const groups = new Map();
  for (const t of Object.values(TRACKS)) {
    if (t.legacy || t.secondOnly) continue;
    const name = t.special ? t.name : t.faculty,
      names = groups.get(t.college) || new Set();
    groups.set(t.college, names.add(name));
  }
  const known = [...groups.values()].some((names) => names.has(current));
  return [
    {
      label: "",
      options: [
        { value: "", label: "미정" },
        ...(current && !known ? [{ value: current, label: current }] : []),
      ],
    },
    ...[...groups].map(([label, names]) => ({
      label,
      options: [...names].map((name) => ({ value: name, label: name })),
    })),
  ];
}
