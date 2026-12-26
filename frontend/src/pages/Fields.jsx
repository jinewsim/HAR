import React, { useEffect, useRef, useState } from "react";
import Icon from "../components/Icon.jsx";
import { Swap } from "../components/parts.jsx";
import { Button, Hero } from "../components/ui.jsx";
import { useKept } from "../state/useRoute.js";
import { FIELDS, TRACKS } from "../domain/engine.js";
import { reduceMotion } from "../view/spring.js";
import { fieldOf, withField, withRo, yearOf } from "../view/student-view.js";
import {
  FIELD_LINES,
  condition,
  courseStatus,
  fieldGroups,
  firstCourse,
  hasTracks,
  learns,
} from "../view/track-guide.js";

const ARRIVE = 950; // 흐름의 빛이 오른쪽 이름에 닿는 때
/* 트랙 자세히를 보고 돌아왔을 때 보던 분야를 그대로 보여 준다. */
let last = null;

function Tracks({ group, first, conditions, statusOf, onOpen }) {
  return (
    <section className="h-tracks">
      <header className={conditions ? "h-with-condition" : ""}>
        {React.createElement(
          first ? "h2" : "h3",
          { className: "h-heading" },
          group.title,
          <small>{group.count}</small>,
        )}
        <span>1학년 전공기초</span>
        {conditions && <span>신청 조건</span>}
      </header>
      {group.ids.map((id) => {
        const basic = firstCourse(id);
        return (
          <button
            type="button"
            key={id}
            className={conditions ? "h-with-condition" : ""}
            onClick={() => onOpen(id)}
          >
            <span className="h-row-text">
              <b>{TRACKS[id].name}</b>
              <span>{learns(id)}</span>
            </span>
            <span className="h-first-course">
              <small>1학년 전공기초</small>
              {basic?.name || "자료가 없습니다"}
              {basic && statusOf(basic) === "done" && (
                <em>
                  <Icon name="check" size={16} />
                  이수
                </em>
              )}
            </span>
            {conditions && <span>{condition(id)}</span>}
            <Icon name="right" />
          </button>
        );
      })}
      {group.note && <p className="h-aside-small h-gap-sm">{group.note}</p>}
    </section>
  );
}
export default function Fields({ state, update, navigate, notify, session }) {
  const mine = fieldOf(state),
    who = session.student?.id ?? "guest",
    [seen, setSeen] = useKept(
      "seen",
      last?.who === who ? last.field : mine || Object.keys(FIELDS)[0],
    ),
    [shown, setShown] = useState({ field: mine, from: 1 }),
    [pulse, setPulse] = useState(0),
    timer = useRef(0),
    groups = fieldGroups(seen),
    conditions = groups.some((g) => g.ids.some(condition)),
    statusOf = courseStatus(state, null);
  useEffect(() => {
    last = { who, field: seen };
  });
  useEffect(() => () => clearTimeout(timer.current), []);
  /* 빛이 지나간 뒤에 이름을 바꾼다. 되돌릴 때는 빛 없이 반대쪽에서 바로 돌아온다. */
  function pick() {
    const before = {
      interests: state.interests,
      track: state.track,
      secondaryTrack: state.secondaryTrack,
    };
    update((s) => withField(s, seen));
    scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" });
    setPulse((n) => n + 1);
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => setShown({ field: seen, from: 1 }),
      reduceMotion() ? 0 : ARRIVE,
    );
    notify({
      text: `관심 분야를 ${withRo(FIELDS[seen].name)} ${mine ? "바꿨어요" : "골랐어요"}.`,
      action: {
        label: "되돌리기",
        run: () => {
          clearTimeout(timer.current);
          update((s) => ({ ...s, ...before }));
          setShown({ field: mine, from: -1 });
        },
      },
    });
  }
  return (
    <>
      <Hero
        grey={!mine}
        pulse={pulse}
        title="관심 가는 분야 찾기"
        description="분야를 누르면 배우는 내용과 트랙을 보여 드릴게요."
        aside={
          <>
            <p className="h-aside-label">관심 분야</p>
            <h2 className="h-aside-title h-xl" data-flow-to="">
              <Swap id={shown.field} from={shown.from}>
                {shown.field ? FIELDS[shown.field].name : "아직 비어 있어요"}
              </Swap>
            </h2>
            <p className="h-aside-text">언제든 변경할 수 있습니다.</p>
          </>
        }
      />
      <div className="h-explore">
        <nav aria-label="분야">
          {Object.entries(FIELDS).map(([id, f]) => (
            <button
              type="button"
              key={id}
              aria-current={seen === id ? "true" : undefined}
              onClick={() => setSeen(id)}
            >
              <span>
                <b>{f.name}</b>
                <small>{FIELD_LINES[id]}</small>
              </span>
              {mine === id && (
                <>
                  <Icon name="check" />
                  <span className="h-sr">내 관심 분야</span>
                </>
              )}
            </button>
          ))}
          <button
            type="button"
            className="h-text-link"
            onClick={() => navigate("alltracks", { back: "tracks" })}
          >
            트랙 이름으로 찾기
          </button>
        </nav>
        <div aria-live="polite">
          {groups.map((g, i) => (
            <Tracks
              key={g.title}
              group={g}
              first={!i}
              conditions={conditions}
              statusOf={statusOf}
              onOpen={(track) => navigate("track", { track, back: "tracks" })}
            />
          ))}
          <div className="h-next">
            {seen === mine ? (
              <Button onClick={() => navigate("compare")}>트랙 비교하기</Button>
            ) : (
              <Button kind="primary" onClick={pick}>
                관심 분야로 고르기
              </Button>
            )}
            <span>
              {yearOf(state) > 1
                ? seen === mine
                  ? "지금 트랙과 다른 조합을 나란히 보여 드릴게요."
                  : "직무 준비에서 이 분야와 가까운 직무를 먼저 보여 드릴게요."
                : seen === "ai"
                  ? "홈과 트랙 비교에서 AI를 배우는 트랙을 보여 드릴게요."
                  : seen !== mine
                    ? "홈과 트랙 비교를 이 분야에 맞춰 드릴게요."
                    : hasTracks(seen)
                      ? "관심 분야에 맞는 트랙 조합을 보여 드릴게요."
                      : "관심 분야의 전공을 나란히 보여 드릴게요."}
            </span>
          </div>
          <p className="h-aside-small h-gap-md">
            신청할 수 있는 트랙은 소속과 선발 조건에 따라 다릅니다.
          </p>
        </div>
      </div>
    </>
  );
}
