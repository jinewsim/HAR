import CareerRecommendations from "../components/CareerRecommendations.jsx";
import { chooseCareer } from "../domain/analysis/career-recommendations.js";
import React from "react";
import { JOBS, SKILLS } from "../domain/engine.js";
import { Heading, Radar } from "../components/Common.jsx";
export default function Competency({
  state,
  update,
  advice,
  navigate,
  notify,
}) {
  const a = advice.analysis;
  return (
    <>
      <Heading
        title="내 트랙에서, 나의 직무로"
        description="트랙과 연결된 직무를 찾고, 선택한 목표에 필요한 역량을 확인하세요."
      />
      <CareerRecommendations
        state={state}
        analysis={a}
        navigate={navigate}
        onChoose={(job) => {
          update((s) => chooseCareer(s, job));
          notify(
            `${JOBS[job].name}를 목표로 선택했어요. 재학 트랙은 유지됩니다.`,
          );
          requestAnimationFrame(() =>
            document
              .getElementById("competency-gap")
              ?.scrollIntoView({ behavior: "smooth", block: "start" }),
          );
        }}
      />
      <div className="grid-2" id="competency-gap">
        <section className="card">
          <h2>현재와 목표의 역량 비교</h2>
          <Radar analysis={a} />
        </section>
        <section className="card">
          <h2>{JOBS[state.job].name} · 역량 GAP</h2>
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
