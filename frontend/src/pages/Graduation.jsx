import { studentContext } from "../domain/student-context.js";
import React from "react";
import { TRACKS } from "../domain/engine.js";
import { OFFICIAL } from "../data/official-data.js";
import { Heading, gpaText } from "../components/Common.jsx";
export default function Graduation({ state, update, advice }) {
  const g = advice.graduation,
    context = studentContext(state);
  return (
    <>
      <Heading
        title="졸업까지, 무엇이 남았을까요?"
        description="공식 기준과 나의 이수 기록을 함께 살펴봅니다."
      />
      <section className="card">
        <h3>
          {state.entryYear}학년도{" "}
          {state.entryType === "transfer" ? "편입" : "신입학"} ·{" "}
          {state.homeUnit}
        </h3>
        <p>
          융합전공Ⅰ의 두 전공 각 39학점 참고 기준입니다. 심화·부전공·편입·학번별
          예외는 공식 자료를 확인해 주세요.
        </p>
      </section>
      <div className="grid-3">
        {g.requirements.map((r) => (
          <section className="card" key={r.id}>
            <h3>{r.name}</h3>
            <div className="metric-value">
              {r.id === "gpa" ? gpaText(r.value) : r.value}
              <span>
                {" "}
                / {r.id === "gpa" ? "4.5" : r.target} {r.unit}
              </span>
            </div>
            <p>
              {r.id === "gpa"
                ? "기준 2.0 이상"
                : `${Math.max(0, r.target - r.value)}${r.unit} 더 확인`}
            </p>
            <a href={r.source} target="_blank" rel="noreferrer">
              공식 기준
            </a>
          </section>
        ))}
      </div>
      <h2>
        {context.enrolled
          ? "재학 트랙의 전공 이수 현황"
          : "관심 트랙 기준의 참고 현황"}
      </h2>
      {!context.enrolled && (
        <p className="notice">
          아직 재학 트랙이 확인되지 않았습니다. 아래 전공 현황은 탐색 중인
          조합의 가정이며 확정된 졸업 부족 학점이 아닙니다.
        </p>
      )}
      <div className="grid-2">
        {g.major.map((m) => (
          <section className="card" key={m.unit}>
            <h3>{TRACKS[m.unit].name}</h3>
            {[
              ["전공 합계", m.total, 39],
              ["전공기초", m.basic, 3],
              ["전공필수", m.required, 15],
              ["전공선택", m.elective, 21],
            ].map(([name, value, target]) => (
              <div className="har-requirement" key={name}>
                <span>{name}</span>
                <strong>
                  {value} / {target} 학점
                </strong>
                <progress max={target} value={Math.min(value, target)} />
              </div>
            ))}
            <h3>별도 졸업인증</h3>
            {(OFFICIAL.units[m.unit]?.review?.graduation || []).map((n, i) => (
              <p key={i}>{n}</p>
            ))}
            <label className="check-field">
              <input
                type="checkbox"
                checked={(state.graduationChecks || []).includes(m.unit)}
                onChange={(e) =>
                  update((s) => ({
                    ...s,
                    graduationChecks: e.target.checked
                      ? [...(s.graduationChecks || []), m.unit]
                      : (s.graduationChecks || []).filter((x) => x !== m.unit),
                  }))
                }
              />
              원문과 나의 졸업인증 이행 여부를 확인했어요
            </label>
            <a href={m.source} target="_blank" rel="noreferrer">
              공식 졸업요건
            </a>
          </section>
        ))}
      </div>
      <section className="card">
        <h2>교양 이수 현황</h2>
        {g.hasDetailedGeneral ? (
          <div className="grid-3">
            {[
              ["교양필수", g.general.required, 13],
              ["선택필수교양", g.general.elective, 15],
              ["자율선택", g.general.free, 3],
            ].map(([name, value, target]) => (
              <p key={name}>
                {name}: {value} / {target}학점
              </p>
            ))}
          </div>
        ) : (
          <p>
            입학연도에 맞는 교양 이수체계를 공식 안내에서 확인해 주세요.
            2024학번 기준을 자동 적용하지 않았습니다.
          </p>
        )}
        <a href={OFFICIAL.meta.rules.general} target="_blank" rel="noreferrer">
          교양 공식 이수체계
        </a>
      </section>
      <p className="notice">
        학교의 최종 졸업 판정이 아닙니다. 대체·중복교과·등록학기·전체
        평점·졸업인증과 증빙 승인은 학교 졸업사정에서 확인해야 합니다.
      </p>
    </>
  );
}
