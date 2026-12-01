import React, { useState } from "react";
import {
  TRACKS,
  COURSES,
  PROGRAMS,
  JOBS,
  semesterName,
} from "../domain/engine.js";
import { planning, ACTIVITY_TYPES } from "../domain/academic-plan.js";
import {
  Heading,
  TrackSelect,
  Modal,
  download,
} from "../components/Common.jsx";
import TrackExplorer from "./Tracks.jsx";
const examples = [
  {
    name: "웹 개발 진로형",
    job: "frontend",
    track: "web",
    secondaryTrack: "mobile",
  },
  {
    name: "데이터 분석 진로형",
    job: "data",
    track: "data",
    secondaryTrack: "ai",
  },
  { name: "AI 개발 진로형", job: "ai", track: "ai", secondaryTrack: "data" },
  {
    name: "콘텐츠 기획 진로형",
    job: "product",
    track: "vr",
    secondaryTrack: "web",
  },
];
export default function Roadmap({ state, update, advice, notify }) {
  const plan = advice.roadmap,
    p = planning(state),
    [explore, setExplore] = useState(false),
    [taskOpen, setTaskOpen] = useState(false),
    [goalSemester, setGoalSemester] = useState(null),
    [error, setError] = useState("");
  function save() {
    if (state.savedPlans.length >= 10) {
      notify("계획은 최대 10개입니다. 기존 계획을 정리해 주세요.");
      return;
    }
    const saved = {
      ...plan,
      id: crypto.randomUUID(),
      created: new Date().toISOString(),
      label: `${JOBS[state.job].name} · ${TRACKS[plan.primary].name}`,
      job: state.job,
      track: state.track,
      creditLimit: state.creditLimit,
      readiness: advice.analysis.readiness,
      forecast: advice.projection.readiness,
      plannedActivities: structuredClone(p.tasks),
      semesterGoals: { ...p.semesterGoals },
      careerGoal: p.goal,
    };
    update((s) => ({
      ...s,
      savedPlans: [...s.savedPlans, saved],
      planning: { ...planning(s), activePlanId: saved.id },
    }));
    notify(
      "대표 로드맵으로 저장했어요. 학기 모니터링에서 이 계획과 실적을 비교합니다.",
    );
  }
  function addTask(e) {
    e.preventDefault();
    try {
      const f = new FormData(e.currentTarget),
        task = {
          id: crypto.randomUUID(),
          name: f.get("name"),
          type: f.get("type"),
          semester: Number(f.get("semester")),
          dueDate: f.get("dueDate"),
          note: f.get("note"),
        };
      update((s) => ({
        ...s,
        planning: { ...planning(s), tasks: [...planning(s).tasks, task] },
      }));
      setTaskOpen(false);
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <>
      <Heading
        title="1~4학년, 나의 학업·진로 로드맵"
        description="교과·비교과·교외활동과 학기 목표를 설계하고 대표 계획을 저장합니다."
      >
        <div className="har-actions">
          <button className="btn primary" onClick={save}>
            대표 로드맵 저장
          </button>
          <button className="btn" onClick={() => window.print()}>
            인쇄 / PDF 저장
          </button>
        </div>
      </Heading>
      <section className="card">
        <label className="field">
          나의 진로 목표
          <textarea
            rows="3"
            maxLength="2000"
            value={p.goal}
            onChange={(e) =>
              update((s) => ({
                ...s,
                planning: { ...planning(s), goal: e.target.value },
              }))
            }
            placeholder="졸업 후 하고 싶은 일과 대학생활에서 준비할 경험을 적어보세요."
          />
        </label>
        <div className="form-row">
          <label className="field">
            희망 직무
            <select
              value={state.job}
              onChange={(e) => update((s) => ({ ...s, job: e.target.value }))}
            >
              {Object.entries(JOBS).map(([id, j]) => (
                <option value={id} key={id}>
                  {j.name}
                </option>
              ))}
            </select>
          </label>
          <TrackSelect
            label="제1트랙"
            value={state.track}
            onChange={(track) => update((s) => ({ ...s, track }))}
          />
          <TrackSelect
            label="제2트랙"
            value={state.secondaryTrack || "auto"}
            onChange={(secondaryTrack) =>
              update((s) => ({ ...s, secondaryTrack }))
            }
          />
          <label className="field">
            학기 권장 학점 상한
            <select
              value={state.creditLimit}
              onChange={(e) =>
                update((s) => ({ ...s, creditLimit: Number(e.target.value) }))
              }
            >
              {[6, 9, 12, 15, 18].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="har-actions">
          <button className="btn" onClick={() => setExplore(!explore)}>
            {explore ? "트랙 탐색 닫기" : "전체 트랙·교과 탐색"}
          </button>
          <button
            className="btn"
            onClick={() => {
              setTaskOpen(true);
              setError("");
            }}
          >
            비교과·교외·상담 계획 추가
          </button>
        </div>
      </section>
      {explore && <TrackExplorer state={state} update={update} />}
      <section className="card">
        <h2>대표 로드맵 예시로 시작하기</h2>
        <p className="card-sub">
          HAR가 공식 교과 자료로 구성하는 탐색용 예시입니다. 학교가 승인한 표준
          이수 계획을 뜻하지 않습니다.
        </p>
        <div className="har-actions">
          {examples
            .filter((e) => TRACKS[e.track] && TRACKS[e.secondaryTrack])
            .map((e) => (
              <button
                className="btn"
                key={e.name}
                onClick={() =>
                  update((s) => ({
                    ...s,
                    job: e.job,
                    track: e.track,
                    secondaryTrack: e.secondaryTrack,
                  }))
                }
              >
                {e.name}
              </button>
            ))}
        </div>
      </section>
      {plan.shortfalls.length > 0 && (
        <p className="notice orange">
          남은 학기·학점 상한에서 채우지 못한 전공:{" "}
          {plan.shortfalls
            .map((x) => `${TRACKS[x.unit].name} ${x.credits}학점`)
            .join(", ")}
        </p>
      )}
      <div className="har-roadmap-grid">
        {Array.from({ length: 8 }, (_, i) => {
          const sem = i + 1,
            term = plan.terms.find((t) => t.semester === sem),
            records = state.records.filter((r) => r.semester === sem),
            tasks = p.tasks.filter((t) => t.semester === sem);
          return (
            <section className="card" key={sem}>
              <div className="space">
                <h2>{semesterName(sem)}</h2>
                <span className="pill gray">
                  {sem < state.semester
                    ? "이수 이력"
                    : sem === state.semester
                      ? "현재 학기"
                      : "계획"}
                </span>
              </div>
              <p>{p.semesterGoals[sem] || "학기 목표를 입력해 보세요."}</p>
              <button
                className="text-button"
                onClick={() => setGoalSemester(sem)}
              >
                학기 목표 수정
              </button>
              {records.map((r) => (
                <article className="har-course-item" key={r.id}>
                  <b>{COURSES.find((c) => c.id === r.course)?.name}</b>
                  <small>
                    이수 기록 · {r.grade} ·{" "}
                    {COURSES.find((c) => c.id === r.course)?.credits}학점
                  </small>
                </article>
              ))}
              {term?.courses.map((id) => {
                const c = COURSES.find((c) => c.id === id);
                return (
                  <article className="har-course-item" key={id}>
                    <b>{c.name}</b>
                    <small>
                      권장 교과 · {c.credits}학점 ·{" "}
                      {TRACKS[term.units[id]].name}
                    </small>
                  </article>
                );
              })}
              {!records.length && !term?.courses.length && (
                <p className="small muted">등록된 교과 없음</p>
              )}
              {tasks.map((t) => (
                <article className="har-course-item" key={t.id}>
                  <span className="pill">{t.type}</span>
                  <b> {t.name}</b>
                  <small>
                    {t.dueDate || "기한 미정"} ·{" "}
                    {state.activities.some((a) => a.planTaskId === t.id)
                      ? "활동 기록 연결됨"
                      : "계획"}
                  </small>
                  <p>{t.note}</p>
                  <button
                    className="text-button"
                    onClick={() =>
                      update((s) => ({
                        ...s,
                        planning: {
                          ...planning(s),
                          tasks: planning(s).tasks.filter((x) => x.id !== t.id),
                        },
                      }))
                    }
                  >
                    계획 삭제
                  </button>
                </article>
              ))}
              {term?.program && (
                <p>
                  권장 비교과:{" "}
                  <a
                    href={
                      PROGRAMS.find((x) => x.id === term.program)?.source ||
                      "https://hsportal.hansung.ac.kr/"
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    {PROGRAMS.find((x) => x.id === term.program)?.name}
                  </a>
                </p>
              )}
              {term && (
                <p className="notice">
                  권장 교과 {term.credits}학점 · 비교과 목표{" "}
                  {advice.pointPlan.terms.find((t) => t.semester === sem)
                    ?.target || 0}
                  pt
                </p>
              )}
            </section>
          );
        })}
      </div>
      <section className="card">
        <h2>저장한 대표 로드맵</h2>
        {state.savedPlans.map((saved) => (
          <article className="activity" key={saved.id}>
            <div>
              <h3>{saved.label}</h3>
              <p>
                {saved.totalCredits}학점 ·{" "}
                {new Date(saved.created).toLocaleDateString("ko-KR")}
              </p>
            </div>
            <div className="har-actions">
              <button
                className={`btn small-btn ${p.activePlanId === saved.id ? "primary" : ""}`}
                onClick={() =>
                  update((s) => ({
                    ...s,
                    planning: { ...planning(s), activePlanId: saved.id },
                  }))
                }
              >
                대표로 선택
              </button>
              <button
                className="text-button"
                onClick={() =>
                  download(
                    JSON.stringify(saved, null, 2),
                    "HAR-로드맵.json",
                    "application/json",
                  )
                }
              >
                내보내기
              </button>
              <button
                className="text-button"
                onClick={() =>
                  update((s) => ({
                    ...s,
                    savedPlans: s.savedPlans.filter((x) => x.id !== saved.id),
                  }))
                }
              >
                삭제
              </button>
            </div>
          </article>
        ))}
      </section>
      <p className="notice">
        이수 기록이나 직무·트랙을 바꾸면 권장 교과가 재계산됩니다. 저장한 대표
        로드맵은 모니터링의 기준으로 유지합니다. 변경한 권장안을 기준으로
        삼으려면 새 계획을 저장하세요. 미래 개설·대체 인정·학번별 졸업 예외는
        학교 확인이 필요합니다.
      </p>
      {taskOpen && (
        <Modal title="비교과·교외·상담 계획" onClose={() => setTaskOpen(false)}>
          <form onSubmit={addTask}>
            <label className="field">
              계획 활동명
              <input name="name" maxLength="200" required />
            </label>
            <div className="form-row">
              <label className="field">
                구분
                <select name="type">
                  {ACTIVITY_TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                계획 학기
                <select name="semester" defaultValue={state.semester}>
                  {Array.from({ length: 8 }, (_, i) => (
                    <option key={i} value={i + 1}>
                      {semesterName(i + 1)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                목표 기한
                <input name="dueDate" type="date" />
              </label>
            </div>
            <label className="field">
              준비할 내용
              <textarea name="note" rows="3" maxLength="2000" />
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="btn primary">계획 추가</button>
          </form>
        </Modal>
      )}
      {goalSemester && (
        <Modal
          title={`${semesterName(goalSemester)} 목표`}
          onClose={() => setGoalSemester(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const goal = new FormData(e.currentTarget).get("goal");
              update((s) => ({
                ...s,
                planning: {
                  ...planning(s),
                  semesterGoals: {
                    ...planning(s).semesterGoals,
                    [goalSemester]: goal,
                  },
                },
              }));
              setGoalSemester(null);
            }}
          >
            <label className="field">
              학기 목표
              <textarea
                name="goal"
                rows="5"
                maxLength="1000"
                defaultValue={p.semesterGoals[goalSemester] || ""}
              />
            </label>
            <button className="btn primary">저장</button>
          </form>
        </Modal>
      )}
    </>
  );
}
