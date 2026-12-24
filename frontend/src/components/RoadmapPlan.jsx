import React, {
  Fragment,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal, flushSync } from "react-dom";
import { TRACKS } from "../domain/engine.js";
import { Spring, clamp, mix } from "../view/spring.js";
import {
  FIRST_YEAR_TODO,
  pairName,
  requiredByYear,
} from "../view/student-view.js";
import { TopSlot } from "./Layout.jsx";
import Icon from "./Icon.jsx";
import { TrackLabel, toneStyle } from "./ui.jsx";

/* 긴 트랙 이름은 뜻이 나뉘는 곳에서만 줄을 바꾼다. */
const BREAKS =
  /(?<=비즈니스|소프트웨어|콘텐츠|크리에이티브|응용산업|·)(?=[^·\s]{3})|(?=트랙$)/;
const Name = ({ children }) =>
  children.length > 7 ? (
    <span>
      {children.split(BREAKS).map((part, i) => (
        <Fragment key={i}>
          {i > 0 && <wbr />}
          {part}
        </Fragment>
      ))}
    </span>
  ) : (
    children
  );
const STATE = {
  passed: ["check", "이수"],
  recommended: ["recommend", "추천"],
  planned: ["calendar", "계획"],
  failed: ["alert", "미이수"],
};
/* 과목과 활동 한 칸. 이수로 바뀌면 왼쪽 막대가 오른쪽으로 옮겨 가 녹아든다.
   p 0 = 출발(왼쪽), 1 = 도착(오른쪽). 글자를 지날 때는 옅고 도착하면 진해진다. */
function PlanItem({ item, onPress }) {
  const el = useRef(null),
    spring = useRef(null),
    passed = item.state === "passed",
    before = useRef(passed ? "recommended" : item.state);
  if (!passed) before.current = item.state;
  useLayoutEffect(() => {
    const q = (s) => el.current?.querySelector(s),
      paint = (p) => {
        if (!el.current) return;
        const w = (el.current.clientWidth || 187) - 16,
          done = clamp((p - 0.55) / 0.4);
        for (const m of el.current.querySelectorAll(".rd-melt i")) {
          m.style.transform = `translateX(${mix(-(w - 4), 0, p)}px)`;
          m.style.opacity =
            clamp(p * 8) * mix(0.35, 1, clamp((p - 0.35) / 0.65));
        }
        const bar = q(".rd-bar");
        bar.style.opacity =
          before.current === "failed" && p === 0 ? 1 : 0.6 * (1 - clamp(p * 8));
        bar.style.transform = `translateX(${p * w * 0.3}px)`;
        q(".rd-soft").style.opacity = clamp(p * 1.25);
        q(".rd-edge").style.opacity = 1 - clamp(p * 1.6);
        q(".rd-tx").style.transform = `translateX(${-8 * clamp(p)}px)`;
        q(".rd-ok").style.opacity = done;
        q(".rd-be").style.opacity = 1 - clamp((p - 0.4) / 0.3);
        q(".rd-ok path").style.strokeDashoffset = 1 - done;
      };
    spring.current = new Spring(passed ? 1 : 0, paint, { response: 0.46 });
    return () => spring.current.stop();
  }, []);
  useLayoutEffect(() => {
    if (spring.current.to !== (passed ? 1 : 0))
      spring.current.set(passed ? 1 : 0);
  }, [passed]);
  const [icon, word] = STATE[before.current],
    label = item.status || word;
  return (
    <button
      type="button"
      ref={el}
      data-key={item.key}
      className={`rd-item rd-${item.state}`}
      style={toneStyle(item.tone)}
      aria-label={`${item.name}, ${passed ? "이수" : label}, ${item.detail}`}
      onClick={() => onPress(item, el.current)}
    >
      <span className="rd-deco">
        <span className="rd-soft" />
        <span className="rd-edge" />
        <span className="rd-bar" />
        <span className="rd-melt">
          <i />
          <i />
        </span>
      </span>
      <span className="rd-tx">
        <span className="rd-nm">{item.name}</span>
        <span className="rd-dt">
          <span className="rd-st">
            <span className="rd-be">
              <Icon name={icon} size={16} />
              {label}
            </span>
            <span className="rd-ok">
              <Icon name="check" size={16} />
              이수
            </span>
          </span>
          <span>{item.detail}</span>
        </span>
      </span>
    </button>
  );
}

/* 1학년이 조합을 고르기 전: 이번 학기에서 조합마다 이어지는 길이 갈라진다. */
function Branches({ pairs, onPick }) {
  const rows = pairs.length ? pairs : [null, null, null],
    middle = (rows.length - 1) / 2;
  return (
    <div className={`rd-branches ${pairs.length ? "" : "rd-branches-empty"}`}>
      {rows.map((p, i) => (
        <div className="rd-branch" key={p ? pairName(p) : i}>
          <svg
            aria-hidden="true"
            preserveAspectRatio="none"
            style={{ top: Math.min(i, middle) * 106 + 53 - i * 106 }}
            height={Math.abs(i - middle) * 106 + 2}
            viewBox={`0 -1 56 ${Math.abs(i - middle) * 106 + 2}`}
            width="56"
          >
            <path
              d={
                i === middle
                  ? "M0 0 H56"
                  : i < middle
                    ? `M0 ${(middle - i) * 106} C34 ${(middle - i) * 106} 22 0 56 0`
                    : `M0 0 C34 0 22 ${(i - middle) * 106} 56 ${(i - middle) * 106}`
              }
            />
          </svg>
          <i className="rd-line" />
          {[0, 1, 2].map((n) => (
            <i className={`rd-stop rd-stop-${n}`} key={n} />
          ))}
          {p && (
            <button
              type="button"
              onClick={() => onPick(p)}
              aria-label={`${pairName(p)}, 이 조합으로 4년 보기`}
            >
              <b>{pairName(p)}</b>
              {[2, 3, 4].map((year, n) => (
                <span className={`rd-stop-${n}`} key={year}>
                  {requiredByYear(p.secondary || p.primary, year)[0]?.course
                    .name || ""}
                </span>
              ))}
              <Icon name="right" size={18} />
            </button>
          )}
        </div>
      ))}
      <i className="rd-dot" style={{ top: middle * 106 + 53 }} />
    </div>
  );
}

const HEAD = 64, // 학기 줄의 높이
  BAR = 80; // 상단 바의 아래쪽 끝
export default function RoadmapPlan({
  table,
  branches,
  onItem,
  onGoal,
  onAdd,
  onPair,
  onMove,
  showActivities = false,
}) {
  const { columns, first, pair } = table,
    slot = useContext(TopSlot),
    current = columns.findIndex((c) => c.when === "now"),
    old = first ? 0 : current,
    count = branches ? columns.length + 3 : columns.length,
    [selected, setSelected] = useState(current),
    [folded, setFolded] = useState(false),
    [open, setOpen] = useState(showActivities),
    [more, setMore] = useState({}),
    [stuck, setStuck] = useState(false),
    root = useRef(null),
    scroll = useRef(null),
    head = useRef(null),
    stickIn = useRef(null),
    highlight = useRef(null),
    rowEls = useRef({}),
    m = useRef(null),
    order = useRef(new Map()),
    live = useRef({});
  live.current = { folded, old, count, selected, onMove };

  /* 기록해도 칸의 자리는 그대로 둔다. 새로 생긴 것만 뒤에 붙는다. */
  const keep = (items) => {
    for (const x of items)
      if (!order.current.has(x.key))
        order.current.set(x.key, order.current.size);
    return [...items].sort(
      (a, b) => order.current.get(a.key) - order.current.get(b.key),
    );
  };
  const rows = [
    ...(branches
      ? [
          {
            id: "major",
            name: "전공기초",
            tone: "primary",
            is: (x) => x.tone === "primary" || x.tone === "secondary",
          },
        ]
      : [
          {
            id: "primary",
            name: pair ? TRACKS[pair.primary].name : "제1트랙",
            tone: "primary",
          },
          {
            id: "secondary",
            name: pair ? TRACKS[pair.secondary].name : "제2트랙",
            tone: "secondary",
          },
        ]),
    { id: "general", name: "교양·기타", tone: "general" },
  ];
  const extra = [
    { id: "program", name: "비교과", tone: "program", add: "비교과" },
    { id: "outside", name: "교외·상담", tone: "outside", add: "교외" },
  ];
  const most = first ? 2 : 3;

  /* ---------- 너비, 줄 높이, 강조, 스크롤 ---------- */
  if (!m.current) {
    const g = { pw: 0, cw: 0 },
      box = () => scroll.current.clientWidth - labelWidth(),
      labelWidth = () =>
        scroll.current.querySelector(".rd-lab")?.offsetWidth || 128,
      left = (i) => {
        const { old } = live.current;
        return i < old ? i * g.pw : old * g.pw + (i - old) * g.cw;
      };
    const control = {
      g,
      left,
      fits: {},
      layout() {
        const { folded, old, count } = live.current,
          w = box(),
          wide = Math.max(184, w / 5);
        g.pw = folded ? 0 : wide;
        g.cw = folded ? Math.max(184, w / (count - old)) : wide;
        const css = root.current.style;
        css.setProperty("--pw", `${g.pw}px`);
        css.setProperty("--cw", `${g.cw}px`);
        control.sync();
      },
      /* 고른 학기를 가운데 두고 앞 학기를 몇 개 보일지. 좁은 화면에서는 고른 학기부터 보인다. */
      start: (i) =>
        Math.max(
          0,
          left(i) -
            clamp(Math.floor((box() / g.cw - 1) / 2 + 0.01), 0, 2) * g.cw,
        ),
      /* 보이는 학기에 맞춰 줄 높이를 정한다. 화면 밖 과목 때문에 빈칸이 생기지 않는다. */
      fit(now, from = scroll.current.scrollLeft) {
        const { folded, old } = live.current,
          to = from + box();
        for (const [id, el] of Object.entries(rowEls.current)) {
          if (!el) continue;
          let h = Number(el.dataset.min) || 72;
          el.querySelectorAll(".rd-cell-in").forEach((c) => {
            const i = Number(c.dataset.col);
            if (i < old && folded) return;
            if (
              Math.min(to, left(i + 1)) - Math.max(from, left(i)) >
              g.cw * 0.12
            )
              h = Math.max(h, c.offsetHeight + 16);
          });
          let s = control.fits[id];
          if (!s || s.el !== el) {
            s?.stop();
            s = new Spring(h, (v) => (el.style.height = `${v + 1}px`), {
              response: 0.45,
              scale: 50,
            });
            s.el = el;
            control.fits[id] = s;
          } else if (now) s.jump(h);
          else if (s.to !== h) s.set(h);
        }
      },
      growing: () =>
        Object.entries(control.fits).reduce(
          (n, [id, s]) => n + (rowEls.current[id] ? s.to - s.value : 0),
          0,
        ),
      height: () => root.current.offsetHeight + control.growing(),
      sync() {
        const bar = stickIn.current?.style;
        if (!bar) return;
        bar.setProperty("--pw", `${g.pw}px`);
        bar.setProperty("--cw", `${g.cw}px`);
        bar.transform = `translateX(${-scroll.current.scrollLeft}px)`;
      },
      /* 학기 줄이 상단 바 아래쪽에 닿으면 한 덩이의 글래스로 합쳐진다. */
      stick() {
        if (!head.current) return;
        setStuck(
          head.current.getBoundingClientRect().top <= BAR &&
            root.current.getBoundingClientRect().bottom > BAR + HEAD + 40,
        );
      },
      /* 내려가는 동안 트랙 이름은 그 줄이 다 지나갈 때까지 바 아래에 남는다.
         스크롤과 한 몸으로 움직이도록 위치 계산은 브라우저의 스크롤 타임라인에 맡긴다. */
      names() {
        if (!window.ScrollTimeline) return;
        const labels = [
          ...root.current.querySelectorAll(".rd-row .h-track-label"),
        ].map((el) => {
          const row = el.closest(".rd-row").getBoundingClientRect();
          return [
            el,
            Math.round(row.top + scrollY - BAR - HEAD),
            Math.max(0, Math.round(row.height - el.offsetHeight - 36)),
          ];
        });
        for (const [el, from, room] of labels) {
          const old = control.held.get(el);
          if (old?.from === from && old.room === room) continue;
          old?.move && old.move.cancel();
          control.held.set(el, {
            from,
            room,
            move:
              room > 0 &&
              el.animate(
                { transform: ["translateY(0)", `translateY(${room}px)`] },
                {
                  fill: "both",
                  timeline: new ScrollTimeline({
                    source: document.scrollingElement,
                    axis: "block",
                  }),
                  rangeStart: `${from}px`,
                  rangeEnd: `${from + room}px`,
                },
              ),
          });
        }
      },
      held: new WeakMap(),
    };
    m.current = control;
  }
  const c = m.current;
  useLayoutEffect(() => {
    const at = (v) => {
      const i = Math.floor(v),
        x = c.left(i) + (v - i) * (i < live.current.old ? c.g.pw : c.g.cw);
      highlight.current.style.transform = `translateX(${x}px)`;
    };
    c.layout();
    c.hl = new Spring(current, at, { response: 0.4 });
    c.at = at;
    c.sx = new Spring(0, (v) => (scroll.current.scrollLeft = v), {
      response: 0.5,
      scale: 100,
    });
    c.py = new Spring(0, (v) => c.py?.on && scrollTo(scrollX, v), {
      response: 0.38,
      scale: 200,
    });
    c.sx.jump(c.start(current));
    c.fit(true);
    let width = scroll.current.clientWidth;
    const sizes = new ResizeObserver(() => {
      if (!scroll.current || scroll.current.clientWidth === width) return;
      width = scroll.current.clientWidth;
      c.sx.stop();
      c.layout();
      c.hl.onChange(c.hl.value);
      c.fit(true);
      c.stick();
    });
    sizes.observe(scroll.current);
    /* 줄 높이가 바뀌면 이름이 머무는 구간도 다시 잰다. */
    const rows = new ResizeObserver(() => root.current && c.names());
    rows.observe(root.current);
    rows.observe(document.body);
    let held = 0;
    c.hold = () => {
      held = scrollY + innerHeight;
      document.body.style.minHeight = `${held}px`;
    };
    /* 표가 짧아져도 보던 위치가 밀리지 않게 페이지 길이를 붙잡고, 위로 올린 만큼만 놓아 준다. */
    const onPage = () => {
        const n = scrollY + innerHeight;
        if (held && n < held) {
          held = n;
          document.body.style.minHeight = `${n}px`;
        }
        c.stick();
      },
      onSize = () => {
        held = 0;
        document.body.style.minHeight = "";
        c.stick();
      },
      own = () => c.py.stop();
    addEventListener("scroll", onPage, { passive: true });
    addEventListener("resize", onSize);
    const hands = ["wheel", "touchstart", "pointerdown", "keydown"];
    hands.forEach((e) => addEventListener(e, own, { passive: true }));
    document.fonts?.ready.then(() => scroll.current && c.fit(true));
    c.stick();
    return () => {
      sizes.disconnect();
      rows.disconnect();
      removeEventListener("scroll", onPage);
      removeEventListener("resize", onSize);
      hands.forEach((e) => removeEventListener(e, own));
      document.body.style.minHeight = "";
      for (const s of [c.hl, c.sx, c.py, ...Object.values(c.fits)]) s.stop();
      c.fits = {};
    };
  }, []);
  const mounted = useRef(false);
  useLayoutEffect(() => {
    if (mounted.current) c.fit(false);
    mounted.current = true;
  }, [table, more]);
  useLayoutEffect(() => c.sync(), [stuck]);

  /* 표 길이를 바꾸는 동작은 모두 여기를 지난다. 넘친 만큼 내려가고, 짧아진 만큼 올라온다.
     누른 버튼은 상단 바 아래에 남긴다. */
  function change(button, seconds, fn) {
    const before = c.height(),
      top = button.getBoundingClientRect().top;
    c.hold();
    c.py.stop();
    flushSync(fn);
    c.after?.();
    c.after = null;
    const diff = c.height() - before,
      over =
        root.current.getBoundingClientRect().bottom +
        c.growing() +
        24 -
        innerHeight,
      room = top - (stuck ? BAR + HEAD : BAR) - 8,
      d =
        over > 0
          ? diff < 0
            ? 0
            : Math.min(over, room)
          : diff < 0
            ? -Math.min(-over, -diff, scrollY)
            : 0;
    c.stick();
    if (Math.abs(d) <= 1 || (over > 0 && d < 0)) return;
    c.py.on = false;
    c.py.jump(scrollY);
    c.py.on = true;
    c.py.w = (2 * Math.PI) / seconds;
    c.py.set(scrollY + d);
  }
  /* 표 전체가 바뀌는 동작이라 애니메이션 없이 바로 바꾼다. */
  function fold(next) {
    setFolded(next);
    onMove?.();
    if (next && selected < old) setSelected(old);
    c.after = () => {
      c.layout();
      c.sx.jump(next ? 0 : c.start(old));
      c.hl.jump(live.current.selected);
      c.fit(true);
    };
  }
  function pick(i, button) {
    change(button, 0.45, () => {
      setSelected(i);
      c.after = () => {
        const max = scroll.current.scrollWidth - scroll.current.clientWidth,
          to = Math.min(c.start(i), max);
        c.hl.set(i);
        c.sx.value = scroll.current.scrollLeft;
        c.sx.velocity = 0;
        c.sx.set(to);
        c.fit(false, to);
      };
    });
  }
  const tone = (i) =>
    i === current || i === selected ? "" : i < current ? "rd-past" : "rd-next";
  const cellClass = (i) => `rd-cell ${i < old ? "rd-old" : ""} ${tone(i)}`;

  /* 표의 가장자리가 곧 접는 버튼이다. 위는 모두, 왼쪽은 이전 학기, 아래는 활동과 학점을 접는다. */
  const sided = !first && old > 0,
    sideName = `이전 학기 ${folded ? "펼치기" : "접기"}`,
    pressSide = (e) => {
      const button = e.currentTarget;
      change(button, 0.38, () => fold(!folded));
    };
  const side = sided && (
    <button
      type="button"
      className="rd-side"
      aria-expanded={!folded}
      onClick={pressSide}
    >
      <span className="rd-side-in">
        <Icon name={folded ? "right" : "left"} size={16} />
      </span>
      <span className="rd-side-name">{sideName}</span>
    </button>
  );
  const heads = columns.map((col, i) => (
    <div
      key={col.id}
      className={`${cellClass(i)} rd-headcell ${i === selected ? "rd-on" : ""}`}
      inert={folded && i < old ? "" : undefined}
    >
      {col.semester ? (
        <button
          type="button"
          className="rd-semh"
          aria-pressed={i === selected}
          onClick={(e) => pick(i, e.currentTarget)}
        >
          {col.title}
          <small className={col.when === "now" ? "rd-now" : ""}>
            {
              { past: "지난 학기", now: "이번 학기", next: "계획 학기" }[
                col.when
              ]
            }
          </small>
        </button>
      ) : (
        <span className="rd-semh">{col.title}</span>
      )}
    </div>
  ));
  const years = branches && (
    <div className="rd-years rd-next">
      {[2, 3, 4].map((y, n) => (
        <b className={`rd-stop-${n}`} key={y}>
          {y}학년
        </b>
      ))}
    </div>
  );
  const cellItems = (row, col, i, items) => {
    const key = `${row.id}-${col.id}`,
      list = keep(items),
      long = list.length > most,
      all = more[key],
      now = col.when === "now";
    return (
      <div
        key={col.id}
        className={cellClass(i)}
        inert={folded && i < old ? "" : undefined}
      >
        <div className="rd-cell-in" data-col={i}>
          {(long && !all ? list.slice(0, first ? 2 : most - 1) : list).map(
            (item) => (
              <PlanItem key={item.key} item={item} onPress={onItem} />
            ),
          )}
          {long && (
            <button
              type="button"
              className="rd-more"
              aria-expanded={!!all}
              onClick={(e) => {
                const button = e.currentTarget;
                change(button, 0.45, () =>
                  setMore((x) => ({ ...x, [key]: !all })),
                );
              }}
            >
              {all
                ? "접기"
                : `${list.length - (first ? 2 : most - 1)}개 더 보기`}
            </button>
          )}
          {row.add && now && (
            <button
              type="button"
              className="rd-add"
              onClick={() => onAdd({ semester: col.semester, type: row.add })}
            >
              <Icon name="plus" size={16} />
              계획 추가
            </button>
          )}
        </div>
      </div>
    );
  };
  const any = !folded || open;
  return (
    <section
      ref={root}
      className={`rd-plan ${folded ? "rd-folded" : ""} ${stuck ? "rd-stuck" : ""} ${first ? "rd-first" : ""} ${side ? "rd-sided" : ""}`}
      aria-label={first ? "학년별 계획표" : "여덟 학기 계획표"}
    >
      {!first && (
        <button
          type="button"
          className="rd-band"
          onClick={(e) => {
            const button = e.currentTarget;
            change(button, 0.38, () => {
              if (old > 0 && folded !== any) fold(any);
              setOpen(!any);
            });
          }}
        >
          모두 {any ? "접기" : "펼치기"}
          <Icon name={any ? "up" : "down"} size={16} />
        </button>
      )}
      <div className="rd-table">
        {side}
        <div
          className="rd-scroll"
          ref={scroll}
          tabIndex={-1}
          onScroll={() => {
            c.sync();
            if (c.sx && c.sx.value === c.sx.to) c.fit(false);
            onMove?.();
          }}
          onWheel={() => c.sx?.stop()}
          onPointerDown={() => c.sx?.stop()}
        >
          <div
            className="rd-grid"
            style={{
              width: `calc(var(--label) + var(--pw)*${old} + var(--cw)*${count - old})`,
            }}
          >
            <div className="rd-hl" ref={highlight} />
            {stuck &&
              columns.map((col, i) => (
                <i
                  key={col.id}
                  className="rd-rule"
                  style={{
                    left: `calc(var(--label) + var(--pw)*${Math.min(i, old)} + var(--cw)*${Math.max(0, i - old)})`,
                  }}
                  hidden={folded && i > 0 && i < old}
                />
              ))}
            <div className="rd-row rd-head" ref={head}>
              <div className="rd-lab" />
              {heads}
              {years}
            </div>
            <div className="rd-row">
              <div className="rd-lab">{first ? "챙길 것" : "학기 목표"}</div>
              {columns.map((col, i) => (
                <div
                  key={col.id}
                  className={`${cellClass(i)} rd-goalcell`}
                  inert={folded && i < old ? "" : undefined}
                >
                  {first ? (
                    <span className="rd-goal">{FIRST_YEAR_TODO[i]}</span>
                  ) : (
                    <button
                      type="button"
                      className={`rd-goal ${col.goal ? "" : "rd-goal-empty"}`}
                      aria-label={`${col.title} 목표, ${col.goal || "아직 없습니다"}`}
                      onClick={(e) => onGoal(col, e.currentTarget)}
                    >
                      {col.goal || "목표 적기"}
                    </button>
                  )}
                </div>
              ))}
              {branches && (
                <div className="rd-years rd-next">
                  {[0, 1, 2].map((n) => (
                    <span className={`rd-stop-${n}`} key={n}>
                      {FIRST_YEAR_TODO[n + 2]}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className={branches ? "rd-body" : undefined}>
              {rows.map((row) => (
                <div
                  className="rd-row rd-fit"
                  key={row.id}
                  data-min={branches && row.id === "general" ? 238 : 72}
                  ref={(el) => {
                    if (el) rowEls.current[row.id] = el;
                    else delete rowEls.current[row.id];
                  }}
                >
                  <div className="rd-lab">
                    <TrackLabel tone={row.tone}>
                      <Name>{row.name}</Name>
                    </TrackLabel>
                  </div>
                  {columns.map((col, i) =>
                    cellItems(
                      row,
                      col,
                      i,
                      col.courses.filter(row.is || ((x) => x.tone === row.id)),
                    ),
                  )}
                </div>
              ))}
              {branches && <Branches pairs={branches} onPick={onPair} />}
            </div>
            {open && (
              <>
                {extra.map((row) => (
                  <div className="rd-row" key={row.id}>
                    <div className="rd-lab">
                      <TrackLabel tone={row.tone}>
                        <Name>{row.name}</Name>
                      </TrackLabel>
                    </div>
                    {columns.map((col, i) =>
                      cellItems(
                        row,
                        col,
                        i,
                        col.activities.filter((x) => x.tone === row.id),
                      ),
                    )}
                  </div>
                ))}
                <div className="rd-row">
                  <div className="rd-lab">학점</div>
                  {columns.map((col, i) => (
                    <div className={cellClass(i)} key={col.id}>
                      <span className="rd-num">{col.credits}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      <button
        type="button"
        className="rd-band rd-band-end"
        aria-expanded={open}
        onClick={(e) => {
          const button = e.currentTarget;
          change(button, 0.38, () => {
            setOpen(!open);
            onMove?.();
          });
        }}
      >
        활동·학점 {open ? "접기" : "펼치기"}
        <Icon name={open ? "up" : "down"} size={16} />
      </button>
      {stuck &&
        slot &&
        createPortal(
          <div
            className={`rd-stick ${folded ? "rd-folded" : ""} ${side ? "rd-sided" : ""}`}
          >
            <div className="rd-stick-lab">
              {/* 띠에 적힌 이름이 바 뒤로 숨는 동안 같은 자리에서 대신 보인다. */}
              {sided && (
                <button type="button" onClick={pressSide}>
                  {sideName}
                </button>
              )}
            </div>
            <div className="rd-stick-view">
              <div className="rd-stick-in" ref={stickIn}>
                {heads}
                {years}
              </div>
            </div>
          </div>,
          slot,
        )}
    </section>
  );
}
