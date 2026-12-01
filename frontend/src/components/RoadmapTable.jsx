import React from "react";
import {
  COURSES,
  TRACKS,
  semesterName,
  passedGrade,
} from "../domain/engine.js";
const courseById = (id) => COURSES.find((c) => c.id === id);
const MAJOR = ["전기", "전필", "전선"];
function courseEntries(term, primary, secondary) {
  const actual = term.records.map((r) => {
    const c = courseById(r.course),
      major = !r.category || MAJOR.includes(r.category);
    const unit = major ? r.unit || c?.unit : null;
    return {
      id: r.id,
      name: c?.name || r.course,
      credits: c?.credits || 0,
      group:
        unit === primary
          ? "primary"
          : unit === secondary
            ? "secondary"
            : "general",
      status: passedGrade(r.grade) ? "passed" : "failed",
      label: passedGrade(r.grade) ? `이수 · ${r.grade}` : `미이수 · ${r.grade}`,
    };
  });
  const suggested = (term.recommendation?.courses || []).map((id) => {
    const c = courseById(id),
      unit = term.recommendation.units?.[id];
    return {
      id,
      name: c?.name || id,
      credits: c?.credits || 0,
      group:
        unit === primary
          ? "primary"
          : unit === secondary
            ? "secondary"
            : "general",
      status: "recommended",
      label: "추천",
    };
  });
  return [...actual, ...suggested];
}
function activityEntries(term) {
  const tasks = term.tasks.map((t) => ({
    id: t.id,
    name: t.name,
    type: t.type,
    status: term.activities.some((a) => a.planTaskId === t.id)
      ? "passed"
      : "planned",
    label: term.activities.some((a) => a.planTaskId === t.id)
      ? "기록 연결"
      : "계획",
  }));
  const actual = term.activities
    .filter((a) => !term.tasks.some((t) => t.id === a.planTaskId))
    .map((a) => ({
      id: a.id,
      name: a.name,
      type: a.type || "기타",
      status: "passed",
      label: "실제 기록",
    }));
  return [
    ...tasks,
    ...actual,
    ...(term.program
      ? [
          {
            id: term.program.id,
            name: term.program.name,
            type: "비교과",
            status: "recommended",
            label: "추천 공고",
          },
        ]
      : []),
  ];
}
function CellEntries({ entries, onSelect, label }) {
  return (
    <button className="rt-cell-button" onClick={onSelect} aria-label={label}>
      {entries.length ? (
        entries.map((item, index) => (
          <span
            key={item.id}
            className={`rt-entry rt-${item.status} ${index > 1 ? "rt-extra-entry" : ""}`}
            title={`${item.name} · ${item.label}${item.credits !== undefined ? ` · ${item.credits}학점` : ""}`}
          >
            <span>{item.name}</span>
            <small>
              {item.label}
              {item.credits !== undefined ? ` · ${item.credits}학점` : ""}
            </small>
          </span>
        ))
      ) : (
        <span className="rt-empty">—</span>
      )}
      {entries.length > 2 && (
        <span className="rt-more">외 {entries.length - 2}개 · 상세 보기</span>
      )}
    </button>
  );
}
export default function RoadmapTable({
  terms,
  primary,
  secondary,
  currentSemester,
  selected,
  goals,
  onSelect,
  onGoal,
}) {
  const rows = [
    { id: "primary", label: "제1트랙", description: TRACKS[primary]?.name },
    { id: "secondary", label: "제2트랙", description: TRACKS[secondary]?.name },
    { id: "general", label: "교양·기타 교과", description: "입력한 이수 기록" },
    { id: "program", label: "비교과", description: "계획·기록·추천 공고" },
    { id: "outside", label: "교외·상담", description: "경험·프로젝트·상담" },
  ];
  return (
    <div className="roadmap-table">
      <div
        className="rt-scroll"
        tabIndex="0"
        role="region"
        aria-label="8학기 학업·진로 계획표"
      >
        <table className="rt-table">
          <caption className="sr-only">
            8학기별 목표, 두 트랙 교과, 교양, 비교과와 교외·상담 계획. 각 칸을
            눌러 학기 상세를 확인할 수 있습니다.
          </caption>
          <colgroup>
            <col className="rt-label-col" />
            {terms.map((t) => (
              <col key={t.semester} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th rowSpan="2" scope="col" className="rt-corner">
                학업·진로 계획표<small>교과와 활동을 함께 설계</small>
              </th>
              {[
                "탐색·트랙 선택",
                "전공 기초·적응",
                "전공 심화·경험",
                "진로 실행·졸업",
              ].map((stage, i) => (
                <th
                  key={stage}
                  scope="colgroup"
                  colSpan="2"
                  className="rt-year"
                >
                  {i + 1}학년<small>{stage}</small>
                </th>
              ))}
            </tr>
            <tr>
              {terms.map((t) => (
                <th
                  key={t.semester}
                  className={`${t.semester === currentSemester ? "rt-current" : ""} ${selected === t.semester ? "rt-selected" : ""}`}
                  scope="col"
                >
                  <button
                    onClick={() => onSelect(t.semester)}
                    aria-pressed={selected === t.semester}
                    aria-label={`${semesterName(t.semester)} 상세 보기`}
                  >
                    {t.semester % 2 ? 1 : 2}학기
                    <span>
                      {t.semester < currentSemester
                        ? "지난 학기"
                        : t.semester === currentSemester
                          ? "현재 학기"
                          : "계획 학기"}
                    </span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="rt-goals">
              <th scope="row">
                학기 목표<small>내가 정한 목표</small>
              </th>
              {terms.map((t) => (
                <td
                  key={t.semester}
                  className={selected === t.semester ? "rt-selected" : ""}
                >
                  <button
                    title={goals[t.semester] || "학기 목표 입력"}
                    onClick={() => onGoal(t.semester)}
                    aria-label={`${semesterName(t.semester)} 목표 수정`}
                  >
                    {goals[t.semester] || "+ 목표 입력"}
                  </button>
                </td>
              ))}
            </tr>
            {rows.map((row) => (
              <tr key={row.id} className={`rt-row-${row.id}`}>
                <th scope="row">
                  {row.label}
                  <small>{row.description}</small>
                </th>
                {terms.map((t) => {
                  const entries = ["primary", "secondary", "general"].includes(
                    row.id,
                  )
                    ? courseEntries(t, primary, secondary).filter(
                        (e) => e.group === row.id,
                      )
                    : activityEntries(t).filter((e) =>
                        row.id === "program"
                          ? e.type === "비교과"
                          : e.type !== "비교과",
                      );
                  return (
                    <td
                      key={t.semester}
                      className={selected === t.semester ? "rt-selected" : ""}
                    >
                      <CellEntries
                        entries={entries}
                        onSelect={() => onSelect(t.semester)}
                        label={`${semesterName(t.semester)} ${row.label} 상세 · ${entries.length}개`}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">
                학점 요약<small>이수 / 추천</small>
              </th>
              {terms.map((t) => {
                const earned = t.records
                  .filter((r) => passedGrade(r.grade))
                  .reduce(
                    (n, r) => n + (courseById(r.course)?.credits || 0),
                    0,
                  );
                return (
                  <td
                    key={t.semester}
                    className={selected === t.semester ? "rt-selected" : ""}
                  >
                    <b>{earned}</b> / {t.recommendation?.credits || 0}
                    <small>학점</small>
                  </td>
                );
              })}
            </tr>
          </tfoot>
        </table>
      </div>
      <div className="rt-legend" aria-label="계획표 상태 범례">
        <span>
          <i className="passed" />
          이수·실제 기록
        </span>
        <span>
          <i className="recommended" />
          HAR 추천
        </span>
        <span>
          <i className="planned" />
          직접 세운 활동 계획
        </span>
        <span>
          <i className="failed" />
          미이수 기록
        </span>
        <span className="rt-legend-note">
          빈칸은 미등록 · 추천은 이수 실적과 구분
        </span>
      </div>
    </div>
  );
}
