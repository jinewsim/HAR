import React, { useEffect, useMemo, useRef, useState } from "react";
import Icon from "../components/Icon.jsx";
import PlanWindow from "../components/PlanWindow.jsx";
import RoadmapPlan from "../components/RoadmapPlan.jsx";
import Select from "../components/Select.jsx";
import TaskDialog from "../components/TaskDialog.jsx";
import { BigField } from "../components/Form.jsx";
import {
  AsideLink,
  Button,
  Hero,
  Progress,
  useCount,
} from "../components/ui.jsx";
import { FIELDS, TRACKS, semesterName } from "../domain/engine.js";
import { categoryIn } from "../view/records.js";
import { planning } from "../domain/academic/academic-plan.js";
import { studentContext } from "../domain/student-context.js";
import {
  chosenPair,
  courseOf,
  creditsOf,
  fieldOf,
  jobName,
  roadmapTable,
  trackLine,
  trackPairs,
} from "../view/student-view.js";
import { isAdded, removeCourse } from "../view/added-courses.js";
import { generalLeft } from "../view/graduation-view.js";
import { savePlan } from "../view/saved-plans.js";

const GRADES = ["A+", "A", "B+", "B", "C+", "C", "D+", "D", "F", "P", "NP"];
const failing = (grade) => grade === "F" || grade === "NP";
const dayText = (d) => {
  const [y, m, day] = d.split("-").map(Number);
  return `${y}년 ${m}월 ${day}일까지`;
};
/* 칸을 눌렀을 때 창에 담을 내용. HAR이 아는 것만 적고 성적은 미리 고르지 않는다. */
function RecordForm({ item, onRecord }) {
  const [grade, setGrade] = useState("");
  return (
    <>
      <div className="h-field">
        <span>성적</span>
        <Select
          label="성적"
          placeholder="성적 선택"
          value={grade}
          onChange={setGrade}
          options={GRADES.map((g) => ({ value: g, label: g }))}
        />
      </div>
      <Button
        kind="primary"
        className="h-wide"
        disabled={!grade}
        onClick={() => onRecord(item, grade)}
      >
        {failing(grade) ? "미이수로 기록하기" : "이수로 기록하기"}
      </Button>
    </>
  );
}
function GoalForm({ column, before, onSave, onCancel }) {
  const [text, setText] = useState(column.goal);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave(column.semester, text.trim());
      }}
    >
      {before && <p>지난 학기 목표는 ‘{before}’입니다.</p>}
      <BigField
        data-first=""
        label={
          column.when === "now"
            ? "이번 학기에 이루고 싶은 것"
            : "이 학기에 이루고 싶은 것"
        }
        hint="한 줄로 짧게 적으면 로드맵에서 모두 보입니다."
        maxLength={1000}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="rd-actions">
        <Button kind="primary" type="submit">
          저장하기
        </Button>
        <button type="button" className="h-plain" onClick={onCancel}>
          취소
        </button>
      </div>
    </form>
  );
}

function FirstYearAside({ field, pair, onField }) {
  if (pair)
    return (
      <>
        <p className="h-aside-label">내 조합</p>
        {[pair.primary, pair.secondary].map((id) => (
          <h2 key={id} className="h-aside-title h-pair" data-flow-to="">
            {TRACKS[id].name}
          </h2>
        ))}
        <p className="h-aside-text">
          언제든 변경할 수 있고, 실제 신청은 학교에서 합니다.
        </p>
      </>
    );
  return (
    <>
      <p className="h-aside-label">관심 분야</p>
      {field ? (
        <AsideLink
          label={`관심 분야 ${FIELDS[field].name}, 바꾸러 가기`}
          onClick={onField}
        >
          {FIELDS[field].name}
        </AsideLink>
      ) : (
        <h2 className="h-aside-title h-xl" data-flow-to="">
          아직 비어 있어요
        </h2>
      )}
      <p className="h-aside-text">
        {field
          ? "조합을 고르면 4년의 계획으로 그려 드릴게요."
          : "언제든 변경할 수 있습니다."}
      </p>
    </>
  );
}
function GoalAside({ state, plan, credits, onGoal }) {
  /* 이수로 기록하면 흐름의 물결이 닿은 뒤에 학점이 오른다. */
  const seen = useRef({ value: credits.earned, delay: 0 });
  if (seen.current.value !== credits.earned)
    seen.current = {
      value: credits.earned,
      delay: credits.earned > seen.current.value ? 1250 : 0,
    };
  const earned = useCount(credits.earned, seen.current.delay);
  return (
    <>
      <p className="h-aside-label">목표 직무</p>
      <AsideLink
        size=""
        label={`목표 직무 ${jobName(state)}, 바꾸러 가기`}
        onClick={onGoal}
      >
        {jobName(state)}
      </AsideLink>
      <p className="h-aside-text">{trackLine(state, plan)}</p>
      <p className="h-meta">
        <span>졸업까지 {Math.max(0, credits.target - earned)}학점</span>
        <span>
          {earned}/{credits.target}
        </span>
      </p>
      <Progress value={earned} total={credits.target} />
    </>
  );
}

export default function Roadmap({
  state,
  update,
  advice,
  navigate,
  notify,
  news,
}) {
  const table = useMemo(() => roadmapTable(state, advice), [state, advice]),
    { plan, pair, first } = table,
    c = studentContext(state),
    field = fieldOf(state),
    branches = first && !pair ? trackPairs(field, state.homeUnit) : null,
    credits = creditsOf(advice),
    [open, setOpen] = useState(null),
    [task, setTask] = useState(null),
    [pulse, setPulse] = useState(0),
    page = useRef(null),
    latest = useRef(state);
  latest.current = state;

  function close(back) {
    setOpen((x) => {
      if (back && x?.target.isConnected)
        x.target.focus({ preventScroll: true });
      return null;
    });
  }
  function record(item, grade) {
    const before = state.records,
      again = before.some((r) => r.course === item.course),
      passed = !failing(grade);
    update((s) => ({
      ...s,
      demo: false,
      records: [
        ...s.records.filter((r) => r.course !== item.course),
        {
          id: crypto.randomUUID(),
          course: item.course,
          grade,
          semester: s.semester,
          hours: 0,
          ...(TRACKS[item.unit]
            ? {
                unit: item.unit,
                category:
                  categoryIn(courseOf(item.course), item.unit) || "전선",
              }
            : {}),
        },
      ],
    }));
    close(true);
    if (passed) setTimeout(() => setPulse((n) => n + 1), 200);
    notify({
      text: `${item.name}, ${passed ? "이수로" : "미이수로"} 기록했어요.`,
      action: {
        label: "되돌리기",
        run: () => {
          const demo = state.demo;
          update((s) => ({ ...s, demo, records: before }));
          if (passed) setPulse((n) => n - 1);
        },
      },
    });
    return again;
  }
  function unrecord(item) {
    const before = state.records;
    update((s) => ({
      ...s,
      records: s.records.filter((r) => r.id !== item.record.id),
    }));
    close(true);
    if (item.state === "passed") setPulse((n) => n - 1);
    notify({
      text: `${item.name}, 기록을 되돌렸어요.`,
      action: {
        label: "다시 기록",
        run: () => {
          update((s) => ({ ...s, records: before }));
          if (item.state === "passed") setPulse((n) => n + 1);
        },
      },
    });
  }
  const setPlanning = (change) =>
    update((s) => ({
      ...s,
      planning: { ...planning(s), ...change(planning(s)) },
    }));
  function removeTask(target) {
    const before = planning(state).tasks;
    setPlanning((p) => ({ tasks: p.tasks.filter((t) => t.id !== target.id) }));
    close(false);
    notify({
      text: `${target.name}, 계획에서 뺐어요.`,
      action: {
        label: "되돌리기",
        run: () => setPlanning(() => ({ tasks: before })),
      },
    });
  }
  /* 직접 넣은 과목만 뺄 수 있다. 추천 과목은 목표와 트랙을 바꾸면 다시 짜인다. */
  function takeOut(item) {
    const before = state.planning;
    update((s) => removeCourse(s, item.course));
    close(false);
    notify({
      text: `${item.name}, 로드맵에서 뺐어요.`,
      action: {
        label: "되돌리기",
        run: () => update((s) => ({ ...s, planning: before })),
      },
    });
  }
  function saveTask(next) {
    const isNew = !planning(state).tasks.some((t) => t.id === next.id);
    setPlanning((p) => ({
      tasks: isNew
        ? [...p.tasks, next]
        : p.tasks.map((t) => (t.id === next.id ? next : t)),
    }));
    setTask(null);
    notify(
      isNew
        ? {
            text: `${semesterName(next.semester)} 계획에 추가했어요.`,
            action: {
              label: "되돌리기",
              run: () =>
                setPlanning((p) => ({
                  tasks: p.tasks.filter((t) => t.id !== next.id),
                })),
            },
          }
        : { text: "활동 계획을 수정했어요." },
    );
  }

  function content(item) {
    const when = item.semester ? semesterName(item.semester) : "",
      now = item.semester === state.semester,
      later = item.semester > state.semester;
    if (item.kind === "course")
      return (
        <>
          <p>
            {when} · {item.credits}학점
            <br />
            {item.why}
            {later && (
              <>
                <br />
                해당 학기가 되면 이수로 기록할 수 있습니다.
              </>
            )}
          </p>
          {now && <RecordForm item={item} onRecord={record} />}
          {isAdded(state, item.course) && (
            <div className="rd-pair">
              <button
                type="button"
                className="h-plain"
                onClick={() => takeOut(item)}
              >
                로드맵에서 빼기
              </button>
            </div>
          )}
        </>
      );
    if (item.kind === "required")
      return (
        <p>
          {item.detail} · {item.credits}학점
          <br />
          {item.why}
        </p>
      );
    if (item.kind === "record") {
      const again = advice.roadmap.terms.find((t) =>
        t.courses.includes(item.course),
      );
      return (
        <>
          <p>
            {when} · {item.record.grade} · {item.credits}학점
            {item.state === "failed" && (
              <>
                <br />
                {again
                  ? `${semesterName(again.semester)}에 다시 들을 계획입니다.`
                  : "이수하지 못한 과목입니다."}
              </>
            )}
          </p>
          {now ? (
            <Button
              kind="secondary"
              className="h-wide"
              onClick={() => unrecord(item)}
            >
              기록 되돌리기
            </Button>
          ) : (
            <Button
              kind="secondary"
              className="h-wide"
              onClick={() => navigate("course", { record: item.record.id })}
            >
              기록에서 보기
            </Button>
          )}
        </>
      );
    }
    if (item.kind === "task")
      return (
        <>
          <p>
            {item.task.type}
            {item.task.dueDate
              ? ` · ${dayText(item.task.dueDate)}`
              : ` · ${when}`}
            {item.task.note && (
              <>
                <br />
                {item.task.note}
              </>
            )}
          </p>
          {!later && item.state !== "passed" && (
            <Button
              kind="primary"
              className="h-wide"
              onClick={() =>
                navigate("activity", { task: item.task.id, back: "roadmap" })
              }
            >
              활동 기록하기
            </Button>
          )}
          <div className="rd-pair">
            <button
              type="button"
              className="h-plain"
              onClick={() => {
                close(false);
                setTask(item.task);
              }}
            >
              계획 수정
            </button>
            <button
              type="button"
              className="h-plain"
              onClick={() => removeTask(item.task)}
            >
              계획에서 빼기
            </button>
          </div>
        </>
      );
    if (item.kind === "activity")
      return (
        <>
          <p>
            {[item.activity.type || "기타", item.activity.date]
              .filter(Boolean)
              .join(" · ")}
            {item.why && (
              <>
                <br />
                {item.why}
              </>
            )}
          </p>
          <Button
            kind="secondary"
            className="h-wide"
            onClick={() => navigate("activity", { activity: item.activity.id })}
          >
            기록에서 보기
          </Button>
        </>
      );
    return (
      <>
        <p>
          {when} · {item.detail}
          <br />
          {item.why}
        </p>
        <Button
          kind="primary"
          className="h-wide"
          onClick={() => {
            close(false);
            saveTask({
              id: crypto.randomUUID(),
              name: item.program.name,
              type: "비교과",
              semester: item.semester,
              dueDate: "",
              note: "",
            });
          }}
        >
          계획에 추가하기
        </Button>
        <div className="rd-pair">
          <a
            className="h-plain"
            href={item.program.source || "https://hsportal.hansung.ac.kr/"}
            target="_blank"
            rel="noreferrer"
          >
            공고 보기
          </a>
        </div>
      </>
    );
  }
  const openItem = (item, target) =>
    setOpen((x) =>
      x?.key === item.key ? null : { key: item.key, item, target },
    );
  const openGoal = (column, target) =>
    setOpen({ key: `goal-${column.id}`, column, target, below: true });
  /* 활동을 기록하고 돌아오면 물결이 한 번 지나간다. */
  useEffect(() => {
    if (!news?.saved) return;
    const timer = setTimeout(() => setPulse(1), 500);
    return () => clearTimeout(timer);
  }, []);
  /* 다른 화면에서 과목이나 활동 계획을 누르고 왔으면 그 창을 연다. */
  useEffect(() => {
    if (!news?.course && !news?.task) return;
    const timer = setTimeout(() => {
      const item = table.columns
          .flatMap((x) => [...x.courses, ...x.activities])
          .find((x) =>
            news.task
              ? x.task?.id === news.task
              : x.course === news.course && x.semester === state.semester,
          ),
        target =
          item &&
          page.current?.querySelector(`[data-key="${CSS.escape(item.key)}"]`);
      if (!target) return;
      if (news.task) target.scrollIntoView({ block: "center" });
      setTimeout(() => openItem(item, target), news.task ? 80 : 0);
    }, 420);
    return () => clearTimeout(timer);
  }, []);
  const shown = open && {
    ...open,
    title: open.item ? open.item.name : `${open.column.title} 목표`,
    content: open.item ? (
      <React.Fragment key={open.key}>{content(open.item)}</React.Fragment>
    ) : (
      <GoalForm
        key={open.key}
        column={open.column}
        before={planning(state).semesterGoals[open.column.semester - 1]}
        onCancel={() => close(true)}
        onSave={(semester, text) => {
          setPlanning((p) => ({
            semesterGoals: { ...p.semesterGoals, [semester]: text },
          }));
          close(true);
          notify("학기 목표를 저장했어요.");
        }}
      />
    ),
  };
  function save() {
    const saved = savePlan(state, advice);
    if (!saved) {
      notify({
        text: "10개까지 저장할 수 있습니다. 쓰지 않는 로드맵을 지워 주세요.",
        bad: true,
        action: { label: "저장한 로드맵", run: () => navigate("saved") },
      });
      return;
    }
    update(saved);
    notify("대표 로드맵으로 저장했어요.");
  }
  function pickPair(p) {
    if (!p.secondary) {
      navigate("compare");
      return;
    }
    const before = { track: state.track, secondaryTrack: state.secondaryTrack };
    update((s) => ({ ...s, track: p.primary, secondaryTrack: p.secondary }));
    notify({
      text: "내 조합으로 골랐어요.",
      action: {
        label: "되돌리기",
        run: () => update((s) => ({ ...s, ...before })),
      },
    });
  }
  const short = !first && advice.roadmap.shortfalls.length > 0;
  return (
    <div ref={page}>
      <Hero
        title="나의 4년 로드맵"
        description={
          !first
            ? "지나온 학기를 바탕으로 다음 길을 그려 드릴게요."
            : pair
              ? "내 조합으로 4년의 길을 미리 그려 드릴게요."
              : field
                ? "조합마다 이어지는 길을 미리 보여 드릴게요."
                : "관심 분야를 고르면 이어지는 길을 보여 드릴게요."
        }
        grey={first && !field && !pair}
        pulse={pulse}
        watch={`${field}-${pair ? pair.secondary : ""}`}
        actions={
          first ? (
            field || pair ? (
              <Button onClick={() => navigate("compare")}>트랙 비교하기</Button>
            ) : (
              <Button kind="primary" onClick={() => navigate("home")}>
                관심 분야 고르기
              </Button>
            )
          ) : (
            <>
              <Button kind="secondary" onClick={() => navigate("goal")}>
                목표·트랙 변경
              </Button>
              <Button kind="primary" onClick={save}>
                대표 로드맵 저장
              </Button>
              <button
                type="button"
                className="h-link"
                onClick={() => navigate("saved")}
              >
                저장한 로드맵
                <Icon name="right" />
              </button>
            </>
          )
        }
        aside={
          first ? (
            <FirstYearAside
              field={field}
              pair={pair}
              onField={() => navigate("tracks")}
            />
          ) : (
            <GoalAside
              state={state}
              plan={plan}
              credits={credits}
              onGoal={() => navigate("goal")}
            />
          )
        }
      />
      <RoadmapPlan
        key={first ? (pair ? "pair" : "branches") : "plan"}
        table={table}
        branches={branches}
        general={generalLeft(state, advice)}
        onItem={openItem}
        onGeneral={() => navigate("graduation")}
        onGoal={openGoal}
        onAdd={setTask}
        onPair={pickPair}
        showActivities={!!news?.task}
        onMove={() => setOpen((x) => (x ? null : x))}
      />
      {first && (pair || branches.length > 0) && (
        <p className="h-foot">
          {pair
            ? "2학년부터는 꼭 듣는 전공필수만 담았습니다. 골라 듣는 전공선택은 트랙을 신청한 뒤에 추천해 드릴게요."
            : new Set(branches.map((p) => p.primary)).size === 1
              ? `두 번째 트랙에서 꼭 듣는 과목을 하나씩 담았습니다. ${TRACKS[branches[0].primary].name}의 과목은 ${branches.length === 3 ? "세" : "모든"} 조합이 모두 같습니다.`
              : "두 번째 트랙에서 꼭 듣는 과목을 하나씩 담았습니다."}
        </p>
      )}
      {c.compare && (
        <p className="h-foot">
          비교하려고 바꾼 트랙입니다. 학교의 재학 트랙은 그대로입니다.{" "}
          <button
            type="button"
            className="h-link"
            onClick={() => {
              update((s) => ({ ...s, trackScenario: "enrolled" }));
              notify("재학 트랙으로 돌아왔어요.");
            }}
          >
            재학 트랙으로 돌아가기
          </button>
        </p>
      )}
      {!first && !c.enrolled && (
        <p className="h-foot">
          재학 트랙을 등록하기 전이라 목표 직무에 맞춘 예상 트랙으로 그렸습니다.{" "}
          <button
            type="button"
            className="h-link"
            onClick={() => navigate("profile")}
          >
            재학 트랙 등록하기
            <Icon name="right" />
          </button>
        </p>
      )}
      {short && (
        <p className="h-foot">
          {advice.roadmap.shortfalls
            .map((x) => `${TRACKS[x.unit].name} ${x.credits}학점`)
            .join(", ")}
          은 아직 계획에 담지 못했습니다. 학기 최대 학점을 늘리면 더 담을 수
          있습니다.{" "}
          <button
            type="button"
            className="h-link"
            onClick={() => navigate("goal")}
          >
            학기 최대 학점 바꾸기
            <Icon name="right" />
          </button>
        </p>
      )}
      {!first && (
        <p className="h-foot h-foot-small">
          학교 교과 자료로 그린 참고용 계획입니다. 앞으로 열리는 과목과 먼저
          들어야 하는 과목은 학부에 확인해 주세요.
        </p>
      )}
      <PlanWindow open={shown} onClose={close} />
      {task && (
        <TaskDialog
          task={task}
          state={state}
          onSave={saveTask}
          onClose={() => setTask(null)}
          onFind={() => navigate("programs")}
        />
      )}
    </div>
  );
}
