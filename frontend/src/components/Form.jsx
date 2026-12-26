import React from "react";
import { josa } from "../view/job-view.js";

/* 이름처럼 화면에서 가장 큰 입력칸 */
export function BigField({ label, hint, error, inputRef, ...input }) {
  return (
    <label className="h-big">
      <span>{label}</span>
      <input ref={inputRef} aria-invalid={!!error || undefined} {...input} />
      {(error || hint) && (
        <small
          className={error ? "h-bad" : ""}
          role={error ? "alert" : undefined}
        >
          {error || hint}
        </small>
      )}
    </label>
  );
}
/* 줄마다 이름과 값을 나란히 둔 입력칸 */
export function FormRow({ label, hint, children, as: Tag = "div" }) {
  return (
    <Tag className="h-form-row">
      <span className="h-form-label">{label}</span>
      <div className="h-form-value">{children}</div>
      {hint && <small>{hint}</small>}
    </Tag>
  );
}
/* 저장하기 옆에 아직 비어 있는 항목을 적는다. 다 채우면 사라진다. */
export function Missing({ items }) {
  const left = items.filter(Boolean);
  return left.length ? (
    <small role="status">
      {josa(left.join(", "), "을", "를")} 채우면 저장할 수 있습니다.
    </small>
  ) : null;
}
/* 고른 것은 연한 파란 바탕과 파란 글자로 보인다. */
export function Choice({ label, value, options, onChange, disabled }) {
  return (
    <div className="h-choice" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          type="button"
          role="radio"
          key={o.value}
          aria-checked={o.value === value}
          disabled={disabled}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
