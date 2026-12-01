import React, { useEffect, useRef } from "react";
import { TRACKS, SKILLS } from "../domain/engine.js";
export const pages = {
  dashboard: "대시보드·모니터링",
  replay: "학습 리플레이",
  competency: "직무 역량 분석",
  roadmap: "전공·진로 로드맵",
  records: "이수·활동 기록",
  graduation: "졸업요건",
  portfolio: "포트폴리오",
  connect: "학교 내역 가져오기",
};
export function Heading({ title, description, children }) {
  return (
    <div className="page-heading">
      <div>
        <div className="greeting">YOUR LEARNING, YOUR DIRECTION</div>
        <h1>{title}</h1>
        <p className="subtitle">{description}</p>
      </div>
      {children}
    </div>
  );
}
export function Metric({ label, value, unit, note, progress }) {
  return (
    <article className="card metric">
      <div className="metric-label">{label}</div>
      <div className="metric-value">
        {value}
        <span>{unit}</span>
      </div>
      <div className="metric-note">{note}</div>
      {progress !== undefined && <progress max="100" value={progress} />}
    </article>
  );
}
export function TrackSelect({ value, onChange, allowAuto = true, label }) {
  return (
    <label className="field">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {allowAuto ? (
          <option value="auto">직무에 따라 추천</option>
        ) : (
          <option value="">미등록 · 선택해 주세요</option>
        )}
        {Object.entries(TRACKS).map(([id, t]) => (
          <option key={id} value={id}>
            {t.name}
            {t.legacy ? " · 기존 자료" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Modal({ title, children, onClose, wide = false }) {
  const panel = useRef(null);
  useEffect(() => {
    const previous = document.activeElement,
      overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.querySelector("input,select,textarea,button")?.focus();
    return () => {
      document.body.style.overflow = overflow;
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  return (
    <div
      className="overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className={`modal ${wide ? "wide" : ""}`}
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          if (e.key === "Tab") {
            const nodes = [
                ...panel.current.querySelectorAll(
                  "button,input,select,textarea,a[href]",
                ),
              ].filter((x) => !x.disabled),
              first = nodes[0],
              last = nodes.at(-1);
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last?.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first?.focus();
            }
          }
        }}
      >
        <div className="space modal-header">
          <h2>{title}</h2>
          <button className="icon-button" onClick={onClose} aria-label="닫기">
            ×
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
export function DownloadButton({ value, name, children }) {
  return (
    <button
      className="btn"
      onClick={() =>
        download(JSON.stringify(value, null, 2), name, "application/json")
      }
    >
      {children}
    </button>
  );
}
export function download(text, name, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const gpaText = (n) =>
  (Math.floor((n + Number.EPSILON) * 100) / 100).toFixed(2);
export function Radar({ analysis }) {
  const pos = (i, v) => [
      160 + (Math.cos(-Math.PI / 2 + (i * Math.PI * 2) / 5) * 70 * v) / 100,
      115 + (Math.sin(-Math.PI / 2 + (i * Math.PI * 2) / 5) * 70 * v) / 100,
    ],
    poly = (values) => values.map((v, i) => pos(i, v).join(",")).join(" ");
  return (
    <svg
      viewBox="0 0 320 245"
      role="img"
      aria-label="현재 역량과 목표 역량 비교"
    >
      {[25, 50, 75, 100].map((n) => (
        <polygon
          key={n}
          points={poly(Array(5).fill(n))}
          fill="none"
          stroke="#dbe8f5"
        />
      ))}
      <polygon
        points={poly(analysis.target)}
        fill="#d2dfe755"
        stroke="#91a8bd"
        strokeDasharray="4 3"
      />
      <polygon
        points={poly(analysis.scores)}
        fill="#6ca0d870"
        stroke="#2879c6"
      />
      {SKILLS.map((s, i) => {
        const p = pos(i, 140);
        return (
          <text
            key={s}
            x={p[0]}
            y={p[1]}
            textAnchor="middle"
            fontSize="11"
            fill="#546d87"
          >
            {s}
          </text>
        );
      })}
    </svg>
  );
}
