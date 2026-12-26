import React, { useState } from "react";
import { useKept } from "../state/useRoute.js";
import { TRACKS } from "../domain/engine.js";
import { COLLEGES, CATALOG } from "../data/catalog.js";
import { OFFICIAL } from "../data/official-data.js";
import { Heading, Modal } from "../components/Common.jsx";
export default function Tracks({ state, update, intent }) {
  const [q, setQ] = useKept("q", ""),
    [college, setCollege] = useKept("college", "all"),
    [kind, setKind] = useKept("kind", "트랙"),
    [limit, setLimit] = useKept("limit", 18),
    [detail, setDetail] = useState(intent?.track ?? null);
  const rows = Object.entries(TRACKS).filter(
    ([, t]) =>
      (college === "all" || t.college === college) &&
      (kind === "all" || t.kind === kind) &&
      `${t.name} ${t.faculty} ${t.keywords}`
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  const unit = OFFICIAL.units[detail];
  return (
    <>
      <Heading
        title="한성대에서, 나의 두 가지 가능성"
        description="현재 트랙 40개와 기존 트랙·전공·학과 자료를 구분해 탐색합니다."
      />
      <section className="catalog-hero">
        <div>
          <div className="eyebrow">HANSUNG UNIVERSITY · TRACK EXPLORER</div>
          <h2>
            한성대의 모든 트랙,
            <br />
            공식 자료로 이어보기.
          </h2>
          <p>
            총 {Object.keys(TRACKS).length}개 탐색 항목 · 실제 교과과정과
            졸업요건
          </p>
        </div>
        <div className="catalog-count">
          <b>
            40<span>CURRENT TRACKS</span>
          </b>
        </div>
      </section>
      <div className="record-top">
        <input
          className="select"
          aria-label="트랙 검색"
          placeholder="트랙·학부·관심 키워드"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setLimit(18);
          }}
        />
        <select
          className="select"
          aria-label="단과대학 필터"
          value={college}
          onChange={(e) => {
            setCollege(e.target.value);
            setLimit(18);
          }}
        >
          <option value="all">모든 단과대학</option>
          {COLLEGES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          className="select"
          aria-label="트랙 유형 필터"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          {["트랙", "전공", "학과", "all"].map((k) => (
            <option value={k} key={k}>
              {k === "all" ? "전체 유형" : k}
            </option>
          ))}
        </select>
      </div>
      <p className="small muted">{rows.length}개 항목을 찾았어요.</p>
      <div className="catalog-grid">
        {rows.slice(0, limit).map(([id, t]) => (
          <article className="card catalog-card" key={id}>
            <span className="pill gray">
              {t.kind}
              {t.legacy ? " · 기존 자료" : ""}
            </span>
            <p className="catalog-college">
              {t.college} · {t.faculty}
            </p>
            <button className="catalog-name" onClick={() => setDetail(id)}>
              {t.name}
            </button>
            <p className="catalog-keywords">
              {OFFICIAL.units[id]?.review?.summary || t.keywords}
            </p>
            <span className="pill gray">
              공식 과목 {OFFICIAL.units[id]?.courseCount || 0}개
            </span>
            <p className="catalog-condition">{t.note}</p>
            <div className="catalog-actions">
              <button
                className={`btn small-btn ${state.track === id ? "primary" : ""}`}
                disabled={t.secondOnly}
                onClick={() =>
                  update((s) => ({ ...s, track: id, trackScenario: "compare" }))
                }
              >
                관심·비교 1트랙
              </button>
              <button
                className={`btn small-btn ${state.secondaryTrack === id ? "primary" : ""}`}
                onClick={() =>
                  update((s) => ({
                    ...s,
                    secondaryTrack: id,
                    trackScenario: "compare",
                  }))
                }
              >
                관심·비교 2트랙
              </button>
            </div>
          </article>
        ))}
      </div>
      {rows.length > limit && (
        <button className="btn" onClick={() => setLimit(limit + 18)}>
          더 많은 트랙 보기
        </button>
      )}
      <p className="notice">
        실제 선택 가능 여부는 소속·학번·선발 조건에 따릅니다.{" "}
        <a href={CATALOG.guide} target="_blank" rel="noreferrer">
          2026 공식 가이드
        </a>
      </p>
      {detail && (
        <Modal wide title={TRACKS[detail].name} onClose={() => setDetail(null)}>
          <p>{unit?.review?.summary || TRACKS[detail].desc}</p>
          <p className="notice">{TRACKS[detail].note}</p>
          {Object.values(unit?.sources || {})
            .flat()
            .map((s, i) => (
              <a
                className="btn small-btn"
                key={i}
                href={s.url}
                target="_blank"
                rel="noreferrer"
              >
                {s.title || "공식 자료"}
              </a>
            ))}
          <h3>공식 교육과정</h3>
          <div className="har-table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>코드</th>
                  <th>과목</th>
                  <th>학점</th>
                  <th>권장 학년·학기</th>
                </tr>
              </thead>
              <tbody>
                {OFFICIAL.courses
                  .filter((c) => c.units.includes(detail))
                  .map((c) => {
                    const m = c.memberships.find((m) => m.unit === detail);
                    return (
                      <tr key={c.id}>
                        <td>{c.code}</td>
                        <td>{c.name}</td>
                        <td>{c.credits}</td>
                        <td>
                          {m?.year}학년 {m?.semester || "전체"}학기
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
          <h3>별도 졸업인증</h3>
          {(unit?.review?.graduation || []).map((n, i) => (
            <p key={i}>{n}</p>
          ))}
          {!unit?.courseCount && (
            <p className="notice">
              구조화된 교과목을 확보하지 못한 항목입니다. 공식 링크를 확인해
              주세요.
            </p>
          )}
        </Modal>
      )}
    </>
  );
}
