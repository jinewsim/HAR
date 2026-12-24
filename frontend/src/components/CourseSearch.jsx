import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { semesterName } from "../domain/engine.js";
import { courseNote, searchCourses } from "../view/records.js";
import Icon from "./Icon.jsx";

/* 과목 이름을 적으면 아래에 뜨는 목록에서 고른다. 이미 기록한 과목을 누르면 그 기록을 연다. */
export default function CourseSearch({
  state,
  course,
  query,
  onQuery,
  onPick,
  onRecorded,
  onDirect,
  inputRef,
}) {
  const id = useId(),
    box = useRef(null),
    list = useRef(null),
    [open, setOpen] = useState(false),
    [active, setActive] = useState(0),
    found = useMemo(
      () => (course ? [] : searchCourses(query, state)),
      [course, query, state],
    ),
    shown = open && !course && !!query.trim();
  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    if (shown)
      list.current
        ?.querySelector(`[data-i="${active}"]`)
        ?.scrollIntoView({ block: "nearest" });
  }, [active, shown]);
  function choose(item) {
    if (!item) return;
    setOpen(false);
    if (item.record) onRecorded(item.record);
    else onPick(item.course);
  }
  function key(e) {
    if (e.nativeEvent.isComposing) return;
    const move = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (move && found.length) {
      e.preventDefault();
      setOpen(true);
      if (shown)
        setActive((i) => Math.min(found.length - 1, Math.max(0, i + move)));
    } else if (e.key === "Enter" && !course) {
      e.preventDefault();
      if (shown) choose(found[active]);
    } else if (e.key === "Escape" && shown) {
      e.preventDefault();
      setOpen(false);
    }
  }
  return (
    <div
      className="h-find"
      ref={box}
      onBlur={(e) => !box.current.contains(e.relatedTarget) && setOpen(false)}
    >
      <label className="h-big">
        <span>과목</span>
        <Icon name="search" />
        <input
          ref={inputRef}
          role="combobox"
          aria-expanded={shown}
          aria-controls={shown ? id : undefined}
          aria-activedescendant={
            shown && found.length ? `${id}-${active}` : undefined
          }
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck="false"
          maxLength={100}
          placeholder="과목 이름이나 학수번호"
          value={query}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onKeyDown={key}
          onChange={(e) => {
            setOpen(true);
            onQuery(e.target.value);
          }}
        />
        {course && (
          <small>
            {[course.code, `${course.credits}학점`].filter(Boolean).join(" · ")}
          </small>
        )}
      </label>
      {shown && (
        <div className="h-found h-glass">
          {found.length > 0 ? (
            <div role="listbox" id={id} aria-label="과목" ref={list}>
              {found.map((x, i) => (
                <div
                  key={x.course.id}
                  id={`${id}-${i}`}
                  data-i={i}
                  role="option"
                  aria-selected={i === active}
                  className={x.record ? "h-had" : ""}
                  onPointerMove={() => i !== active && setActive(i)}
                  // 누르는 동안 입력칸이 초점을 잃어 목록이 닫히지 않게 한다.
                  onPointerDown={(e) => e.preventDefault()}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(x)}
                >
                  <span>
                    <b>{x.course.name}</b>
                    {x.record
                      ? `${semesterName(x.record.semester)} 기록에 있습니다. 다시 들었다면 그 기록을 수정해 주세요.`
                      : courseNote(x.course, state)}
                  </span>
                  <small>{x.course.credits}학점</small>
                </div>
              ))}
            </div>
          ) : (
            <p className="h-found-none">
              ‘{query.trim()}’에 맞는 과목이 목록에 없습니다.
            </p>
          )}
          <p className="h-found-foot">
            {onDirect ? (
              <>
                찾는 과목이 없나요?{" "}
                <button
                  type="button"
                  className="h-text-link"
                  onClick={() => onDirect(query.trim())}
                >
                  직접 적기
                </button>
              </>
            ) : (
              "목록에 없는 교양 과목은 로그인한 기록에 아직 저장할 수 없습니다."
            )}
          </p>
        </div>
      )}
    </div>
  );
}
