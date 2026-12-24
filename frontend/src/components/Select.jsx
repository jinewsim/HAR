import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon.jsx";

/* 목록은 화면 위에 떠서 열리는 글래스다. 창 안에서 열어도 뒤가 흐려지도록 body에 그린다.
   groups: [{ label, options: [{ value, label, hint }] }] */
export default function Select({
  value,
  onChange,
  options,
  groups = [{ options }],
  placeholder = "선택",
  label,
  kind = "box",
  note,
  disabled = false,
  invalid,
}) {
  const flat = groups.flatMap((g) => g.options),
    chosen = flat.findIndex((o) => o.value === value),
    [open, setOpen] = useState(false),
    [active, setActive] = useState(0),
    [place, setPlace] = useState(null),
    button = useRef(null),
    list = useRef(null),
    typed = useRef({ text: "", at: 0 }),
    id = useId();
  function show() {
    if (disabled) return;
    setActive(Math.max(0, chosen));
    setOpen(true);
  }
  function choose(i) {
    setOpen(false);
    if (flat[i] && flat[i].value !== value) onChange(flat[i].value);
  }
  useLayoutEffect(() => {
    if (!open) return;
    const b = button.current.getBoundingClientRect(),
      want = Math.min(320, list.current.scrollHeight + 2),
      below = innerHeight - b.bottom - 16,
      up = below < want && b.top - 88 > below,
      height = Math.min(want, up ? b.top - 88 : below),
      width = kind === "row" ? Math.min(360, b.width) : b.width;
    setPlace({
      left: kind === "row" ? b.right - width : b.left,
      top: up ? b.top - height - 6 : b.bottom + 6,
      width,
      maxHeight: height,
    });
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const away = (e) => {
        if (
          !button.current?.contains(e.target) &&
          !list.current?.contains(e.target)
        )
          setOpen(false);
      },
      moved = (e) => {
        if (!list.current?.contains(e.target)) setOpen(false);
      };
    addEventListener("pointerdown", away, true);
    addEventListener("scroll", moved, true);
    addEventListener("resize", moved);
    return () => {
      removeEventListener("pointerdown", away, true);
      removeEventListener("scroll", moved, true);
      removeEventListener("resize", moved);
    };
  }, [open]);
  useEffect(() => {
    if (open)
      list.current
        ?.querySelector(`[data-i="${active}"]`)
        ?.scrollIntoView({ block: "nearest" });
  }, [open, active, place]);
  function key(e) {
    const move = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (move) {
      e.preventDefault();
      if (!open) show();
      else setActive((i) => Math.min(flat.length - 1, Math.max(0, i + move)));
    } else if (open && (e.key === "Home" || e.key === "End")) {
      e.preventDefault();
      setActive(e.key === "Home" ? 0 : flat.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (open) choose(active);
      else show();
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === "Tab") setOpen(false);
    else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
      const t = typed.current,
        now = Date.now();
      t.text = now - t.at < 700 ? t.text + e.key : e.key;
      t.at = now;
      const i = flat.findIndex((o) =>
        o.label.toLowerCase().startsWith(t.text.toLowerCase()),
      );
      if (i >= 0) {
        if (!open) show();
        setActive(i);
      }
    }
  }
  let n = -1;
  return (
    <>
      <button
        type="button"
        ref={button}
        role="combobox"
        className={`h-select h-select-${kind} ${open ? "h-open" : ""} ${chosen < 0 ? "h-empty" : ""}`}
        aria-label={`${label}, ${flat[chosen]?.label || placeholder}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={key}
      >
        <span>{flat[chosen]?.label || placeholder}</span>
        {note && <small>{note}</small>}
        <Icon name="down" />
      </button>
      {open &&
        createPortal(
          <div
            className="h-list"
            id={id}
            role="listbox"
            aria-label={label}
            ref={list}
            style={place || { visibility: "hidden", top: 0, left: 0 }}
          >
            {groups.map((g, gi) => (
              <div
                key={g.label || gi}
                role={g.label ? "group" : "presentation"}
                aria-label={g.label}
              >
                {g.label && <p>{g.label}</p>}
                {g.options.map((o) => {
                  const i = ++n;
                  return (
                    <div
                      key={o.value}
                      id={`${id}-${i}`}
                      data-i={i}
                      role="option"
                      aria-selected={i === chosen}
                      className={i === active ? "h-active" : ""}
                      onPointerMove={() => i !== active && setActive(i)}
                      onClick={() => choose(i)}
                    >
                      {o.label}
                      {o.hint && <small>{o.hint}</small>}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
