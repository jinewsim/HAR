import React from "react";
import { JOBS, SKILLS } from "../domain/engine.js";
import { Heading, Radar } from "../components/Common.jsx";
export default function Competency({ state, update, advice }) {
  const a = advice.analysis;
  return (
    <>
      <Heading
        title="나의 목표와 지금, 그 사이의 가능성"
        description="희망 직무에 필요한 역량과 현재 기록을 비교해 학습 방향을 찾습니다."
      />
      <section className="card">
        <label className="field">
          희망 직무
          <select
            value={state.job}
            onChange={(e) => update((s) => ({ ...s, job: e.target.value }))}
          >
            {Object.entries(JOBS).map(([id, j]) => (
              <option key={id} value={id}>
                {j.name}
              </option>
            ))}
          </select>
        </label>
        <p>{JOBS[state.job].description}</p>
      </section>
      <div className="grid-2">
        <section className="card">
          <h2>현재와 목표의 역량 비교</h2>
          <Radar analysis={a} />
        </section>
        <section className="card">
          <h2>역량 GAP</h2>
          {SKILLS.map((s, i) => (
            <div className="har-gap" key={s}>
              <b>{s}</b>
              <p>
                현재 {a.scores[i]} · 목표 {a.target[i]} · 보완 {a.gaps[i]}
              </p>
              <progress max="100" value={a.scores[i]} />
            </div>
          ))}
        </section>
      </div>
      <section className="card">
        <h2>다음 배움의 방향</h2>
        <p>
          현재 가장 높은 역량은 <b>{SKILLS[a.strongest]}</b>입니다. 목표 대비
          차이가 큰 <b>{SKILLS[a.need]}</b> 관련 교과와 경험을 우선 탐색해
          보세요.
        </p>
        <p className="notice">
          공식 교과와 사용자 기록에 HAR의 규칙·가중치를 적용했습니다. 실제 AI
          API 분석이나 취업 성공 확률이 아닙니다.
        </p>
      </section>
    </>
  );
}
