import React, { useEffect, useState } from "react";
import { useKept } from "../state/useRoute.js";
import { Fold } from "../components/parts.jsx";
import { SearchField, capText } from "../components/Terms.jsx";
import { Button, Hero, Progress, Row, useCount } from "../components/ui.jsx";
import { OFFICIAL } from "../data/official-data.js";
import { planning } from "../domain/academic/academic-plan.js";
import { studentContext } from "../domain/student-context.js";
import { longDate, nameKey, programs } from "../view/records.js";

/* 좁은 화면에서는 상세가 목록 끝으로 밀리므로 고른 줄 바로 아래에 연다. */
const NARROW = "(max-width: 860px)";
function useNarrow() {
  const [narrow, setNarrow] = useState(() => matchMedia(NARROW).matches);
  useEffect(() => {
    const media = matchMedia(NARROW),
      change = () => setNarrow(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  return narrow;
}

export default function Programs({ state, update, advice, navigate, notify }) {
  const [query, setQuery] = useKept("query", ""),
    [picked, setPicked] = useKept("picked", null),
    // 신청할 수 있는 것부터 보여 주고 마감된 것은 아래에 접어 둔다.
    [past, setPast] = useKept("past", false),
    [pulse, setPulse] = useState(0),
    p = advice.points,
    first = studentContext(state).firstYear,
    total = useCount(p.total),
    list = programs(query),
    open = list.filter((x) => x.open),
    closed = list.filter((x) => !x.open),
    narrow = useNarrow(),
    now = list.find((x) => x.id === picked) || (narrow ? null : list[0]),
    tasks = planning(state).tasks,
    planned = now && tasks.find((t) => nameKey(t.name) === nameKey(now.name));
  function plan() {
    const before = state.planning;
    try {
      update((s) => {
        const old = planning(s);
        return {
          ...s,
          planning: {
            ...old,
            tasks: [
              ...old.tasks,
              {
                id: crypto.randomUUID(),
                name: now.name,
                type: "비교과",
                semester: s.semester,
                dueDate: now.program.deadline || "",
                note: "",
              },
            ],
          },
        };
      });
    } catch {
      notify({ text: "로드맵 계획에 넣지 못했습니다.", bad: true });
      return;
    }
    setPulse((n) => n + 1);
    notify({
      text: `${now.name}, 이번 학기 계획에 넣었어요.`,
      action: {
        label: "되돌리기",
        run: () => {
          update((s) => ({ ...s, planning: before }));
          setPulse((n) => n - 1);
        },
      },
    });
  }
  const detail = now && (
    <section className="h-program" aria-live="polite">
      <h2 className="h-heading">{now.name}</h2>
      <p className="h-aside-text">
        {now.place} · {now.points}pt
      </p>
      <p className="h-program-due">
        {now.open ? (
          <>
            {now.date ? `${now.date}까지` : "마감일은 공고에 있습니다."}
            <em>{now.left}</em>
          </>
        ) : (
          "신청이 마감되었습니다."
        )}
      </p>
      {planned ? (
        <Button
          className="h-wide"
          onClick={() => navigate("roadmap", { task: planned.id })}
        >
          로드맵에서 보기
        </Button>
      ) : (
        now.open && (
          <Button className="h-wide" onClick={plan}>
            로드맵 계획에 넣기
          </Button>
        )
      )}
      <a
        className="h-btn h-btn-secondary h-wide"
        href={now.program.source}
        target="_blank"
        rel="noreferrer"
      >
        학교 공고 보기
      </a>
      <p className="h-foot h-foot-small">
        {longDate(OFFICIAL.meta.verified)}에 모은 자료입니다. 신청하기 전에 학교
        공고를 확인해 주세요.
      </p>
    </section>
  );
  const line = (x) => (
    <React.Fragment key={x.id}>
      <Row
        chosen={x === now}
        title={x.name}
        text={x.open ? x.place : `${x.place} · ${x.date}에 마감되었습니다.`}
        end={
          <span className={x.open ? "h-due" : "h-due h-due-over"}>
            {x.open && x.date && (
              <span>
                <b>{x.date}까지</b>
                <em>{x.left}</em>
              </span>
            )}
            <strong>{x.points}pt</strong>
          </span>
        }
        onClick={() => setPicked(narrow && x === now ? null : x.id)}
      />
      {narrow && x === now && detail}
    </React.Fragment>
  );
  return (
    <Hero
      title="비교과 프로그램 찾기"
      description="지금 신청할 수 있는 활동을 먼저 보여 드릴게요."
      pulse={pulse}
      aside={
        <>
          <p className="h-aside-label">승인된 포인트</p>
          <p className="h-number h-number-fit" data-flow-to="">
            <b>{total}</b>pt
          </p>
          {!first && p.required > 0 && (
            <>
              <div className="h-meta h-meta-near">
                <span>{p.pending > 0 && `승인 대기 ${p.pending}pt`}</span>
                <span>
                  {p.total}/{p.required}
                </span>
              </div>
              <Progress value={p.total} total={p.required} />
            </>
          )}
          <p className="h-aside-small h-gap-sm">{capText(p)}</p>
          {!narrow && detail}
        </>
      }
    >
      <div className="h-programs">
        <SearchField
          label="프로그램 이름으로 찾기"
          value={query}
          onChange={setQuery}
        />
        <div className="h-lined">
          {open.map(line)}
          {/* 찾은 것이 모두 마감됐으면 접지 않고 바로 보여 준다. */}
          {open.length
            ? closed.length > 0 && (
                <Fold
                  title="마감된 프로그램"
                  count={`${closed.length}개`}
                  text="다음에 열릴 활동을 미리 살펴볼 때."
                  open={past}
                  onToggle={() => setPast(!past)}
                >
                  <div className="h-inside">{closed.map(line)}</div>
                </Fold>
              )
            : closed.map(line)}
        </div>
        {!list.length && (
          <p className="h-nothing">
            ‘{query}’에 맞는 프로그램을 찾지 못했습니다.
          </p>
        )}
      </div>
    </Hero>
  );
}
