import React, { useEffect, useRef, useSyncExternalStore } from "react";
import { Spring, clamp, reduceMotion } from "../view/spring.js";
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

const smooth = (a, b, x) => {
  const v = clamp((x - a) / (b - a));
  return v * v * (3 - 2 * v);
};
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
const LAP = 16, // 점 하나가 지나가는 시간(초)
  RUN = 0.95; // 이수로 바뀔 때 물결이 닿는 시간(초)

/* 작은 흐름. 부모 안의 [data-flow-from] 오른쪽 끝에서 시작해 [data-flow-to]의 가운데에 닿는다.
   pulse 값이 커지면 밝은 물결이 한 번 지나가고, 작아지면 되돌린다. */
export default function Flow({
  grey = false,
  wide = false,
  broken = false,
  pulse = 0,
  watch,
}) {
  const canvas = useRef(null),
    engine = useRef(null),
    [stopped] = useFlowPaused();
  useEffect(() => {
    const cv = canvas.current,
      host = cv.parentElement,
      g = cv.getContext("2d");
    if (!g) return;
    let seed = 7,
      points = [],
      waves = [],
      ends = [],
      W = 0,
      H = 0,
      x0 = 0,
      y0 = 0,
      bend = 0.05,
      raf = 0,
      last = 0,
      seen = true,
      on = true,
      small = false;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
      gauss = () => (rnd() + rnd() + rnd() - 1.5) / 0.75;
    const colors = grey ? ["#a9b3c9", "#8f9bb5"] : ["#8fb2ff", "#5c8dff"];
    const make = () => ({
      t: rnd(),
      o: gauss(),
      r: rnd() > 0.985 ? 2 + rnd() * 0.8 : 0.5 + Math.pow(rnd(), 1.6) * 1.1,
      k: 0.85 + rnd() * 0.3,
      b: 0.6 + rnd() * 0.4,
      c: colors[rnd() < 0.55 ? 0 : 1],
      e: Math.floor(rnd() * 12),
    });
    for (let i = 0; i < (grey ? 420 : 950); i++) points.push(make());
    const reveal = new Spring(0, () => {}, { response: 1.8 }),
      glow = new Spring(0, () => {}, { response: 0.5 });
    function measure() {
      const box = host.getBoundingClientRect(),
        from = host.querySelector("[data-flow-from]")?.getBoundingClientRect(),
        to = [...host.querySelectorAll("[data-flow-to]")].map((x) => ({
          left: x.getBoundingClientRect().left,
          middle: middle(x),
        }));
      const d = Math.min(2, devicePixelRatio || 1);
      W = cv.clientWidth;
      H = cv.clientHeight;
      cv.width = W * d;
      cv.height = H * d;
      g.setTransform(d, 0, 0, d, 0, 0);
      small = !from || !to.length || to[0].left - from.right < 140;
      if (!small) {
        x0 = from.right - box.left + 16;
        y0 = from.top - box.top + from.height / 2 + 16;
        ends = to.map((r) => ({
          x: r.left - box.left - 14,
          y: r.middle - box.top + 16,
        }));
        // 설명 글이 버튼보다 길면 글을 다 지난 뒤에 올라간다.
        const text = host
          .querySelector("[data-flow-under]")
          ?.getBoundingClientRect();
        bend = to.length > 1 ? 0.22 : 0.05;
        if (text)
          bend = Math.min(
            0.6,
            Math.max(
              bend,
              (text.right - box.left - x0) / (ends[0].x - x0) - 0.1,
            ),
          );
      }
      draw();
    }
    const near = (t) => {
      let q = 0;
      for (const w of waves)
        q = Math.max(
          q,
          Math.exp(-Math.pow((t - w.t) / (t < w.t ? 0.2 : 0.1), 2)) * w.a,
        );
      return q;
    };
    function draw() {
      g.clearRect(0, 0, W, H);
      if (small) return;
      const rv = reveal.value * 1.2,
        spread = wide ? 1.35 : 1;
      for (const p of points) {
        const t = p.t;
        // 연결하지 못했을 때는 길이 중간에서 끊긴다.
        if (t > rv || (broken && t > 0.42 + p.b * 0.2)) continue;
        const end = ends[p.e % ends.length],
          q = near(t);
        const y =
            y0 +
            (end.y - y0) * smooth(bend, 1, t) +
            p.o *
              spread *
              (1.5 +
                4.5 *
                  Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 1.2) *
                  (1 - 0.3 * t)) *
              (1 - 0.3 * q),
          x = x0 + (end.x - x0) * t,
          r = p.r * (1 + 0.6 * q);
        const a =
          p.b *
          smooth(0, 0.03, t) *
          clamp((1 - t) / 0.03) *
          clamp((rv - t) / 0.15);
        g.globalAlpha = Math.min(1, a * (1 + 0.25 * glow.value));
        g.fillStyle = p.c;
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
      }
      g.globalAlpha = 1;
    }
    function loop(now) {
      raf = 0;
      const dt = Math.min(0.032, Math.max(0, now - last) / 1000);
      last = now;
      const moving = on && seen && !document.hidden && !reduceMotion();
      if (waves.length) {
        for (const w of waves) {
          w.t += dt / RUN;
          w.a = clamp((1.45 - w.t) / 0.4);
        }
        waves = waves.filter((w) => w.t < 1.45);
        if (!waves.length) glow.set(0);
      }
      if (moving || waves.length)
        for (const p of points) {
          p.t += (dt * ((moving ? p.k : 0) + 1.6 * near(p.t))) / LAP;
          if (p.t > 1) p.t -= 1;
        }
      if (seen) draw();
      if (moving || waves.length || reveal.value !== reveal.to) kick();
    }
    function kick() {
      if (raf) return;
      last = last && performance.now() - last < 100 ? last : performance.now();
      raf = requestAnimationFrame(loop);
    }
    const sizes = new ResizeObserver(measure);
    sizes.observe(host);
    host
      .querySelectorAll("[data-flow-from],[data-flow-to]")
      .forEach((x) => sizes.observe(x));
    const view = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (seen) kick();
    });
    view.observe(cv);
    const visible = () => !document.hidden && kick();
    document.addEventListener("visibilitychange", visible);
    document.fonts?.ready.then(() => cv.isConnected && measure());
    measure();
    reveal.set(1);
    kick();
    engine.current = {
      run(value) {
        on = value;
        kick();
      },
      pulse() {
        if (!reduceMotion()) {
          waves.push({ t: -0.12, a: 1 });
          glow.set(1);
        }
        for (let n = 0; n < 110; n++) points.push({ ...make(), extra: true });
        kick();
      },
      unpulse() {
        waves = [];
        glow.set(0);
        let n = 110;
        for (let i = points.length - 1; i >= 0 && n; i--)
          if (points[i].extra) {
            points.splice(i, 1);
            n--;
          }
        kick();
      },
    };
    return () => {
      cancelAnimationFrame(raf);
      sizes.disconnect();
      view.disconnect();
      reveal.stop();
      glow.stop();
      document.removeEventListener("visibilitychange", visible);
      engine.current = null;
    };
  }, [grey, wide, broken, watch]);
  useEffect(
    () => engine.current?.run(!stopped),
    [stopped, grey, wide, broken, watch],
  );
  const before = useRef(pulse);
  useEffect(() => {
    if (pulse > before.current) engine.current?.pulse();
    if (pulse < before.current) engine.current?.unpulse();
    before.current = pulse;
  }, [pulse]);
  return (
    <>
      <canvas ref={canvas} className="h-flow" aria-hidden="true" />
      <FlowPause className="h-pause-quiet" />
    </>
  );
}
