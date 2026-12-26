import React, { useContext, useRef, useState } from "react";
import Icon from "../components/Icon.jsx";
import { Route } from "../state/useRoute.js";
import Select from "../components/Select.jsx";
import { Group, RecordRow } from "../components/Terms.jsx";
import { Button, Hero, Row, useCount } from "../components/ui.jsx";
import { passedGrade, semesterName } from "../domain/engine.js";
import { studentContext } from "../domain/student-context.js";
import {
  SITES,
  applyImport,
  creditsAfter,
  importRow,
  readTable,
  resolveImport,
  reviewImport,
} from "../view/import-review.js";
import { gradeText, grouped, restore, termText } from "../view/records.js";
import { creditsOf } from "../view/student-view.js";

const FIRST = 3;
const CHANGED = [
  "demo",
  "version",
  "semester",
  "records",
  "checked",
  "generalCredits",
  "generalBreakdown",
  "pointEntries",
  "schoolCourses",
  "schoolImports",
  "schoolPointCarry",
];

function Paste({ text, setText, onRead, error, leave }) {
  const input = useRef(null);
  return (
    <Hero
      title="학교 기록 가져오기"
      description="표를 붙여넣으면 지나온 학기를 한 번에 정리해 드릴게요."
      grey={error ? true : "keep"}
      broken={!!error}
      aside={
        <>
          <h2 className="h-heading h-target" data-flow-to="">
            정리해 드릴 기록
          </h2>
          <div className="h-lined">
            <Row
              title="학기별 과목과 성적"
              text="종합정보시스템의 성적 표에서 읽습니다."
            />
            <Row
              title="비교과 포인트"
              text="스마트자기관리시스템의 포인트 표에서 읽습니다."
            />
          </div>
          <section className="h-section">
            <h2 className="h-heading">가져오지 않는 정보</h2>
            <div className="h-lined">
              <Row
                title="학번과 비밀번호"
                text="학교 로그인은 학교 사이트에서만 합니다."
              />
            </div>
          </section>
        </>
      }
    >
      <form
        className="h-import"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!onRead()) input.current.focus();
        }}
      >
        <h2 className="h-heading">1. 학교 사이트에서 내역 열기</h2>
        <div className="h-lined">
          <Row
            title="종합정보시스템"
            text="학기별 성적을 가져올 때."
            href={SITES.courses}
          />
          <Row
            title="스마트자기관리시스템"
            text="비교과 포인트를 가져올 때."
            href={SITES.points}
          />
        </div>
        <h2 className="h-heading h-import-step">2. 표를 복사해 붙여넣기</h2>
        <label className="h-field">
          <span>성적 표 또는 포인트 표</span>
          <textarea
            ref={input}
            className="h-input h-paste"
            rows={6}
            spellCheck="false"
            autoComplete="off"
            placeholder="과목명, 학점, 성적이 적힌 제목 줄부터 복사해 주세요."
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-invalid={!!error || undefined}
          />
          {error ? (
            <small className="h-help h-bad h-import-error" role="alert">
              <Icon name="alert" size={16} />
              {error}
            </small>
          ) : (
            <small className="h-help">
              저장하기 전에 읽은 내역을 먼저 보여 드릴게요.
            </small>
          )}
        </label>
        <div className="h-form-end">
          <Button kind="primary" type="submit" disabled={!text.trim()}>
            내역 확인하기
          </Button>
          <button
            type="button"
            className="h-plain"
            onClick={() => leave("records")}
          >
            취소
          </button>
          {!text.trim() && (
            <small role="status">표를 붙여넣으면 확인할 수 있습니다.</small>
          )}
        </div>
      </form>
    </Hero>
  );
}
/* 확인할 것이 있는 줄. 기존 기록을 그대로 두면 나머지는 묻지 않는다. */
function Ask({ item, answers, onAnswer }) {
  const own = answers[item.key] || {},
    exist = item.checks.find((c) => c.id === "exist"),
    keep = exist && (own.exist ?? "keep") === "keep",
    checks = exist
      ? [exist, ...(keep ? [] : item.checks.filter((c) => c !== exist))]
      : item.checks;
  return (
    <div className="h-ask">
      <b>{item.name}</b>
      {checks.map((c) => (
        <div key={c.id}>
          <span>{c.text}</span>
          <Select
            kind="line"
            label={`${item.name}, ${c.placeholder || "기록"}`}
            placeholder={c.placeholder}
            value={own[c.id] ?? (c.id === "exist" ? "keep" : undefined)}
            onChange={(value) => onAnswer(item.key, c.id, value)}
            options={c.options}
          />
        </div>
      ))}
    </div>
  );
}
function Courses({ rows }) {
  return grouped([...rows].sort((a, b) => a.label.order - b.label.order)).map(
    (g) => (
      <Group key={g.label.text} label={g.label}>
        {g.rows.map((r) => (
          <RecordRow
            key={r.key}
            title={r.name}
            middle={`${r.credits}학점`}
            end={gradeText(r.grade)}
          />
        ))}
      </Group>
    ),
  );
}
function Review({ review, state, advice, update, returnTo, notify, onBack }) {
  const [answers, setAnswers] = useState({}),
    [all, setAll] = useState(false),
    first = studentContext(state).firstYear,
    resolved = resolveImport(review, answers, state),
    asks = [...review.courses, ...review.points].filter(
      (x) => x.checks.length && !x.blocked && !x.dropped && !x.same,
    ),
    blocked = review.courses.filter((x) => x.blocked),
    same = [...review.courses, ...review.points].filter(
      (x) => x.same && !x.blocked && !x.dropped,
    ).length,
    ready = review.courses
      .filter((x) => !x.checks.length && !x.same && !x.blocked)
      .map((x) => importRow(x.rows[0], state, advice.roadmap)),
    points = review.points.filter(
      (x) => !x.checks.length && !x.dropped && !x.same,
    ),
    read = review.courses.length,
    readPoints = review.points.length,
    earned = creditsOf(advice).earned,
    after = creditsAfter(review, resolved, answers, state, earned),
    shown = useCount(after),
    failed = [...resolved.courses, ...resolved.pending].filter(
      (r) => !passedGrade(r.grade),
    ).length,
    approved = resolved.points
      .filter((p) => p.approved)
      .reduce((n, p) => n + p.points, 0),
    nothing =
      !resolved.courses.length &&
      !resolved.points.length &&
      !resolved.waiting.length,
    semesters = [...new Set(ready.map((r) => r.semester))].sort(
      (a, b) => b - a,
    ),
    counted = [
      read > 0 && `${read}과목`,
      readPoints > 0 && `포인트 내역 ${readPoints}개`,
    ]
      .filter(Boolean)
      .join(", "),
    needs = asks.length + (review.extra ? 1 : 0);
  const answer = (key, id, value) =>
    setAnswers((a) =>
      key === "extra"
        ? { ...a, extra: value }
        : { ...a, [key]: { ...a[key], [id]: value } },
    );
  function save() {
    let result;
    try {
      result = applyImport(review, resolved, answers, state);
      update(result.state);
    } catch (e) {
      notify({
        text: "저장하지 못했습니다. 고른 학기를 확인해 주세요.",
        bad: true,
      });
      return;
    }
    const n = result.added + result.updated;
    returnTo("records", { tab: n ? "courses" : "activities", saved: true });
    notify({
      text: `${[n > 0 && `${n}과목`, result.points > 0 && `포인트 내역 ${result.points}개`].filter(Boolean).join(", ")}, 기록에 저장했어요.`,
      action: {
        label: "되돌리기",
        run: () => update((s) => restore(s, state, CHANGED)),
      },
    });
  }
  return (
    <Hero
      title="가져온 내역 확인"
      description={
        needs
          ? `${counted}${read && !readPoints ? "을" : "를"} 읽었습니다. 확인이 필요한 ${needs}${read && !readPoints && !review.extra ? "과목" : "개"}부터 보여 드릴게요.`
          : `${counted}${read && !readPoints ? "을" : "를"} 읽었습니다. 맞는지 살펴보고 저장해 주세요.`
      }
      aside={
        <>
          <h2 className="h-heading h-target" data-flow-to="">
            저장하면
          </h2>
          <div className="h-lined">
            {read > 0 && (
              <Row
                title="이수한 학점"
                text={
                  !review.sample && earned > 0
                    ? `지금 기록한 ${earned}학점에 이어서 더합니다.`
                    : first
                      ? "첫 학기에 이수한 학점입니다."
                      : "읽은 내역을 모두 더한 학점입니다."
                }
                end={<strong>{shown}학점</strong>}
              />
            )}
            {failed > 0 && (
              <Row
                title="미이수 과목"
                text="F를 받은 과목은 학점에 넣지 않습니다."
                end={<strong>{failed}과목</strong>}
              />
            )}
            {readPoints > 0 && (
              <Row
                title="비교과 포인트"
                text="새로 더하는 승인된 포인트입니다."
                end={<strong>{approved}pt</strong>}
              />
            )}
            {first && read > 0 && (
              <Row
                title="분야 탐색"
                text="들은 과목과 이어지는 분야를 먼저 보여 드릴게요."
              />
            )}
          </div>
          {review.sample && read > 0 && (
            <p className="h-foot h-foot-small">
              지금 보이는 예시 기록은 가져온 기록으로 바뀝니다.
            </p>
          )}
        </>
      }
    >
      <div className="h-import">
        {needs > 0 && (
          <section>
            <h2 className="h-heading">
              확인이 필요한 {readPoints || review.extra ? "내역" : "과목"}{" "}
              {needs}
            </h2>
            <div className="h-lined">
              {review.extra > 0 && (
                <div className="h-ask">
                  <b>학업 프로필에 따로 적은 {review.extra}학점</b>
                  <div>
                    <span>가져온 과목에 들어 있는 학점인지 골라 주세요.</span>
                    <Select
                      kind="line"
                      label="따로 적은 학점"
                      placeholder="선택"
                      value={answers.extra}
                      onChange={(v) => answer("extra", "", v)}
                      options={[
                        { value: "inside", label: "들어 있음" },
                        { value: "outside", label: "따로 받은 학점" },
                      ]}
                    />
                  </div>
                </div>
              )}
              {asks.map((x) => (
                <Ask key={x.key} item={x} answers={answers} onAnswer={answer} />
              ))}
            </div>
          </section>
        )}
        {ready.length > 0 &&
          (needs > 0 ? (
            <section>
              <h2 className="h-heading">바로 저장할 과목 {ready.length}</h2>
              <div className="h-lined">
                <Courses rows={all ? ready : ready.slice(0, FIRST)} />
                {ready.length > FIRST && (
                  <button
                    type="button"
                    className="h-link h-fold"
                    aria-expanded={all}
                    onClick={() => setAll(!all)}
                  >
                    {all ? "접기" : `${ready.length - FIRST}과목 더 보기`}
                    <Icon name={all ? "up" : "down"} />
                  </button>
                )}
              </div>
            </section>
          ) : (
            semesters.map((s) => (
              <section key={s}>
                <h2 className="h-heading">{semesterName(s)}</h2>
                <div className="h-lined">
                  <Courses rows={ready.filter((r) => r.semester === s)} />
                </div>
              </section>
            ))
          ))}
        {points.length > 0 && (
          <section>
            <h2 className="h-heading">바로 저장할 포인트 {points.length}</h2>
            <div className="h-lined">
              {points.map((p) => (
                <RecordRow
                  key={p.key}
                  title={p.name}
                  text={`${termText(p.row.term)} · ${p.row.approved ? "승인" : "승인 대기"}`}
                  end={`${p.row.points}pt`}
                  quiet={!p.row.approved}
                />
              ))}
            </div>
          </section>
        )}
        {blocked.length > 0 && (
          <section>
            <h2 className="h-heading">저장할 수 없는 과목 {blocked.length}</h2>
            <p className="h-aside-text">
              학점이 1.5처럼 정수가 아니어서 로그인한 기록에는 담지 못합니다.
            </p>
            <div className="h-lined h-under">
              {blocked.map((x) => (
                <RecordRow
                  key={x.key}
                  title={x.name}
                  middle={`${x.rows[0].credits}학점`}
                  end={gradeText(x.rows[0].grade)}
                  quiet
                />
              ))}
            </div>
          </section>
        )}
        {(same > 0 || review.unread > 0 || review.guessed) && (
          <div className="h-import-notes">
            {same > 0 && (
              <p className="h-foot h-foot-small">
                {same}개는 기록과 내용이 같아 그대로 두었습니다.
              </p>
            )}
            {review.unread > 0 && (
              <p className="h-foot h-foot-small">
                읽지 못한 줄이 {review.unread}개 있습니다. 저장한 뒤에 빠진
                내역을 추가해 주세요.
              </p>
            )}
            {review.guessed && (
              <p className="h-foot h-foot-small">
                표에 빈 학기가 있어 이수한 순서대로 학기를 정했습니다. 저장한
                뒤에 학기를 확인해 주세요.
              </p>
            )}
          </div>
        )}
        <div className="h-form-end">
          <Button
            kind="primary"
            onClick={save}
            disabled={nothing || resolved.waiting.length > 0}
          >
            기록에 저장하기
          </Button>
          <button type="button" className="h-plain" onClick={onBack}>
            다시 붙여넣기
          </button>
          {(nothing || resolved.waiting.length > 0) && (
            <small role="status">
              {nothing
                ? "새로 저장할 내역이 없습니다."
                : `${resolved.waiting.length}개를 더 확인하면 저장할 수 있습니다.`}
            </small>
          )}
        </div>
      </div>
    </Hero>
  );
}
export default function Connect(props) {
  const { state, session } = props,
    student = session.kind === "student",
    { entry, route } = useContext(Route),
    [text, setText] = useState(""),
    [error, setError] = useState(""),
    [review, setReview] = useState(null);
  function read() {
    try {
      setReview(reviewImport(readTable(text), state, { student }));
      setError("");
      route.step("review");
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  }
  // 확인하는 단계도 방문 기록에 남는다. 뒤로 가면 붙여 넣은 글이 그대로 있다.
  return review && entry.step === "review" ? (
    <Review {...props} review={review} onBack={() => route.step(null)} />
  ) : (
    <Paste
      text={text}
      setText={(v) => {
        setText(v);
        setError("");
      }}
      onRead={read}
      error={error}
      leave={props.leave}
    />
  );
}
