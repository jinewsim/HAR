// 지금 보이는 값과 속도에서 다시 출발하는 스프링. 움직이는 도중에도 되돌릴 수 있다.
export const reduceMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, p) => a + (b - a) * p;

const live = new Set();
let frame = 0,
  last = 0;
function loop(t) {
  const dt = Math.min(0.25, Math.max(0, t - last) / 1000);
  last = t;
  for (const spring of [...live]) spring.step(dt);
  frame = live.size ? requestAnimationFrame(loop) : 0;
}

export class Spring {
  constructor(value, onChange, { response = 0.4, scale = 1, onEnd } = {}) {
    this.value = this.to = value;
    this.velocity = 0;
    this.onChange = onChange;
    this.onEnd = onEnd;
    this.scale = scale;
    this.w = (2 * Math.PI) / response;
    onChange(value);
  }
  jump(value) {
    clearTimeout(this.timer);
    live.delete(this);
    this.value = this.to = value;
    this.velocity = 0;
    this.onChange(value);
  }
  set(to, delay = 0) {
    clearTimeout(this.timer);
    if (reduceMotion()) {
      this.jump(to);
      this.onEnd?.();
      return;
    }
    if (delay) {
      this.timer = setTimeout(() => this.set(to), delay);
      return;
    }
    this.to = to;
    live.add(this);
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  }
  stop() {
    clearTimeout(this.timer);
    live.delete(this);
    this.velocity = 0;
  }
  step(dt) {
    const n = Math.max(1, Math.ceil(dt / 0.004)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      this.velocity +=
        (this.w * this.w * (this.to - this.value) -
          2 * this.w * this.velocity) *
        h;
      this.value += this.velocity * h;
    }
    const done =
      Math.abs(this.to - this.value) < 0.0005 * this.scale &&
      Math.abs(this.velocity) < 0.005 * this.scale;
    if (done) {
      this.value = this.to;
      this.velocity = 0;
      live.delete(this);
    }
    this.onChange(this.value);
    if (done) this.onEnd?.();
  }
}
