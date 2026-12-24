import React, { useState } from "react";
import { semesterName } from "../domain/engine.js";
import { ACTIVITY_TYPES } from "../domain/academic/academic-plan.js";
import { BigField, Choice, FormRow } from "./Form.jsx";
import Icon from "./Icon.jsx";
import Select from "./Select.jsx";
import { Button, Dialog } from "./ui.jsx";

/* 활동 계획을 추가하거나 고친다. 이름만 적어도 저장된다. */
export default function TaskDialog({ task, state, onSave, onClose, onFind }) {
  const isNew = !task.id,
    [form, setForm] = useState({
      id: "",
      name: "",
      dueDate: "",
      note: "",
      ...task,
    }),
    set = (key) => (value) => setForm((f) => ({ ...f, [key]: value })),
    typed = (key) => (e) => set(key)(e.target.value),
    terms = [];
  for (let i = Math.min(state.semester, form.semester); i <= 8; i++)
    terms.push({ value: i, label: semesterName(i) });
  return (
    <Dialog
      title={isNew ? "활동 계획 추가하기" : "활동 계획 수정하기"}
      onClose={onClose}
      wide
    >
      <form
        className="h-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!form.name.trim()) return;
          onSave({
            ...form,
            id: form.id || crypto.randomUUID(),
            name: form.name.trim(),
            note: form.note.trim(),
          });
        }}
      >
        {isNew && (
          <button type="button" className="h-link h-form-find" onClick={onFind}>
            학교 프로그램에서 찾기
            <Icon name="right" />
          </button>
        )}
        <BigField
          label="활동 이름"
          data-first=""
          maxLength={200}
          value={form.name}
          onChange={typed("name")}
        />
        <FormRow label="활동 구분">
          <Choice
            label="활동 구분"
            value={form.type}
            onChange={set("type")}
            options={ACTIVITY_TYPES.map((t) => ({ value: t, label: t }))}
          />
        </FormRow>
        <FormRow label="계획 학기">
          <Select
            kind="row"
            label="계획 학기"
            value={form.semester}
            onChange={set("semester")}
            options={terms}
          />
        </FormRow>
        <FormRow label="기한" as="label">
          <input
            type="date"
            min="2000-01-01"
            max="2099-12-31"
            value={form.dueDate}
            onChange={typed("dueDate")}
          />
        </FormRow>
        <FormRow label="준비할 내용" as="label">
          <input maxLength={2000} value={form.note} onChange={typed("note")} />
        </FormRow>
        <small className="h-form-note">
          활동 이름만 적어도 {isNew ? "추가" : "저장"}할 수 있습니다. 나머지는
          나중에 채워 주세요.
        </small>
        <div className="h-form-end">
          <Button kind="primary" type="submit" disabled={!form.name.trim()}>
            저장하기
          </Button>
          <button type="button" className="h-plain" onClick={onClose}>
            취소
          </button>
        </div>
      </form>
    </Dialog>
  );
}
