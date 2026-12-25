import React, { useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "../components/Icon.jsx";
import JobField from "../components/JobField.jsx";
import { LeadSlot, TopSlot } from "../components/Layout.jsx";
import { Fold, useKeptOpen, usePart, useStuck } from "../components/parts.jsx";
import { Route, useKept } from "../state/useRoute.js";
import { Button, Confirm, Hero, Row, TrackLabel } from "../components/ui.jsx";
import {
  courseExperience,
  detailedRole,
  roleExperience,
  setConfirmedRole,
} from "../domain/analysis/experience.js";
import { chooseCareer } from "../domain/analysis/career-recommendations.js";
import { COURSES, JOBS } from "../domain/engine.js";
import {
  areaRows,
  areasReady,
  goalFor,
  hasAreas,
  learnedAreas,
  learnedRoles,
  ownRoles,
  roleFamilies,
  roleFields,
  strongAreas,
  strongRoles,
  taskText,
} from "../view/job-view.js";
import { activityRows } from "../view/records.js";
import { withRo, yearOf } from "../view/student-view.js";

const TABS = ["교과", "비교과", "교외"],
  STAGES = [
    ["이수 경험", "이수", "주로 다룬 과목을 들었습니다."],
    ["접함", "접함", "함께 다룬 과목을 들었습니다."],
    ["미확인", "미확인", "관련 수업 기록이 없습니다."],
    ["판단 보류", "판단 보류", "과목 분류를 검토하고 있습니다."],
  ],
  MARK = {
    이수: "done",
    접함: "touched",
    미확인: "none",
    "판단 보류": "held",
  },
  FIRST = 10;

function Stage({ stage }) {
  return (
    <span className={`h-stage h-stage-${MARK[stage]}`}>
      <i aria-hidden="true" />
      {STAGES.find(([, id]) => id === stage)[0]}
    </span>
  );
}
function Evidence({ label, icon, items }) {
  return (
    <div className="h-evidence">
      <p>{label}</p>
      {items.map((c) => (
        <div key={c.id}>
          <Icon name={icon} size={18} />
          <span>
            <b>{c.name}</b>
            {c.text}
          </span>
          {c.source && (
            <a
              className="h-text-link"
              href={c.source}
              target="_blank"
              rel="noreferrer"
              aria-label={`${c.name} 학교 자료`}
            >
              학교 자료
            </a>
          )}
        </div>
      ))}
    </div>
  );
}
function Areas({ rows, open, onToggle }) {
  return (
    <div className="h-lined">
      {rows.map((r) => (
        <Fold
          key={r.key}
          title={r.name}
          text={r.text}
          end={r.stage && <Stage stage={r.stage} />}
          open={open.includes(r.key)}
          onToggle={() => onToggle(r.key)}
        >
          {r.done.length + r.next.length > 0 && (
            <div className="h-inside">
              {r.done.length > 0 && (
                <Evidence label="들은 과목" icon="check" items={r.done} />
              )}
              {r.next.length > 0 && (
                <Evidence
                  label="앞으로 들을 과목"
                  icon="calendar"
                  items={r.next}
                />
              )}
            </div>
          )}
        </Fold>
      ))}
    </div>
  );
}

/* 교과 탭: 직무가 중요하게 보는 영역과 들은 과목을 맞대어 보여 준다. */
function Classes({ role, report, experience, state, open, onToggle, go }) {
  const learned = learnedAreas(experience, state),
    empty = !learned.length;
  if (role.id === "start")
    return (
      <>
        <h2 className="h-heading h-tight">창업트랙에서 준비할 수 있습니다.</h2>
        <p className="h-aside-small">
          비교할 직업 자료가 없어 영역 대신 관련 과목을 안내합니다. 창업트랙은
          제2트랙으로만 고를 수 있습니다.
        </p>
        <div className="h-lined h-under">
          {COURSES.filter(
            (c) => !c.legacy && c.units?.includes("entrepreneur"),
          ).map((c) => (
            <Row key={c.id} title={c.name} end={`${c.credits}학점`} />
          ))}
          <Row
            title="창업트랙 자세히 보기"
            text="배우는 과목과 졸업인증을 볼 때."
            onClick={() =>
              go("track", { track: "entrepreneur", back: "competency" })
            }
          />
        </div>
      </>
    );
  if (empty && !(report && experience.held.length))
    return (
      <>
        <h2 className="h-heading h-tight">비교할 과목이 아직 없습니다.</h2>
        <p className="h-aside-small">
          {state.records.length
            ? "들은 과목의 분류를 검토하고 있습니다."
            : report
              ? "들은 과목을 기록하면 아래 영역 중 무엇을 배웠는지 보여 드릴게요."
              : "들은 과목을 기록하면 어떤 영역을 배웠는지 보여 드릴게요."}
        </p>
        <Button
          kind="primary"
          className="h-gap-md"
          onClick={() => go("records")}
        >
          기록 추가하기
        </Button>
        {report && (
          <div className="h-lined h-gap-lg">
            {report.rows.map((r) => (
              <Row key={r.name} title={r.name} />
            ))}
          </div>
        )}
      </>
    );
  if (!report)
    return (
      <>
        <h2 className="h-heading h-tight">지금까지 배운 영역</h2>
        <p className="h-aside-small">
          이 직무의 중요도 자료가 없어 영역 비교를 보류했습니다.
          {experience.held.length > 0 &&
            ` 분류하지 않은 과목 ${experience.held.length}개는 빠져 있습니다.`}
        </p>
        <div className="h-under">
          <Areas rows={learned} open={open} onToggle={onToggle} />
        </div>
      </>
    );
  return (
    <>
      <h2 className="h-heading h-tight">
        {!report.total
          ? "들은 과목의 분류를 검토하고 있습니다."
          : report.covered
            ? `${report.total}개 영역 중 ${report.covered}개를 수업에서 경험했습니다.`
            : "수업에서 경험한 영역이 아직 없습니다."}
      </h2>
      <p className="h-aside-small">
        중요하게 보는 순서입니다.
        {report.held > 0 &&
          ` 판단 보류 ${report.held}개 영역은 세지 않았습니다.`}
      </p>
      <div className="h-under">
        <Areas rows={areaRows(report, state)} open={open} onToggle={onToggle} />
      </div>
    </>
  );
}
function Activities({ tab, rows, go }) {
  return (
    <>
      <h2 className="h-heading h-tight">
        {rows.length
          ? `${tab} 활동 ${rows.length}개를 기록했습니다.`
          : `${tab} 활동 기록이 아직 없습니다.`}
      </h2>
      <p className="h-aside-small">
        수업 경험과 더하지 않고 따로 보여 드립니다.
      </p>
      {rows.length > 0 && (
        <div className="h-lined h-under">
          {rows.map((r) => (
            <Row
              key={r.key}
              title={r.name}
              text={r.text}
              onClick={() =>
                go("activity", { activity: r.activity.id, back: "competency" })
              }
            />
          ))}
        </div>
      )}
      <Button
        className="h-gap-md"
        onClick={() =>
          go("activity", { draft: { type: tab }, back: "competency" })
        }
      >
        활동 추가하기
      </Button>
    </>
  );
}

/* 직무를 고르기 전, 또는 다른 직무를 찾을 때 보여 주는 목록. */
function Finder({
  way,
  own,
  state,
  experience,
  onWay,
  onPick,
  onName,
  confirmed,
}) {
  const [open, toggle] = useKeptOpen(`open-${way}`, () =>
      way === "field"
        ? roleFields(state)
            .filter((f) => f.chosen)
            .slice(0, 1)
            .map((f) => f.key)
        : [],
    ),
    [all, setAll] = useKept(`all-${way}`, false),
    slot = useContext(TopSlot),
    list = useRef(null),
    stuck = useStuck(() => list.current?.querySelector("h2")),
    part = usePart(list),
    ready = areasReady(),
    strong = way === "strong" ? strongAreas(state) : [],
    row = (role, text = taskText(role), count = null) => (
      <Row
        key={role.id}
        title={role.name}
        text={text}
        end={count === null ? null : <strong>영역 {count}개</strong>}
        onClick={() => onPick(role)}
      />
    ),
    Folds = (items) => (
      <div className="h-lined">
        {items.map((f) => (
          <Fold
            key={f.key}
            title={f.name}
            text={
              f.roles.length > 1
                ? `${f.roles[0].name} 외 ${f.roles.length - 1}개`
                : f.roles[0].name
            }
            open={open.includes(f.key)}
            onToggle={() => toggle(f.key)}
          >
            <div className="h-inside" data-part={f.name}>
              {f.roles.map((r) => row(r))}
            </div>
          </Fold>
        ))}
      </div>
    ),
    Ranked = (items) => (
      <>
        <div className="h-lined">
          {(all ? items : items.slice(0, FIRST)).map((x) =>
            row(x.role, x.text, x.count),
          )}
        </div>
        {!all && items.length > FIRST && (
          <button
            type="button"
            className="h-link h-fold"
            onClick={() => setAll(true)}
          >
            {items.length - FIRST}개 더 보기
            <Icon name="down" />
          </button>
        )}
      </>
    );
  let title, text, body;
  if (way === "all") {
    const families = roleFamilies();
    title = "전체 직무";
    text = `${families.length}개 분야의 직무 ${families.reduce((n, f) => n + f.roles.length, 0)}개입니다.`;
    body = Folds(families);
  } else if (way === "field") {
    const fields = roleFields(state),
      chosen = fields.find((f) => f.chosen);
    title = "관심 분야와 가까운 직무";
    text =
      own.reason ||
      (chosen
        ? `프로필에서 고른 ${chosen.name} 분야를 맨 위에 두었습니다.`
        : "분야를 누르면 가까운 직무를 볼 수 있습니다.");
    body = Folds(fields);
  } else if (way === "learned") {
    const found = learnedRoles(experience);
    title = "배운 것과 가까운 직무";
    text = found.length
      ? "수업에서 경험한 영역이 많은 순서입니다."
      : "들은 과목을 기록하면 배운 영역과 가까운 직무를 찾아 드릴게요.";
    body = found.length > 0 && Ranked(found);
  } else if (way === "strong") {
    title = "잘했던 영역과 이어지는 직무";
    text = strong.length
      ? `A0 이상을 받은 과목은 ${strong.join(", ")} 영역에 있습니다.`
      : "A0 이상을 받은 과목을 기록하면 이어지는 직무를 찾아 드릴게요.";
    body = strong.length > 0 && Ranked(strongRoles(strong));
  } else {
    title = `${own.home}에서 이어지는 직무`;
    text = ready ? "숫자는 수업에서 경험한 영역의 개수입니다." : "";
    body = (
      <div className="h-lined">
        {own.groups.map((g) => {
          const rows = g.roles.map((r) =>
            row(
              r,
              undefined,
              ready && hasAreas(r)
                ? roleExperience(experience, r).covered
                : null,
            ),
          );
          return g.label ? (
            <div className="h-group" key={g.key} data-part={g.label.text}>
              <TrackLabel tone={g.label.tone}>{g.label.text}</TrackLabel>
              {rows}
            </div>
          ) : (
            <React.Fragment key={g.key}>{rows}</React.Fragment>
          );
        })}
      </div>
    );
  }
  return (
    <section className="h-job-list" ref={list}>
      <header>
        <h2 className="h-heading">{title}</h2>
        {confirmed ? (
          <button
            type="button"
            className="h-text-link"
            onClick={() => onPick(confirmed)}
          >
            확정한 직무로 돌아가기
          </button>
        ) : (
          way !== "own" &&
          own.groups.length > 0 && (
            <button
              type="button"
              className="h-text-link"
              onClick={() => onWay("own")}
            >
              내 {own.home}으로 보기
            </button>
          )
        )}
      </header>
      {text && <p className="h-aside-small">{text}</p>}
      <div className="h-under">{body}</div>
      {stuck &&
        slot &&
        createPortal(
          <div className="h-stick-job">
            <b>{title}</b>
            {part && <span>{part}</span>}
            <button type="button" className="h-text-link" onClick={onName}>
              이름으로 찾기
            </button>
          </div>,
          slot,
        )}
    </section>
  );
}

export default function Competency({
  state,
  update,
  advice,
  navigate,
  notify,
}) {
  const { entry, route } = useContext(Route),
    slot = useContext(TopSlot),
    lead = useContext(LeadSlot),
    field = useRef(null),
    confirmed = detailedRole(state.roleId),
    own = ownRoles(state),
    first = own.groups.length ? "own" : "field",
    // 목록(way)과 직무(role)는 이 화면의 단계다. 뒤로 가면 보던 목록이 펼친 그대로 나온다.
    base = confirmed ? { role: confirmed.id } : { way: first },
    step = entry.step ?? base,
    list = entry.trail
      .filter((x) => x.page === entry.page && x.step?.way)
      .at(-1)?.step,
    role = detailedRole(step.role),
    way = !step.way || step.way === "own" ? first : step.way,
    [tab, setTab] = useKept("tab", "교과"),
    [open, toggle] = useKeptOpen("areas"),
    stuck = useStuck(() => role && field.current?.querySelector("input")),
    experience =
      advice.analysis.experience ?? courseExperience(advice.analysis.completed),
    report = roleExperience(experience, role, advice.roadmap?.terms),
    activities = activityRows(state).filter((r) => r.activity),
    rowsOf = (id) =>
      id === "교과"
        ? state.records
        : activities.filter((r) =>
            id === "비교과"
              ? r.activity.type === "비교과"
              : ["교외", "상담"].includes(r.activity.type),
          ),
    [asking, setAsking] = useState(null),
    empty = !state.records.length,
    ready = areasReady();
  // 확정한 직무가 나중에 바뀌어도 이 칸에서 보던 것은 그대로 둔다.
  useEffect(() => {
    if (!entry.step) route.step(base, { replace: true });
  }, [entry.id]);
  const pick = (next) => route.step({ role: next.id }),
    // 목록 안에서 찾는 방법만 바꾸는 것은 뒤로 갈 단계로 치지 않는다.
    find = (next) => route.step({ way: next }, { replace: !role }),
    // 직무는 목록의 안쪽 화면이다. 확정한 직무로 바로 들어와도 화살표는 목록으로 간다.
    toList = () => (list ? route.step(list) : find(first));
  // 확정한 직무와 가까운 로드맵 목표가 따로 있으면 함께 바꿀지 먼저 묻는다.
  function choose(next) {
    const goal = goalFor(next, state, advice.analysis);
    if (goal) setAsking({ role: next, goal });
    else confirm(next);
  }
  function confirm(next, goal) {
    const before = { roleId: state.roleId, job: state.job };
    setAsking(null);
    update((s) => {
      const changed = setConfirmedRole(s, next?.id);
      return goal ? chooseCareer(changed, goal) : changed;
    });
    notify({
      text: !next
        ? "직무 확정을 취소했어요."
        : goal
          ? "직무를 확정하고 로드맵 목표도 바꿨어요."
          : `${withRo(next.name)} 확정했어요.`,
      action: {
        label: "되돌리기",
        run: () =>
          update((s) => ({
            ...setConfirmedRole(s, before.roleId),
            ...(goal ? { job: before.job } : {}),
          })),
      },
    });
  }
  const Way = ({ id, title, text }) => (
    <Row
      title={title}
      text={text}
      chosen={way === id}
      onClick={() => find(id)}
    />
  );
  return (
    <Hero
      grey={!confirmed || empty}
      title="진로와 이어지는 배움"
      description={
        !role
          ? "궁금한 직무를 골라 배운 것과 비교해 볼까요?"
          : empty
            ? "기록을 옮기면 배운 영역을 비교해 드릴게요."
            : report
              ? "직무가 중요하게 보는 영역과 들은 과목을 비교해 드릴게요."
              : "직무를 살펴보며 지금까지 배운 것을 돌아볼까요?"
      }
      aside={
        <>
          <p className="h-aside-label">확정한 직무</p>
          <h2
            className={`h-aside-title ${confirmed ? "h-xl" : ""}`}
            data-flow-to=""
          >
            {confirmed ? confirmed.name : "아직 비어 있어요"}
          </h2>
          {confirmed && (
            <p className="h-aside-text h-between">
              {confirmed.family}
              <button
                type="button"
                className="h-text-link"
                onClick={() => confirm()}
              >
                확정 취소하기
              </button>
            </p>
          )}
          {!role && (
            <section className="h-section">
              <h2 className="h-heading">다르게 찾아보기</h2>
              <div className="h-lined h-closed h-ways">
                {ready && (
                  <Way
                    id="learned"
                    title="배운 것으로 찾기"
                    text="경험한 영역이 많은 직무부터 볼 때."
                  />
                )}
                <Way
                  id="field"
                  title="관심 분야로 찾기"
                  text="고른 분야와 가까운 직무를 볼 때."
                />
                {ready && (
                  <Way
                    id="strong"
                    title="잘했던 과목으로 찾기"
                    text="성적이 좋았던 영역과 이어지는 직무를 볼 때."
                  />
                )}
                <Way
                  id="all"
                  title="전체 직무 보기"
                  text="분야마다 어떤 직무가 있는지 볼 때."
                />
              </div>
            </section>
          )}
          {/* 1학년은 목표 직무 대신 트랙 조합을 고른다. */}
          {yearOf(state) > 1 && (
            <section className="h-section">
              <h2 className="h-heading">로드맵 목표</h2>
              <div className="h-lined h-closed">
                <Row
                  title={JOBS[state.job].name}
                  text="목표를 바꾸면 추천 과목도 바뀝니다."
                  onClick={() => navigate("goal", { back: "competency" })}
                />
              </div>
              <p className="h-aside-small h-gap-sm">
                로드맵 목표는 여러 직무를 넓게 묶은 이름입니다.
              </p>
            </section>
          )}
          {role && tab === "교과" && report && !empty && (
            <section className="h-section">
              <h2 className="h-heading">단계 읽기</h2>
              <dl className="h-stages">
                {STAGES.map(([label, id, text]) => (
                  <div key={id}>
                    <dt>
                      <Stage stage={id} />
                    </dt>
                    <dd>{text}</dd>
                  </div>
                ))}
              </dl>
              <p className="h-aside-small h-gap-sm">
                {role.work24Match === "similar"
                  ? "중요한 영역은 고용24의 비슷한 직업, 과목 분류는 HAR 기준입니다."
                  : "중요한 영역은 고용24, 과목 분류는 HAR 기준입니다."}
              </p>
            </section>
          )}
          {role && tab === "교과" && !report && role.inGap && !empty && (
            <p className="h-aside-small h-section">
              과목 분류는 HAR 기준입니다.
            </p>
          )}
        </>
      }
    >
      {role &&
        lead &&
        createPortal(
          <button
            type="button"
            className="h-back"
            aria-label="직무 목록으로 돌아가기"
            onClick={toList}
          >
            <Icon name="left" />
          </button>,
          lead,
        )}
      {asking && (
        <Confirm
          title="로드맵 목표도 바꿀까요?"
          text={`지금 목표는 ${JOBS[state.job].name}입니다.\n${withRo(JOBS[asking.goal].name)} 바꾸면 추천 과목도 달라집니다.`}
          action="목표도 바꾸기"
          other="직무만 확정하기"
          onOther={() => confirm(asking.role)}
          onConfirm={() => confirm(asking.role, asking.goal)}
          onClose={() => setAsking(null)}
        />
      )}
      <div className="h-form" ref={field}>
        <JobField
          key={role?.id ?? way}
          role={role}
          groups={own.groups}
          onPick={pick}
          onAll={() => find("all")}
        />
      </div>
      {role ? (
        <>
          <p className="h-under-field">{taskText(role)}</p>
          {role.id !== confirmed?.id && (
            <div className="h-job-actions">
              {confirmed && (
                <button
                  type="button"
                  className="h-text-link"
                  onClick={() => pick(confirmed)}
                >
                  확정한 직무로 돌아가기
                </button>
              )}
              <Button onClick={() => choose(role)}>이 직무로 확정하기</Button>
            </div>
          )}
          {stuck &&
            slot &&
            createPortal(
              <div className="h-stick-job">
                <b>{role.name}</b>
                {role.id === confirmed?.id ? (
                  <small>확정한 직무</small>
                ) : (
                  <Button
                    kind="primary"
                    className="h-btn-small"
                    onClick={() => choose(role)}
                  >
                    이 직무로 확정하기
                  </Button>
                )}
              </div>,
              slot,
            )}
          <div
            className="h-tabs h-job-tabs"
            role="tablist"
            aria-label="경험 종류"
            onKeyDown={(e) => {
              const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
              if (!move) return;
              const next =
                TABS[(TABS.indexOf(tab) + move + TABS.length) % TABS.length];
              setTab(next);
              document.getElementById(`h-job-${next}`)?.focus();
            }}
          >
            {TABS.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`h-job-${id}`}
                aria-selected={tab === id}
                aria-controls="h-job-panel"
                tabIndex={tab === id ? 0 : -1}
                onClick={() => setTab(id)}
              >
                {id}
                {rowsOf(id).length > 0 && ` ${rowsOf(id).length}`}
              </button>
            ))}
          </div>
          <div
            id="h-job-panel"
            role="tabpanel"
            aria-labelledby={`h-job-${tab}`}
          >
            {tab === "교과" ? (
              <Classes
                role={role}
                report={report}
                experience={experience}
                state={state}
                open={open}
                onToggle={toggle}
                go={navigate}
              />
            ) : (
              <Activities tab={tab} rows={rowsOf(tab)} go={navigate} />
            )}
          </div>
        </>
      ) : (
        <Finder
          key={way}
          way={way}
          own={own}
          state={state}
          experience={experience}
          confirmed={confirmed}
          onWay={find}
          onPick={pick}
          onName={() => {
            scrollTo(0, 0);
            field.current.querySelector("input").focus();
          }}
        />
      )}
    </Hero>
  );
}
