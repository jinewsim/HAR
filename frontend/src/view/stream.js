/* 화면 위를 흐르는 점들. 페이지가 바뀌어도 하나뿐이라 점은 옆으로 튀지 않고 제자리에서 계속 흐른다.
   새 글자가 놓인 자리의 점은 바로 비켜 주고, 길의 높이가 다르면 글자 바깥에서만 부드럽게 옮겨 간다.
   그리는 일은 Flow.jsx가 하고, 여기서는 점의 자리와 색만 정한다. */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => {
  const v = clamp((x - a) / (b - a));
  return v * v * (3 - 2 * v);
};
const SPEED = 32, // 점이 1초에 흐르는 거리(px)
  MOVE = 0.6, // 길의 높이를 옮기는 빠르기(초)
  START = -0.12, // 물결이 출발하는 자리
  SLOTS = 12; // 점이 닿는 곳을 나누는 수. 도착점이 하나면 모두 같은 곳을 본다.
export const RUN = 0.95, // 물결이나 색이 끝까지 닿는 시간(초)
  ALL = 2400, // 화면 폭 전체에 둔 점. 길 위에 있는 것만 보인다.
  FULL = 950, // 파란 흐름에 보이는 점
  PALE = 420, // 회색 흐름에 보이는 점. 나머지는 파랗게 물들 때 함께 나타난다.
  EXTRA = 110; // 이수로 기록할 때마다 늘어나는 점

// 남은 만큼을 rate초쯤에 걸쳐 따라간다.
const ease = (rate, dt) => 1 - Math.exp(-dt / rate);

export class Stream {
  constructor() {
    let seed = 7;
    this.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.points = Array.from({ length: ALL }, () => this.make());
    this.reset();
  }
  /* 앱에 새로 들어온 때. 왼쪽부터 다시 그려진다. */
  reset() {
    this.points = this.points.filter((p) => !p.extra);
    this.waves = [];
    this.path = null;
    this.group = 0; // 이수로 늘어난 점의 묶음
    this.tones = new Map(); // 화면마다 마지막으로 본 색
    this.grey = null;
    this.front = null; // 색이 번지는 자리. 없으면 모든 점이 함께 바뀐다.
    this.reveal = { value: 0, speed: 0 };
    this.presence = 0;
    this.broken = 0;
    this.wait = 0; // 새로 열린 자리를 채우기까지 남은 시간
    this.glow = 0;
  }
  make() {
    const r = this.random;
    return {
      u: r(), // 화면 폭에서의 자리
      o: (r() + r() + r() - 1.5) / 0.75,
      r: r() > 0.985 ? 2 + r() * 0.8 : 0.5 + Math.pow(r(), 1.6) * 1.1,
      k: 0.85 + r() * 0.3,
      b: 0.6 + r() * 0.4,
      c: r() < 0.55 ? 0 : 1,
      e: Math.floor(r() * SLOTS),
      n: r(), // 먼저 보이는 순서. 길이 짧으면 앞 순서만 보여 촘촘함을 맞춘다.
      hue: 1, // 0은 회색, 1은 파란색
      v: 1,
      m: 0, // 길 위에 들어와 나타난 만큼
      d: 0, // 새 길에서 떨어진 높이
      s: 0, // 그 높이가 줄어드는 빠르기
    };
  }
  /* 길 위의 자리(0은 시작, 1은 끝)와 그 길에서의 높이. */
  along(p) {
    const { x, width, ends } = this.path;
    return (p.u * width - x) / (ends[p.e % ends.length].x - x);
  }
  level(p, at, q = 0) {
    const { y, bend, wide, ends } = this.path,
      t = clamp(at);
    return (
      y +
      (ends[p.e % ends.length].y - y) * smooth(bend, 1, t) +
      p.o *
        (wide ? 1.35 : 1) *
        (1.5 +
          4.5 *
            Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 1.2) *
            (1 - 0.3 * t)) *
        (1 - 0.3 * q)
    );
  }
  /* 이 길에서 보일 차례인지. 짧은 길도 긴 길도 점의 수가 비슷하다. */
  share() {
    const { x, width, ends } = this.path;
    return (FULL * width) / (Math.max(1, ends[0].x - x) * ALL);
  }
  /* 길을 정한다. now면 움직이지 않고 바로 그 모양이 된다. clear는 글자가 끝나는 자리다. */
  aim(path, now = false) {
    const still = now || !this.path || !this.presence,
      seen = still
        ? null
        : this.points.map((p) => {
            const t = this.along(p);
            return t > 0 && t < 1 ? this.level(p, t) + p.d : null;
          });
    this.path = path;
    const share = this.share();
    this.points.forEach((p, i) => {
      const t = this.along(p);
      if (still || seen[i] === null) {
        p.d = p.s = 0;
        p.m = still && t > 0 && t < 1 && p.n < share ? 1 : 0;
      } else p.d = seen[i] - this.level(p, t);
    });
    // 높이를 크게 옮길 때는 길이 거의 자리를 잡은 뒤에 새로 열린 자리를 채운다. 흐름이 두 토막으로 보이지 않는다.
    this.wait = this.points.some((p) => Math.abs(p.d) > 16) ? 0.32 : 0;
    if (still) this.broken = path.broken ? 1 : 0;
    this.shown = true;
  }
  /* 흐름이 없는 화면에서는 새 내용을 가리지 않게 바로 사라진다. */
  hide() {
    this.shown = false;
    this.presence = 0;
  }
  /* 색을 정한다. 같은 화면(place)이 회색에서 파란색이 되면 무언가를 확정했다는 뜻이라 왼쪽부터 번진다.
     화면을 옮겨 색이 달라진 것은 조용히 함께 바뀐다. */
  tone(grey, place) {
    const was = this.tones.get(place),
      first = this.grey === null;
    if (place) this.tones.set(place, grey);
    if (this.grey === grey) return;
    this.grey = grey;
    this.front =
      !first && was !== undefined && was !== grey
        ? { at: grey ? 1.12 : START, way: grey ? -1 : 1 }
        : null;
    if (first) for (const p of this.points) p.hue = grey ? 0 : 1;
  }
  pulse(quiet = false) {
    if (!this.path) return;
    if (!quiet) this.waves.push({ t: START, a: 1 });
    const { x, width, ends } = this.path;
    this.group++;
    // 화면 폭 전체에 고르게 더해, 길 위에는 늘 EXTRA개쯤 보인다.
    for (let n = 0; n < (EXTRA * width) / (ends[0].x - x); n++)
      this.points.push({
        ...this.make(),
        hue: this.grey ? 0 : 1,
        v: 0,
        n: 0,
        m: 1,
        extra: this.group,
      });
  }
  /* 마지막에 늘어난 점을 되돌린다. all이면 모두 지운다. */
  unpulse(all = false) {
    this.waves = [];
    for (const p of this.points)
      if (p.extra && (all || p.extra === this.group)) p.gone = true;
    this.group = all ? 0 : Math.max(0, this.group - 1);
  }
  /* 밝은 물결이 그 자리에 얼마나 가까운지. 파랗게 번지는 앞쪽도 살짝 밝다. */
  near(t) {
    let q = 0;
    for (const w of this.waves)
      q = Math.max(
        q,
        Math.exp(-Math.pow((t - w.t) / (t < w.t ? 0.2 : 0.1), 2)) * w.a,
      );
    if (this.front?.way === 1)
      q = Math.max(
        q,
        Math.exp(
          -Math.pow((t - this.front.at) / (t < this.front.at ? 0.14 : 0.05), 2),
        ) *
          0.55 *
          clamp((1.4 - this.front.at) / 0.3),
      );
    return q;
  }
  /* 시간을 dt초 보낸다. moving이 아니면 점은 멈추고 모양과 색만 마저 바뀐다. */
  step(dt, moving = true) {
    if (!this.path || !this.shown) return;
    const { reveal, front } = this,
      grey = this.grey ? 0 : 1,
      share = this.share(),
      n = Math.max(1, Math.ceil(dt / 0.008)),
      h = dt / n,
      wr = (2 * Math.PI) / 1.8,
      wm = (2 * Math.PI) / MOVE;
    this.presence += (1 - this.presence) * ease(0.12, dt);
    if (this.presence > 0.99) this.presence = 1;
    const broken = this.path.broken ? 1 : 0;
    this.broken += (broken - this.broken) * ease(0.15, dt);
    if (Math.abs(broken - this.broken) < 0.01) this.broken = broken;
    for (let i = 0; i < n; i++) {
      reveal.speed +=
        (wr * wr * (1 - reveal.value) - 2 * wr * reveal.speed) * h;
      reveal.value += reveal.speed * h;
    }
    if (reveal.value > 0.999) reveal.value = 1;
    for (const w of this.waves) {
      w.t += dt / RUN;
      w.a = clamp((1.45 - w.t) / 0.4);
    }
    this.waves = this.waves.filter((w) => w.t < 1.45);
    this.glow += ((this.waves.length ? 1 : 0) - this.glow) * ease(0.12, dt);
    this.wait = Math.max(0, this.wait - dt);
    if (front) front.at += (front.way * dt) / RUN;
    for (const p of this.points) {
      const t = this.along(p),
        inside = t > 0 && t < 1;
      if (moving || this.waves.length)
        p.u +=
          (SPEED *
            dt *
            ((moving ? p.k : 0) + (inside ? 1.6 * this.near(t) : 0))) /
          this.path.width;
      if (p.u > 1) p.u -= 1;
      if (inside && p.n < share) {
        if (p.m || !this.wait) p.m = Math.min(1, p.m + dt / 0.3);
      } else p.m = inside ? Math.max(0, p.m - dt / 0.35) : 0;
      if (p.d || p.s) {
        for (let i = 0; i < n; i++) {
          p.s += (-wm * wm * p.d - 2 * wm * p.s) * h;
          p.d += p.s * h;
        }
        if (Math.abs(p.d) < 0.05 && Math.abs(p.s) < 1) p.d = p.s = 0;
      }
      if (
        p.hue !== grey &&
        (!front || (front.way > 0 ? t < front.at : t > front.at))
      ) {
        p.hue += (grey - p.hue) * ease(front ? 0.1 : 0.2, dt);
        if (Math.abs(p.hue - grey) < 0.02) p.hue = grey;
      }
      if (p.extra) p.v += ((p.gone ? 0 : 1) - p.v) * ease(0.2, dt);
    }
    if (this.points.some((p) => p.gone && p.v < 0.02))
      this.points = this.points.filter((p) => !p.gone || p.v >= 0.02);
    if (front && (front.at > 1.45 || front.at < -0.45)) this.front = null;
  }
  /* 움직임을 줄인 사람에게는 끝난 모습만 보여 준다. */
  settle() {
    this.reveal = { value: 1, speed: 0 };
    this.waves = [];
    this.front = null;
    this.glow = 0;
    this.points = this.points.filter((p) => !p.gone);
    if (this.shown) this.presence = 1;
    if (this.path) this.broken = this.path.broken ? 1 : 0;
    const share = this.path && this.share();
    for (const p of this.points) {
      p.hue = this.grey ? 0 : 1;
      p.v = 1;
      p.d = p.s = 0;
      p.m = p.n < share ? 1 : 0;
    }
  }
  /* 점을 흘리지 않아도 마저 그릴 것이 남았는지. */
  busy() {
    if (!this.path || !this.shown) return false;
    const share = this.share();
    return (
      this.presence !== 1 ||
      this.reveal.value !== 1 ||
      this.broken !== (this.path.broken ? 1 : 0) ||
      this.waves.length > 0 ||
      !!this.front ||
      this.glow > 0.02 ||
      this.points.some((p) => {
        const t = this.along(p);
        return (
          p.hue !== (this.grey ? 0 : 1) ||
          p.gone ||
          p.v < 0.98 ||
          p.d !== 0 ||
          (t > 0 && t < 1 && p.m !== (p.n < share ? 1 : 0))
        );
      })
    );
  }
  /* 점 하나를 그릴 자리와 진하기. 보이지 않으면 null. */
  place(p) {
    const t = this.along(p),
      rv = this.reveal.value * 1.2;
    if (t <= 0 || t >= 1 || t > rv || !p.m) return null;
    const { x: from, width, clear = from } = this.path,
      x = p.u * width;
    let a =
      p.b *
      p.v *
      p.m *
      this.presence *
      smooth(0, 0.03, t) *
      clamp((1 - t) / 0.03) *
      clamp((rv - t) / 0.15);
    if (p.extra || p.n > (this.share() * PALE) / FULL) a *= p.hue;
    // 글자 곁에서는 제 높이에 온 점만 보인다. 옮겨 가는 점은 글자 바깥에서만 보인다.
    if (p.d)
      a *= Math.max(
        smooth(clear, clear + 60, x),
        clamp((16 - Math.abs(p.d)) / 8),
      );
    // 연결하지 못했을 때는 길이 중간에서 끊긴다.
    if (t > 0.42 + p.b * 0.2) a *= 1 - this.broken;
    if (a < 0.004) return null;
    const q = this.near(t);
    return { x, y: this.level(p, t, q) + p.d, r: p.r * (1 + 0.6 * q), a, q };
  }
}
