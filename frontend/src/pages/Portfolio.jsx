import React from "react";
import { COURSES, TRACKS, semesterName } from "../domain/engine.js";
import {
  planning,
  activePlan,
  portfolioHtml,
  reportPlanning,
} from "../domain/academic/academic-plan.js";
import { Heading, download, gpaText } from "../components/Common.jsx";
export default function Portfolio({ state, update, advice }) {
  const plan = activePlan(state),
    p = reportPlanning(state, plan);
  return (
    <>
      <Heading
        title="나의 학업·진로 포트폴리오"
        description="대표 로드맵, 실제 교과·활동 성과와 다음 목표를 한 문서로 정리합니다."
      >
        <div className="har-actions">
          <button
            className="btn primary"
            onClick={() =>
              download(
                portfolioHtml(state, advice, COURSES, TRACKS),
                "HAR-학업진로-포트폴리오.html",
                "text/html",
              )
            }
          >
            포트폴리오 HTML 저장
          </button>
          <button className="btn" onClick={() => window.print()}>
            인쇄 / PDF 저장
          </button>
        </div>
      </Heading>
      <section className="card">
        <h2>
          {state.name} · {state.homeUnit}
        </h2>
        <p>
          {state.entryYear}학년도 입학 · {advice.analysis.credits}학점 · 평균{" "}
          {gpaText(advice.analysis.gpa)} · 비교과 {advice.points.total}pt
        </p>
        <h3>진로 목표</h3>
        <p>{p.goal || "로드맵에서 진로 목표를 입력하세요."}</p>
        <h3>대표 로드맵</h3>
        <p>{plan?.label || "저장된 로드맵이 없습니다."}</p>
        <p>
          {TRACKS[plan?.primary || advice.roadmap.primary].name} +{" "}
          {TRACKS[plan?.secondary || advice.roadmap.secondary].name}
        </p>
      </section>
      <section className="card">
        <h2>1~4학년의 목표와 계획</h2>
        {Array.from({ length: 8 }, (_, i) => {
          const sem = i + 1,
            t = plan?.terms.find((t) => t.semester === sem);
          return (
            <div className="har-course-item" key={sem}>
              <h3>{semesterName(sem)}</h3>
              <p>{p.semesterGoals[sem] || "목표 미입력"}</p>
              <p>
                계획 교과:{" "}
                {t?.courses
                  .map((id) => COURSES.find((c) => c.id === id)?.name || id)
                  .join(", ") || "없음"}
              </p>
              <p>
                계획 활동:{" "}
                {p.tasks
                  .filter((t) => t.semester === sem)
                  .map((t) => t.name)
                  .join(", ") || "없음"}
              </p>
            </div>
          );
        })}
      </section>
      <section className="card">
        <h2>교과 이수 성과</h2>
        <div className="har-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>교과</th>
                <th>학점</th>
                <th>성적</th>
                <th>학기</th>
              </tr>
            </thead>
            <tbody>
              {state.records.map((r) => (
                <tr key={r.id}>
                  <td>{COURSES.find((c) => c.id === r.course)?.name}</td>
                  <td>{COURSES.find((c) => c.id === r.course)?.credits}</td>
                  <td>{r.grade}</td>
                  <td>{semesterName(r.semester)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card">
        <h2>비교과·교외·상담 활동</h2>
        {state.activities.map((a) => (
          <article className="har-course-item" key={a.id}>
            <span className="pill">{a.type || "기타"}</span>
            <h3>{a.name}</h3>
            <p>
              {a.organization} · {a.date} · {a.hours}시간
            </p>
            <p>{a.description || "성과 설명 미입력"}</p>
            {a.evidenceUrl && (
              <a href={a.evidenceUrl} target="_blank" rel="noreferrer">
                증빙·결과물 확인
              </a>
            )}
          </article>
        ))}
      </section>
      <section className="card">
        <h2>비교과 승인 포인트</h2>
        <div className="har-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>활동</th>
                <th>인정 학기</th>
                <th>포인트</th>
                <th>상태</th>
              </tr>
            </thead>
            <tbody>
              {(state.pointEntries || []).map((a) => (
                <tr key={a.id}>
                  <td>{a.name}</td>
                  <td>{a.term}</td>
                  <td>{a.points}</td>
                  <td>{a.approved ? "승인 확인" : "대기"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card">
        <h2>졸업요건 참고 현황</h2>
        {advice.graduation.requirements.map((r) => (
          <p key={r.id}>
            {r.name}: {r.id === "gpa" ? gpaText(r.value) : r.value} / {r.target}{" "}
            {r.unit}
          </p>
        ))}
      </section>
      <section className="card">
        <h2>성찰과 다음 계획</h2>
        <label className="field">
          배운 점과 보완할 점
          <textarea
            rows="6"
            maxLength="10000"
            value={p.reflection}
            onChange={(e) =>
              update((s) => ({
                ...s,
                planning: { ...planning(s), reflection: e.target.value },
              }))
            }
          />
        </label>
      </section>
      <p className="notice">
        HTML 저장과 PDF 인쇄에 계획·이수·활동·포인트·졸업 현황을 포함합니다.
        개인 기록이 담긴 문서이므로 공유할 항목을 확인하세요. 학교 증명서나 최종
        졸업 판정을 대신하지 않습니다.
      </p>
    </>
  );
}
