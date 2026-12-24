import React, { useState } from "react";
import Icon from "../components/Icon.jsx";
import PointDialog from "../components/PointDialog.jsx";
import { RecordRow, Term, capText } from "../components/Terms.jsx";
import { Button, Hero, Progress, useCount } from "../components/ui.jsx";
import { pointTerms, restore } from "../view/records.js";

export default function Points({ state, update, advice, navigate, notify }) {
  const [editing, setEditing] = useState(null),
    [pulse, setPulse] = useState(0),
    [delay, setDelay] = useState(0),
    p = advice.points,
    total = useCount(p.total, delay),
    terms = pointTerms(state),
    approved = (e) => (e?.approved ? e.points : 0);
  /* 승인된 포인트가 늘면 물결이 지나간 뒤에 숫자가 오른다. 되돌리면 반대로 흐른다. */
  function change(entries, text, gain) {
    const before = state;
    setDelay(gain > 0 ? 1050 : 0);
    update((s) => ({ ...s, demo: false, pointEntries: entries }));
    setEditing(null);
    if (gain > 0) setTimeout(() => setPulse((n) => n + 1), 200);
    notify({
      text,
      action: {
        label: "되돌리기",
        run: () => {
          setDelay(0);
          update((s) => restore(s, before, ["demo", "pointEntries"]));
          if (gain > 0) setPulse((n) => n - 1);
        },
      },
    });
  }
  const list = state.pointEntries || [],
    entry = editing === "new" ? null : editing;
  return (
    <>
      <Hero
        title="비교과 포인트"
        description={
          !p.required
            ? "모은 포인트를 학기별로 정리해 드릴게요."
            : p.remaining > 0
              ? `졸업까지 ${p.remaining}pt 남았습니다. 이번 학기에 채울 활동을 찾아 드릴게요.`
              : `졸업에 필요한 ${p.required}pt를 모두 채웠습니다.`
        }
        pulse={pulse}
        actions={
          <>
            <Button onClick={() => navigate("programs")}>프로그램 찾기</Button>
            <Button kind="secondary" onClick={() => setEditing("new")}>
              내역 추가하기
            </Button>
          </>
        }
        aside={
          <>
            <p className="h-aside-label">승인된 포인트</p>
            <p className="h-number h-number-fit" data-flow-to="">
              <b>{total}</b>pt
            </p>
            {p.required > 0 && (
              <>
                <div className="h-meta h-meta-near">
                  <span>{p.pending > 0 && `승인 대기 ${p.pending}pt`}</span>
                  <span>
                    {p.total}/{p.required}
                  </span>
                </div>
                <Progress value={p.total} total={p.required} delay={delay} />
              </>
            )}
            <p className="h-aside-small h-gap-sm">
              {capText(p)}
              {p.carry > 0 && ` 지난 학기에서 ${p.carry}pt가 넘어왔습니다.`}
            </p>
          </>
        }
      />
      <section className="h-section">
        <h2 className="h-heading">포인트 내역</h2>
        {terms.map((t) => (
          <Term key={t.term} title={t.title} text={t.text}>
            {t.rows.map((r) => (
              <RecordRow
                key={r.id}
                mark={
                  <span
                    className={`h-approved ${r.approved ? "" : "h-waiting"}`}
                  >
                    {r.approved && <Icon name="check" size={16} />}
                    {r.approved ? "승인" : "승인 대기"}
                  </span>
                }
                title={r.name}
                end={`${r.points}pt`}
                quiet={!r.approved}
                onClick={() => setEditing(r)}
              />
            ))}
          </Term>
        ))}
        {!terms.length && (
          <p className="h-nothing">
            아직 포인트 내역이 없습니다. 학교에서 받은 포인트를 추가해 주세요.
          </p>
        )}
        {p.baseline > 0 && (
          <p className="h-foot h-foot-small">
            내역 없이 합계로 적어 둔 {p.baseline}pt를 더했습니다.
          </p>
        )}
      </section>
      {editing && (
        <PointDialog
          key={entry?.id || "new"}
          entry={entry}
          state={state}
          onClose={() => setEditing(null)}
          onSave={(next) =>
            change(
              entry
                ? list.map((e) => (e.id === entry.id ? next : e))
                : [...list, next],
              entry
                ? `${next.name}, 내역을 수정했어요.`
                : `${next.name}, ${next.approved ? `${next.points}pt를 더했어요.` : "승인 대기로 적어 두었어요."}`,
              approved(next) - approved(entry),
            )
          }
          onRemove={() =>
            change(
              list.filter((e) => e.id !== entry.id),
              `${entry.name}, 내역을 지웠어요.`,
              0,
            )
          }
        />
      )}
    </>
  );
}
