import React, { useState } from "react";
import PointLedger from "./Points.jsx";
import {
  planning,
  ACTIVITY_TYPES,
  activityWeights,
} from "../domain/academic/academic-plan.js";
import {
  COURSES,
  FIELDS,
  TRACKS,
  semesterName,
  validateState,
} from "../domain/engine.js";
import { Heading, Modal, DownloadButton } from "../components/Common.jsx";
export default function Records({ state, update, advice, notify }) {
  const [section, setSection] = useState(() =>
      location.hash === "#points" ? "points" : "records",
    ),
    [query, setQuery] = useState(""),
    [semester, setSemester] = useState("all"),
    [editing, setEditing] = useState(null),
    [activity, setActivity] = useState(false),
    [error, setError] = useState("");
  const rows = state.records.filter(
    (r) =>
      (semester === "all" || r.semester === Number(semester)) &&
      (COURSES.find((c) => c.id === r.course)?.name || "").includes(query),
  );
  function importState(event) {
    const f = event.target.files?.[0];
    if (!f) return;
    if (f.size > 2e6) {
      notify("2MB 이하의 파일을 선택해 주세요.");
      return;
    }
    f.text()
      .then((text) => {
        const parsed = JSON.parse(text);
        if (!validateState(parsed))
          throw Error("HAR 학업 기록 JSON 형식을 확인해 주세요.");
        update(parsed);
        notify("학업 기록을 가져왔어요.");
      })
      .catch((e) => notify(e.message));
    event.target.value = "";
  }
  function saveCourse(e) {
    e.preventDefault();
    try {
      const f = new FormData(e.currentTarget),
        c = COURSES.find((c) => c.id === f.get("course"));
      const unit = f.get("unit") || undefined;
      const r = {
        id: editing === "new" ? crypto.randomUUID() : editing.id,
        course: c.id,
        grade: f.get("grade"),
        semester: Number(f.get("semester")),
        hours: Number(f.get("hours")),
        category: f.get("category"),
        ...(unit ? { unit } : {}),
      };
      if (state.records.some((x) => x.course === r.course && x.id !== r.id))
        throw Error("같은 교과가 이미 있습니다. 기존 기록을 수정해 주세요.");
      update((s) => ({
        ...s,
        demo: false,
        records: [...s.records.filter((x) => x.id !== r.id), r],
      }));
      setEditing(null);
      notify("교과 기록을 저장했어요.");
    } catch (err) {
      setError(err.message);
    }
  }
  function saveActivity(e) {
    e.preventDefault();
    try {
      const f = new FormData(e.currentTarget),
        a = {
          id: activity.id || crypto.randomUUID(),
          name: f.get("name"),
          type: f.get("type"),
          semester: Number(f.get("semester")),
          organization: f.get("organization"),
          description: f.get("description"),
          evidenceUrl: f.get("evidenceUrl"),
          planTaskId: f.get("planTaskId"),
          date: f.get("date"),
          hours: Number(f.get("hours")),
          track: f.get("track"),
          skills:
            !activity.id || activity.weightBasis === "har-activity-v1"
              ? activityWeights(f.get("track"), Number(f.get("hours")), FIELDS)
              : activity.skills,
          weightBasis:
            !activity.id || activity.weightBasis === "har-activity-v1"
              ? "har-activity-v1"
              : "legacy-user-input",
        };
      update((s) => ({
        ...s,
        demo: false,
        activities: [...s.activities.filter((x) => x.id !== a.id), a],
      }));
      setActivity(false);
    } catch (err) {
      setError(err.message);
    }
  }
  const tabs = (
    <div className="har-actions no-print" style={{ marginBottom: 24 }}>
      <button
        className={`btn ${section === "records" ? "primary" : ""}`}
        onClick={() => setSection("records")}
      >
        교과·활동 기록
      </button>
      <button
        className={`btn ${section === "points" ? "primary" : ""}`}
        onClick={() => setSection("points")}
      >
        비교과 포인트·프로그램
      </button>
    </div>
  );
  if (section === "points")
    return (
      <>
        {tabs}
        <PointLedger
          state={state}
          update={update}
          advice={advice}
          notify={notify}
        />
      </>
    );
  return (
    <>
      {tabs}
      <Heading
        title="교과·비교과·교외 활동 이수 기록"
        description="실제 이수와 활동 성과를 기록하면 HAR 분석과 로드맵도 갱신됩니다."
      >
        <div className="har-actions">
          <button
            className="btn primary"
            onClick={() => {
              setError("");
              setEditing("new");
            }}
          >
            교과 기록
          </button>
          <button
            className="btn"
            onClick={() => {
              setError("");
              setActivity("new");
            }}
          >
            활동 기록
          </button>
        </div>
      </Heading>
      <section className="card">
        <div className="har-actions">
          <DownloadButton value={state} name="HAR-학업기록.json">
            JSON 내보내기
          </DownloadButton>
          <label className="btn">
            JSON 가져오기
            <input
              className="har-file-input"
              type="file"
              accept=".json"
              onChange={importState}
            />
          </label>
        </div>
        <div className="record-top">
          <input
            className="select"
            aria-label="교과 검색"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="교과 검색"
          />
          <select
            className="select"
            aria-label="학기 필터"
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
          >
            <option value="all">모든 학기</option>
            {Array.from({ length: state.semester }, (_, i) => (
              <option key={i} value={i + 1}>
                {semesterName(i + 1)}
              </option>
            ))}
          </select>
        </div>
        <div className="har-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>교과</th>
                <th>학점</th>
                <th>성적</th>
                <th>학기</th>
                <th>시간</th>
                <th>인정 트랙·구분</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const c = COURSES.find((c) => c.id === r.course);
                return (
                  <tr key={r.id}>
                    <td>
                      {c?.name}
                      <small>{c?.code}</small>
                    </td>
                    <td>{c?.credits}</td>
                    <td>{r.grade}</td>
                    <td>{semesterName(r.semester)}</td>
                    <td>{r.hours}h</td>
                    <td>
                      {TRACKS[r.unit]?.name || "기타"} · {r.category}
                    </td>
                    <td>
                      <button
                        className="text-button"
                        onClick={() => {
                          setEditing(r);
                          setError("");
                        }}
                      >
                        수정
                      </button>
                      <button
                        className="text-button"
                        onClick={() =>
                          update((s) => ({
                            ...s,
                            records: s.records.filter((x) => x.id !== r.id),
                          }))
                        }
                      >
                        삭제
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!rows.length && (
          <p className="empty-state">아직 교과 기록이 없어요.</p>
        )}
      </section>
      <section className="card">
        <h2>비교과·교외·상담 활동</h2>
        {state.activities.map((a) => (
          <article className="activity" key={a.id}>
            <div>
              <span className="pill">{a.type || "기타"}</span>
              <h3>{a.name}</h3>
              <p>
                {a.date} · {a.hours}시간 · {a.organization || "기관 미입력"}
              </p>
              <p>{a.description}</p>
              {a.evidenceUrl && (
                <a href={a.evidenceUrl} target="_blank" rel="noreferrer">
                  증빙·결과물
                </a>
              )}
              {a.planTaskId && (
                <p className="small muted">
                  연결 계획:{" "}
                  {planning(state).tasks.find((t) => t.id === a.planTaskId)
                    ?.name || "삭제된 계획"}
                </p>
              )}
            </div>
            <div className="har-actions">
              <button
                className="text-button"
                onClick={() => {
                  setActivity(a);
                  setError("");
                }}
              >
                수정
              </button>
              <button
                className="text-button"
                onClick={() =>
                  update((s) => ({
                    ...s,
                    activities: s.activities.filter((x) => x.id !== a.id),
                  }))
                }
              >
                삭제
              </button>
            </div>
          </article>
        ))}
      </section>
      {editing && (
        <Modal wide title="교과 기록" onClose={() => setEditing(null)}>
          <form onSubmit={saveCourse}>
            <label className="field">
              교과목
              <select
                name="course"
                defaultValue={
                  editing.course || COURSES.find((c) => c.official)?.id
                }
                required
              >
                {COURSES.filter(
                  (c) => !c.legacy || c.id === editing.course,
                ).map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.code} · {c.name} ({c.credits}학점)
                  </option>
                ))}
              </select>
            </label>
            <div className="form-row">
              <label className="field">
                성적
                <select name="grade" defaultValue={editing.grade || "A"}>
                  {[
                    "A+",
                    "A",
                    "B+",
                    "B",
                    "C+",
                    "C",
                    "D+",
                    "D",
                    "F",
                    "P",
                    "NP",
                  ].map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                재학 학기
                <select
                  name="semester"
                  defaultValue={editing.semester || state.semester}
                >
                  {Array.from({ length: state.semester }, (_, i) => (
                    <option key={i} value={i + 1}>
                      {semesterName(i + 1)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                학습 시간
                <input
                  type="number"
                  name="hours"
                  min="0"
                  max="1000"
                  defaultValue={editing.hours || 0}
                  required
                />
              </label>
            </div>
            <div className="form-row">
              <label className="field">
                인정 트랙
                <select name="unit" defaultValue={editing.unit || ""}>
                  <option value="">기타·교양</option>
                  {Object.entries(TRACKS).map(([id, t]) => (
                    <option key={id} value={id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                이수구분
                <select
                  name="category"
                  defaultValue={editing.category || "전선"}
                >
                  {[
                    "전기",
                    "전필",
                    "전선",
                    "일선",
                    "교필",
                    "선필교",
                    "자율",
                  ].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
            <p className="notice">
              공식 교과의 인정 트랙은 해당 과목에 포함된 트랙을 선택하세요.
              교양·기타는 ‘기타·교양’을 선택합니다.
            </p>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <button className="btn primary">저장</button>
          </form>
        </Modal>
      )}
      {activity && (
        <Modal title="활동 이수 기록" onClose={() => setActivity(false)}>
          <form onSubmit={saveActivity}>
            <label className="field">
              활동명
              <input
                name="name"
                maxLength="200"
                defaultValue={activity.name || ""}
                required
              />
            </label>
            <div className="form-row">
              <label className="field">
                날짜
                <input
                  type="date"
                  name="date"
                  defaultValue={
                    activity.date || new Date().toISOString().slice(0, 10)
                  }
                  required
                />
              </label>
              <label className="field">
                시간
                <input
                  type="number"
                  name="hours"
                  defaultValue={activity.hours || 0}
                  min="0"
                  max="1000"
                  required
                />
              </label>
            </div>
            <div className="form-row">
              <label className="field">
                활동 구분
                <select name="type" defaultValue={activity.type || "기타"}>
                  {ACTIVITY_TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                이수 학기
                <select
                  name="semester"
                  defaultValue={activity.semester || state.semester}
                >
                  {Array.from({ length: state.semester }, (_, i) => (
                    <option key={i} value={i + 1}>
                      {semesterName(i + 1)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field">
              학습·활동 분야
              <select name="track" defaultValue={activity.track || "all"}>
                <option value="all">미분류</option>
                {Object.entries(FIELDS).map(([id, f]) => (
                  <option key={id} value={id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
            <p className="small muted">
              분야·시간에 따른 역량 반영은 HAR의 탐색용 추정이며 학교 공식
              평가가 아닙니다.
            </p>
            <label className="field">
              운영·참여 기관
              <input
                name="organization"
                maxLength="120"
                defaultValue={activity.organization || ""}
              />
            </label>
            <label className="field">
              활동 성과·배운 점
              <textarea
                name="description"
                maxLength="4000"
                rows="4"
                defaultValue={activity.description || ""}
              />
            </label>
            <label className="field">
              증빙·결과물 링크 (HTTPS)
              <input
                name="evidenceUrl"
                type="url"
                maxLength="1000"
                defaultValue={activity.evidenceUrl || ""}
              />
            </label>
            <label className="field">
              로드맵 활동 연결
              <select
                name="planTaskId"
                defaultValue={activity.planTaskId || ""}
              >
                <option value="">연결하지 않음</option>
                {planning(state).tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {semesterName(t.semester)} · {t.name}
                  </option>
                ))}
              </select>
            </label>
            {error && <p role="alert">{error}</p>}
            <button className="btn primary">저장</button>
          </form>
        </Modal>
      )}
    </>
  );
}
