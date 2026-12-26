import React, { useEffect, useRef, useState } from "react";
import { Spring, clamp, mix } from "../view/spring.js";
import Flow from "./Flow.jsx";
import { useLayer } from "../state/useRoute.js";
import Icon from "./Icon.jsx";

export function Button({ kind = "outline", className = "", ...props }) {
  return (
    <button
      type="button"
      className={`h-btn h-btn-${kind} ${className}`}
      {...props}
    />
  );
}

/* 화면 머리: 왼쪽은 제목과 버튼, 오른쪽은 흐름이 닿는 곳. children은 왼쪽 단에 이어진다. */
export function Hero({
  title,
  description,
  actions,
  aside,
  grey,
  pulse,
  watch,
  home = false,
  broken = false,
  waiting = false,
  children,
}) {
  return (
    <section
      className={`h-hero ${home ? "h-hero-home" : ""} ${children ? "h-hero-tall" : ""}`}
    >
      {aside && (
        <Flow
          grey={grey}
          wide={home}
          broken={broken}
          waiting={waiting}
          pulse={pulse}
          watch={watch}
        />
      )}
      <div className="h-hero-main">
        <h1>{title}</h1>
        {description && (
          <p {...{ [home ? "data-flow-under" : "data-flow-from"]: "" }}>
            {description}
          </p>
        )}
        {actions && (
          <div
            className="h-hero-actions"
            {...(home ? { "data-flow-from": "" } : {})}
          >
            {actions}
          </div>
        )}
        {children}
      </div>
      {aside && <div className="h-hero-aside">{aside}</div>}
    </section>
  );
}

/* 진한 막대는 이수, 옅은 막대(planned)는 로드맵에 있는 만큼이다. */
export function Progress({ value, total, planned = 0, delay = 0 }) {
  return (
    <div className="h-progress" aria-hidden="true">
      {planned > 0 && (
        <u
          style={{
            width: `${clamp(total ? (value + planned) / total : 0) * 100}%`,
          }}
        />
      )}
      <i
        style={{
          width: `${clamp(total ? value / total : 0) * 100}%`,
          transitionDelay: `${delay}ms`,
        }}
      />
    </div>
  );
}
/* 값이 바뀌면 숫자가 이어서 움직인다. 이수로 기록한 때는 흐름의 물결이 닿은 뒤에 오른다. */
export function useCount(value, delay = 0) {
  const [shown, setShown] = useState(value),
    spring = useRef(null);
  if (!spring.current)
    spring.current = new Spring(value, () => {}, { response: 0.7, scale: 10 });
  useEffect(() => {
    spring.current.onChange = (v) =>
      setShown(Number.isInteger(value) ? Math.round(v) : Math.round(v * 2) / 2);
    spring.current.set(value, delay);
    return () => spring.current.stop();
  }, [value, delay]);
  return shown;
}

export const TRACK_TONES = {
  primary: ["#2b66f6", "#eef3ff", "#1f4fd1"],
  secondary: ["#0d9d85", "#e6f6f3", "#0b7a68"],
  general: ["#7a8aa6", "#f0f3f8", "#4b5a78"],
  program: ["#a638b0", "#faeefb", "#7f2a87"],
  outside: ["#c2571a", "#fdf0e8", "#8f3e10"],
};
export const toneStyle = (tone) => {
  const [c, s, t] = TRACK_TONES[tone];
  return { "--c": c, "--s": s, "--t": t };
};
export function TrackLabel({ tone, children }) {
  return (
    <span className="h-track-label" style={toneStyle(tone)}>
      {children}
    </span>
  );
}

/* 흐름이 닿는 이름. 누르면 그것을 바꾸는 화면으로 간다. */
export function AsideLink({
  size = "h-xl",
  flow = true,
  label,
  onClick,
  children,
}) {
  return (
    <h2
      className={`h-aside-title ${size}`}
      {...(flow ? { "data-flow-to": "" } : {})}
    >
      <button
        type="button"
        className="h-title-link"
        aria-label={label}
        onClick={onClick}
      >
        {children}
        <Icon name="right" />
      </button>
    </h2>
  );
}

export function RowList({ children }) {
  return <div className="h-rows">{children}</div>;
}
/* 한 줄 전체가 눌린다. 누를 수 없는 줄은 화살표를 붙이지 않는다. */
export function Row({
  label,
  title,
  text,
  end,
  onClick,
  href,
  danger,
  chosen,
}) {
  const body = (
    <>
      {label}
      <span className="h-row-text">
        <b className={danger ? "h-danger" : ""}>{title}</b>
        {text && <span>{text}</span>}
      </span>
      {end && <span className="h-row-end">{end}</span>}
      {(onClick || href) && <Icon name="right" />}
    </>
  );
  if (href)
    return (
      <a className="h-row" href={href} target="_blank" rel="noreferrer">
        {body}
      </a>
    );
  return onClick ? (
    <button
      type="button"
      className={`h-row ${chosen ? "h-row-chosen" : ""}`}
      aria-current={chosen || undefined}
      onClick={onClick}
    >
      {body}
    </button>
  ) : (
    <div className="h-row">{body}</div>
  );
}

/* 할 일 순서: 끝난 것은 체크, 지금 할 것은 파란 번호. */
export function Steps({ items }) {
  const now = items.findIndex((x) => !x.done);
  return (
    <ol className="h-steps">
      {items.map((x, i) => {
        const state = x.done ? "done" : i === now ? "now" : "later",
          body = (
            <>
              <span className="h-step-mark">
                {x.done ? <Icon name="check" size={16} /> : i + 1}
              </span>
              <span>{x.title}</span>
              {x.done && <span className="h-sr">끝났습니다</span>}
            </>
          );
        return (
          <li
            key={x.title}
            className={`h-step-${state}`}
            aria-current={state === "now" ? "step" : undefined}
          >
            {x.href ? (
              <a href={x.href} target="_blank" rel="noreferrer">
                {body}
              </a>
            ) : (
              <button type="button" onClick={x.onClick}>
                {body}
              </button>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/* 알림: 아래에서 올라와 잠시 머문다. 마우스를 올려 두면 사라지지 않는다. */
export function Toast({ toast, onClose }) {
  const box = useRef(null),
    spring = useRef(null),
    [shown, setShown] = useState(null),
    close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    spring.current = new Spring(
      0,
      (v) => {
        const el = box.current;
        if (!el) return;
        el.style.visibility = v > 0.005 ? "visible" : "hidden";
        el.style.opacity = clamp(v);
        el.style.transform = `translate(-50%,${(1 - v) * 24}px) scale(${mix(0.96, 1, v)})`;
      },
      { response: 0.38 },
    );
    return () => spring.current.stop();
  }, []);
  useEffect(() => {
    if (!toast) {
      spring.current.set(0);
      return;
    }
    setShown(toast);
    spring.current.set(1);
    let timer;
    const hide = () => {
      if (box.current?.matches(":hover,:focus-within"))
        timer = setTimeout(hide, 1500);
      else close.current();
    };
    // 저장하지 못했다는 알림은 다시 저장할 때까지 남겨 둔다.
    if (!toast.stay) timer = setTimeout(hide, 5200);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <div className={`h-toast ${toast ? "" : "h-toast-out"}`} ref={box}>
      <Icon
        name={shown?.bad ? "alert" : "check"}
        className={shown?.bad ? "h-bad" : "h-good"}
      />
      <span role="status">{toast ? toast.text : shown?.text}</span>
      {shown?.action && (
        <button
          type="button"
          tabIndex={toast ? 0 : -1}
          onClick={() => {
            const run = shown.action.run;
            onClose();
            run();
          }}
        >
          {shown.action.label}
        </button>
      )}
    </div>
  );
}

/* 뒤를 어둡게 하고 답을 기다리는 창. 글이 또렷하게 읽히도록 불투명한 흰 바탕이다. */
export function Dialog({ title, onClose, wide, children }) {
  const box = useRef(null);
  useLayer(true, onClose);
  useEffect(() => {
    const el = box.current,
      before = document.activeElement;
    el.showModal();
    el.querySelector("[data-first]")?.focus();
    return () => {
      el.close();
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      className={`h-dialog h-new ${wide ? "h-dialog-wide" : ""}`}
      ref={box}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={(e) => e.target === box.current && onClose()}
    >
      <div>
        <header>
          <h2>{title}</h2>
          <button
            type="button"
            className="h-close"
            aria-label="닫기"
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
/* 되돌릴 수 없거나 다른 화면까지 바뀔 때만 묻는다. other는 취소 대신 놓는 두 번째 답이다. */
export function Confirm({
  title,
  text,
  action,
  danger,
  other = "취소",
  onOther,
  onConfirm,
  onClose,
}) {
  return (
    <Dialog title={title} onClose={onClose}>
      <p className="h-dialog-text">{text}</p>
      <footer>
        <Button kind="secondary" onClick={onOther ?? onClose} data-first="">
          {other}
        </Button>
        <Button kind={danger ? "danger" : "primary"} onClick={onConfirm}>
          {action}
        </Button>
      </footer>
    </Dialog>
  );
}
