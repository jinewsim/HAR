import React, { useState } from "react";
import { defaultState } from "../domain/engine.js";
import { Modal, TrackSelect } from "./Common.jsx";
export default function Profile({ state, update, onClose }) {
  const [error, setError] = useState("");
  function save(e) {
    e.preventDefault();
    try {
      const f = new FormData(e.currentTarget);
      update((s) => ({
        ...s,
        name: f.get("name"),
        semester: Number(f.get("semester")),
        entryYear: Number(f.get("entryYear")),
        entryType: f.get("entryType"),
        expectedGraduation: f.get("graduation"),
        homeUnit: f.get("homeUnit"),
        generalCredits: Number(f.get("credits")),
      }));
      onClose();
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <Modal title="학업 프로필" onClose={onClose}>
      <form onSubmit={save}>
        <label className="field">
          이름
          <input
            name="name"
            maxLength="30"
            defaultValue={state.name}
            required
          />
        </label>
        <div className="form-row">
          <label className="field">
            입학연도
            <input
              name="entryYear"
              type="number"
              min="2000"
              max="2030"
              defaultValue={state.entryYear}
              required
            />
          </label>
          <label className="field">
            재학 학기
            <select name="semester" defaultValue={state.semester}>
              {Array.from({ length: 8 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {Math.ceil((i + 1) / 2)}학년 {i % 2 ? 2 : 1}학기
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            입학 유형
            <select name="entryType" defaultValue={state.entryType}>
              <option value="freshman">신입학</option>
              <option value="transfer">편입</option>
            </select>
          </label>
        </div>
        <label className="field">
          소속 모집단위
          <input name="homeUnit" maxLength="80" defaultValue={state.homeUnit} />
        </label>
        <div className="form-row">
          <label className="field">
            졸업 예정월
            <input
              name="graduation"
              pattern="20[0-9]{2}-(02|08)"
              defaultValue={state.expectedGraduation}
            />
          </label>
          <label className="field">
            별도 기타 이수 학점
            <input
              name="credits"
              type="number"
              min="0"
              max="200"
              step="0.5"
              defaultValue={state.generalCredits}
            />
          </label>
        </div>
        <p className="notice">
          교과 기록에 포함된 학점은 별도 기타 학점에 다시 더하지 마세요.
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="modal-footer">
          <button className="btn primary">저장</button>
        </div>
      </form>
      <button
        className="text-button"
        onClick={() => {
          if (
            confirm(
              "내보내기로 백업한 뒤 새 기록을 시작해 주세요. 현재 기록을 비울까요?",
            )
          ) {
            update({
              ...defaultState(),
              demo: false,
              name: state.name,
              records: [],
              activities: [],
              generalCredits: 0,
              generalBreakdown: { required: 0, elective: 0, free: 0, areas: 0 },
              pointEntries: [],
              pointBaseline: 0,
              schoolCourses: [],
              savedPlans: [],
              checked: [],
              planning: {},
            });
            onClose();
          }
        }}
      >
        새 기록으로 시작
      </button>
    </Modal>
  );
}
