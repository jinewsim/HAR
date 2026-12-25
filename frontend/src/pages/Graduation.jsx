import React, { useEffect, useState } from "react";
import Icon from "../components/Icon.jsx";
import { Fold, Legend, useKeptOpen } from "../components/parts.jsx";
import { useKept } from "../state/useRoute.js";
import {
  Button,
  Hero,
  Progress,
  Row,
  TrackLabel,
  useCount,
} from "../components/ui.jsx";
import { OFFICIAL } from "../data/official-data.js";
import { TRACKS, semesterName } from "../domain/engine.js";
import { studentContext } from "../domain/student-context.js";
import { addCourse, isAdded, removeCourse } from "../view/added-courses.js";
import {
  certificateLink,
  certificateSteps,
  creditRows,
  departmentOf,
  doneRows,
  firstYearRows,
  firstYearText,
  graduationTracks,
  openCourses,
  plannedCourses,
  pointRow,
  summary,
  takenCourses,
} from "../view/graduation-view.js";
import { yearOf } from "../view/student-view.js";

const FIRST = 3,
  MORE = 10;

function Courses({ label, items, children }) {
  return (
    <div className="h-evidence h-courses">
      <p>{label}</p>
      {items.map((c) => (
        <div key={c.id}>
          <span>
            <b>{c.name}</b>
            {c.text}
          </span>
          <small>{c.credits}학점</small>
          {children && <span className="h-course-act">{children(c)}</span>}
        </div>
      ))}
    </div>
  );
}
function Condition({ r, open, onToggle, children }) {
  return (
    <Fold
      title={r.title}
      count={r.count}
      text={r.text}
      open={open}
      onToggle={onToggle}
      end={
        <>
          <span className="h-gauge">
            <Progress value={r.value} planned={r.planned} total={r.target} />
          </span>
          <span className={`h-need ${r.quiet ? "h-quiet" : ""}`}>{r.end}</span>
        </>
      }
    >
      {children}
    </Fold>
  );
}
function PointLinks({ go }) {
  return (
    <div className="h-inside">
      <Row
        title="비교과 포인트 보기"
        text="학기마다 모은 포인트를 확인할 때."
        onClick={() => go("points", { back: "graduation" })}
      />
      <Row
        title="비교과 프로그램 찾기"
        text="지금 신청할 수 있는 프로그램을 볼 때."
        onClick={() => go("programs", { back: "graduation" })}
      />
    </div>
  );
}
function Basis({ state, go, units = [] }) {
  const own = units.length === 1 ? certificateLink(units[0]) : null;
  return (
    <section className="h-section">
      <h2 className="h-heading">계산 기준</h2>
      <div className="h-lined h-closed">
        <Row
          title={`${state.entryYear || 2025}학번 ${state.entryType === "transfer" ? "편입학" : "신입학"}`}
          text="입학연도나 유형이 다르다면 바꿔 주세요."
          onClick={() => go("profile", { back: "graduation" })}
        />
        <Row
          title="학교 졸업요건 보기"
          text="공식 기준을 직접 확인할 때."
          href={own || OFFICIAL.meta.rules.overall}
        />
      </div>
    </section>
  );
}

/* 이웃한 같은 이름의 조건은 이름과 막대를 하나로 묶는다. */
function groups(rows) {
  const out = [];
  for (const r of rows)
    if (out.at(-1)?.text === r.group.text) out.at(-1).rows.push(r);
    else out.push({ ...r.group, rows: [r] });
  return out;
}
/* 넣을 수 있는 과목이 많으면 세 개만 먼저 보여 준다. */
function Detail({ r, state, plan, onAdd, onRemove }) {
  const [shown, setShown] = useKept(`more-${r.key}`, FIRST),
    open = openCourses(r, state, plan),
    planned = plannedCourses(r, state),
    taken = r.general ? takenCourses([r.general], state) : [],
    rest = open.length - shown;
  return (
    <div className="h-inside">
      {open.length > 0 && (
        <Courses label="넣을 수 있는 과목" items={open.slice(0, shown)}>
          {(c) => (
            <button
              type="button"
              className="h-link"
              aria-label={`${c.name} 로드맵에 넣기`}
              onClick={() => onAdd(c)}
            >
              로드맵에 넣기
            </button>
          )}
        </Courses>
      )}
      {rest > 0 && (
        <button
          type="button"
          className="h-link h-more"
          onClick={() => setShown(shown + MORE)}
        >
          {Math.min(rest, MORE)}과목 더 보기
          <Icon name="down" />
        </button>
      )}
      {planned.length > 0 && (
        <Courses label="로드맵에 있는 과목" items={planned}>
          {(c) =>
            isAdded(state, c.id) && (
              <button
                type="button"
                className="h-link"
                aria-label={`${c.name} 로드맵에서 빼기`}
                onClick={() => onRemove(c)}
              >
                로드맵에서 빼기
              </button>
            )
          }
        </Courses>
      )}
      {taken.length > 0 && <Courses label="들은 과목" items={taken} />}
      {!open.length && r.left > 0 && !r.general && (
        <p className="h-aside-small">
          지금 최대 학점으로는 더 넣을 수 있는 과목이 없습니다.
        </p>
      )}
    </div>
  );
}

function Remaining({ rows, points, state, plan, open, toggle, ...act }) {
  const list = [
    ...rows
      .filter((r) => !r.done)
      .map((r) => ({
        ...r,
        count: `${r.value}/${r.target}학점`,
        end: r.left ? `${r.left}학점 더 필요` : "로드맵에 있음",
        quiet: !r.left,
      })),
    ...(points && !points.done
      ? [
          {
            ...points,
            count: `${points.total}/${points.target}pt`,
            end: `${points.left}pt 더 필요`,
          },
        ]
      : []),
  ];
  if (!list.length)
    return (
      <section className="h-section">
        <h2 className="h-heading h-tight">학점과 포인트를 모두 채웠습니다.</h2>
        <p className="h-aside-small">
          졸업인증은 학교 안내와 함께 확인해 주세요.
        </p>
      </section>
    );
  return (
    <section className="h-section">
      <h2 className="h-heading">남은 조건</h2>
      <div className="h-lined h-conditions">
        {groups(list).map((g) => (
          <div className="h-group" key={g.text}>
            <TrackLabel tone={g.tone}>{g.text}</TrackLabel>
            {g.rows.map((r) => (
              <Condition
                key={r.key}
                r={r}
                open={open.includes(r.key)}
                onToggle={() => toggle(r.key)}
              >
                {r.key === "points" ? (
                  <PointLinks go={act.go} />
                ) : r.general &&
                  !takenCourses([r.general], state).length ? null : (
                  <Detail
                    r={r}
                    state={state}
                    plan={plan}
                    onAdd={act.onAdd}
                    onRemove={act.onRemove}
                  />
                )}
              </Condition>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
/* HAR이 판단할 수 없는 조건. 4학년은 기한이 있어서 맨 위에 둔다. */
function SelfCheck({
  state,
  plan,
  units,
  detailed,
  locked,
  open,
  toggle,
  onCheck,
}) {
  const steps = certificateSteps(units, state, plan),
    checked = units.every((u) => (state.graduationChecks || []).includes(u)),
    links = units.filter(
      (u, i) =>
        units.findIndex((x) => certificateLink(x) === certificateLink(u)) === i,
    );
  return (
    <section className="h-section">
      <h2 className="h-heading">직접 확인할 조건</h2>
      <div className="h-lined">
        <Fold
          title="졸업인증"
          text={
            steps.some((s) => s.key === "capstone")
              ? "캡스톤디자인을 듣고 증빙을 내면 됩니다."
              : "트랙마다 다른 기준을 확인해 주세요."
          }
          end={
            <span className={`h-need ${checked ? "h-quiet" : ""}`}>
              {checked ? "마쳤습니다" : "확인 필요"}
            </span>
          }
          open={open.includes("certificate")}
          onToggle={() => toggle("certificate")}
        >
          <div className="h-inside">
            {steps
              .filter((s) => s.key !== "submit")
              .map((s) => (
                <Row key={s.key} title={s.title} text={s.text} />
              ))}
            {links.map((unit) => (
              <Row
                key={unit}
                title={
                  links.length > 1
                    ? `${TRACKS[unit].name} 증빙 제출`
                    : "증빙 제출"
                }
                text="기한은 학부 공지에서 확인해 주세요."
                href={certificateLink(unit)}
              />
            ))}
            {locked ? (
              <p className="h-aside-small h-gap-sm">
                예시 학생의 졸업인증 기록은 바꿀 수 없습니다.
              </p>
            ) : (
              <label className="h-check h-check-near">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => onCheck(e.target.checked)}
                />
                <i aria-hidden="true">
                  <Icon name="check" size={16} />
                </i>
                졸업인증 제출을 마쳤습니다.
              </label>
            )}
          </div>
        </Fold>
        {!detailed && (
          <Fold
            title="교양 이수체계"
            text={`${state.entryYear}학번 기준은 학교 안내에서 확인해 주세요.`}
            end={<span className="h-need">확인 필요</span>}
            open={open.includes("general")}
            onToggle={() => toggle("general")}
          >
            <div className="h-inside">
              <Row
                title="교양 이수체계 보기"
                text="입학연도에 맞는 기준을 확인할 때."
                href={OFFICIAL.meta.rules.general}
              />
            </div>
          </Fold>
        )}
      </div>
    </section>
  );
}

function FirstYear({ state, advice, go }) {
  const [open, toggle] = useKeptOpen("open"),
    rows = firstYearRows(state, advice),
    total = advice.graduation.requirements.find((r) => r.id === "total").value,
    department = departmentOf(state),
    later = [
      [
        "2학년",
        department ? "이수 방법 고르기" : "두 트랙의 전공 시작하기",
        department
          ? "소속 학과의 전공에 무엇을 더할지 정합니다."
          : "트랙을 고르면 들을 전공을 알려 드릴게요.",
      ],
      [
        "3학년",
        "전공필수 채우기",
        "과목마다 열리는 학기를 미리 알려 드릴게요.",
      ],
      ["4학년", "졸업인증 준비하기", "트랙마다 다른 기준을 정리해 드릴게요."],
    ];
  return (
    <Hero
      title="졸업까지의 길"
      description="학년마다 챙길 것을 나눠 보여 드릴게요."
      grey={!total}
      aside={
        <>
          <p className="h-aside-label">이수한 학점</p>
          {total ? (
            <>
              <h2 className="h-number h-number-fit" data-flow-to="">
                <b>{total}</b>학점
              </h2>
              <p className="h-aside-text">{firstYearText(state, advice)}</p>
            </>
          ) : (
            <>
              <h2 className="h-aside-title" data-flow-to="">
                아직 비어 있어요
              </h2>
              <p className="h-aside-text">
                첫 학기가 끝나면 성적을 기록해 주세요.
              </p>
            </>
          )}
          <section className="h-section">
            <h2 className="h-heading">미리 둘러보기</h2>
            <div className="h-lined h-closed">
              {department ? (
                <Row
                  title="분야 탐색하기"
                  text="다른 분야에서 배우는 것을 볼 때."
                  onClick={() => go("tracks")}
                />
              ) : (
                <Row
                  title="트랙 비교하기"
                  text="2학년에 배울 전공을 미리 볼 때."
                  onClick={() => go("compare")}
                />
              )}
            </div>
          </section>
          <Basis state={state} go={go} />
          <Note />
        </>
      }
    >
      <section className="h-section">
        <h2 className="h-heading">학년마다 챙길 것</h2>
        <div className="h-lined h-years">
          <div className="h-year">
            <p>
              <b>1학년</b>
              <small>지금</small>
            </p>
            <div>
              {rows.map((r) => (
                <Condition
                  key={r.key}
                  r={r}
                  open={open.includes(r.key)}
                  onToggle={() => toggle(r.key)}
                >
                  {r.points ? (
                    <PointLinks go={go} />
                  ) : r.courses.length ? (
                    <div className="h-inside">
                      <Courses label="들은 과목" items={r.courses} />
                    </div>
                  ) : null}
                </Condition>
              ))}
            </div>
          </div>
          {later.map(([year, title, text]) => (
            <div className="h-year h-year-later" key={year}>
              <p>{year}</p>
              <div>
                <Row title={title} text={text} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </Hero>
  );
}
const Note = ({ empty }) => (
  <p className="h-aside-small h-gap-sm">
    {empty
      ? "학교의 졸업 판정은 아닙니다."
      : "기록으로 계산한 현황이며 학교의 졸업 판정은 아닙니다."}
  </p>
);
function Empty({ state, advice, go }) {
  const g = advice.graduation,
    units = graduationTracks(state, advice.roadmap),
    single = units.length === 1,
    total = g.requirements.find((r) => r.id === "total").target;
  return (
    <Hero
      grey
      title="졸업까지 남은 길"
      description="기록을 옮기면 더 필요한 학점을 알려 드릴게요."
      actions={
        <Button
          kind="primary"
          onClick={() => go("connect", { back: "graduation" })}
        >
          학교 기록 가져오기
        </Button>
      }
      aside={
        <>
          <p className="h-aside-label">졸업까지</p>
          <h2 className="h-aside-title" data-flow-to="">
            아직 비어 있어요
          </h2>
          <div className="h-aside-late">
            <Basis state={state} go={go} />
            <Note empty />
          </div>
        </>
      }
    >
      <section className="h-section">
        <h2 className="h-heading">졸업에 필요한 조건</h2>
        <div className="h-lined h-closed h-plain-rows">
          <Row
            title="총 학점"
            text="전공과 교양, 자유 학점을 모두 더한 학점입니다."
            end={<strong>{total}학점</strong>}
          />
          <Row
            title={single ? "전공" : "두 트랙의 전공"}
            text={
              single
                ? "한 전공을 깊게 배울 때의 학점입니다."
                : "트랙마다 전공기초, 전공필수, 전공선택으로 채웁니다."
            }
            end={<strong>{single ? "78학점" : "각 39학점"}</strong>}
          />
          <Row
            title="교양"
            text={
              g.hasDetailedGeneral
                ? "교양필수, 선택필수교양, 자율선택으로 채웁니다."
                : `${state.entryYear}학번 기준은 학교 안내에서 확인해 주세요.`
            }
            end={
              <strong>{g.hasDetailedGeneral ? "31학점" : "확인 필요"}</strong>
            }
          />
          {g.point.required > 0 && (
            <Row
              title="비교과 포인트"
              text="한 학기에 200pt까지 인정됩니다."
              end={<strong>{g.point.required}pt</strong>}
            />
          )}
          <Row
            title="졸업인증"
            text="트랙마다 기준이 다릅니다."
            end={<strong>확인 필요</strong>}
          />
        </div>
      </section>
    </Hero>
  );
}

export default function Graduation({
  state,
  update,
  advice,
  navigate,
  notify,
  session,
}) {
  const c = studentContext(state),
    [open, toggle] = useKeptOpen(
      "open",
      yearOf(state) === 4 ? ["certificate"] : [],
    ),
    plan = advice.roadmap,
    rows = creditRows(state, advice),
    sum = summary(rows, state),
    left = useCount(sum.rest);
  if (c.firstYear)
    return <FirstYear state={state} advice={advice} go={navigate} />;
  if (!advice.graduation.requirements.find((r) => r.id === "total").value)
    return <Empty state={state} advice={advice} go={navigate} />;
  const units = graduationTracks(state, plan),
    points = pointRow(state, advice),
    done = doneRows(rows, points, advice),
    senior = yearOf(state) === 4;
  function add(course) {
    update((s) => addCourse(s, course.id, course.unit, course.semester));
    notify({
      text: `${semesterName(course.semester)} 로드맵에 넣었어요.`,
      action: {
        label: "되돌리기",
        run: () => update((s) => removeCourse(s, course.id)),
      },
    });
  }
  function remove(course) {
    const before = state.planning;
    update((s) => removeCourse(s, course.id));
    notify({
      text: `${course.name}, 로드맵에서 뺐어요.`,
      action: {
        label: "되돌리기",
        run: () => update((s) => ({ ...s, planning: before })),
      },
    });
  }
  const check = (
      <SelfCheck
        state={state}
        plan={plan}
        units={units}
        detailed={advice.graduation.hasDetailedGeneral}
        locked={session.kind === "student"}
        open={open}
        toggle={toggle}
        onCheck={(on) =>
          update((s) => ({
            ...s,
            graduationChecks: [
              ...(s.graduationChecks || []).filter((u) => !units.includes(u)),
              ...(on ? units : []),
            ],
          }))
        }
      />
    ),
    remaining = (
      <Remaining
        rows={rows}
        points={points}
        state={state}
        plan={plan}
        open={open}
        toggle={toggle}
        go={navigate}
        onAdd={add}
        onRemove={remove}
      />
    );
  return (
    <Hero
      title="졸업까지 남은 길"
      description={
        senior
          ? "졸업 전에 직접 확인할 것부터 알려 드릴게요."
          : "들은 과목과 로드맵을 살펴 더 필요한 학점을 알려 드릴게요."
      }
      aside={
        <>
          <p className="h-aside-label">졸업까지</p>
          <h2 className="h-number" data-flow-to="">
            <b>{left}</b>학점 남음
            <span>
              {sum.earned}/{sum.target}
            </span>
          </h2>
          <Progress
            value={sum.earned}
            planned={sum.planned}
            total={sum.target}
          />
          <Legend
            items={[
              ["done", `이수 ${sum.earned}`],
              ["planned", `로드맵에 있음 ${sum.planned}`],
              ["left", `더 필요 ${sum.left}`],
            ]}
          />
          <p className="h-aside-text">{sum.text}</p>
          {done.length > 0 && (
            <section className="h-section">
              <h2 className="h-heading">채운 조건</h2>
              <ul className="h-done-list">
                {done.map(([title, value]) => (
                  <li key={title}>
                    <Icon name="check" size={16} />
                    <b>{title}</b>
                    <span>{value}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Basis state={state} go={navigate} units={units} />
          <Note />
        </>
      }
    >
      {!c.enrolled && (
        <p className="h-aside-small h-gap-md">
          재학 트랙을 등록하기 전이라 로드맵의 트랙으로 계산했습니다.{" "}
          <button
            type="button"
            className="h-text-link"
            onClick={() => navigate("profile", { back: "graduation" })}
          >
            재학 트랙 등록하기
          </button>
        </p>
      )}
      {senior ? (
        <>
          {check}
          {remaining}
        </>
      ) : (
        <>
          {remaining}
          {check}
        </>
      )}
    </Hero>
  );
}
