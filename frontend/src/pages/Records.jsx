import React, { useEffect, useState } from "react";
import { useKept } from "../state/useRoute.js";
import Icon from "../components/Icon.jsx";
import Select from "../components/Select.jsx";
import { Group, RecordRow, SearchField, Term } from "../components/Terms.jsx";
import { Button, Hero, Row, useCount } from "../components/ui.jsx";
import { semesterName } from "../domain/engine.js";
import { studentContext } from "../domain/student-context.js";
import {
  activityRows,
  activityTerms,
  courseTerms,
  gradeText,
} from "../view/records.js";
import { creditsOf } from "../view/student-view.js";

/* 오래된 학기는 접어 둔다. 두 과목 이하면 접어도 줄어들지 않는다. */
const OPEN_TERMS = 3,
  FOLD_FROM = 3;
/* 안쪽 화면에 다녀와도 보던 탭과 펼친 학기가 그대로다. */
let last = { tab: "courses", open: [] };

function Empty({ navigate }) {
  return (
    <Hero
      grey
      title="지나온 학기의 기록"
      description="들은 과목부터 옮기면 앞으로 갈 길을 알려 드릴게요."
      aside={
        <>
          <p className="h-aside-label">이수한 학점</p>
          <h2 className="h-aside-title" data-flow-to="">
            아직 비어 있어요
          </h2>
        </>
      }
    >
      <section className="h-section">
        <h2 className="h-heading">기록을 시작하는 방법</h2>
        <div className="h-lined">
          <Row
            title="학교 기록 가져오기"
            text="지난 학기 성적을 한 번에 옮길 때."
            onClick={() => navigate("connect")}
          />
          <Row
            title="교과 추가하기"
            text="과목을 하나씩 적을 때."
            onClick={() => navigate("course")}
          />
          <Row
            title="활동 추가하기"
            text="공모전이나 상담을 남길 때."
            onClick={() => navigate("activity")}
          />
        </div>
      </section>
    </Hero>
  );
}
function Courses({ terms, all, open, onOpen, navigate }) {
  return terms.map((t, i) => {
    const foldable = !all && i >= OPEN_TERMS && t.rows.length >= FOLD_FROM,
      folded = foldable && !open.includes(t.semester);
    return (
      <Term
        key={t.semester}
        title={t.title}
        text={[
          t.now && "이번 학기",
          t.rows.length > 0 && `${t.credits}학점 이수`,
        ]
          .filter(Boolean)
          .join(" · ")}
      >
        {!t.rows.length ? (
          <p className="h-term-empty">
            {t.now
              ? "아직 기록이 없습니다. 학기가 끝나면 성적을 추가해 주세요."
              : "기록이 없습니다."}
          </p>
        ) : folded ? (
          <button
            type="button"
            className="h-link h-fold"
            aria-expanded="false"
            onClick={() => onOpen([...open, t.semester])}
          >
            {t.rows.length}과목 펼치기
            <Icon name="down" />
          </button>
        ) : (
          <>
            {t.groups.map((g) => (
              <Group key={g.label.text} label={g.label}>
                {g.rows.map((r) => (
                  <RecordRow
                    key={r.key}
                    title={r.name}
                    text={r.text}
                    middle={`${r.credits}학점`}
                    end={gradeText(r.record.grade)}
                    onClick={() => navigate("course", { record: r.record.id })}
                  />
                ))}
              </Group>
            ))}
            {foldable && (
              <button
                type="button"
                className="h-link h-fold"
                aria-expanded="true"
                onClick={() => onOpen(open.filter((s) => s !== t.semester))}
              >
                접기
                <Icon name="up" />
              </button>
            )}
          </>
        )}
      </Term>
    );
  });
}
function Activities({ terms, navigate }) {
  return terms.map((t) => (
    <Term key={t.semester} title={t.title} text={`활동 ${t.rows.length}개`}>
      {t.groups.map((g) => (
        <Group key={g.label.text} label={g.label}>
          {g.rows.map((r) => (
            <RecordRow
              key={r.key}
              title={r.name}
              text={r.text}
              end={r.entry ? `${r.entry.points}pt` : ""}
              quiet={r.entry && !r.entry.approved}
              // 포인트만 있는 활동은 이름을 채운 채 활동 추가를 연다. 저장하면 한 줄로 이어진다.
              onClick={() =>
                navigate(
                  "activity",
                  r.activity
                    ? { activity: r.activity.id }
                    : { draft: { name: r.name, type: "비교과" } },
                )
              }
            />
          ))}
        </Group>
      ))}
    </Term>
  ));
}
export default function Records({ state, advice, navigate, intent, news }) {
  const [tab, setTab] = useKept("tab", intent?.tab || last.tab),
    [open, setOpen] = useKept("open", last.open),
    [query, setQuery] = useKept("query", ""),
    [semester, setSemester] = useKept("semester", 0),
    [pulse, setPulse] = useState(0),
    earned = useCount(creditsOf(advice).earned),
    activities = activityRows(state).length,
    courses = state.records.length,
    first = studentContext(state).firstYear,
    points = advice.points,
    onCourses = tab === "courses",
    filter = { query, semester },
    terms = onCourses
      ? courseTerms(state, advice.roadmap, filter)
      : activityTerms(state, filter);
  last = { tab, open };
  /* 저장하고 돌아오면 물결이 한 번 지나간다. */
  useEffect(() => {
    if (!news?.saved) return;
    const timer = setTimeout(() => setPulse(1), 500);
    return () => clearTimeout(timer);
  }, []);
  if (!courses && !activities) return <Empty navigate={navigate} />;
  function pick(next) {
    setTab(next);
    setQuery("");
    setSemester(0);
  }
  const Tab = ({ id, label, count }) => (
    <button
      type="button"
      role="tab"
      id={`h-tab-${id}`}
      aria-selected={tab === id}
      aria-controls="h-records"
      tabIndex={tab === id ? 0 : -1}
      onClick={() => pick(id)}
    >
      {label} {count}
    </button>
  );
  return (
    <>
      <Hero
        title={first ? "첫 학기의 기록" : "지나온 학기의 기록"}
        description={
          first
            ? "들은 과목을 돌아보며 어떤 분야가 맞을지 알려 드릴게요."
            : "들은 과목과 활동을 모아 앞으로 갈 길을 알려 드릴게요."
        }
        pulse={pulse}
        actions={
          <>
            <Button onClick={() => navigate("connect")}>
              학교 기록 가져오기
            </Button>
            <Button
              kind="secondary"
              onClick={() => navigate(onCourses ? "course" : "activity")}
            >
              {onCourses ? "교과 추가하기" : "활동 추가하기"}
            </Button>
          </>
        }
        aside={
          <>
            <p className="h-aside-label">이수한 학점</p>
            <p className="h-number h-number-fit" data-flow-to="">
              <b>{earned}</b>학점
            </p>
            <p className="h-aside-small">
              교과 {courses}개, 활동 {activities}개를 기록했습니다.
              {state.generalCredits > 0 && (
                <>
                  <br />
                  학업 프로필에 따로 적은 {state.generalCredits}학점을
                  더했습니다.
                </>
              )}
            </p>
            <button
              type="button"
              className="h-total"
              onClick={() => navigate("points")}
            >
              <b>비교과 포인트</b>
              <b>
                {points.total}
                {!first && points.required > 0 && `/${points.required}`}pt
              </b>
              <Icon name="right" />
            </button>
          </>
        }
      />
      <div className="h-tools">
        <div
          className="h-tabs"
          role="tablist"
          aria-label="기록 종류"
          onKeyDown={(e) => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            const next = onCourses ? "activities" : "courses";
            pick(next);
            document.getElementById(`h-tab-${next}`)?.focus();
          }}
        >
          {Tab({ id: "courses", label: "교과", count: courses })}
          {Tab({ id: "activities", label: "활동", count: activities })}
        </div>
        <SearchField
          label={onCourses ? "과목 이름으로 찾기" : "활동 이름으로 찾기"}
          value={query}
          onChange={setQuery}
        />
        <Select
          label="학기"
          value={semester}
          onChange={setSemester}
          options={[
            { value: 0, label: "모든 학기" },
            ...Array.from({ length: state.semester }, (_, i) => ({
              value: state.semester - i,
              label: semesterName(state.semester - i),
            })),
          ]}
        />
      </div>
      <div id="h-records" role="tabpanel" aria-labelledby={`h-tab-${tab}`}>
        {onCourses ? (
          <Courses
            terms={terms}
            all={!!query || !!semester}
            open={open}
            onOpen={setOpen}
            navigate={navigate}
          />
        ) : (
          <Activities terms={terms} navigate={navigate} />
        )}
        {!terms.length && (
          <p className="h-nothing">
            {query
              ? `‘${query}’에 맞는 ${onCourses ? "과목" : "활동"}을 찾지 못했습니다.`
              : !semester
                ? "아직 활동 기록이 없습니다. 공모전이나 상담을 마치면 남겨 주세요."
                : "이 학기에는 활동 기록이 없습니다."}
          </p>
        )}
      </div>
    </>
  );
}
