import React, { useState } from "react";
import { OFFICIAL } from "../data/official-data.js";
import {
  currentAcademicTerm,
  parsePointImport,
  mergePointEntries,
} from "../domain/academic/academic.js";
import { Heading, Metric, Modal } from "../components/Common.jsx";
export default function Points({ state, update, advice, notify }) {
  const p = advice.points,
    [editing, setEditing] = useState(null),
    [text, setText] = useState(""),
    [preview, setPreview] = useState(null),
    [q, setQ] = useState(""),
    [err, setErr] = useState("");
  function save(e) {
    e.preventDefault();
    try {
      const f = new FormData(e.currentTarget),
        row = {
          ...(editing === "new" ? { id: crypto.randomUUID() } : editing),
          name: f.get("name"),
          term: f.get("term"),
          points: Number(f.get("points")),
          approved: f.get("approved") === "on",
        };
      update((s) => ({
        ...s,
        pointEntries: [
          ...(s.pointEntries || []).filter((x) => x.id !== row.id),
          row,
        ],
      }));
      setEditing(null);
    } catch (error) {
      setErr(error.message);
    }
  }
  return (
    <>
      <Heading
        title="한성대 비교과, 성장의 경험을 더하다"
        description="승인 포인트와 앞으로의 목표를 함께 관리해요."
      >
        <button
          className="btn primary"
          onClick={() => {
            setEditing("new");
            setErr("");
          }}
        >
          내역 기록
        </button>
      </Heading>
      <div className="metrics">
        <Metric
          label="확인한 승인 포인트"
          value={p.total}
          unit={`/ ${p.required}pt`}
          note={`목표까지 ${p.remaining}pt · 승인 대기 ${p.pending}pt`}
        />
        <Metric
          label="이번 학기 취득"
          value={p.current}
          unit={`/ ${p.currentCap}pt`}
          note={`${p.currentTerm.slice(0, 4)}년 ${p.currentTerm.slice(-1)}학기`}
        />
        <Metric
          label="학교 확인 이월"
          value={p.carry}
          unit="pt"
          note="누적 포인트에 중복 합산하지 않음"
        />
        <Metric
          label="이번 학기 추가 계획"
          value={p.currentAvailable}
          unit="pt"
        />
      </div>
      <section className="card">
        <div className="space">
          <h2>나의 포인트 내역</h2>
          <button
            className="btn small-btn"
            onClick={() => {
              const value = prompt(
                "학교에서 확인한 기존 누적 포인트 (활동별 내역과 중복 제외)",
                String(state.pointBaseline || 0),
              );
              if (value !== null) {
                const n = Number(value);
                if (Number.isFinite(n) && n >= 0 && n <= 10000)
                  update((s) => ({ ...s, pointBaseline: n }));
                else notify("0~10000의 숫자를 입력해 주세요.");
              }
            }}
          >
            기존 누적 입력
          </button>
        </div>
        <div className="har-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>활동</th>
                <th>학기</th>
                <th>포인트</th>
                <th>상태</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              {(state.pointEntries || []).map((row) => (
                <tr key={row.id}>
                  <td>{row.name}</td>
                  <td>{row.term}</td>
                  <td>{row.points}pt</td>
                  <td>{row.approved ? "승인 내역 확인" : "승인 대기"}</td>
                  <td>
                    <button
                      className="text-button"
                      onClick={() => {
                        setEditing(row);
                        setErr("");
                      }}
                    >
                      수정
                    </button>
                    <button
                      className="text-button"
                      onClick={() =>
                        update((s) => ({
                          ...s,
                          pointEntries: s.pointEntries.filter(
                            (x) => x.id !== row.id,
                          ),
                        }))
                      }
                    >
                      삭제
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card">
        <h2>HAR 포인트 표 가져오기</h2>
        <p className="card-sub">
          활동명·학기·포인트·상태 열을 포함한 CSV/TSV. 학교 원장은 학교 내역
          가져오기를 이용하세요.
        </p>
        <label className="field">
          포인트 표
          <textarea
            rows="4"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setPreview(null);
            }}
          />
        </label>
        <button
          className="btn"
          onClick={() => {
            try {
              setPreview(parsePointImport(text));
              setErr("");
            } catch (e) {
              setErr(e.message);
            }
          }}
        >
          검토
        </button>
        {preview && (
          <>
            <p>{preview.length}건 인식</p>
            <button
              className="btn primary"
              onClick={() => {
                const merged = mergePointEntries(
                  state.pointEntries || [],
                  preview,
                );
                update((s) => ({ ...s, pointEntries: merged.entries }));
                notify(
                  `${merged.added}개 추가 · ${merged.duplicates}개 중복 제외`,
                );
                setPreview(null);
                setText("");
              }}
            >
              내역 적용
            </button>
          </>
        )}
        {err && <p role="alert">{err}</p>}
      </section>
      <section className="card">
        <h2>공식 비교과 프로그램</h2>
        <input
          className="select"
          aria-label="프로그램 검색"
          placeholder="프로그램 검색"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div className="catalog-grid">
          {OFFICIAL.programs
            .filter((x) => x.name.includes(q))
            .map((x) => (
              <article className="card" key={x.id}>
                <span className="pill">{x.points ?? "확인 필요"}pt</span>
                <h3>{x.name}</h3>
                <p className="small muted">{x.institution}</p>
                <p className="small">모집 마감 {x.deadline || "원문 확인"}</p>
                <a
                  className="btn small-btn"
                  href={x.url || x.source || "https://hsportal.hansung.ac.kr/"}
                  target="_blank"
                  rel="noreferrer"
                >
                  공식 공고
                </a>
              </article>
            ))}
        </div>
      </section>
      <p className="notice">
        프로그램은 2026-12-01 수집 자료입니다. 최신 모집·포인트 승인은{" "}
        <a
          href="https://hsportal.hansung.ac.kr/"
          target="_blank"
          rel="noreferrer"
        >
          스마트자기관리시스템
        </a>
        에서 확인하세요.
      </p>
      {editing && (
        <Modal title="비교과 포인트 기록" onClose={() => setEditing(null)}>
          <form onSubmit={save}>
            <label className="field">
              활동명
              <input
                name="name"
                maxLength="200"
                defaultValue={editing.name || ""}
                required
              />
            </label>
            <div className="form-row">
              <label className="field">
                인정 학기
                <input
                  name="term"
                  pattern="20[0-9]{2}[12]"
                  defaultValue={editing.term || currentAcademicTerm()}
                  required
                />
              </label>
              <label className="field">
                포인트
                <input
                  type="number"
                  name="points"
                  min="0"
                  max="200"
                  defaultValue={editing.points || 0}
                  required
                />
              </label>
            </div>
            <label className="check-field">
              <input
                type="checkbox"
                name="approved"
                defaultChecked={editing.approved || false}
              />
              포털 승인 완료 확인
            </label>
            {err && <p role="alert">{err}</p>}
            <button className="btn primary">저장</button>
          </form>
        </Modal>
      )}
    </>
  );
}
