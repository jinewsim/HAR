import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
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
} from "../view/route.js";

export const Route = createContext(null);

/* 칸마다 스크롤과 펼친 것을 기억한다. 적던 내용도 들어갈 수 있어 브라우저에 저장하지 않는다. */
const memory = new Map(),
  keep = (id) => {
    if (!memory.has(id)) memory.set(id, { ui: {} });
    return memory.get(id);
  };
export const forgetRoutes = () => memory.clear();
let count = Date.now();
const newId = () => (count++).toString(36);

function createRoute(resolve, setEntry) {
  const route = { now: null },
    layers = [];
  let moving = null, // 뒤로 가는 중. 끝나면 then을 한다.
    timer;
  const show = (entry, more) => {
    route.now = entry;
    setEntry({ ...entry, news: null, y: 0, ...more });
  };
  const write = (method, entry) => history[method](entry, "", `#${entry.view}`);
  const pop = (n, then) => {
    moving = { then };
    history.go(-n);
  };
  const saveScroll = () => (keep(route.now.id).y = scrollY);

  route.start = () => {
    history.scrollRestoration = "manual";
    let entry = history.state;
    if (!entry?.trail) {
      entry = firstEntry(resolve(location.hash.slice(1)), newId());
      history.replaceState(entry, "");
    }
    route.now = entry;
    return { ...entry, news: null, y: entry.y ?? 0 };
  };
  /* 브라우저의 뒤로 가기와 앞으로 가기, 주소 바꾸기. */
  route.popped = () => {
    const was = route.now,
      planned = moving,
      entry = history.state;
    moving = null;
    if (!entry?.trail) {
      saveScroll();
      const typed = typedEntry(was, {
        id: newId(),
        view: resolve(location.hash.slice(1)),
      });
      history.replaceState(typed, "");
      show(typed);
      return;
    }
    if (entry.id !== was.id) saveScroll();
    route.now = entry;
    if (planned?.then) planned.then(entry);
    else if (entry.id !== was.id) show(entry, { y: keep(entry.id).y ?? 0 });
    else if (!planned && was.layer && !entry.layer) layers.at(-1)?.();
    route.sync();
  };
  route.open = (view, intent = null, { replace, menu } = {}) => {
    if (moving) {
      moving.then ??= () => route.open(view, intent, { replace, menu });
      return;
    }
    const now = route.now,
      inside = insideSteps(now),
      place = { id: newId(), view, intent, menu };
    if (replace) {
      const swap = () => {
        const entry = swapEntry(route.now, place);
        write("replaceState", entry);
        show(entry, { news: intent });
      };
      if (inside) pop(inside, swap);
      else swap();
      return;
    }
    // 보고 있는 메뉴를 다시 누르면 맨 위로만 간다.
    if (view === now.view && !intent && !now.intent && !inside) {
      scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    saveScroll();
    const entry = nextEntry(now, place);
    write(now.layer ? "replaceState" : "pushState", entry);
    show(entry, { news: intent });
  };
  const comeBack = (far, intent) =>
    pop(far, (entry) => {
      const kept = keep(entry.id);
      for (const key of Object.keys(intent || {}))
        if (key in kept.ui) kept.ui[key] = intent[key];
      show(entry, { news: intent, y: kept.y ?? 0 });
    });
  // 마치거나 취소한 화면에 적던 것은 남기지 않는다.
  const forget = () => {
    const { id, page, trail } = route.now;
    for (const x of [{ id, page }, ...trail])
      if (x.page === page) memory.delete(x.id);
  };
  /* 정한 화면으로 간다. 바로 앞에 보던 화면이면 새로 열지 않고 그 자리로 돌아간다. */
  route.returnTo = (view, intent = null) => {
    if (moving) return;
    const from = origin(route.now);
    forget();
    if (from?.view === view) comeBack(from.far, intent);
    else route.open(view, intent, { replace: true, menu: true });
  };
  /* 들어온 곳으로 나간다. 메뉴로 들어왔으면 상위 화면으로 간다. */
  route.leave = (parent, intent = null) =>
    route.returnTo(wayOut(route.now, parent), intent);
  /* 화면 안의 단계. replace는 방문 기록을 늘리지 않고 고른 것만 바꾼다. */
  route.step = (step, { replace } = {}) => {
    if (moving) return;
    const now = route.now;
    if (replace) {
      const entry = { ...now, step };
      write("replaceState", entry);
      show(entry, { y: null });
      return;
    }
    if (sameStep(now.step, step)) return;
    // 이 화면에서 이미 지나온 단계면 새로 쌓지 않고 그 자리로 돌아간다.
    for (let n = 1; now.trail.at(-n)?.page === now.page; n++)
      if (sameStep(now.trail.at(-n).step, step)) {
        pop(n + (now.layer ? 1 : 0));
        return;
      }
    saveScroll();
    const entry = stepEntry(now, newId(), step);
    write(now.layer ? "replaceState" : "pushState", entry);
    show(entry);
  };
  /* 열린 창은 몇 개든 방문 기록 한 칸을 쓴다. 뒤로 가면 화면을 떠나지 않고 창만 닫힌다. */
  route.addLayer = (close) => {
    layers.push(close);
    route.sync();
    return () => {
      layers.splice(layers.indexOf(close), 1);
      route.sync();
    };
  };
  route.sync = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (moving) return;
      const { now } = route;
      if (layers.length && !now.layer) {
        route.now = { ...now, layer: true };
        write("pushState", route.now);
      } else if (!layers.length && now.layer) pop(1);
    });
  };
  // 다른 학생으로 바뀌면 앞 학생이 열어 둔 것을 남기지 않는다.
  route.clear = () => {
    memory.clear();
    const entry = { ...route.now, intent: null };
    history.replaceState(entry, "");
    show(entry, { y: null });
  };
  route.scrolled = saveScroll;
  route.hide = () => history.replaceState({ ...route.now, y: scrollY }, "");
  return route;
}

/* ready: 화면을 그릴 기록이 준비되었는지. 그 뒤에 스크롤을 되살린다. */
export function useRoute(resolve, ready) {
  const made = useRef(null),
    [entry, setEntry] = useState(() => {
      made.current = createRoute(resolve, (x) => made.set(x));
      return made.current.start();
    }),
    route = made.current;
  made.set = setEntry;
  useEffect(() => {
    addEventListener("popstate", route.popped);
    addEventListener("scroll", route.scrolled, { passive: true });
    addEventListener("pagehide", route.hide);
    route.sync();
    return () => {
      removeEventListener("popstate", route.popped);
      removeEventListener("scroll", route.scrolled);
      removeEventListener("pagehide", route.hide);
    };
  }, []);
  useLayoutEffect(() => {
    const { y } = entry;
    if (!ready || y === null) return;
    const go = () => scrollTo({ top: y, behavior: "instant" });
    go();
    // 높이가 늦게 정해지는 화면은 다음 그림에서 한 번 더 맞춘다.
    const frame = requestAnimationFrame(() => {
      if (Math.abs(scrollY - y) > 1) go();
    });
    return () => cancelAnimationFrame(frame);
  }, [entry.id, ready]);
  return { entry, route };
}

/* 뒤로 돌아왔을 때 그대로 남는 상태. 새로 들어오면 처음 값에서 시작한다. */
export function useKept(name, initial) {
  const { entry } = useContext(Route),
    read = () => {
      const { ui } = keep(entry.id);
      return Object.hasOwn(ui, name)
        ? ui[name]
        : typeof initial === "function"
          ? initial()
          : initial;
    },
    [kept, setKept] = useState(() => ({ id: entry.id, value: read() }));
  let now = kept;
  if (kept.id !== entry.id) {
    now = { id: entry.id, value: read() };
    setKept(now);
  }
  useLayoutEffect(() => {
    keep(now.id).ui[name] = now.value;
  }, [now.id, now.value]);
  const set = (next) =>
    setKept((k) => ({
      ...k,
      value: typeof next === "function" ? next(k.value) : next,
    }));
  return [now.value, set];
}
/* 열린 창을 뒤로 가기로 닫을 수 있게 한다. */
export function useLayer(open, onClose) {
  const context = useContext(Route),
    close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open || !context) return;
    return context.route.addLayer(() => close.current());
  }, [!!open]);
}
