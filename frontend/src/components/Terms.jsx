import React from "react";
import Icon from "./Icon.jsx";
import { TrackLabel } from "./ui.jsx";

/* 학기 이름을 왼쪽에 두고 그 학기의 기록을 오른쪽에 늘어놓는다. */
export function Term({ title, text, children }) {
  return (
    <section className="h-term">
      <header>
        <h2>{title}</h2>
        {text && <p>{text}</p>}
      </header>
      <div>{children}</div>
    </section>
  );
}
/* 같은 트랙이나 구분이 이어지면 이름과 막대를 하나로 묶는다. */
export function Group({ label, children }) {
  return (
    <div className="h-term-group">
      <TrackLabel tone={label.tone}>{label.text}</TrackLabel>
      {children}
    </div>
  );
}
export function RecordRow({ title, text, middle, end, quiet, mark, onClick }) {
  const body = (
    <>
      {mark}
      <span className="h-record-text">
        <b>{title}</b>
        {text && <span>{text}</span>}
      </span>
      {middle && <small>{middle}</small>}
      <b className={`h-record-end ${quiet ? "h-quiet" : ""}`}>{end}</b>
      {onClick && <Icon name="right" />}
    </>
  );
  return onClick ? (
    <button type="button" className="h-record" onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className="h-record">{body}</div>
  );
}
export function SearchField({ label, value, onChange, ...input }) {
  return (
    <label className="h-search">
      <Icon name="search" />
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...input}
      />
    </label>
  );
}
/* 비교과 포인트와 프로그램 찾기가 함께 쓰는 안내. */
export const capText = (points) =>
  points.currentCap > 200
    ? `이번 학기는 ${points.currentCap}pt까지 인정됩니다.`
    : "한 학기에 200pt까지 인정됩니다.";
