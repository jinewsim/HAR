import React, { useEffect, useState } from "react";
import Icon from "../components/Icon.jsx";
import { useKept } from "../state/useRoute.js";
import { CourseState, Legend, Reveal } from "../components/parts.jsx";
import { Button, Hero, Progress, Row, useCount } from "../components/ui.jsx";
import { OFFICIAL } from "../data/official-data.js";
import {
  TRACKS,
  courseMap,
  passedGrade,
  semesterName,
} from "../domain/engine.js";
import { studentContext } from "../domain/student-context.js";
import {
  addCourse,
  openSemester,
  removeCourse,
} from "../view/added-courses.js";
import {
  certificateLink,
  certificateSteps,
  creditRows,
  graduationTracks,
} from "../view/graduation-view.js";
import { yearOf } from "../view/student-view.js";
import {
  bySeason,
  careersOf,
  conditionNote,
  courseStatus,
  firstCourse,
  learns,
  shortNames,
  trackCourses,
  yearSections,
} from "../view/track-guide.js";

/* 주소에는 트랙이 남지 않아서, 뒤로 돌아왔을 때 보던 트랙을 기억해 둔다. */
let last = null;

function Group({ id, g, act }) {
  const [open, setOpen] = useKept(`group-${id}`, false);
  return (
    <div className={`h-course-group ${g.required ? "" : "h-optional"}`}>
      <h3>{g.title}</h3>
      <ul>
        {g.shown.map((c) => (
          <li key={c.key}>
            <b>{c.name}</b>
            {act(c)}
            <small>{c.when}</small>
          </li>
        ))}
        {g.folded.length > 0 && (
          <li className="h-folded">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? `${g.folded.length}과목` : shortNames(g.folded)}
              <Icon name="down" />
            </button>
            <Reveal open={open}>
              {bySeason(g.folded).map(([season, list]) => (
                <p key={season}>
                  <b>{season}</b>
                  {list.map((c) => c.name).join(", ")}
                </p>
              ))}
            </Reveal>
          </li>
        )}
      </ul>
    </div>
  );
}
function Mine({ unit, rows, single, second }) {
  // 전공기초는 과목 하나로 끝나서, 남은 양이 보이는 전공필수와 전공선택만 더한다.
  const list = rows.filter(
      (r) => r.unit === unit && (single || r.category !== "전기"),
    ),
    sum = (key) => list.reduce((n, r) => n + r[key], 0),
    earned = sum("value"),
    shown = useCount(earned);
  return (
    <>
      <p className="h-aside-label">
        {single ? "전공" : second ? "제2트랙 전공" : "제1트랙 전공"}
      </p>
      <h2 className="h-number" data-flow-to="">
        <b>{shown}</b>학점 이수
        <span>
          {earned}/{sum("target")}
        </span>
      </h2>
      <Progress value={earned} planned={sum("planned")} total={sum("target")} />
      <Legend
        items={[
          ["done", `이수 ${earned}`],
          ["planned", `로드맵에 있음 ${sum("planned")}`],
          ["left", `더 필요 ${sum("left")}`],
        ]}
      />
      <p className="h-aside-text">
        {single
          ? "한 전공을 깊게 배울 때의 학점입니다."
          : "전공필수와 전공선택을 더한 학점입니다."}
      </p>
    </>
  );
}
function First({ unit, statusOf }) {
  const c = firstCourse(unit);
  if (!c)
    return (
      <>
        <p className="h-aside-label">먼저 들어 볼 과목</p>
        <h2 className="h-aside-title" data-flow-to="">
          자료가 없습니다
        </h2>
      </>
    );
  const done = statusOf(c) === "done";
  return (
    <>
      <p className="h-aside-label">
        {done ? "이미 이수한 과목" : "먼저 들어 볼 과목"}
      </p>
      <h2
        className={`h-aside-title ${c.name.length > 11 ? "" : "h-xl"}`}
        data-flow-to=""
      >
        {c.name}
      </h2>
      <p className="h-aside-text">
        {done
          ? "1학년 전공기초를 이수했습니다."
          : `${c.year}학년 전공기초, ${c.seasons.length > 1 ? "1학기와 2학기에 모두" : `${c.seasons[0]}학기에`} 열립니다.`}
      </p>
    </>
  );
}
function Other({ count }) {
  const shown = useCount(count);
  return (
    <>
      <p className="h-aside-label">이미 이수한 과목</p>
      <h2 className="h-number h-number-fit" data-flow-to="">
        <b>{shown}</b>과목
      </h2>
      <p className="h-aside-text">
        트랙을 바꿀 때 인정되는지는 학부에 확인해 주세요.
      </p>
    </>
  );
}
export default function TrackDetail({
  state,
  update,
  advice,
  navigate,
  notify,
  intent,
}) {
  const c = studentContext(state),
    plan = advice.roadmap,
    mine = c.firstYear ? [] : graduationTracks(state, plan),
    unit = TRACKS[intent?.track] ? intent.track : last || mine[0],
    missing = !unit;
  useEffect(() => {
    if (missing) navigate("tracks", null, { replace: true });
    else last = unit;
  }, [unit]);
  if (missing) return null;
  const own = mine.includes(unit),
    single = mine.length === 1,
    all = trackCourses(unit),
    statusOf = courseStatus(state, c.firstYear ? null : plan),
    year = yearOf(state),
    careers = careersOf(unit),
    steps = certificateSteps([unit], state, own ? plan : null),
    taken = state.records.filter(
      (r) =>
        passedGrade(r.grade) && courseMap.get(r.course)?.units?.includes(unit),
    ).length;
  function add(course, semester) {
    update((s) => addCourse(s, course.id, unit, semester));
    notify({
      text: `${semesterName(semester)} 로드맵에 넣었어요.`,
      action: {
        label: "되돌리기",
        run: () => update((s) => removeCourse(s, course.id)),
      },
    });
  }
  const act = (course) => {
    if (course.status || !own)
      return (
        <CourseState
          status={c.firstYear && course.status !== "done" ? "" : course.status}
        />
      );
    const semester = openSemester(
      courseMap.get(course.id),
      unit,
      plan.terms,
      state.creditLimit,
    );
    return semester ? (
      <button
        type="button"
        className="h-link"
        aria-label={`${course.name} 로드맵에 넣기`}
        onClick={() => add(course, semester)}
      >
        로드맵에 넣기
      </button>
    ) : null;
  };
  const jobs = careers.length > 0 && (
      <section className="h-section" key="jobs">
        <h2 className="h-heading">이어지는 진로</h2>
        <div className="h-lined">
          {careers.map((j) => (
            <Row
              key={j.id}
              title={j.name}
              text={j.text}
              onClick={
                c.firstYear
                  ? undefined
                  : () => navigate("competency", { back: "track" })
              }
            />
          ))}
        </div>
        <p className="h-aside-small h-gap-sm">
          HAR이 고른 예시이며, 다른 진로도 있습니다.
        </p>
      </section>
    ),
    certificate = (
      <section className="h-section" key="certificate">
        <h2 className="h-heading">
          졸업인증
          {steps.length > 0 && <small>대부분 4학년에 준비합니다.</small>}
        </h2>
        <div className="h-lined">
          {steps.map((s) => (
            <Row key={s.key} title={s.title} text={s.text} />
          ))}
          {own ? (
            <Row
              title="졸업요건 보기"
              text={
                single
                  ? "남은 조건을 함께 확인할 때."
                  : "두 트랙의 조건을 함께 확인할 때."
              }
              onClick={() => navigate("graduation", { back: "track" })}
            />
          ) : steps.length ? (
            <Row
              title="학교 졸업요건 보기"
              text="공식 기준을 직접 확인할 때."
              href={certificateLink(unit)}
            />
          ) : (
            <Row
              title="학교 안내 보기"
              text="별도 이수 기준이 있는지 확인할 때."
              href={
                OFFICIAL.units[unit]?.sources?.graduation?.[0]?.url ||
                OFFICIAL.units[unit]?.sources?.intro?.[0]?.url ||
                OFFICIAL.meta.rules.graduation
              }
            />
          )}
        </div>
      </section>
    );
  return (
    <Hero
      watch={unit}
      title={TRACKS[unit].name}
      description={
        own
          ? "지나온 과목과 앞으로 들을 과목을 나눠 보여 드릴게요."
          : `${learns(unit)}${TRACKS[unit].secondOnly ? " 제2트랙으로만 고를 수 있습니다." : ""}`
      }
      aside={
        <>
          {own ? (
            <Mine
              unit={unit}
              rows={creditRows(state, advice)}
              single={single}
              second={mine[1] === unit}
            />
          ) : c.firstYear ? (
            <First unit={unit} statusOf={statusOf} />
          ) : (
            <Other count={taken} />
          )}
          {own ? [certificate, jobs] : [jobs, certificate]}
        </>
      }
    >
      <section className="h-section">
        <h2 className="h-heading">
          배우는 과목<small>{all.length}개</small>
        </h2>
        <div className="h-curriculum">
          {yearSections(unit, statusOf).map(({ year: y, groups }) => (
            <div className="h-year" key={y}>
              <p className={y === year ? "h-now" : ""}>
                {y}학년
                {y === year && <small>지금</small>}
              </p>
              <div>
                {groups.length ? (
                  groups.map((g) => (
                    <Group
                      key={g.title}
                      id={`${y}-${g.title}`}
                      g={g}
                      act={act}
                    />
                  ))
                ) : (
                  <p className="h-no-course">
                    학교 자료에 나온 과목이 없습니다.
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
        {!own && (
          <div className="h-next">
            <Button
              onClick={() =>
                navigate("compare", {
                  track: unit,
                  ...(c.firstYear ? {} : { back: "track" }),
                })
              }
            >
              {c.firstYear ? "이 트랙으로 비교하기" : "지금 트랙과 비교하기"}
            </Button>
            <span>
              {!c.firstYear
                ? "로드맵이 어떻게 달라지는지 보여 드릴게요."
                : TRACKS[unit].secondOnly
                  ? "제2트랙 자리에 놓고 나란히 보여 드릴게요."
                  : "다른 트랙과 짝지어 나란히 보여 드릴게요."}
            </span>
          </div>
        )}
        <p className={`h-aside-small ${own ? "h-gap-sm" : "h-gap-md"}`}>
          {own
            ? "기록으로 계산한 현황이며 학교의 졸업 판정은 아닙니다."
            : conditionNote(unit)}
        </p>
      </section>
    </Hero>
  );
}
