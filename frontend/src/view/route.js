/* 방문 기록의 한 칸. 화면(page) 안에서 단계(step)만 바뀌어도 한 칸이 된다.
   trail은 브라우저의 방문 기록을 그대로 따라간다. 어디로 몇 칸 돌아갈지 여기서 센다. */
const LIMIT = 60;
const mark = ({ id, page, view, step }) => ({ id, page, view, step });
const trailOf = (now) => [
  ...now.trail,
  mark(now),
  // 창을 열어 둔 채 주소를 바꾸면 창이 쓰던 한 칸도 남는다.
  ...(now.layer ? [mark(now)] : []),
];

export const firstEntry = (view, id) => ({
  id,
  page: id,
  view,
  intent: null,
  step: null,
  menu: true,
  trail: [],
});
/* 새 화면. 창이 쓰던 칸은 새 화면이 이어받으므로 세지 않는다. */
export const nextEntry = (now, { id, view, intent = null, menu = false }) => ({
  id,
  page: id,
  view,
  intent,
  step: null,
  menu,
  trail: trailOf({ ...now, layer: false }).slice(-LIMIT),
});
/* 주소를 직접 바꿨을 때. */
export const typedEntry = (now, { id, view }) => ({
  ...firstEntry(view, id),
  trail: trailOf(now).slice(-LIMIT),
});
/* 지금 화면을 다른 화면으로 바꾼다. 앞의 기록은 그대로다. */
export const swapEntry = (now, { id, view, intent = null, menu = false }) => ({
  ...firstEntry(view, id),
  intent,
  menu,
  trail: now.trail,
});
export const stepEntry = (now, id, step) => ({
  ...now,
  id,
  step,
  layer: false,
  trail: trailOf({ ...now, layer: false }).slice(-LIMIT),
});

/* 이 화면 안에서 지나온 칸의 수. 열린 창도 한 칸이다. */
export function insideSteps(now) {
  let n = 0;
  while (now.trail.at(-1 - n)?.page === now.page) n++;
  return n + (now.layer ? 1 : 0);
}
/* 이 화면에 들어오기 전에 보던 화면과, 거기까지의 칸 수. */
export function origin(now) {
  const n = insideSteps({ ...now, layer: false }),
    from = now.trail.at(-1 - n);
  return from ? { view: from.view, far: n + 1 + (now.layer ? 1 : 0) } : null;
}
export const sameStep = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/* 화면을 떠날 때 갈 곳. 다른 화면에서 들어왔으면 그 화면으로, 메뉴로 들어왔으면 상위 화면으로 간다. */
export function wayOut(now, parent) {
  const from = origin(now);
  return from && !now.menu && from.view !== "login" ? from.view : parent;
}
