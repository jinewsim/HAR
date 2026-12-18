import { CareerSelect } from "../components/CareerRecommendations.jsx";
import { chooseCareer } from "../domain/analysis/career-recommendations.js";
import RoadmapTable from "../components/RoadmapTable.jsx";
import { studentContext } from "../domain/student-context.js";
import React, { useState } from "react";
import {
  TRACKS,
  COURSES,
  PROGRAMS,
  JOBS,
  semesterName,
  SKILLS,
} from "../domain/engine.js";
import {
  planning,
  ACTIVITY_TYPES,
  activePlan,
} from "../domain/academic/academic-plan.js";
import {
  Heading,
  TrackSelect,
  Modal,
  download,
} from "../components/Common.jsx";
import TrackExplorer from "./Tracks.jsx";
import PublicRoadmaps from "./PublicRoadmaps.jsx";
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
function PersonalRoadmap({ state, update, advice, notify, navigate }) {
  const plan = advice.roadmap,
    p = planning(state),
    [selected, setSelected] = useState(state.semester),
    [settings, setSettings] = useState(false),
    [tableExpanded, setTableExpanded] = useState(false),
    [taskSemester, setTaskSemester] = useState(state.semester),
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
      label: `${studentContext(state).compare ? "비교안 · " : ""}${JOBS[state.job].name} · ${TRACKS[plan.primary].name}`,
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

  const context = studentContext(state);
  const savedPlan = activePlan(state);
  const course = (id) => COURSES.find((c) => c.id === id);
  const terms = Array.from({ length: 8 }, (_, i) => {
    const semester = i + 1;
    const recommendation = plan.terms.find((t) => t.semester === semester);
    const records = state.records.filter((r) => r.semester === semester);
    const tasks = p.tasks.filter((t) => t.semester === semester);
    const activities = state.activities.filter((a) => a.semester === semester);
    const program = PROGRAMS.find((x) => x.id === recommendation?.program);
    return {
      semester,
      recommendation,
      records,
      tasks,
      activities,
      program,
      credits: records.reduce(
        (n, r) => n + (course(r.course)?.credits || 0),
        0,
      ),
      status:
        semester < state.semester
          ? "지난 학기"
          : semester === state.semester
            ? "현재 학기"
            : "예정",
    };
  });
  const focus = terms[selected - 1];
  const gap = advice.analysis.gaps.indexOf(Math.max(...advice.analysis.gaps));
  function selectSemester(semester) {
    setSelected(semester);
    setTableExpanded(false);
    requestAnimationFrame(() =>
      document
        .getElementById("rm-semester-detail")
        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }
  const openTask = (semester) => {
    setTaskSemester(semester);
    setTaskOpen(true);
    setError("");
  };
  return (
    <div className="roadmap-page">
      <Heading
        title="나의 4년 로드맵"
        description="전체 흐름은 한눈에, 자세한 계획은 학기를 눌러 확인하세요."
      >
        <button className="btn primary" onClick={save}>
          대표 로드맵 저장
        </button>
      </Heading>
      <section className="rm-direction" aria-label="진로 설계 요약">
        <div>
          <span className="rm-eyebrow">나의 목표 직무</span>
          <h2>{JOBS[state.job].name}</h2>
          <p>
            {TRACKS[plan.primary]?.name} <span aria-hidden="true">＋</span>{" "}
            {TRACKS[plan.secondary]?.name}
          </p>
          {p.goal && <p className="rm-personal-goal">{p.goal}</p>}
        </div>
        <div className="rm-direction-actions">
          <span className="rm-gap">우선 보완 · {SKILLS[gap]}</span>
          <button
            className="btn"
            aria-expanded={settings}
            onClick={() => setSettings(!settings)}
          >
            {settings ? "목표 설정 닫기" : "목표·트랙 변경"}
          </button>
        </div>
      </section>
      {context.enrolled && (
        <div className="track-scenario-switch">
          <span>
            {context.compare
              ? "다른 조합을 가정한 비교안 · 실제 재학 트랙 유지"
              : "교과·활동 추천은 재학 트랙 안에서 직무 역량을 보완합니다."}
          </span>
          <button
            className="text-button"
            onClick={() =>
              update((s) => ({
                ...s,
                trackScenario: context.compare ? "enrolled" : "compare",
              }))
            }
          >
            {context.compare
              ? "재학 트랙 기준으로 돌아가기"
              : "다른 트랙 조합 비교"}
          </button>
        </div>
      )}
      {settings && (
        <section className="card rm-settings" aria-label="로드맵 설정">
          <label className="field">
            나의 진로 목표
            <textarea
              rows="2"
              maxLength="2000"
              value={p.goal}
              onChange={(e) =>
                update((s) => ({
                  ...s,
                  planning: { ...planning(s), goal: e.target.value },
                }))
              }
              placeholder="졸업 후 하고 싶은 일과 준비할 경험"
            />
          </label>
          <div className="form-row">
            <CareerSelect
              state={state}
              analysis={advice.analysis}
              onChange={(job) => update((s) => chooseCareer(s, job))}
            />
            {(!context.enrolled || context.compare) && (
              <TrackSelect
                label={context.compare ? "비교 제1트랙" : "관심 제1트랙"}
                value={state.track}
                onChange={(track) => update((s) => ({ ...s, track }))}
              />
            )}
            {(!context.enrolled || context.compare) && (
              <TrackSelect
                label={context.compare ? "비교 제2트랙" : "관심 제2트랙"}
                value={state.secondaryTrack || "auto"}
                onChange={(secondaryTrack) =>
                  update((s) => ({ ...s, secondaryTrack }))
                }
              />
            )}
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
          </div>
          <details className="rm-examples">
            <summary>다른 진로 예시로 시작하기</summary>
            <p className="small muted">
              학교 승인 표준안이 아닌 HAR 탐색용 예시입니다.
            </p>
            <div className="har-actions">
              {examples
                .filter((e) => TRACKS[e.track] && TRACKS[e.secondaryTrack])
                .map((e) => (
                  <button
                    className="btn small-btn"
                    key={e.name}
                    onClick={() =>
                      update((s) => ({
                        ...s,
                        job: e.job,
                        track: e.track,
                        secondaryTrack: "auto",
                        trackScenario: "compare",
                      }))
                    }
                  >
                    {e.name}
                  </button>
                ))}
            </div>
          </details>
        </section>
      )}
      {explore && <TrackExplorer state={state} update={update} />}
      <div className="rm-workflow" aria-label="로드맵 이용 순서">
        <span>
          <b>01</b> 목표·역량 확인
        </span>
        <span className="active">
          <b>02</b> 학기별 계획 설계
        </span>
        <span>
          <b>03</b> 대표 저장
        </span>
        <button onClick={() => navigate("dashboard")}>
          <b>04</b> 이행 확인 ↗
        </button>
      </div>
      <section className="rm-overview" aria-labelledby="rm-overview-title">
        <div className="rm-section-head">
          <div>
            <h2 id="rm-overview-title">8학기 학업·진로 계획표</h2>
            <p>
              가로는 학기, 세로는 교과·활동입니다. 각 칸을 눌러 상세를
              확인하세요.
            </p>
          </div>
          <div className="har-actions">
            {" "}
            <span className="rm-draft-badge">
              {context.compare
                ? "트랙 변경 비교안"
                : context.enrolled
                  ? "재학 트랙 추천 초안"
                  : "트랙 탐색 초안"}
            </span>
            <button
              className="text-button"
              onClick={() => setTableExpanded(true)}
            >
              계획표 크게 보기 ⤢
            </button>
          </div>
        </div>
        <RoadmapTable
          terms={terms}
          primary={plan.primary}
          secondary={plan.secondary}
          currentSemester={state.semester}
          selected={selected}
          goals={p.semesterGoals}
          onSelect={selectSemester}
          onGoal={(sem) => {
            setSelected(sem);
            setGoalSemester(sem);
          }}
        />
        <p className="rm-overview-note">
          학기 목표는 바로 수정할 수 있습니다. 교과·활동 칸을 누르면 해당 학기의
          전체 목록과 관리 기능이 열립니다.
        </p>
      </section>
      {plan.shortfalls.length > 0 && (
        <div className="rm-shortfall" role="note">
          <b>전공 학점 추가 설계 필요</b>
          <span>
            {plan.shortfalls
              .map((x) => `${TRACKS[x.unit].name} ${x.credits}학점 부족`)
              .join(" · ")}
          </span>
          <button className="text-button" onClick={() => setSettings(true)}>
            트랙·학점 상한 조정
          </button>
        </div>
      )}
      <section
        className="card rm-detail"
        id="rm-semester-detail"
        aria-label={`${semesterName(selected)} 상세`}
      >
        <button
          className="text-button rm-back-overview"
          onClick={() =>
            document
              .getElementById("rm-overview-title")
              ?.scrollIntoView({ behavior: "smooth", block: "start" })
          }
        >
          전체 학기 보기 ↑
        </button>
        <div className="rm-section-head">
          <div>
            <span className="rm-eyebrow">선택한 학기 · {focus.status}</span>
            <h2>{semesterName(selected)} 상세 계획</h2>
          </div>
          <div className="har-actions">
            <button
              className="btn small-btn"
              onClick={() => setGoalSemester(selected)}
            >
              학기 목표 수정
            </button>
            <button
              className="btn primary small-btn"
              onClick={() => openTask(selected)}
            >
              활동 계획 추가
            </button>
          </div>
        </div>
        <div className="rm-goal">
          <b>학기 목표</b>
          <span>
            {p.semesterGoals[selected] ||
              "이번 학기에 이루고 싶은 목표를 입력해 보세요."}
          </span>
        </div>
        <div className="rm-detail-columns">
          <section>
            <div className="rm-column-title">
              <h3>교과</h3>
              <span>
                기록 {focus.credits} · 추천 {focus.recommendation?.credits || 0}
                학점
              </span>
            </div>
            {focus.records.map((r) => (
              <article className="rm-course-row" key={r.id}>
                <div>
                  <b>{course(r.course)?.name || r.course}</b>
                  <small>이수 기록 · {r.grade}</small>
                </div>
                <span>{course(r.course)?.credits || 0}학점</span>
              </article>
            ))}
            {focus.recommendation?.courses.map((id) => (
              <article className="rm-course-row" key={id}>
                <div>
                  <b>{course(id)?.name || id}</b>
                  <small>
                    추천 · {TRACKS[focus.recommendation.units[id]]?.name}
                  </small>
                </div>
                <span>{course(id)?.credits}학점</span>
              </article>
            ))}
            {!focus.records.length && !focus.recommendation?.courses.length && (
              <p className="rm-empty">등록된 교과가 없습니다.</p>
            )}
            <button className="text-button" onClick={() => navigate("records")}>
              교과 이수 기록 관리 ↗
            </button>
          </section>
          <section>
            <div className="rm-column-title">
              <h3>비교과·교외·상담</h3>
              <span>계획과 이수 실적</span>
            </div>
            {focus.tasks.map((t) => (
              <article className="rm-task-row" key={t.id}>
                <span
                  className={`rm-type ${t.type === "교외" ? "external" : ""}`}
                >
                  {t.type}
                </span>
                <b>{t.name}</b>
                <small>
                  {t.dueDate || "기한 미정"} ·{" "}
                  {state.activities.some((a) => a.planTaskId === t.id)
                    ? "활동 기록 연결됨"
                    : "계획"}
                </small>
                {t.note && <p>{t.note}</p>}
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
            {focus.activities
              .filter((a) => !focus.tasks.some((t) => t.id === a.planTaskId))
              .map((a) => (
                <article className="rm-task-row" key={a.id}>
                  <span className="rm-type">{a.type || "기타"}</span>
                  <b>{a.name}</b>
                  <small>
                    실제 활동 기록 · {a.date} · {a.hours}시간
                  </small>
                </article>
              ))}
            {focus.program && (
              <article className="rm-task-row rm-program">
                <span className="rm-type">추천 비교과</span>
                <a
                  href={
                    focus.program.source || "https://hsportal.hansung.ac.kr/"
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  {focus.program.name} ↗
                </a>
                <small>공고 확인 후 활동 계획에 추가하세요.</small>
              </article>
            )}
            {!focus.tasks.length &&
              !focus.activities.length &&
              !focus.program && (
                <p className="rm-empty">
                  아직 활동 계획이 없습니다.
                  <br />
                  비교과, 교외 프로젝트, 상담 등을 추가해 보세요.
                </p>
              )}
            <button className="text-button" onClick={() => navigate("records")}>
              실제 활동 기록·포인트 관리 ↗
            </button>
          </section>
        </div>
        <div className="rm-basis">
          추천 기준: 이수 과목 제외 · 권장 학년·학기 · 두 트랙 전공 학점 · 직무
          역량 GAP.{" "}
          {selected >= state.semester && (
            <>
              이 학기 비교과 목표{" "}
              {advice.pointPlan.terms.find((t) => t.semester === selected)
                ?.target || 0}
              pt.
            </>
          )}
        </div>
      </section>
      <section className="rm-save-strip">
        <div>
          <b>계획을 정했다면 대표 로드맵으로 저장하세요.</b>
          <p>
            저장한 시점의 계획이 모니터링·포트폴리오의 기준이 됩니다. 초안
            변경은 기존 대표 계획에 자동 반영되지 않습니다.
          </p>
        </div>
        <button className="btn primary" onClick={save}>
          대표 로드맵 저장
        </button>
      </section>
      <details className="card rm-saved">
        <summary>
          저장한 대표 로드맵{" "}
          <span>
            {state.savedPlans.length}개 ·{" "}
            {savedPlan ? "모니터링 기준 선택됨" : "아직 저장하지 않음"}
          </span>
        </summary>
        {savedPlan && (
          <p className="rm-saved-current">현재 기준: {savedPlan.label}</p>
        )}
        {state.savedPlans.map((saved) => (
          <article className="activity" key={saved.id}>
            <div>
              <h3>
                {saved.label}{" "}
                {savedPlan?.id === saved.id && (
                  <span className="pill">대표</span>
                )}
              </h3>
              <p>
                {saved.totalCredits}학점 ·{" "}
                {new Date(saved.created).toLocaleDateString("ko-KR")}
              </p>
            </div>
            <div className="har-actions">
              <button
                className="btn small-btn"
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
        <div className="har-actions">
          <button className="btn" onClick={() => navigate("dashboard")}>
            계획 이행 모니터링 ↗
          </button>
          <button className="btn" onClick={() => navigate("portfolio")}>
            포트폴리오 보기 ↗
          </button>
          <button className="btn" onClick={() => window.print()}>
            인쇄 / PDF 저장
          </button>
        </div>
      </details>
      <p className="rm-footnote">
        공식 교과 자료를 참고한 HAR 탐색용 계획입니다. 미래 개설, 선수조건, 대체
        인정, 학번별 졸업 예외는 학교 확인이 필요합니다.
      </p>
      {tableExpanded && (
        <Modal
          title="8학기 학업·진로 계획표"
          wide
          onClose={() => setTableExpanded(false)}
        >
          <RoadmapTable
            terms={terms}
            primary={plan.primary}
            secondary={plan.secondary}
            currentSemester={state.semester}
            selected={selected}
            goals={p.semesterGoals}
            onSelect={selectSemester}
            onGoal={(sem) => {
              setTableExpanded(false);
              setSelected(sem);
              setGoalSemester(sem);
            }}
          />
        </Modal>
      )}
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
                <select name="semester" defaultValue={taskSemester}>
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
    </div>
  );
}

export default function Roadmap(props) {
  const [mode, setMode] = useState("discover");
  return (
    <>
      <nav className="rm-mode-tabs" aria-label="로드맵 화면 선택">
        <button
          className={mode === "discover" ? "active" : ""}
          aria-pressed={mode === "discover"}
          onClick={() => setMode("discover")}
        >
          공개·추천 로드맵
        </button>
        <button
          className={mode === "design" ? "active" : ""}
          aria-pressed={mode === "design"}
          onClick={() => setMode("design")}
        >
          내 로드맵 설계
        </button>
      </nav>
      {mode === "discover" ? (
        <PublicRoadmaps
          {...props}
          onDesign={() => {
            setMode("design");
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <PersonalRoadmap {...props} />
      )}
    </>
  );
}
