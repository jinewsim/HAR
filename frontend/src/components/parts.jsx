import React, { useEffect, useRef, useState } from "react";
import { useKept } from "../state/useRoute.js";
import Icon from "./Icon.jsx";

/* 짧게 펼치고 접는 칸. 접혀 있을 때는 보이지 않고 키보드로도 닿지 않는다. */
export function Reveal({ open, children }) {
  return (
    <div className={`h-reveal ${open ? "h-open" : ""}`}>
      <div>{children}</div>
    </div>
  );
}
/* 펼친 줄의 목록. 하나를 펼쳐도 이미 펼친 줄은 접지 않는다. */
const toggling = (setOpen) => (key) =>
  setOpen((list) =>
    list.includes(key) ? list.filter((k) => k !== key) : [...list, key],
  );
export function useOpen(initial = []) {
  const [open, setOpen] = useState(initial);
  return [open, toggling(setOpen), setOpen];
}
/* 다른 화면에 다녀와도 펼친 줄이 그대로 남는다. */
export function useKeptOpen(name, initial = []) {
  const [open, setOpen] = useKept(name, initial);
  return [open, toggling(setOpen)];
}
/* 스크롤할 때마다 화면에서 값을 읽는다. 글자나 참·거짓처럼 바로 견줄 수 있는 값만 쓴다. */
const BAR = 80, // 상단 바의 아래쪽 끝
  LINE = 136; // 이름이 붙어 길어진 상단 바의 아래쪽 끝
const behind = (el) => !!el && el.getBoundingClientRect().bottom < BAR;
function useOnScroll(read, initial) {
  const [value, setValue] = useState(initial),
    now = useRef(read);
  now.current = read;
  const check = () => setValue(now.current());
  useEffect(check);
  useEffect(() => {
    addEventListener("scroll", check, { passive: true });
    addEventListener("resize", check);
    return () => {
      removeEventListener("scroll", check);
      removeEventListener("resize", check);
    };
  }, []);
  return value;
}
/* 고른 것이 상단 바 뒤로 들어갔는지. 그때 상단 바에 이름을 이어 붙인다. */
export const useStuck = (find) => useOnScroll(() => behind(find()), false);
/* 상단 바 바로 아래에 걸린 묶음의 이름. 긴 목록에서 지금 어디를 보는지 알려 준다. */
export const usePart = (list) =>
  useOnScroll(() => {
    const part = [
      ...(list.current?.querySelectorAll("[data-part]") ?? []),
    ].find((el) => {
      // 접힌 분야는 안쪽 높이가 남아 있어 세지 않는다.
      if (el.closest(".h-reveal:not(.h-open)")) return false;
      const { top, bottom } = el.getBoundingClientRect();
      return top < LINE && bottom > LINE;
    });
    return part?.dataset.part ?? "";
  }, "");
/* 누르면 펼쳐지는 줄. 펼칠 것이 없으면 화살표를 붙이지 않는다. */
export function Fold({ title, count, text, end, open, onToggle, children }) {
  const body = (
    <>
      <span className="h-row-text">
        <b>
          {title}
          {count && <small>{count}</small>}
        </b>
        <span>{text}</span>
      </span>
      {end}
      {children ? <Icon name="down" /> : <i className="h-row-blank" />}
    </>
  );
  return (
    <div className="h-fold-row">
      {children ? (
        <button
          type="button"
          className="h-row"
          aria-expanded={open}
          onClick={onToggle}
        >
          {body}
        </button>
      ) : (
        <div className="h-row">{body}</div>
      )}
      {children && <Reveal open={open}>{children}</Reveal>}
    </div>
  );
}
/* 막대 아래의 색 설명. items: [색 이름, 글] */
export function Legend({ items }) {
  return (
    <p className="h-legend">
      {items.map(([tone, text]) => (
        <span key={text} className={`h-legend-${tone}`}>
          {text}
        </span>
      ))}
    </p>
  );
}
/* 과목 옆의 짧은 상태. */
const STATES = { done: "이수", now: "이번 학기", planned: "로드맵에 있음" };
export function CourseState({ status }) {
  return (
    <span className={`h-state ${status === "done" ? "h-done" : ""}`}>
      {status === "done" && <Icon name="check" size={16} />}
      {STATES[status]}
    </span>
  );
}
/* 바뀐 글이 살짝 밀려 들어온다. 되돌릴 때는 from이 -1이라 반대쪽에서 돌아온다. */
export function Swap({ id, from = 1, children }) {
  const first = useRef(true),
    still = first.current;
  useEffect(() => {
    first.current = false;
  }, []);
  return (
    <span
      key={String(id)}
      className={still ? "" : "h-swap"}
      style={{ "--from": `${from * 10}px` }}
    >
      {children}
    </span>
  );
}
