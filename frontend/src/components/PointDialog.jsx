import React, { useState } from "react";
import { currentAcademicTerm } from "../domain/academic/academic.js";
import { semesterTitle, termOf } from "../view/records.js";
import { BigField, FormRow } from "./Form.jsx";
import Icon from "./Icon.jsx";
import Select from "./Select.jsx";
import { Button, Dialog } from "./ui.jsx";

/* 비교과 포인트 내역을 추가하거나 고친다. */
export default function PointDialog({
  entry,
  state,
  onSave,
  onRemove,
  onClose,
}) {
  const [form, setForm] = useState({
      name: "",
      term: currentAcademicTerm(),
      approved: false,
      ...entry,
      points: entry ? String(entry.points) : "",
    }),
    [error, setError] = useState(""),
    set = (key) => (value) => {
      setError("");
      setForm((f) => ({ ...f, [key]: value }));
    },
    terms = Array.from({ length: state.semester }, (_, i) => {
      const s = state.semester - i;
      return { value: termOf(s, state), label: semesterTitle(s) };
    });
  // 입학 전이나 이번 학기 뒤로 적힌 내역도 고칠 수 있게 그 학기를 남겨 둔다.
  if (!terms.some((t) => t.value === form.term))
    terms.push({ value: form.term, label: semesterTitle(0, form.term) });
  return (
    <Dialog
      title={entry ? "포인트 내역 수정하기" : "포인트 내역 추가하기"}
      onClose={onClose}
      wide
    >
      <form
        className="h-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const points = Number(form.points);
          if (!Number.isInteger(points) || points < 1 || points > 200) {
            setError("1부터 200까지 적어 주세요.");
            return;
          }
          try {
            onSave({
              ...entry,
              id: entry?.id || crypto.randomUUID(),
              name: form.name.trim(),
              term: form.term,
              points,
              approved: form.approved,
            });
          } catch {
            setError("저장하지 못했습니다. 적은 내용을 다시 확인해 주세요.");
          }
        }}
      >
        <BigField
          label="활동 이름"
          data-first=""
          maxLength={200}
          value={form.name}
          onChange={(e) => set("name")(e.target.value)}
        />
        <FormRow label="인정 학기">
          <Select
            kind="row"
            label="인정 학기"
            value={form.term}
            onChange={set("term")}
            options={terms}
          />
        </FormRow>
        <FormRow label="포인트" as="label" hint={error || undefined}>
          <input
            className="h-short"
            inputMode="numeric"
            maxLength={3}
            placeholder="0"
            style={{ width: `${Math.max(1, form.points.length) + 0.4}ch` }}
            value={form.points}
            onChange={(e) => set("points")(e.target.value)}
            aria-invalid={!!error || undefined}
          />
          pt
        </FormRow>
        <label className="h-check">
          <input
            type="checkbox"
            checked={form.approved}
            onChange={(e) => set("approved")(e.target.checked)}
          />
          <i aria-hidden="true">
            <Icon name="check" size={16} />
          </i>
          <span>학교에서 승인된 내역입니다.</span>
        </label>
        <small className="h-form-note h-check-note">
          승인 전이라면 비워 두세요. 승인 대기로 따로 모아 드릴게요.
        </small>
        <div className="h-form-end">
          <Button
            kind="primary"
            type="submit"
            disabled={!form.name.trim() || !form.points.trim()}
          >
            저장하기
          </Button>
          <button type="button" className="h-plain" onClick={onClose}>
            취소
          </button>
          {entry && (
            <button
              type="button"
              className="h-plain h-danger h-end"
              onClick={onRemove}
            >
              내역 지우기
            </button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
