import React, { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Spring, clamp, mix } from "../view/spring.js";
import { useLayer } from "../state/useRoute.js";
import Icon from "./Icon.jsx";

/* 표에서 누른 칸 옆에 뜨는 작은 창. 누른 칸에서 나오고 그 칸으로 돌아간다.
   open: { key, title, target, below, content } 또는 null */
export default function PlanWindow({ open, onClose }) {
  const box = useRef(null),
    spring = useRef(null),
    side = useRef(-1),
    [shown, setShown] = useState(null),
    now = open || shown,
    isOpen = useRef(false);
  isOpen.current = !!open;
  useLayer(open, () => onClose(true));
  useLayoutEffect(() => {
    spring.current = new Spring(
      0,
      (v) => {
        const el = box.current;
        if (!el) return;
        // 숨은 창에는 커서를 둘 수 없으므로 여는 중에는 처음부터 보이는 상태로 둔다.
        el.style.visibility =
          isOpen.current || v > 0.005 ? "visible" : "hidden";
        el.style.opacity = clamp(v * 1.6);
        el.style.transform = `translateX(${(1 - v) * side.current * 14}px) scale(${mix(0.86, 1, v)})`;
        el.style.filter = v < 0.995 ? `blur(${(1 - clamp(v)) * 4}px)` : "";
      },
      { response: 0.24, onEnd: () => !isOpen.current && setShown(null) },
    );
    return () => spring.current.stop();
  }, []);
  useLayoutEffect(() => {
    if (!open) {
      spring.current.set(0);
      return;
    }
    setShown(open);
    const el = box.current,
      b = open.target.getBoundingClientRect(),
      w = el.offsetWidth,
      h = el.offsetHeight;
    let x, y;
    if (open.below) {
      x = clamp(b.left - 4, 16, innerWidth - w - 16);
      y = clamp(b.bottom + 8, 88, Math.max(88, innerHeight - h - 16));
      side.current = 0;
      el.style.transformOrigin = "20% 0";
    } else {
      let right = true;
      x = b.right + 12;
      if (x + w > innerWidth - 16) {
        x = b.left - w - 12;
        right = false;
      }
      if (x < 16) x = clamp(b.left, 16, Math.max(16, innerWidth - w - 16));
      y = clamp(b.top - 12, 88, Math.max(88, innerHeight - h - 16));
      side.current = right ? -1 : 1;
      el.style.transformOrigin = `${right ? 0 : 100}% ${b.top + 28 - y}px`;
    }
    el.style.left = `${x + scrollX}px`;
    el.style.top = `${y + scrollY}px`;
    spring.current.set(1);
    el.style.visibility = "visible";
    const first =
      el.querySelector("[data-first]") || el.querySelector(".h-close");
    first?.focus({ preventScroll: true });
  }, [open?.key]);
  useLayoutEffect(() => {
    if (!open) return;
    const key = (e) =>
        e.key === "Escape" && !e.defaultPrevented && onClose(true),
      away = (e) => {
        if (
          !box.current?.contains(e.target) &&
          !e.target.closest(".h-list,.rd-item,.rd-goal")
        )
          onClose(false);
      },
      size = () => onClose(false);
    addEventListener("keydown", key);
    addEventListener("pointerdown", away);
    addEventListener("resize", size);
    return () => {
      removeEventListener("keydown", key);
      removeEventListener("pointerdown", away);
      removeEventListener("resize", size);
    };
  }, [open?.key]);
  if (!now)
    return createPortal(<div ref={box} className="rd-window" />, document.body);
  return createPortal(
    <div
      ref={box}
      className="rd-window h-glass h-new"
      role="dialog"
      aria-label={now.title}
      inert={open ? undefined : ""}
    >
      <header>
        <h2>{now.title}</h2>
        <button
          type="button"
          className="h-close"
          aria-label="닫기"
          onClick={() => onClose(true)}
        >
          <Icon name="close" />
        </button>
      </header>
      {now.content}
    </div>,
    document.body,
  );
}
