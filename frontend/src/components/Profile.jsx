import React, { useState } from "react";
import { defaultState, TRACKS } from "../domain/engine.js";
import { TRACK_POLICY_SOURCE } from "../domain/student-context.js";
import { Modal, TrackSelect } from "./Common.jsx";
export default function Profile({ state, update, onClose }) {
  const [error, setError] = useState(""),
    [semester, setSemester] = useState(state.semester),
    [primary, setPrimary] = useState(state.enrollment?.primary || ""),
    [secondary, setSecondary] = useState(state.enrollment?.secondary || "");
  function save(e) {
    e.preventDefault();
    try {
      const f = new FormData(e.currentTarget);
      if (semester > 2 && !!primary !== !!secondary)
        throw Error(
          "재학 트랙은 두 항목을 모두 입력하거나, 확인 전에는 둘 다 미등록으로 두세요.",
        );
      if (semester > 2 && primary && primary === secondary)
        throw Error(
          "현재 두 트랙 모델에서는 서로 다른 트랙을 입력해 주세요. 동일전공·단일트랙 과정은 별도 학교 확인이 필요합니다.",
        );
      if (primary && TRACKS[primary]?.secondOnly)
        throw Error("이 항목은 제2트랙 전용입니다.");
      const unchanged =
        primary === state.enrollment?.primary &&
        secondary === state.enrollment?.secondary;
      update((s) => ({
        ...s,
        name: f.get("name"),
        semester,
        entryYear: Number(f.get("entryYear")),
        entryType: f.get("entryType"),
        expectedGraduation: f.get("graduation"),
        homeUnit: f.get("homeUnit"),
        generalCredits: Number(f.get("credits")),
        enrollment:
          semester > 2 && primary && secondary
            ? unchanged
              ? state.enrollment
              : {
                  primary,
                  secondary,
                  source: "manual",
                  confirmedAt: new Date().toISOString(),
                }
            : undefined,
        trackScenario: "enrolled",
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
            <select
              name="semester"
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
            >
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
        <section className="profile-enrollment">
          <h3>
            {semester <= 2
              ? "1학년 · 트랙 탐색 단계"
              : "학교에서 선택한 재학 트랙"}
          </h3>
          {semester <= 2 ? (
            <p>
              관심 트랙은 로드맵에서 자유롭게 비교하세요. 탐색한 조합을 재학
              트랙으로 확정하지 않습니다.
            </p>
          ) : (
            <>
              <p>
                희망 트랙이 아닌 실제 이수 중인 제1·제2트랙을 입력하세요.
                추천·이수·졸업 안내의 기본 기준으로 사용합니다.
              </p>
              <div className="form-row">
                <TrackSelect
                  label="재학 제1트랙"
                  value={primary}
                  allowAuto={false}
                  onChange={setPrimary}
                />
                <TrackSelect
                  label="재학 제2트랙"
                  value={secondary}
                  allowAuto={false}
                  onChange={setSecondary}
                />
              </div>
              <p className="small muted">
                현재는 직접 입력한 정보입니다. 학교 로그인으로 확인된 정보가
                아니며, 모르면 미등록으로 두세요.
              </p>
            </>
          )}
          <a
            className="text-button"
            href={TRACK_POLICY_SOURCE}
            target="_blank"
            rel="noreferrer"
          >
            학교 트랙선택 안내 ↗
          </a>
        </section>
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
              enrollment: undefined,
              trackScenario: "enrolled",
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
