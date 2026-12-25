import React, { useState } from "react";
import { Heading } from "../components/Common.jsx";
import CareerRecommendations from "../components/CareerRecommendations.jsx";
import { chooseCareer } from "../domain/analysis/career-recommendations.js";
import {
  courseExperience,
  detailedRole,
  explorationUnits,
  roleExperience,
  roleOptions,
  setConfirmedRole,
} from "../domain/analysis/experience.js";
import {
  COURSES,
  JOBS,
  TRACKS,
  courseMap,
  semesterName,
} from "../domain/engine.js";
import { COURSE_AREAS } from "../data/official-data.js";

function ExperiencePanel({ state, analysis, units, navigate, terms, update }) {
  const [unit, setUnit] = useState("");
  const { related, other, candidates } = roleOptions(
    state,
    unit ? [unit] : units,
  );
  const confirmed = detailedRole(state.roleId);
  const [selected, setSelected] = useState(
    confirmed?.id ?? (candidates.length === 1 ? candidates[0] : ""),
  );
  const goalRoles = [...related, ...other].filter((item) =>
    candidates.includes(item.id),
  );
  const [tab, setTab] = useState("교과");
  const role = detailedRole(selected);
  const experience =
    analysis.experience ?? courseExperience(analysis.completed);
  const report = roleExperience(experience, role, terms);
  const hasEvidence = Object.keys(experience.primary).length > 0;
  const activities = state.activities.filter((item) => item.type === tab);
  const courseName = (id) =>
    courseMap.get(id)?.name ??
    state.schoolCourses?.find((c) => c.id === id)?.name ??
    id;
  const options = (list) =>
    list.map((item) => (
      <option key={item.id} value={item.id}>
        {item.name} · {item.family}
      </option>
    ));
  return (
    <section className="card" id="competency-gap">
      <h2>세부 직무별 학습 경험</h2>
      <p>
        로드맵 목표는 {JOBS[state.job].name}입니다. 세부 직무를 확정해도 로드맵
        목표와 추천 순서는 유지돼요.
      </p>
      <p aria-live="polite">
        확정한 세부 직무 · <b>{confirmed?.name ?? "미선택"}</b>
      </p>
      {units.length > 1 && (
        <label className="field">
          관련 직무를 찾을 교육과정
          <select
            value={unit}
            onChange={(event) => {
              setUnit(event.target.value);
              setSelected("");
            }}
          >
            <option value="">전체 {units.length}개 교육과정</option>
            {units.map((id) => (
              <option key={id} value={id}>
                {TRACKS[id].college} · {TRACKS[id].name}
              </option>
            ))}
          </select>
        </label>
      )}
      {units.length === 1 && (
        <p className="muted">
          {TRACKS[units[0]].college} · {TRACKS[units[0]].name}
        </p>
      )}
      <label className="field">
        교육과정에서 이어지는 일
        <select value={selected} onChange={(e) => setSelected(e.target.value)}>
          <option value="">세부 직무를 선택해 주세요</option>
          {goalRoles.length > 0 && (
            <optgroup label="현재 로드맵 목표와 연결된 직무">
              {options(goalRoles)}
            </optgroup>
          )}
          {related.length > 0 && (
            <optgroup label="교육과정 관련 직무">
              {options(related.filter((item) => !candidates.includes(item.id)))}
            </optgroup>
          )}
          <optgroup label="다른 직무 탐색">
            {options(other.filter((item) => !candidates.includes(item.id)))}
          </optgroup>
        </select>
      </label>
      {role && (
        <p>
          <b>{role.name}</b> · {role.task}
        </p>
      )}
      <div className="actions">
        {role && role.id !== confirmed?.id && (
          <button
            type="button"
            className="btn primary"
            onClick={() => update((s) => setConfirmedRole(s, role.id))}
          >
            {role.name} 직무로 확정
          </button>
        )}
        {confirmed && confirmed.id !== selected && (
          <button
            type="button"
            className="btn"
            onClick={() => setSelected(confirmed.id)}
          >
            확정한 직무 보기
          </button>
        )}
        {confirmed && (
          <button
            type="button"
            className="btn"
            onClick={() => update((s) => setConfirmedRole(s))}
          >
            {confirmed.name} 확정 해제
          </button>
        )}
      </div>
      <div className="actions" role="group" aria-label="경험 종류">
        {["교과", "비교과", "교외"].map((name) => (
          <button
            type="button"
            key={name}
            aria-pressed={tab === name}
            className={tab === name ? "btn primary" : "btn"}
            onClick={() => setTab(name)}
          >
            {name}
          </button>
        ))}
      </div>
      {tab !== "교과" ? (
        <>
          <p>
            {tab} 활동 {activities.length}건 · 수업 경험 개수와 별도로
            표시합니다.
          </p>
          {activities.map((item) => (
            <div className="har-gap" key={item.id}>
              <b>{item.name}</b>
              <p>
                {item.date} · {item.hours}시간
              </p>
              <p>{item.description}</p>
            </div>
          ))}
          <button className="btn" onClick={() => navigate("records")}>
            활동 기록 관리
          </button>
        </>
      ) : (
        <>
          {role?.id === "start" && (
            <>
              <h3>창업트랙 · 제2트랙 전용</h3>
              <p>
                창업·사업개발은 고용24 대응 직업이 없어 관련 과목을 안내합니다.
              </p>
              <ul>
                {COURSES.filter(
                  (c) => !c.legacy && c.units?.includes("entrepreneur"),
                ).map((c) => (
                  <li key={c.id}>{c.name}</li>
                ))}
              </ul>
            </>
          )}
          {report && (hasEvidence || report.held > 0) && (
            <>
              {hasEvidence && report.total > 0 && (
                <h3>
                  {report.total}개 영역 중 {report.covered}개를 수업에서
                  경험했어요.
                </h3>
              )}
              {report.held > 0 && (
                <p>판단 보류 {report.held}개 영역은 집계에서 제외했어요.</p>
              )}
              <p>
                고용24 직업 간 지식 중요도 상위 영역입니다.{" "}
                {role.work24Match === "similar" &&
                  "유사 직업 자료를 참고했어요."}
              </p>
              <p>
                과목별 영역은 HAR에서 분류했어요. 대표 영역은 ‘이수’로 세고 보조
                영역은 ‘접함’으로만 표시해요. 예정 과목은 현재 로드맵에서 이
                영역을 주로 다루는 과목이에요. 실제 개설 여부는 학교에서 확인해
                주세요.
              </p>
              <div className="grid-2">
                {report.rows.map((row) => (
                  <details className="har-gap" key={role.id + row.name}>
                    <summary>
                      {row.name} · {row.stage}
                      {row.next.length > 0 && " · 예정 과목 보기"}
                    </summary>
                    {row.stage === "미확인" && (
                      <p>관련 이수 기록을 찾지 못했어요.</p>
                    )}
                    {[
                      ...row.courses,
                      ...row.pending,
                      ...row.next.map((c) => c.id),
                    ].map((id) => {
                      const course = courseMap.get(id);
                      const plan = row.next.find((c) => c.id === id);
                      const basis = plan
                        ? semesterName(plan.semester) + " 예정"
                        : row.pending.includes(id)
                          ? "분류 검토 중"
                          : COURSE_AREAS[id]?.[0] === row.name
                            ? "대표 영역"
                            : "보조 영역";
                      return (
                        <p key={id}>
                          {basis} · {courseName(id)} ({course?.code ?? id}){" "}
                          {course?.source && (
                            <a
                              href={course.source}
                              target="_blank"
                              rel="noreferrer"
                            >
                              학교 자료
                            </a>
                          )}
                        </p>
                      );
                    })}
                  </details>
                ))}
              </div>
            </>
          )}
          {(!role || (role.inGap && !report)) && (
            <>
              {role && <p>직무 중요도 자료가 없어 영역 비교를 보류했어요.</p>}
              <h3>이수한 과목의 대표 영역</h3>
              {Object.entries(experience.primary).map(([name, ids]) => (
                <p key={name}>
                  <b>{name}</b> · {ids.map(courseName).join(" · ")}
                </p>
              ))}
            </>
          )}
          {!hasEvidence && (
            <p>
              분석 가능한 이수 과목이 없습니다. 이수·활동 기록에서 과목을 확인해
              주세요.
            </p>
          )}
          {!!experience.held.length && (
            <details>
              <summary>판단 보류 {experience.held.length}과목</summary>
              <p>
                분류 근거가 부족해 집계에서 제외했어요.{" "}
                {experience.held.map(courseName).join(" · ")}
              </p>
            </details>
          )}
        </>
      )}
    </section>
  );
}

export default function Competency({
  state,
  update,
  advice,
  navigate,
  notify,
}) {
  const units = explorationUnits(state);
  return (
    <>
      <Heading
        title="직무 준비"
        description="관심 직무에서 중요하게 다루는 지식과 나의 수업 경험을 비교하세요."
      />
      <ExperiencePanel
        key={[state.job, state.roleId, ...units].join("/")}
        update={update}
        state={state}
        units={units}
        analysis={advice.analysis}
        terms={advice.roadmap?.terms}
        navigate={navigate}
      />
      <CareerRecommendations
        state={state}
        analysis={advice.analysis}
        showNeeds={false}
        navigate={navigate}
        onChoose={(job) => {
          update((s) => chooseCareer(s, job));
          notify(JOBS[job].name + "를 로드맵 목표로 선택했어요.");
          requestAnimationFrame(() =>
            document
              .getElementById("competency-gap")
              ?.scrollIntoView({ behavior: "smooth" }),
          );
        }}
      />
    </>
  );
}
