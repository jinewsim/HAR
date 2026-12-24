import React, { useEffect, useRef } from "react";
import { reduceMotion } from "../view/spring.js";
import { FlowPause, useFlowPaused } from "./Flow.jsx";

/* 로그인 화면의 큰 흐름: 흩어진 기록이 모였다가 로그인 창 뒤에서 세 갈래로 나뉜다.
   점은 WebGL로 그리고, intro가 가리키는 글 위로는 지나가지 않는다. */
const LAP = 38, // 점 하나가 화면을 지나는 시간(초)
  ENTER = 3.2; // 처음 밀려 들어오는 시간(초)
const VERTEX = `attribute vec4 a;attribute vec4 b;uniform vec2 size;uniform vec4 keep;uniform float T,front,dpr,time;varying vec4 c;varying float px;
void main(){
  float u=fract(a.x+T*b.x)*1.06-.03,wide=pow(1.-smoothstep(-.05,.58,u),1.15),fan=smoothstep(.44,1.04,u),s=size.y/900.;
  float off=a.z<.5?-350.:a.z<1.5?-60.:215.,thin=a.z<.5?24.:a.z<1.5?19.:14.;
  float y=742.-240.*smoothstep(.02,.62,u)+18.*sin(u*5.2)+off*fan+a.y*(thin+118.*wide)+3.*sin(time*.5+a.x*40.);
  vec2 p=vec2(u*size.x,y*s);
  vec2 d=max(max(keep.xy-p,p-keep.zw),0.);
  float clear=smoothstep(6.,64.,length(d)),seen=1.-smoothstep(front-.22,front,u);
  float k=clamp(size.x/1440.,.72,1.5);px=max(2.*a.w*k*dpr,1.5)+1.;
  gl_PointSize=px;gl_Position=vec4(p.x/size.x*2.-1.,1.-p.y/size.y*2.,0.,1.);
  c=vec4(b.yzw,clear*seen);
}`,
  FRAGMENT = `precision mediump float;varying vec4 c;varying float px;void main(){float r=length(gl_PointCoord-.5)*px,m=(1.-smoothstep(px*.5-1.,px*.5,r))*c.a;gl_FragColor=vec4(c.rgb*m,m);}`;
function makePoints() {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    gauss = () =>
      Math.max(
        -2.2,
        Math.min(
          2.2,
          Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.28318 * rnd()),
        ),
      );
  const light = [0.561, 0.698, 1],
    middle = [0.361, 0.553, 1],
    brand = [0.169, 0.4, 0.965],
    data = [];
  [5600, 3700, 2100].forEach((n, branch) => {
    for (let i = 0; i < n; i++) {
      const big = rnd();
      let r =
        big > 0.9985
          ? 5 + rnd() * 3.5
          : big > 0.95
            ? 2.2 + rnd() * 1.7
            : 0.6 + Math.pow(rnd(), 1.6) * 1.5;
      if (branch === 2) r *= 0.85;
      const q = rnd(),
        color =
          branch === 0
            ? q < 0.25
              ? light
              : q < 0.88
                ? brand
                : middle
            : branch === 1
              ? q < 0.4
                ? light
                : q < 0.88
                  ? middle
                  : brand
              : q < 0.7
                ? light
                : middle;
      data.push(
        rnd(),
        gauss() * (rnd() < 0.6 ? 0.6 : 1.25),
        branch,
        r,
        1 + (rnd() - 0.5) * 0.3,
        ...color,
      );
    }
  });
  return new Float32Array(data);
}
export default function LoginFlow({ intro }) {
  const canvas = useRef(null),
    run = useRef(() => {}),
    [paused] = useFlowPaused();
  useEffect(() => {
    const cv = canvas.current,
      gl = cv.getContext("webgl", {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
      });
    if (!gl) return;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return;
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    const data = makePoints(),
      buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    ["a", "b"].forEach((name, i) => {
      const at = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 32, i * 16);
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const u = Object.fromEntries(
      ["size", "keep", "T", "front", "dpr", "time"].map((name) => [
        name,
        gl.getUniformLocation(program, name),
      ]),
    );
    let on = true,
      raf = 0,
      last = 0,
      time = 0,
      T = 0;
    function measure() {
      const d = Math.min(2, devicePixelRatio || 1),
        w = cv.clientWidth,
        h = cv.clientHeight,
        k = intro.current?.getBoundingClientRect();
      cv.width = Math.round(w * d);
      cv.height = Math.round(h * d);
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(u.size, w, h);
      gl.uniform1f(u.dpr, d);
      if (k) gl.uniform4f(u.keep, k.left, k.top, k.right, k.bottom);
      draw();
    }
    function draw() {
      const e = reduceMotion() ? 1 : Math.min(1, time / ENTER);
      gl.uniform1f(u.T, T);
      gl.uniform1f(u.time, time);
      gl.uniform1f(u.front, (1 - Math.pow(1 - e, 2.2)) * 1.3);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.POINTS, 0, data.length / 8);
    }
    function loop(t) {
      raf = 0;
      const dt = Math.min(0.04, Math.max(0, t - last) / 1000);
      last = t;
      time += dt;
      T += (dt * (1 + 3.5 * Math.exp(-time / 1.3))) / LAP;
      draw();
      kick();
    }
    function kick() {
      if (!raf && on && !reduceMotion()) raf = requestAnimationFrame(loop);
    }
    run.current = (value) => {
      on = value;
      if (!on) {
        cancelAnimationFrame(raf);
        raf = 0;
        // 멈춘 채로 들어오면 다 들어온 모습으로 둔다.
        time = Math.max(time, ENTER);
        draw();
      } else {
        last = performance.now();
        kick();
      }
    };
    const sizes = new ResizeObserver(measure);
    sizes.observe(cv);
    addEventListener("scroll", measure, { passive: true });
    document.fonts?.ready.then(() => cv.isConnected && measure());
    measure();
    last = performance.now();
    return () => {
      cancelAnimationFrame(raf);
      sizes.disconnect();
      removeEventListener("scroll", measure);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      run.current = () => {};
    };
  }, []);
  useEffect(() => run.current(!paused), [paused]);
  return (
    <>
      <canvas ref={canvas} className="h-login-flow" aria-hidden="true" />
      <FlowPause className="h-login-pause" />
    </>
  );
}
