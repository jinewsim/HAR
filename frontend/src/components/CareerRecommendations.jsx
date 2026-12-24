import React from "react";
import { JOBS, TRACKS } from "../domain/engine.js";
import {
  careerRecommendations,
  careerTrackBasis,
} from "../domain/analysis/career-recommendations.js";
export function CareerSelect({ state, analysis, onChange }) {
  const options = careerRecommendations(state, analysis),
    current = options.some((j) => j.id === state.job);
  return (
    <label className="field">
      트랙 기반 희망 직무
      <select
        value={state.job}
        disabled={!options.length}
        onChange={(e) => onChange(e.target.value)}
      >
        {!current && (
          <option value={state.job}>
            현재 목표 · {JOBS[state.job].name} (추천 확인 전)
          </option>
        )}
        <optgroup label="내 트랙과 연결된 추천 직무">
          {options.map((j) => (
            <option key={j.id} value={j.id}>
              {j.name}
            </option>
          ))}
        </optgroup>
      </select>
      {!options.length && (
        <small className="muted">
          트랙 정보를 등록하면 연결된 직무를 추천합니다.
        </small>
      )}
    </label>
  );
}
export default function CareerRecommendations({
  state,
  analysis,
  showNeeds = true,
  onChoose,
  navigate,
}) {
  const basis = careerTrackBasis(state),
    jobs = careerRecommendations(state, analysis),
    current = jobs.find((j) => j.id === state.job);
  return (
    <section className="career-section" aria-label="내 트랙 기반 직무 추천">
      <div className="career-heading">
        <div>
          <span className="rm-eyebrow">MY TRACKS → MY CAREER</span>
          <h2>로드맵 목표 직무</h2>
          <p>
            {basis.label} ·{" "}
            {basis.tracks.length > 2
              ? `${state.homeUnit} · 교육과정 ${basis.tracks.length}개`
              : basis.tracks.map((id) => TRACKS[id].name).join(" + ") ||
                "프로필에서 트랙 정보를 확인해 주세요."}
          </p>
        </div>
        <span className="pill gray">연결 직무 {jobs.length}개</span>
      </div>
      <div className={`career-current ${current ? "" : "outside"}`}>
        <div>
          <small>현재 목표 직무</small>
          <h3>{JOBS[state.job].name}</h3>
          <p>
            {current
              ? current.reason
              : jobs.length
                ? "현재 목표는 트랙 연결 추천에 포함되지 않았습니다. 아래 직무를 비교해 목표를 선택해 보세요."
                : "트랙 정보 확인 전에는 목표 직무를 임의로 바꾸지 않습니다."}
          </p>
        </div>
        <button className="btn" onClick={() => navigate("roadmap")}>
          이 목표의 로드맵 보기 ↗
        </button>
      </div>
      {jobs.length ? (
        <>
          <div className="career-grid">
            {jobs.slice(0, 6).map((job) => (
              <article
                className={`card career-card ${state.job === job.id ? "selected" : ""}`}
                key={job.id}
              >
                <div className="career-card-head">
                  <span className={`career-link ${job.level}`}>
                    {job.level === "direct"
                      ? "트랙 직접 연결"
                      : job.level === "faculty"
                        ? "같은 학부 연계"
                        : "학습 분야 확장"}
                  </span>
                  {state.job === job.id && (
                    <span className="career-selected">선택한 목표</span>
                  )}
                </div>
                <h3>{job.name}</h3>
                <p className="career-description">{job.description}</p>
                <p className="career-reason">{job.reason}</p>
                {showNeeds && (
                  <div className="career-needs">
                    <small>준비할 역량</small>
                    {job.needs.length ? (
                      job.needs.map((n) => <span key={n.name}>{n.name}</span>)
                    ) : (
                      <span>기록 기준 목표 역량 충족</span>
                    )}
                  </div>
                )}
                <button
                  className={`btn ${state.job === job.id ? "" : "primary"}`}
                  disabled={state.job === job.id}
                  onClick={() => onChoose(job.id)}
                >
                  {state.job === job.id
                    ? "현재 목표로 선택됨"
                    : "로드맵 목표로 선택"}
                </button>
              </article>
            ))}
          </div>
          {jobs.length > 6 && (
            <div className="card career-more">
              <CareerSelect
                state={state}
                analysis={analysis}
                onChange={onChoose}
              />
            </div>
          )}
          <p className="career-basis-note">
            트랙·학부 연결을 먼저 보고 현재 역량을 참고해 정렬한 HAR 탐색용
            추천입니다. 직무를 선택하면 학업 로드맵 목표가 바뀝니다.
          </p>
        </>
      ) : (
        <div className="card career-empty">
          <h3>
            {basis.stage === "unconfirmed"
              ? "재학 트랙을 먼저 등록해 주세요."
              : "연결된 직무 예시가 아직 준비되지 않았습니다."}
          </h3>
          <p>
            상단 학업 프로필에서 재학 또는 관심 트랙을 확인하면 해당 기준으로
            추천합니다.
          </p>
        </div>
      )}
    </section>
  );
}
