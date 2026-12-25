import React, {
  Fragment,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import Icon from "../components/Icon.jsx";
import { TopSlot } from "../components/Layout.jsx";
import { CourseState, Legend, Reveal, useStuck } from "../components/parts.jsx";
import { useKept } from "../state/useRoute.js";
import Select from "../components/Select.jsx";
import { Button, Hero, Progress, useCount } from "../components/ui.jsx";
import { FIELDS, JOBS, TRACKS } from "../domain/engine.js";
import {
  TRACK_POLICY_SOURCE,
  studentContext,
} from "../domain/student-context.js";
import {
  carried,
  changing,
  commonTrack,
  differences,
  overlap,
  pairKey,
  pairLearns,
  pairSuits,
  progressOf,
  startPairs,
  tracksOf,
} from "../view/compare-view.js";
import { chosenPair, fieldOf, pairName, yearOf } from "../view/student-view.js";
import { withObject } from "../view/graduation-view.js";
import {
  careersOf,
  courseStatus,
  learns,
  shortNames,
} from "../view/track-guide.js";
import { trackGroups } from "../view/track-options.js";

/* 트랙 자세히를 보고 돌아왔을 때 보던 두 조합을 그대로 둔다. */
let last = null;

function PairMenu({ pair, common, list, other, title, onPick, onDirect }) {
  const [open, setOpen] = useState(false),
    box = useRef(null),
    button = useRef(null);
  useEffect(() => {
    if (!open) return;
    const away = (e) => !box.current.contains(e.target) && setOpen(false),
      key = (e) => {
        if (e.key !== "Escape") return;
        setOpen(false);
        button.current.focus();
      };
    addEventListener("pointerdown", away, true);
    addEventListener("keydown", key);
    return () => {
      removeEventListener("pointerdown", away, true);
      removeEventListener("keydown", key);
    };
  }, [open]);
  const choose = (run) => {
    setOpen(false);
    button.current.focus({ preventScroll: true });
    run();
  };
  return (
    <div className="h-combo-menu" ref={box}>
      <h2>
        <button
          type="button"
          ref={button}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {pairName(pair)}
          <Icon name={open ? "up" : "down"} />
        </button>
      </h2>
      {open && (
        <div className="h-list h-combo-list">
          <p>{title}</p>
          {list.map((p) => {
            const beside = pairKey(p) === pairKey(other);
            return (
              <button
                type="button"
                key={pairKey(p)}
                disabled={beside}
                aria-current={pairKey(p) === pairKey(pair) ? "true" : undefined}
                onClick={() => choose(() => onPick(p))}
              >
                <span>
                  <b>{pairName(p)}</b>
                  {pairSuits(p, commonTrack(p, other) || common)}
                </span>
                {beside && <small>옆에서 보는 중</small>}
              </button>
            );
          })}
          <button type="button" onClick={() => choose(onDirect)}>
            <span>
              <b>트랙 직접 고르기</b>제1트랙과 제2트랙을 하나씩 고를 때.
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
function Direct({ pair, state, onPick }) {
  const groups = (second) =>
    trackGroups({
      second,
      other: second ? pair.primary : pair.secondary || "",
      current: (second ? pair.secondary : pair.primary) || "",
      homeUnit: state.homeUnit,
      records: state.records,
      legacy: false,
    });
  return (
    <div className="h-direct">
      {[
        ["제1트랙", "primary"],
        ["제2트랙", "secondary"],
      ].map(([label, key]) => (
        <label key={key}>
          <span>{label}</span>
          <Select
            kind="row"
            label={label}
            value={pair[key] || ""}
            onChange={(id) => onPick({ ...pair, [key]: id })}
            groups={groups(key === "secondary")}
          />
        </label>
      ))}
    </div>
  );
}
function Overlap({ pair, scale }) {
  const o = overlap(pair),
    [a, b] = tracksOf(pair).map((id) => TRACKS[id].name),
    part = (n) => `${(n / scale) * 100}%`;
  return (
    <>
      <p className="h-overlap-text">
        <b>{o.single ? o.all : o.both}개</b>
        {o.single
          ? "한 전공만 배웁니다."
          : o.both > o.all / 4
            ? "한 분야를 깊게 배웁니다."
            : "두 분야를 넓게 배웁니다."}
      </p>
      <div className="h-overlap" aria-hidden="true">
        {o.second > 0 && <i style={{ width: part(o.all) }} />}
        <u style={{ width: part(o.first + o.both) }} />
        {o.both > 0 && (
          <s style={{ left: part(o.first), width: part(o.both) }} />
        )}
      </div>
      <Legend
        items={[
          ["planned", `${a}에만 ${o.first}`],
          ...(o.both ? [["done", `두 트랙 모두 ${o.both}`]] : []),
          ...(b ? [["other", `${b}에만 ${o.second}`]] : []),
        ]}
      />
    </>
  );
}
function Second({ pair, common, state, plan }) {
  const p = progressOf(pair, changing(pair, common), state, plan);
  return (
    <>
      <p className="h-overlap-text">
        <b>
          {p.value}/{p.target}학점
        </b>
        <strong>
          {p.left ? `${p.left}학점 더 필요` : "남은 과목이 로드맵에 있음"}
        </strong>
      </p>
      <Progress value={p.value} planned={p.planned} total={p.target} />
      <Legend
        items={[
          ["done", `이수 ${p.value}`],
          ["planned", `로드맵에 있음 ${p.planned}`],
          ["left", `더 필요 ${p.left}`],
        ]}
      />
    </>
  );
}
const Courses = ({ list, statusOf }) => (
  <ul>
    {list.map((c) => (
      <li key={c.key}>
        <b>{c.name}</b>
        <CourseState status={statusOf(c)} />
        <small>{c.when}</small>
      </li>
    ))}
    {!list.length && <li className="h-none">달라지는 과목이 없습니다.</li>}
  </ul>
);
function Line({ label, now, cells, className = "" }) {
  return (
    <div className={`h-versus ${className}`}>
      <p className={now ? "h-now" : ""}>
        {label}
        {now && <small>지금</small>}
      </p>
      {cells.map((cell, i) => (
        <div key={i}>{cell}</div>
      ))}
    </div>
  );
}

export default function Compare({
  state,
  update,
  advice,
  navigate,
  notify,
  intent,
  session,
}) {
  const c = studentContext(state),
    first = c.firstYear,
    start = startPairs(state, advice, intent?.track),
    who = `${session.student?.id ?? "guest"}-${fieldOf(state)}-${start.now ? pairKey(start.now) : ""}`,
    kept = !intent?.track && last?.who === who ? last.pairs : null,
    [pairs, setPairs] = useKept("pairs", kept || [start.first, start.second]),
    [direct, setDirect] = useKept("direct", [false, false]),
    [open, setOpen] = useKept("shared", false),
    slot = useContext(TopSlot),
    names = useRef(null),
    // 이름 아래의 버튼이 상단 바 뒤로 들어가면 상단 바에 이름과 작은 버튼을 이어 붙인다.
    stuck = useStuck(() => names.current?.querySelector(".h-combo-actions")),
    [a, b] = pairs,
    common = commonTrack(a, b),
    diff = differences(a, b),
    chosen = chosenPair(state),
    statusOf = courseStatus(state, first ? null : advice.roadmap),
    scale = Math.max(...pairs.map((p) => overlap(p).all)),
    keep = first ? null : carried(b, state),
    count = useCount(keep?.total || 0),
    year = yearOf(state),
    mine = (p) => !!chosen && pairKey(p) === pairKey(chosen);
  useEffect(() => {
    last = { who, pairs };
  });
  const change = (i) => (pair) =>
    setPairs((now) => now.map((p, n) => (n === i ? pair : p)));
  function choose(pair) {
    const before = { track: state.track, secondaryTrack: state.secondaryTrack };
    update((s) => ({
      ...s,
      track: pair.primary,
      secondaryTrack: pair.secondary,
    }));
    notify({
      text: `${withObject(pairName(pair))} 골랐어요.`,
      action: {
        label: "되돌리기",
        run: () => update((s) => ({ ...s, ...before })),
      },
    });
  }
  const buttonFor = (pair, small) => {
    const size = small ? "h-btn-small" : "";
    if (!first)
      return pair.now ? null : (
        <Button
          kind={small ? "primary" : "outline"}
          className={size}
          onClick={() =>
            navigate("goal", {
              primary: pair.primary,
              secondary: pair.secondary,
              back: "compare",
            })
          }
        >
          이 조합으로 계획 세워 보기
        </Button>
      );
    if (!pair.secondary) return null;
    return mine(pair) ? (
      <Button className={size} onClick={() => navigate("roadmap")}>
        로드맵에서 보기
      </Button>
    ) : (
      <Button
        kind={chosen ? "secondary" : small ? "primary" : "outline"}
        className={size}
        onClick={() => choose(pair)}
      >
        {chosen ? "이 조합으로 바꾸기" : "이 조합으로 고르기"}
      </Button>
    );
  };
  const careers = (pair) => {
    const list = tracksOf(pair)
      .filter((id) => id !== common)
      .flatMap(careersOf)
      .filter((j, i, l) => l.findIndex((x) => x.id === j.id) === i);
    return list.length ? (
      <ul className="h-careers">
        {list.map((j) => (
          <li key={j.id}>
            {first ? (
              <b>{j.name}</b>
            ) : (
              <button
                type="button"
                onClick={() => navigate("competency", { back: "compare" })}
              >
                {j.name}
                <Icon name="right" size={16} />
              </button>
            )}
            {j.text}
          </li>
        ))}
      </ul>
    ) : (
      <span className="h-none">연결된 직무 자료가 아직 없습니다.</span>
    );
  };
  const job = JOBS[state.job],
    from = common && job.tracks.includes(common),
    field = fieldOf(state);
  return (
    <>
      <Hero
        watch={`${common}-${pairKey(a)}-${pairKey(b)}`}
        title="트랙 조합 비교하기"
        description={
          first
            ? common
              ? "두 번째 트랙에 따라 무엇이 달라지는지 보여 드릴게요."
              : "조합마다 무엇이 달라지는지 보여 드릴게요."
            : "지나온 과목이 어디까지 이어지는지 보여 드릴게요."
        }
        aside={
          first ? (
            <>
              <p className="h-aside-label">
                {common ? "두 조합에 모두 있는 트랙" : "관심 분야"}
              </p>
              <h2
                className={`h-aside-title ${common && TRACKS[common].name.length > 11 ? "" : "h-xl"}`}
                data-flow-to=""
              >
                {common
                  ? TRACKS[common].name
                  : field
                    ? FIELDS[field].name
                    : "아직 비어 있어요"}
              </h2>
              <p className="h-aside-text">
                {common
                  ? `어느 쪽을 골라도 ${common === "data" ? "데이터 분석은" : "이 트랙은"} 배웁니다.`
                  : "언제든 변경할 수 있습니다."}
              </p>
            </>
          ) : (
            <>
              <p className="h-aside-label">조합을 바꿔도 이어지는 전공</p>
              <h2 className="h-number h-number-fit" data-flow-to="">
                <b>{count}</b>학점
              </h2>
              <p className="h-aside-text">{keep.text}</p>
            </>
          )
        }
      />
      <div className={`h-compare ${stuck ? "h-stuck" : ""}`}>
        <div ref={names}>
          <Line
            label="트랙 조합"
            className="h-versus-top"
            cells={pairs.map((p, i) => (
              <div className={`h-combo ${mine(p) ? "h-mine" : ""}`} key={i}>
                {p.now ? (
                  <div className="h-combo-menu">
                    <h2>
                      {pairName(p)}
                      <small>현재 조합</small>
                    </h2>
                  </div>
                ) : direct[i] ? (
                  <Direct pair={p} state={state} onPick={change(i)} />
                ) : (
                  <PairMenu
                    pair={p}
                    common={common}
                    list={start.list}
                    other={pairs[1 - i]}
                    title={
                      first
                        ? intent?.track
                          ? `${TRACKS[intent.track].name}이 든 조합`
                          : `${field ? FIELDS[field].name : "가까운 분야"}에 맞는 조합`
                        : "제1트랙은 그대로 둔 조합"
                    }
                    onPick={change(i)}
                    onDirect={() =>
                      setDirect((d) => d.map((x, n) => n === i || x))
                    }
                  />
                )}
                <p>
                  {first ? pairSuits(p, common) : learns(changing(p, common))}
                </p>
                <div className="h-combo-actions">
                  {buttonFor(p)}
                  {mine(p) && (
                    <span className="h-state h-done">
                      <Icon name="check" size={16} />내 조합
                    </span>
                  )}
                  {!first && !p.now && (
                    <small>현재 로드맵은 그대로 둡니다.</small>
                  )}
                  {direct[i] && (
                    <button
                      type="button"
                      className="h-text-link"
                      onClick={() =>
                        setDirect((d) => d.map((x, n) => n !== i && x))
                      }
                    >
                      조합 목록에서 고르기
                    </button>
                  )}
                </div>
              </div>
            ))}
          />
        </div>
        {!first && (
          <Line
            label={
              common && [a, b].every((p) => tracksOf(p).length > 1)
                ? common === a.primary
                  ? "제2트랙 전공"
                  : "제1트랙 전공"
                : "바뀌는 전공"
            }
            cells={pairs.map((p, i) => (
              <Second
                key={i}
                pair={p}
                common={common}
                state={state}
                plan={advice.roadmap}
              />
            ))}
          />
        )}
        {first && (
          <Line
            label="배우는 내용"
            cells={pairs.map((p) => pairLearns(p, common))}
          />
        )}
        <Line
          label="겹치는 과목"
          cells={pairs.map((p, i) => (
            <Overlap key={i} pair={p} scale={scale} />
          ))}
        />
        <Line
          label="트랙 살펴보기"
          cells={pairs.map((p, i) => (
            <span className="h-track-links" key={i}>
              {tracksOf(p).map((id) => (
                <button
                  type="button"
                  className="h-text-link"
                  key={id}
                  onClick={() =>
                    navigate("track", { track: id, back: "compare" })
                  }
                >
                  {TRACKS[id].name}
                </button>
              ))}
            </span>
          ))}
        />
        <h2 className="h-heading">
          달라지는 과목
          <small>
            {common
              ? `${first ? "두 번째 트랙" : common === a.primary ? "제2트랙" : "바뀌는 트랙"}에서 꼭 듣는 과목입니다.`
              : "조합마다 꼭 듣는 과목입니다."}
          </small>
        </h2>
        {diff.years.map((y) => (
          <Line
            key={y.year}
            className="h-versus-year"
            label={`${y.year}학년`}
            now={y.year === year}
            cells={[y.left, y.right].map((list, i) => (
              <Courses key={i} list={list} statusOf={statusOf} />
            ))}
          />
        ))}
        {!diff.years.length && (
          <p className="h-none h-gap-md">
            두 조합에서 꼭 듣는 과목이 모두 같습니다.
          </p>
        )}
        {diff.shared.length > 0 && (
          <div className="h-versus h-versus-shared">
            <p>모두 듣는 과목</p>
            <div>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
              >
                {open
                  ? `${diff.shared.length}과목`
                  : shortNames(diff.shared, 20)}
                <Icon name="down" />
              </button>
              <Reveal open={open}>
                <Courses list={diff.shared} statusOf={statusOf} />
              </Reveal>
            </div>
          </div>
        )}
        {!first && (
          <div className="h-versus h-versus-shared">
            <p>목표 직무</p>
            <div>
              <b>{job.name}</b>
              <span>
                {from
                  ? `${TRACKS[common].name}에서 이어지므로 조합을 바꿔도 그대로입니다.`
                  : "조합을 바꾸면 이어지는 직무도 다시 살펴봐 주세요."}
              </span>
            </div>
          </div>
        )}
        <Line
          label="이어지는 진로"
          cells={pairs.map((p, i) => (
            <Fragment key={i}>{careers(p)}</Fragment>
          ))}
        />
        {!first && (
          <div className="h-versus h-versus-shared">
            <p>트랙 변경</p>
            <div>
              <a href={TRACK_POLICY_SOURCE} target="_blank" rel="noreferrer">
                변경은 학교에서 신청합니다. 시기와 방법은 학교 안내를 확인해
                주세요.
                <Icon name="right" />
              </a>
            </div>
          </div>
        )}
        <div className="h-compare-notes">
          {first ? (
            <>
              <p>
                {chosen ? "내 조합은" : "고른 조합은"} 언제든 변경할 수 있고,
                실제 신청은 학교에서 합니다.
              </p>
              <p>
                신청할 수 있는 트랙은 소속과 선발 조건에 따라 다릅니다. 겹치는
                과목은 두 트랙 중 한 곳의 학점으로 인정됩니다.
              </p>
            </>
          ) : (
            <>
              <p>기록으로 계산한 현황이며 학교의 졸업 판정은 아닙니다.</p>
              <p>
                이수한 과목이 새 트랙에서 어떻게 인정되는지는 학부에 확인해
                주세요. 겹치는 과목은 두 트랙 중 한 곳의 학점으로 인정됩니다.
              </p>
            </>
          )}
          <p>이어지는 진로는 HAR이 고른 예시이며, 다른 진로도 있습니다.</p>
        </div>
      </div>
      {stuck &&
        slot &&
        createPortal(
          <div className="h-stick-pairs">
            <span />
            {pairs.map((p, i) => (
              <div key={i}>
                <b>{pairName(p)}</b>
                {p.now ? <small>현재 조합</small> : buttonFor(p, true)}
              </div>
            ))}
          </div>,
          slot,
        )}
    </>
  );
}
