import { learningReport } from "../domain/analysis/report.js";
import CareerRecommendations from "../components/CareerRecommendations.jsx";
import { chooseCareer } from "../domain/analysis/career-recommendations.js";
import React from "react";
import { JOBS } from "../domain/engine.js";
import { Heading, Radar } from "../components/Common.jsx";
export default function Competency({
  state,
  update,
  advice,
  navigate,
  notify,
}) {
  const a = advice.analysis;
  const report = learningReport(state, a);
  return (
    <>
      <Heading
        title="내 트랙에서, 나의 직무로"
        description="트랙과 연결된 직무를 찾고, 선택한 목표에 필요한 역량을 확인하세요."
      />
      <CareerRecommendations
        state={state}
        analysis={a}
        showNeeds={report.status === "ok"}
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
          {report.status === "noEvidence" ? (
            <p>{report.summary}</p>
          ) : (
            <Radar analysis={a} />
          )}
        </section>
        <section className="card">
          <h2>{JOBS[state.job].name} · 역량 GAP</h2>
          {report.rows.map((row) => (
            <div className="har-gap" key={row.name}>
              <b>{row.name}</b>
              <p>
                {report.status === "noEvidence"
                  ? "현재 점수 판단 보류"
                  : "현재 " + row.score}{" "}
                · 목표 {row.target}
                {report.status !== "noEvidence" && " · 차이 " + row.gap}
              </p>
              <progress aria-label={row.name} max="100" value={row.score} />
              {row.sourceCount > 0 && (
                <small>
                  기여 기록 {row.sourceCount}건 중 상위 항목 ·{" "}
                  {row.evidence.join(" · ")}
                </small>
              )}
            </div>
          ))}
        </section>
      </div>
      <section className="card">
        <h2>다음 배움의 방향</h2>
        {report.strengths.length > 0 && (
          <p>
            현재 가장 높은 역량은{" "}
            <b>{report.strengths.map((row) => row.name).join(" · ")}</b>입니다.
          </p>
        )}
        {report.status === "noEvidence" ? (
          <p>이수·활동 기록에서 과목 성적과 참여 활동을 입력해 주세요.</p>
        ) : (
          <p>{report.summary}</p>
        )}
        <details>
          <summary>점수는 어떻게 계산했나요?</summary>
          <p>
            과목별 역량 가중치에 평점 비율(평점 ÷ 4.5)을 곱한 뒤 합산해 100점
            척도로 변환해요. 비교과 활동·포인트, P·NP와 학습 시간은 점수에
            반영하지 않아요. 목표가 현재보다 높은 만큼만 차이로 표시해요.
          </p>
        </details>
        <p className="notice">
          공식 교과와 사용자 기록에 HAR의 규칙·가중치를 적용했습니다. 실제 AI
          API 분석이나 취업 성공 확률이 아닙니다.
        </p>
      </section>
    </>
  );
}
