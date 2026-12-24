import { learningReport } from "../domain/analysis/report.js";
import React from "react";
import { semesterName, FIELDS } from "../domain/engine.js";
import { Heading, Metric, Radar, gpaText } from "../components/Common.jsx";
export default function Replay({ state, advice }) {
  const a = advice.analysis,
    report = learningReport(state, a),
    terms = report.terms.map((t) => t.semester),
    values = report.terms.map((t) => Number(t.cumulative.toFixed(2))),
    max = Math.max(1, ...values);
  return (
    <>
      <Heading
        title="나의 배움, 다시 돌아보다"
        description="학습 시간과 분야별 성과에서 나의 관심과 강점을 발견하세요."
      />
      <div className="metrics">
        <Metric
          label="기록한 학습 시간"
          value={a.totalHours}
          unit="시간"
          note="학교에서 가져온 과목의 시간은 직접 기록"
        />
        <Metric label="교과 기록" value={state.records.length} unit="과목" />
        <Metric label="평균 평점" value={gpaText(a.gpa)} unit="/ 4.5" />
        <Metric
          label="가장 높은 역량"
          value={
            report.strengths.map((row) => row.name).join(" · ") || "판단 보류"
          }
          note={
            report.status === "ok"
              ? "기록 기반 추정"
              : "점수 반영 기록 3건부터 표시"
          }
        />
      </div>
      <div className="grid-2">
        <section className="card">
          <h2>학기별 누적 학습 시간</h2>
          <p>{report.highlight}</p>
          {report.undatedHours > 0 && (
            <small>
              학기 미지정 {report.undatedHours}시간은 누적 그래프에서
              제외했어요.
            </small>
          )}
          <svg
            viewBox="0 0 550 210"
            role="img"
            aria-label="학기별 누적 학습 시간"
          >
            <polyline
              fill="none"
              stroke="#2e80ca"
              strokeWidth="3"
              points={values
                .map(
                  (n, i) =>
                    `${35 + (i * 470) / Math.max(1, values.length - 1)},${160 - (n / max) * 120}`,
                )
                .join(" ")}
            />
            {values.map((n, i) => (
              <g key={i}>
                <circle
                  cx={35 + (i * 470) / Math.max(1, values.length - 1)}
                  cy={160 - (n / max) * 120}
                  r="4"
                  fill="#2e80ca"
                />
                <text
                  x={35 + (i * 470) / Math.max(1, values.length - 1)}
                  y="190"
                  textAnchor="middle"
                  fontSize="11"
                >
                  {i + 1}학기
                </text>
                <text
                  x={35 + (i * 470) / Math.max(1, values.length - 1)}
                  y={148 - (n / max) * 120}
                  textAnchor="middle"
                  fontSize="11"
                >
                  {n}h
                </text>
              </g>
            ))}
          </svg>
        </section>
        <section className="card">
          <h2>나의 역량 패턴</h2>
          {report.status === "noEvidence" ? (
            <p>{report.summary}</p>
          ) : (
            <Radar analysis={a} />
          )}
        </section>
      </div>
      <section className="card">
        <h2>분야별 학습 시간</h2>
        {Object.values(FIELDS).map((f, i) => (
          <div className="har-bar" key={f.name}>
            <span>{f.name}</span>
            <progress max={Math.max(1, ...a.hours)} value={a.hours[i]} />
            <b>{a.hours[i]}h</b>
          </div>
        ))}
      </section>
      <p className="notice">
        학습 시간은 사용자 기록 기준입니다. 성적과 역량 점수는 서로 다른
        지표이며 HAR 점수는 학교의 공식 평가가 아닙니다.
      </p>
    </>
  );
}
