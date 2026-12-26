import React, {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { Route } from "../state/useRoute.js";
import { mix, reduceMotion } from "../view/spring.js";
import { Stream } from "../view/stream.js";
import Icon from "./Icon.jsx";

// 흐름을 멈췄는지는 모든 화면이 함께 쓴다.
const KEY = "har-flow-paused";
let paused = false;
try {
  paused = localStorage.getItem(KEY) === "1";
} catch {}
const listeners = new Set();
export function useFlowPaused() {
  const value = useSyncExternalStore(
    (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    () => paused,
  );
  return [
    value,
    () => {
      paused = !paused;
      try {
        localStorage.setItem(KEY, paused ? "1" : "");
      } catch {}
      listeners.forEach((fn) => fn());
    },
  ];
}
export function FlowPause({ className = "" }) {
  const [stopped, toggle] = useFlowPaused();
  if (reduceMotion()) return null;
  return (
    <button
      type="button"
      className={`h-pause ${className}`}
      onClick={toggle}
      aria-label={stopped ? "흐름 다시 보기" : "흐름 멈추기"}
    >
      <Icon name={stopped ? "play" : "pause"} size={16} />
    </button>
  );
}

/* 큰 숫자는 작은 단위와 함께 놓여 글상자가 아래로 길어진다. 상자가 아니라 숫자의 가운데를 잰다. */
const ink = document.createElement("canvas").getContext("2d");
function middle(target) {
  const number = target.querySelector("b"),
    box = (number || target).getBoundingClientRect();
  if (!number || !ink) return box.top + box.height / 2;
  const font = getComputedStyle(number);
  ink.font = `${font.fontWeight} ${font.fontSize} ${font.fontFamily}`;
  const m = ink.measureText("0"),
    line = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
  return (
    box.top +
    (box.height - line) / 2 +
    m.fontBoundingBoxAscent -
    (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
  );
}
// 회색에서 파란색까지의 색. 점마다 두 가지 색 가운데 하나를 쓴다.
const SHADES = 16,
  COLORS = [
    ["#a9b3c9", "#8fb2ff"],
    ["#8f9bb5", "#5c8dff"],
  ].map((pair) => {
    const [from, to] = pair.map((hex) =>
      [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)),
    );
    return Array.from(
      { length: SHADES + 1 },
      (_, n) =>
        `rgb(${from.map((v, i) => Math.round(mix(v, to[i], n / SHADES)))})`,
    );
  });

/* 흐름은 앱에 하나뿐이다. 화면마다 시작과 끝, 색만 알려 주고(Flow) 그리는 곳은 Layout에 둔다(FlowLayer). */
function createStage() {
  const stream = new Stream();
  let cv = null,
    g = null,
    host = null, // 지금 화면의 머리
    look = {},
    W = 0,
    H = 0,
    raf = 0,
    last = 0,
    seen = true,
    on = true,
    sizes = null;
  /* 화면 머리에서 길의 시작과 끝을 잰다. 놓을 자리가 없으면 null. */
  function path() {
    const from = host
        ?.querySelector("[data-flow-from]")
        ?.getBoundingClientRect(),
      to = host ? [...host.querySelectorAll("[data-flow-to]")] : [],
      box = cv.getBoundingClientRect();
    if (!from || !to.length) return null;
    const ends = to.map((el) => ({
      x: el.getBoundingClientRect().left - box.left - 14,
      y: middle(el) - box.top,
    }));
    if (ends[0].x + box.left + 14 - from.right < 140) return null;
    const x = from.right - box.left + 16,
      // 설명 글이 버튼보다 길면 글을 다 지난 뒤에 올라간다.
      text = host.querySelector("[data-flow-under]")?.getBoundingClientRect();
    let bend = ends.length > 1 ? 0.22 : 0.05;
    if (text)
      bend = Math.min(
        0.6,
        Math.max(bend, (text.right - box.left - x) / (ends[0].x - x) - 0.1),
      );
    // 옮겨 가는 점이 글과 버튼 위로 지나가지 않게, 왼쪽 내용이 끝나는 자리를 함께 알려 준다.
    const words = document.createRange(),
      clear = Math.max(
        x,
        ...[
          ...host.querySelectorAll(
            "h1, [data-flow-under], .h-hero-actions > *",
          ),
        ].map((el) => {
          words.selectNode(el);
          if (!el.closest(".h-hero-actions")) words.selectNodeContents(el);
          return words.getBoundingClientRect().right - box.left + 16;
        }),
      );
    return {
      x,
      width: box.width,
      clear,
      y: from.top - box.top + from.height / 2,
      bend,
      ends,
      wide: look.wide,
      broken: look.broken,
    };
  }
  function measure() {
    if (!cv) return;
    const next = path(),
      width = cv.clientWidth,
      resized = width !== W;
    if (next) stream.aim(next, resized);
    else stream.hide();
    // 앞 화면의 길에서 옮겨 오는 점도 잘리지 않게 한번 늘린 높이는 줄이지 않는다.
    const height = Math.max(
      H,
      next
        ? Math.ceil(Math.max(120, next.y, ...next.ends.map((e) => e.y)) + 48)
        : 0,
    );
    if (width !== W || height !== H) {
      const d = Math.min(2, devicePixelRatio || 1);
      W = width;
      H = height;
      cv.style.height = `${H}px`;
      cv.width = W * d;
      cv.height = H * d;
      g.setTransform(d, 0, 0, d, 0, 0);
    }
    if (reduceMotion()) stream.settle();
    draw();
    kick();
  }
  function draw() {
    g.clearRect(0, 0, W, H);
    if (!stream.path || !stream.presence) return;
    stream.points.forEach((p) => {
      const at = stream.place(p);
      if (!at) return;
      const { x, y, r, a, q } = at;
      g.globalAlpha = Math.min(1, a * (1 + 0.25 * stream.glow));
      g.fillStyle = COLORS[p.c][Math.round(p.hue * SHADES)];
      g.beginPath();
      g.arc(x, y, r, 0, 6.283);
      g.fill();
      if (q > 0.02) {
        g.fillStyle = "#2b66f6";
        g.globalAlpha = a * q * 0.045;
        g.beginPath();
        g.arc(x, y, r * 3.6, 0, 6.283);
        g.fill();
        g.globalAlpha = Math.min(1, a * q * 1.1);
        g.beginPath();
        g.arc(x, y, r, 0, 6.283);
        g.fill();
      }
    });
    g.globalAlpha = 1;
  }
  function loop(now) {
    raf = 0;
    if (!cv) return;
    const dt = Math.min(0.032, Math.max(0, now - last) / 1000),
      moving = on && seen && !document.hidden && !reduceMotion();
    last = now;
    stream.step(dt, moving);
    if (seen) draw();
    if ((moving && stream.shown) || stream.busy()) kick();
  }
  function kick() {
    if (raf || !cv || reduceMotion()) return;
    last = last && performance.now() - last < 100 ? last : performance.now();
    raf = requestAnimationFrame(loop);
  }
  const watch = () => {
    sizes?.disconnect();
    if (!cv) return;
    sizes = new ResizeObserver(measure);
    sizes.observe(cv.parentElement);
    if (!host) return;
    sizes.observe(host);
    host
      .querySelectorAll("[data-flow-from],[data-flow-to]")
      .forEach((el) => sizes.observe(el));
  };
  return {
    attach(canvas) {
      cv = canvas;
      g = canvas.getContext("2d");
      W = H = 0;
      stream.reset();
      const view = new IntersectionObserver(([e]) => {
          seen = e.isIntersecting;
          if (seen) kick();
        }),
        visible = () => !document.hidden && kick();
      view.observe(cv);
      document.addEventListener("visibilitychange", visible);
      document.fonts?.ready.then(measure);
      if (host) {
        stream.tone(!!look.grey, look.place);
        watch();
        measure();
      }
      return () => {
        cancelAnimationFrame(raf);
        raf = 0;
        cv = null;
        sizes?.disconnect();
        view.disconnect();
        document.removeEventListener("visibilitychange", visible);
      };
    },
    /* 새 화면이나 바뀐 색을 알린다. grey가 "keep"이면 들어온 색을 그대로 이어 간다. */
    show(next, { grey, ...rest }) {
      const moved = next !== host;
      host = next;
      look = { ...rest, grey: grey === "keep" ? !!stream.grey : !!grey };
      // 이수로 기록해 늘어난 점은 그 화면에만 남긴다.
      if (moved) stream.unpulse(true);
      if (cv) {
        stream.tone(look.grey, look.place);
        watch();
        measure();
      }
      return () => {
        if (host !== next) return;
        host = null;
        // 이어서 새 화면이 자리를 알려 주지 않으면 사라진다.
        queueMicrotask(() => {
          if (host) return;
          watch();
          measure();
        });
      };
    },
    run(value) {
      on = value;
      kick();
    },
    pulse() {
      stream.pulse(reduceMotion());
      if (reduceMotion()) measure();
      kick();
    },
    unpulse() {
      stream.unpulse();
      if (reduceMotion()) measure();
      kick();
    },
  };
}
const stage = createStage();

/* 흐름을 그리는 곳. 페이지 바깥에 있어 페이지가 바뀌어도 남는다. */
export function FlowLayer() {
  const canvas = useRef(null),
    [stopped] = useFlowPaused();
  useLayoutEffect(() => stage.attach(canvas.current), []);
  useEffect(() => stage.run(!stopped), [stopped]);
  return <canvas ref={canvas} className="h-flow" aria-hidden="true" />;
}

/* 이 화면의 흐름. 부모 안의 [data-flow-from] 오른쪽 끝에서 시작해 [data-flow-to]의 가운데에 닿는다.
   pulse 값이 커지면 밝은 물결이 한 번 지나가고, 작아지면 되돌린다.
   waiting은 기록을 불러오는 중이라 아직 학생의 색이 아니라는 뜻이다. */
export default function Flow({
  grey = false,
  wide = false,
  broken = false,
  waiting = false,
  pulse = 0,
  watch,
}) {
  const mark = useRef(null),
    view = useContext(Route)?.entry.view;
  useLayoutEffect(
    () =>
      stage.show(mark.current.parentElement, {
        grey,
        wide,
        broken,
        place: waiting ? undefined : view,
      }),
    [grey, wide, broken, waiting, watch, view],
  );
  const before = useRef(pulse);
  useEffect(() => {
    if (pulse > before.current) stage.pulse();
    if (pulse < before.current) stage.unpulse();
    before.current = pulse;
  }, [pulse]);
  return (
    <>
      <i ref={mark} hidden />
      <FlowPause className="h-pause-quiet" />
    </>
  );
}
