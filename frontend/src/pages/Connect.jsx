import { studentContext } from "../domain/student-context.js";
import React, { useState } from "react";
import {
  prepareSchoolImport,
  applySchoolImport,
} from "../domain/academic/school-import.js";
import { parseSchoolPaste } from "../domain/academic/school-parser.js";
import { TRACKS, courseMap, semesterName } from "../domain/engine.js";
import { Heading, Modal } from "../components/Common.jsx";
export default function Connect({ state, update, advice, notify }) {
  const [mode, setMode] = useState(""),
    [draft, setDraft] = useState(null),
    [error, setError] = useState(""),
    [replace, setReplace] = useState(state.demo || false),
    [overwrite, setOverwrite] = useState(false);
  function review(packet) {
    try {
      const context = studentContext(state);
      const prepared = prepareSchoolImport(packet, {
        ...state,
        track: context.enrolled ? context.primary : "auto",
        secondaryTrack: context.enrolled ? context.secondary : "auto",
      });
      if (!context.enrolled)
        for (const row of prepared.courses) {
          if (row.official && ["전기", "전필", "전선"].includes(row.category)) {
            row.unit = null;
            row.requiresTrackReview = true;
            row.warning += " · 재학 트랙 미확인: 인정 트랙 직접 확인 필요";
          }
        }
      setDraft(prepared);
      setMode("review");
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  function readFile(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 2e6) {
      setError("2MB 이하의 파일을 선택해 주세요.");
      return;
    }
    f.text()
      .then((text) => review(JSON.parse(text)))
      .catch((e) => setError(e.message));
    e.target.value = "";
  }
  function paste(e) {
    e.preventDefault();
    try {
      const f = new FormData(e.currentTarget),
        packet = parseSchoolPaste(
          f.get("text"),
          f.get("source"),
          f.get("term"),
        );
      if (f.get("carry") !== "")
        packet.pointCarry = {
          term: f.get("term"),
          points: Number(f.get("carry")),
        };
      review(packet);
    } catch (e) {
      setError(e.message);
    }
  }
  function patch(kind, key, values) {
    setDraft((d) => ({
      ...d,
      [kind]: d[kind].map((row) =>
        row.key === key ? { ...row, ...values } : row,
      ),
    }));
  }
  function apply() {
    try {
      const result = applySchoolImport(state, draft, {
        replaceCourses: replace,
        updateExisting: overwrite,
      });
      update(result.state);
      setDraft(null);
      setMode("");
      notify(
        `교과 ${result.added}개 추가·${result.updated}개 갱신, 포인트 ${result.points}개 반영`,
      );
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <>
      <Heading
        title="학교의 기록을, 나의 성장으로"
        description="학교에서 직접 로그인하고 학업 내역을 검토해 가져오세요."
      />
      <section className="school-connect-hero">
        <div>
          <div className="eyebrow">HANSUNG · MY ACADEMIC RECORDS</div>
          <h2>
            학교의 배움에서,
            <br />
            나만의 로드맵까지.
          </h2>
          <p>비밀번호·쿠키·학번을 수집하지 않아요.</p>
        </div>
        <div className="connection-status">
          <h3>학교 로그인은 학교에서</h3>
          <p>학교 표 붙여넣기 · HAR JSON 가져오기</p>
        </div>
      </section>
      <div className="school-steps">
        <article className="card">
          <span className="school-step">1 · 학교 로그인</span>
          <h2>본인의 내역 열기</h2>
          <a
            className="btn small-btn"
            href="https://info.hansung.ac.kr/"
            target="_blank"
            rel="noreferrer"
          >
            종합정보시스템
          </a>
          <a
            className="btn small-btn"
            href="https://hsportal.hansung.ac.kr/"
            target="_blank"
            rel="noreferrer"
          >
            스마트자기관리
          </a>
        </article>
        <article className="card">
          <span className="school-step">2 · 내역 준비</span>
          <h2>학교 표 복사 또는 HAR JSON 준비</h2>
          <p className="small">
            성적·포인트 내역에서 열 제목을 포함한 표를 복사하세요. 이미 저장한
            HAR 학교 내역 JSON도 가져올 수 있어요.
          </p>
        </article>
        <article className="card">
          <span className="school-step">3 · 검토 후 반영</span>
          <h2>나의 기록으로 연결</h2>
          <label className="btn small-btn">
            학교 JSON 가져오기
            <input
              className="har-file-input"
              type="file"
              accept=".json"
              onChange={readFile}
            />
          </label>
          <button
            className="btn small-btn"
            onClick={() => {
              setMode("paste");
              setError("");
            }}
          >
            학교 표 붙여넣기
          </button>
        </article>
      </div>
      <p className="notice">
        직접 복사한 표와 HAR JSON을 검토해 가져옵니다. 여러 페이지는 페이지별로
        확인해 원본 건수와 합계를 대조하세요. 학교 공식 API 및 상시 자동
        동기화는 연결하지 않았습니다.
      </p>
      {state.schoolImports?.[0] && (
        <section className="card">
          <h2>최근 반영</h2>
          <p>
            {new Date(state.schoolImports[0].at).toLocaleString("ko-KR")} · 교과{" "}
            {state.schoolImports[0].courses}개 · 포인트{" "}
            {state.schoolImports[0].points}개
          </p>
        </section>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {mode === "paste" && (
        <Modal title="학교 표 붙여넣기" wide onClose={() => setMode("")}>
          <form onSubmit={paste}>
            <div className="form-row">
              <label className="field">
                내역 출처
                <select name="source">
                  <option value="https://info.hansung.ac.kr/">
                    종합정보시스템 · 교과/성적
                  </option>
                  <option value="https://hsportal.hansung.ac.kr/">
                    스마트자기관리 · 포인트
                  </option>
                </select>
              </label>
              <label className="field">
                표에 학기가 없을 때 적용할 학기
                <input
                  name="term"
                  placeholder="20262"
                  pattern="20[0-9]{2}[12]"
                />
              </label>
              <label className="field">
                학교 확인 이월 포인트
                <input
                  type="number"
                  name="carry"
                  min="0"
                  max="200"
                  placeholder="선택 입력"
                />
              </label>
            </div>
            <label className="field">
              열 제목을 포함한 표<textarea name="text" rows="9" required />
            </label>
            <p className="notice">
              학번·비밀번호와 전체 페이지를 붙여넣지 말고 본인의 학업 표만
              복사해 주세요.
            </p>
            {error && <p role="alert">{error}</p>}
            <button className="btn primary">내역 검토</button>
          </form>
        </Modal>
      )}
      {mode === "review" && draft && (
        <Modal
          title="학교에서 가져온 내역 검토"
          wide
          onClose={() => {
            setMode("");
            setDraft(null);
          }}
        >
          <div className="school-import-summary">
            <span className="pill">교과 {draft.courses.length}개</span>
            <span className="pill">포인트 {draft.points.length}개</span>
          </div>
          <p className="small muted">{draft.packet.source}</p>
          {draft.packet.sample && (
            <p className="notice orange">
              체험용 내역은 실제 기록에 반영하지 않습니다.
            </p>
          )}
          {draft.packet.pointCarry && (
            <p className="notice">
              학교 확인 이월 {draft.packet.pointCarry.points}pt · 누적 포인트에
              중복 합산하지 않습니다.
            </p>
          )}
          {draft.packet.issues.map((text, i) => (
            <p className="notice" key={i}>
              {text}
            </p>
          ))}
          {draft.courses.length > 0 && (
            <>
              <label className="check-field">
                <input
                  type="checkbox"
                  checked={replace}
                  onChange={(e) => setReplace(e.target.checked)}
                />
                기존 교과 기록과 별도 기타 학점을 이 내역으로 교체
              </label>
              <label className="check-field">
                <input
                  type="checkbox"
                  checked={overwrite}
                  onChange={(e) => setOverwrite(e.target.checked)}
                />
                기존 동일 과목 갱신
              </label>
              <div className="har-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>선택</th>
                      <th>교과</th>
                      <th>학점·성적</th>
                      <th>학교 학기</th>
                      <th>재학 학기·트랙</th>
                    </tr>
                  </thead>
                  <tbody>
                    {draft.courses.map((r) => (
                      <tr key={r.key}>
                        <td>
                          <input
                            aria-label={`${r.name} 가져오기`}
                            type="checkbox"
                            checked={r.selected}
                            onChange={(e) =>
                              patch("courses", r.key, {
                                selected: e.target.checked,
                              })
                            }
                          />
                        </td>
                        <td>
                          {r.name}
                          <small>
                            {r.code} ·{" "}
                            {r.official
                              ? "공식 교과 연결"
                              : "가져온 교과로 보관"}
                          </small>
                          <small>{r.warning}</small>
                        </td>
                        <td>
                          {r.credits} · {r.grade}
                        </td>
                        <td>
                          <input
                            aria-label={`${r.name} 학교 학기`}
                            className="school-term-input"
                            value={r.term}
                            onChange={(e) =>
                              patch("courses", r.key, { term: e.target.value })
                            }
                          />
                        </td>
                        <td>
                          <select
                            aria-label={`${r.name} 재학 학기`}
                            value={r.semester}
                            onChange={(e) =>
                              patch("courses", r.key, {
                                semester: Number(e.target.value),
                              })
                            }
                          >
                            {Array.from({ length: 8 }, (_, i) => (
                              <option key={i} value={i + 1}>
                                {semesterName(i + 1)}
                              </option>
                            ))}
                          </select>
                          {r.official &&
                            ["전기", "전필", "전선"].includes(r.category) && (
                              <select
                                aria-label={`${r.name} 인정 트랙`}
                                value={r.unit || ""}
                                onChange={(e) =>
                                  patch("courses", r.key, {
                                    unit: e.target.value,
                                  })
                                }
                              >
                                <option value="">인정 트랙 확인 필요</option>
                                {courseMap.get(r.course).units.map((u) => (
                                  <option key={u} value={u}>
                                    {TRACKS[u].name}
                                  </option>
                                ))}
                              </select>
                            )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {draft.points.length > 0 && (
            <div className="har-table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>선택</th>
                    <th>활동</th>
                    <th>포인트</th>
                    <th>학기</th>
                    <th>승인</th>
                  </tr>
                </thead>
                <tbody>
                  {draft.points.map((r) => (
                    <tr key={r.key}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`${r.name} 가져오기`}
                          checked={r.selected}
                          onChange={(e) =>
                            patch("points", r.key, {
                              selected: e.target.checked,
                            })
                          }
                        />
                      </td>
                      <td>
                        {r.name}
                        <small>{r.status}</small>
                      </td>
                      <td>{r.points}</td>
                      <td>
                        <input
                          aria-label={`${r.name} 인정 학기`}
                          className="school-term-input"
                          value={r.term}
                          onChange={(e) =>
                            patch("points", r.key, { term: e.target.value })
                          }
                        />
                      </td>
                      <td>
                        <input
                          aria-label={`${r.name} 승인 확인`}
                          type="checkbox"
                          checked={r.approved}
                          onChange={(e) =>
                            patch("points", r.key, {
                              approved: e.target.checked,
                            })
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="modal-footer">
            <button
              className="btn primary"
              disabled={
                draft.packet.sample ||
                (!draft.courses.length && !draft.points.length)
              }
              onClick={apply}
            >
              선택한 내역 적용
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
