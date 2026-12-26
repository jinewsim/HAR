import React, { useEffect, useId, useRef, useState } from "react";
import { useKept } from "../state/useRoute.js";
import { searchRoles, taskText } from "../view/job-view.js";
import Icon from "./Icon.jsx";
import { TrackLabel } from "./ui.jsx";

/* 직무를 고르는 큰 입력칸. 누르면 내 트랙의 직무가 나오고, 이름을 적으면 전체 직무에서 찾는다. */
export default function JobField({ role, groups, onPick, onAll }) {
  const id = useId(),
    box = useRef(null),
    list = useRef(null),
    [open, setOpen] = useState(false),
    // 다른 곳을 눌러도, 직무를 보고 돌아와도 적던 글은 남는다.
    [query, setQuery] = useKept("query", null),
    [active, setActive] = useState(-1),
    typed = !!query?.trim(),
    mine = groups.flatMap((g) => g.roles),
    shown = typed
      ? [{ key: "found", label: null, roles: searchRoles(query, mine) }]
      : groups,
    // 두 트랙에 같은 직무가 있을 수 있어 순서로 구분한다.
    all = shown.flatMap((g) => g.roles);
  useEffect(() => {
    if (open && active >= 0)
      list.current
        ?.querySelector(`[data-i="${active}"]`)
        ?.scrollIntoView({ block: "nearest" });
  }, [open, active]);
  function show() {
    if (open) return;
    setActive(typed ? 0 : role ? mine.indexOf(role) : -1);
    setOpen(true);
  }
  const close = () => setOpen(false);
  function choose(next) {
    if (!next) return;
    close();
    if (next === role) setQuery(null);
    onPick(next);
  }
  function key(e) {
    if (e.nativeEvent.isComposing) return;
    const move = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (move) {
      e.preventDefault();
      if (!open) show();
      else if (all.length)
        setActive((i) => Math.min(all.length - 1, Math.max(0, i + move)));
    } else if (e.key === "Enter" && open) {
      e.preventDefault();
      choose(all[active]);
    } else if (e.key === "Escape" && (open || query)) {
      // 한 번은 목록을 닫고, 한 번 더 누르면 적던 글을 지운다.
      e.preventDefault();
      if (open) close();
      else setQuery(null);
    }
  }
  let i = -1;
  return (
    <div
      className={`h-find h-job-field ${role ? "" : "h-job-blank"}`}
      ref={box}
      onBlur={(e) => !box.current.contains(e.relatedTarget) && close()}
    >
      <label className="h-big">
        <span>살펴볼 직무</span>
        <input
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          aria-activedescendant={
            open && active >= 0 && all[active] ? `${id}-${active}` : undefined
          }
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck="false"
          maxLength={50}
          placeholder="직무 이름으로 찾기"
          value={(role && !open ? role.name : (query ?? role?.name)) ?? ""}
          onFocus={(e) => {
            show();
            if (query === null) e.target.select();
          }}
          onClick={show}
          onKeyDown={key}
          onChange={(e) => {
            setOpen(true);
            setQuery(e.target.value);
            setActive(e.target.value.trim() ? 0 : -1);
          }}
        />
        <Icon name={open ? "up" : "down"} />
      </label>
      {open && (
        <div className="h-found h-glass">
          {all.length > 0 && (
            <div role="listbox" id={id} aria-label="직무" ref={list}>
              {shown.map((g) => (
                <div
                  key={g.key}
                  role={g.label ? "group" : "presentation"}
                  aria-label={g.label?.text}
                  className={g.label ? "h-group" : ""}
                >
                  {g.label && (
                    <TrackLabel tone={g.label.tone}>{g.label.text}</TrackLabel>
                  )}
                  {g.roles.map((r) => {
                    const n = ++i;
                    return (
                      <div
                        key={r.id}
                        id={`${id}-${n}`}
                        data-i={n}
                        role="option"
                        aria-selected={n === active}
                        onPointerMove={() => n !== active && setActive(n)}
                        // 누르는 동안 입력칸이 초점을 잃어 목록이 닫히지 않게 한다.
                        onPointerDown={(e) => e.preventDefault()}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => choose(r)}
                      >
                        <span>
                          <b className={r === role ? "h-now" : ""}>{r.name}</b>
                          {taskText(r)}
                        </span>
                        {r === role && <Icon name="check" size={18} />}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
          {!all.length && (
            <p className="h-found-none">
              {typed
                ? `‘${query.trim()}’에 맞는 직무를 찾지 못했습니다.`
                : "직무 이름을 적으면 전체 직무에서 찾아 드릴게요."}
            </p>
          )}
          <p className="h-found-foot">
            찾는 직무가 없나요?{" "}
            <button
              type="button"
              className="h-text-link"
              onClick={() => {
                close();
                setQuery(null);
                onAll();
              }}
            >
              전체 직무 보기
            </button>
          </p>
        </div>
      )}
    </div>
  );
}
