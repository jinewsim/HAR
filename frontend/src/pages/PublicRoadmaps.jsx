import {
  studentContext,
  roadmapWithinEnrollment,
} from "../domain/student-context.js";
import React, { useEffect, useMemo, useState } from "react";
import { COURSES, TRACKS, JOBS, semesterName } from "../domain/engine.js";
import { activePlan } from "../domain/academic/academic-plan.js";
import {
  roadmapExamples,
  rankPublicRoadmaps,
  applyRoadmapCombination,
  publicRoadmapPayload,
} from "../domain/recommendation/public-roadmaps.js";
import { api } from "../api/client.js";
import { Heading, Modal } from "../components/Common.jsx";
const OWNER_KEY = "har-public-roadmap-owners-v1";
const loadOwners = () => {
  try {
    const value = JSON.parse(localStorage.getItem(OWNER_KEY) || "{}");
    return value && typeof value === "object" && !Array.isArray(value)
      ? value
      : {};
  } catch {
    return {};
  }
};
export default function PublicRoadmaps({
  state,
  update,
  advice,
  notify,
  onDesign,
}) {
  const context = studentContext(state);
  const examples = useMemo(
    () => roadmapExamples(state),
    [
      state.semester,
      state.enrollment?.primary,
      state.enrollment?.secondary,
      state.job,
    ],
  );
  const [items, setItems] = useState([]),
    [owners, setOwners] = useState(loadOwners),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [q, setQ] = useState(""),
    [kind, setKind] = useState("all"),
    [sort, setSort] = useState("recommended"),
    [limit, setLimit] = useState(6);
  const [preview, setPreview] = useState(null),
    [publish, setPublish] = useState(false),
    [busy, setBusy] = useState(false),
    [formError, setFormError] = useState("");
  const [savedId, setSavedId] = useState(activePlan(state)?.id || ""),
    [title, setTitle] = useState(""),
    [summary, setSummary] = useState(""),
    [includeActivities, setIncludeActivities] = useState(false);
  const selected =
    state.savedPlans.find((s) => s.id === savedId) || activePlan(state);
  const publicPreview = selected
    ? publicRoadmapPayload(
        selected,
        { title, summary, includeActivities },
        "preview",
        "",
      )
    : null;
  async function refresh() {
    setLoading(true);
    try {
      const data = await api.publicRoadmaps();
      setItems(data.items);
      setError("");
    } catch {
      setError(
        "공개 목록에 연결하지 못했습니다. HAR 예시는 계속 볼 수 있습니다.",
      );
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    let active = true;
    api
      .publicRoadmaps()
      .then((data) => {
        if (active) {
          setItems(data.items);
          setError("");
        }
      })
      .catch(() => {
        if (active)
          setError(
            "공개 목록에 연결하지 못했습니다. HAR 예시는 계속 볼 수 있습니다.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const ranked = rankPublicRoadmaps(
    [...items, ...examples],
    state,
    advice,
  ).filter(
    (item) =>
      (kind === "all" || item.source === kind) &&
      `${item.title} ${item.summary} ${JOBS[item.job]?.name} ${TRACKS[item.primary]?.name} ${TRACKS[item.secondary]?.name}`
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  if (sort === "recent")
    ranked.sort(
      (a, b) =>
        (b.created || "").localeCompare(a.created || "") || b.score - a.score,
    );
  const storeOwners = (next) => {
    localStorage.setItem(OWNER_KEY, JSON.stringify(next));
    setOwners(next);
  };
  function apply(item) {
    try {
      update((s) => applyRoadmapCombination(s, item));
      setPreview(null);
      onDesign();
      notify(
        "직무·트랙 조합으로 계획을 다시 추천합니다. 등록된 재학 트랙은 변경하지 않습니다.",
      );
    } catch (e) {
      notify(e.message);
    }
  }
  async function submit(e) {
    e.preventDefault();
    setFormError("");
    setBusy(true);
    try {
      const id = crypto.randomUUID(),
        token = crypto.randomUUID() + crypto.randomUUID();
      const payload = publicRoadmapPayload(
        selected,
        { title, summary, includeActivities },
        id,
        token,
      );
      const owner = { token, payload, pending: true };
      storeOwners({ ...owners, [id]: owner });
      const item = await api.publishRoadmap(payload);
      storeOwners({ ...owners, [id]: { ...owner, pending: false } });
      setItems((previous) => [
        item,
        ...previous.filter((x) => x.id !== item.id),
      ]);
      setPublish(false);
      setKind("student");
      setQ("");
      setLimit(6);
      notify("로컬 서버 공개 목록에 등록했습니다.");
    } catch (e) {
      setFormError(e.message || "공개하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }
  async function withdraw(item) {
    setBusy(true);
    try {
      await api.withdrawRoadmap(item.id, owners[item.id].token);
      storeOwners({
        ...owners,
        [item.id]: { ...owners[item.id], withdrawn: true },
      });
      setItems((rows) => rows.filter((x) => x.id !== item.id));
      setPreview(null);
      notify("공개를 해제했어요. 내 공개 관리에서 다시 공개할 수 있습니다.");
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function republish(id, owner) {
    setBusy(true);
    try {
      const item = await api.publishRoadmap(owner.payload);
      storeOwners({
        ...owners,
        [id]: { ...owner, withdrawn: false, pending: false },
      });
      setItems((rows) => [item, ...rows.filter((x) => x.id !== id)]);
      notify("공개 목록에 반영했어요.");
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  }
  const openPublish = () => {
    setSavedId(activePlan(state)?.id || "");
    setTitle(activePlan(state)?.label || "");
    setSummary("");
    setIncludeActivities(false);
    setFormError("");
    setPublish(true);
  };
  return (
    <div className="public-roadmaps">
      <Heading
        title="진로로드맵 공개·추천"
        description="다양한 진로 설계를 둘러보고, 내 학업 이력에 맞게 다시 설계하세요."
      >
        <button className="btn primary" onClick={openPublish}>
          내 로드맵 공개
        </button>
      </Heading>
      <section className="pr-intro">
        <div>
          <span className="rm-eyebrow">FOR YOUR NEXT STEP</span>
          <h2>{JOBS[state.job].name}를 준비하는 나에게</h2>
          <p>
            {context.enrolled
              ? "재학 트랙 · 희망 직무 · 부족한 역량을 기준으로 정렬했습니다."
              : "관심 분야 · 희망 직무 · 부족한 역량을 기준으로 탐색합니다."}
          </p>
        </div>
        <button className="btn" onClick={onDesign}>
          내 8학기 계획 설계 ↗
        </button>
      </section>
      <div className="pr-toolbar">
        <label className="field">
          로드맵 검색
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(6);
            }}
            placeholder="직무, 트랙, 로드맵 제목 검색"
          />
        </label>
        <label className="field">
          보기
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value);
              setLimit(6);
            }}
          >
            <option value="all">전체 로드맵</option>
            <option value="har">HAR 추천 예시</option>
            <option value="student">사용자 공개 로드맵</option>
          </select>
        </label>
        <label className="field">
          정렬
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="recommended">나에게 맞춤순</option>
            <option value="recent">최근 공개순</option>
          </select>
        </label>
        <button className="btn" disabled={loading} onClick={refresh}>
          새로고침
        </button>
      </div>
      {context.enrolled && (
        <p className="notice">
          2학년 이상 · {TRACKS[context.primary].name} +{" "}
          {TRACKS[context.secondary].name} 조합에 맞는 로드맵만 추천합니다.
        </p>
      )}
      <div className="pr-list-heading">
        <h2>
          탐색 가능한 로드맵 <span>{ranked.length}</span>
        </h2>
        <span>
          사용자 공개{" "}
          {items.filter((item) => roadmapWithinEnrollment(item, state)).length}
          개 · HAR 예시 {examples.length}개
        </span>
      </div>
      {error && (
        <p role="alert" className="notice orange">
          {error}
        </p>
      )}
      {loading && (
        <p role="status">로컬 서버의 공개 목록을 불러오고 있습니다.</p>
      )}
      <div className="pr-card-grid">
        {ranked.slice(0, limit).map((item, index) => (
          <article className="card pr-card" key={item.id}>
            <div className="pr-card-top">
              <span
                className={`pr-source ${item.source === "student" ? "student" : ""}`}
              >
                {item.source === "har" ? "HAR 예시" : "사용자 공개"}
              </span>
              {sort === "recommended" && index < 3 && item.score > 0 && (
                <span className="pr-recommend">나에게 추천</span>
              )}
            </div>
            <h3>{item.title}</h3>
            <p className="pr-description">{item.summary}</p>
            <div className="pr-tracks">
              <span>{TRACKS[item.primary]?.name}</span>
              <span>{TRACKS[item.secondary]?.name}</span>
            </div>
            <p className="pr-stats">
              {item.terms.reduce((n, t) => n + t.courses.length, 0)}개 교과 ·{" "}
              {item.activities.length}개 활동
              {item.created &&
                ` · ${new Date(item.created).toLocaleDateString("ko-KR")}`}
            </p>
            <div className="pr-reasons">
              <small>추천 이유</small>
              {item.reasons.slice(0, 2).map((reason) => (
                <span key={reason}>{reason}</span>
              ))}
            </div>
            <div className="har-actions">
              <button className="btn" onClick={() => setPreview(item)}>
                8학기 미리보기
              </button>
              <button className="btn primary" onClick={() => apply(item)}>
                내 이력에 맞춰 적용
              </button>
            </div>
          </article>
        ))}
      </div>
      {!loading && !ranked.length && (
        <div className="card pr-empty">
          <h3>
            {!context.firstYear && !context.enrolled
              ? "재학 트랙 등록 후 맞춤 추천을 확인하세요."
              : "선택한 두 트랙에 맞는 공개 로드맵이 없습니다."}
          </h3>
          <p>검색 조건을 바꾸거나, 내 계획을 첫 로드맵으로 공개해 보세요.</p>
        </div>
      )}
      {ranked.length > limit && (
        <button className="btn pr-more" onClick={() => setLimit((n) => n + 6)}>
          로드맵 더 보기 ({ranked.length - limit}개)
        </button>
      )}
      <p className="rm-footnote pr-scope">
        공유 범위: 현재 로컬 서버. 인터넷에 공개 배포된 서비스는 아닙니다. HAR
        예시는 공식 교과를 참고한 탐색용이며, 학생의 실제 이수 사례나 학교 승인
        표준안이 아닙니다.
      </p>
      {Object.keys(owners).length > 0 && (
        <details className="card pr-manage">
          <summary>
            내 공개 관리 <small>이 브라우저에서 작성한 계획</small>
          </summary>
          {Object.entries(owners).map(([id, owner]) => (
            <div className="pr-owner-row" key={id}>
              <span>
                {owner.payload?.title}
                <small>
                  {owner.pending
                    ? "요청 결과 미확인"
                    : owner.withdrawn
                      ? "공개 해제됨"
                      : "공개 중"}
                </small>
              </span>
              {owner.withdrawn || owner.pending ? (
                <button
                  className="btn small-btn"
                  disabled={busy}
                  onClick={() => republish(id, owner)}
                >
                  {owner.pending ? "다시 요청" : "다시 공개"}
                </button>
              ) : (
                <button
                  className="text-button"
                  disabled={busy}
                  onClick={() => withdraw({ id })}
                >
                  공개 해제
                </button>
              )}
            </div>
          ))}
          <p className="small muted">
            관리 권한은 이 브라우저에 보관합니다. 브라우저 저장 데이터를 지우면
            관리 권한도 사라집니다.
          </p>
        </details>
      )}
      {preview && (
        <Modal title={preview.title} onClose={() => setPreview(null)} wide>
          <p className="pr-preview-summary">{preview.summary}</p>
          <p className="small muted">
            {JOBS[preview.job]?.name} · {TRACKS[preview.primary]?.name} +{" "}
            {TRACKS[preview.secondary]?.name}
          </p>
          <div className="pr-preview-grid">
            {Array.from({ length: 8 }, (_, i) => {
              const semester = i + 1,
                t = preview.terms.find((t) => t.semester === semester),
                activities = preview.activities.filter(
                  (a) => a.semester === semester,
                );
              return (
                <section key={semester}>
                  <h3>{semesterName(semester)}</h3>
                  {t?.courses.length ? (
                    t.courses.map((id) => (
                      <p key={id}>
                        {COURSES.find((c) => c.id === id)?.name || id}
                      </p>
                    ))
                  ) : (
                    <p className="muted">공개된 교과 없음</p>
                  )}
                  {activities.map((a, j) => (
                    <p className="pr-preview-activity" key={j}>
                      {a.type} · {a.name}
                    </p>
                  ))}
                </section>
              );
            })}
          </div>
          <p className="notice">
            적용하면 직무·트랙 조합과 학점 상한을 가져오고, 내 이수 기록과
            역량에 맞춰 교과를 다시 추천합니다. 기존 이수 기록·활동·학기
            목표·저장 계획은 유지됩니다.
          </p>
          <div className="har-actions">
            <button className="btn primary" onClick={() => apply(preview)}>
              내 이력에 맞춰 적용
            </button>
            {owners[preview.id] && (
              <button
                className="btn"
                disabled={busy}
                onClick={() => withdraw(preview)}
              >
                공개 해제
              </button>
            )}
          </div>
        </Modal>
      )}
      {publish && (
        <Modal
          title="내 로드맵 공개하기"
          onClose={() => {
            if (!busy) setPublish(false);
          }}
        >
          <form onSubmit={submit}>
            {!selected ? (
              <>
                <p>
                  공개할 대표 로드맵이 없습니다. 먼저 내 계획을 설계하고 대표
                  로드맵으로 저장해 주세요.
                </p>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => {
                    setPublish(false);
                    onDesign();
                  }}
                >
                  내 계획 설계하기
                </button>
              </>
            ) : (
              <>
                <label className="field">
                  공개할 저장 계획
                  <select
                    value={selected.id}
                    onChange={(e) => setSavedId(e.target.value)}
                  >
                    {state.savedPlans.map((s) => (
                      <option value={s.id} key={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  공개 제목
                  <input
                    required
                    maxLength="80"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </label>
                <label className="field">
                  로드맵 소개
                  <textarea
                    maxLength="500"
                    rows="3"
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="어떤 진로를 준비하는 계획인지 적어주세요."
                  />
                </label>
                <label className="pr-check">
                  <input
                    type="checkbox"
                    checked={includeActivities}
                    onChange={(e) => setIncludeActivities(e.target.checked)}
                  />
                  계획 활동의 이름·구분·학기도 함께 공개
                </label>
                <div className="pr-public-review">
                  <h3>공개되는 내용</h3>
                  <details className="pr-review-courses">
                    <summary>공개할 교과 목록 확인</summary>
                    {publicPreview.terms.map((t) => (
                      <section key={t.semester}>
                        <b>{semesterName(t.semester)}</b>
                        <p>
                          {t.courses
                            .map(
                              (id) =>
                                COURSES.find((c) => c.id === id)?.name || id,
                            )
                            .join(" · ") || "공개할 교과 없음"}
                        </p>
                      </section>
                    ))}
                  </details>

                  <p>{title || "제목 미입력"}</p>
                  <p>
                    {JOBS[selected.job]?.name} ·{" "}
                    {TRACKS[selected.primary]?.name} +{" "}
                    {TRACKS[selected.secondary]?.name}
                  </p>
                  <p>
                    교과{" "}
                    {selected.terms.reduce(
                      (n, t) =>
                        n +
                        t.courses.filter((id) => id.startsWith("hsu-")).length,
                      0,
                    )}
                    개 · 활동{" "}
                    {includeActivities
                      ? (selected.plannedActivities || []).length
                      : 0}
                    개
                  </p>
                  {includeActivities &&
                    (selected.plannedActivities || []).map((a) => (
                      <p key={a.id}>
                        {semesterName(a.semester)} · {a.type} · {a.name}
                      </p>
                    ))}
                  <p className="small muted">
                    성적·이수 원본·이름·학번·증빙·개인 성찰은 포함되지 않습니다.
                    제목·소개·활동명에 개인정보를 적지 마세요.
                  </p>
                </div>
                <label className="pr-check">
                  <input type="checkbox" required />위 내용을 로컬 서버 공개
                  목록에 표시하는 데 동의합니다.
                </label>
                {formError && <p role="alert">{formError}</p>}
                <button className="btn primary" disabled={busy}>
                  {busy ? "등록 중…" : "확인한 내용 공개"}
                </button>
              </>
            )}
          </form>
        </Modal>
      )}
    </div>
  );
}
