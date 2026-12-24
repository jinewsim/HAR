import { learningReport } from "../domain/analysis/report.js";
import React from "react";
import { semesterName, FIELDS } from "../domain/engine.js";
import { Heading, Metric, gpaText } from "../components/Common.jsx";
import { courseExperience } from "../domain/analysis/experience.js";
export default function Replay({ state, advice }) {
  const a = advice.analysis,
    experience = a.experience ?? courseExperience(a.completed),
    subjects = Object.entries(experience.primary).sort(
      (a, b) => b[1].length - a[1].length,
    ),
    report = learningReport(state, a),
    terms = report.terms.map((t) => t.semester),
    values = report.terms.map((t) => Number(t.cumulative.toFixed(2))),
    max = Math.max(1, ...values);
  return (
    <>
      <Heading
        title="나의 배움, 다시 돌아보다"
        description="학기별 학습 시간과 이수 과목에서 자주 다룬 주제를 돌아보세요."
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
          label="분류된 이수 과목"
          value={subjects.reduce((sum, [, ids]) => sum + ids.length, 0)}
          unit="과목"
          note={`판단 보류 ${experience.held.length}과목`}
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
          <h2>수업에서 주로 배운 영역</h2>
          {subjects.length ? (
            subjects.map(([area, ids]) => (
              <div className="har-bar" key={area}>
                <span>{area}</span>
                <progress
                  max={subjects[0][1].length}
                  value={ids.length}
                  aria-label={area}
                />
                <b>{ids.length}과목</b>
              </div>
            ))
          ) : (
            <p>분류할 수 있는 이수 과목이 없습니다.</p>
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
        학습 시간은 사용자 기록 기준입니다. 이수 과목은 대표 영역에 한 번씩
        집계합니다.
      </p>
    </>
  );
}
