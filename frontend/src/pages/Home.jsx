import React from "react";
import Icon from "../components/Icon.jsx";
import {
  AsideLink,
  Button,
  Hero,
  Progress,
  Row,
  RowList,
  Steps,
  TrackLabel,
} from "../components/ui.jsx";
import { FIELDS, TRACKS } from "../domain/engine.js";
import { studentContext } from "../domain/student-context.js";
import {
  FIELD_TILES,
  chosenPair,
  creditsOf,
  currentSuggestions,
  fieldOf,
  isFirstHome,
  jobName,
  pairName,
  remainingRequirements,
  stepsFor,
  trackLine,
  trackPairs,
  withField,
  withRo,
  yearOf,
} from "../view/student-view.js";

const Two = ({ lines }) => (
  <>
    {lines[0]}
    <br />
    {lines[1]}
  </>
);
const HEADS = {
  2: {
    title: ["전공이 시작되는 학기,", "함께 준비해 볼까요?"],
    description: "지나온 학기를 바탕으로 이번 학기 과목을 추천해 드릴게요.",
    action: ["로드맵 보기", "roadmap"],
  },
  3: {
    title: ["목표로 이어지는 길을", "함께 채워 볼까요?"],
    description:
      "지나온 학기를 돌아보고 이번 학기에 필요한 과목을 알려 드릴게요.",
    action: ["로드맵 보기", "roadmap"],
  },
  4: {
    title: ["졸업까지 남은 길을", "함께 확인해 볼까요?"],
    description: "남은 졸업요건과 포트폴리오에 담을 내용을 알려 드릴게요.",
    action: ["졸업요건 보기", "graduation"],
  },
};
export function Credits({ value, target, flow }) {
  return (
    <>
      <p className="h-number" {...(flow ? { "data-flow-to": "" } : {})}>
        <b>{Math.max(0, target - value)}</b>학점 남음
        <span>
          {value}/{target}
        </span>
      </p>
      <Progress value={value} total={target} />
    </>
  );
}
/* 같은 트랙이 이어지면 이름과 막대를 하나로 묶는다. */
function Grouped({ rows }) {
  const groups = [];
  for (const row of rows) {
    const last = groups.at(-1);
    if (row.label && last?.label === row.label) last.rows.push(row);
    else groups.push({ label: row.label, tone: row.tone, rows: [row] });
  }
  return (
    <RowList>
      {groups.map((g, i) => (
        <div key={i} className="h-group">
          {g.label && <TrackLabel tone={g.tone}>{g.label}</TrackLabel>}
          {g.rows.map((row) => (
            <Row
              key={row.id}
              title={row.title}
              text={row.text}
              end={row.end}
              onClick={row.onClick}
            />
          ))}
        </div>
      ))}
    </RowList>
  );
}

function FirstYear({ state, update, navigate, notify }) {
  const field = fieldOf(state),
    pairs = trackPairs(field, state.homeUnit),
    pair = chosenPair(state);
  /* 조합을 고르면 로드맵이 그 조합으로 4년을 그린다. 되돌릴 수 있어서 묻지 않는다. */
  function choose(p) {
    if (!p.secondary) {
      navigate("compare");
      return;
    }
    const before = { track: state.track, secondaryTrack: state.secondaryTrack };
    update((s) => ({ ...s, track: p.primary, secondaryTrack: p.secondary }));
    navigate("roadmap");
    notify({
      text: "내 조합으로 골랐어요.",
      action: {
        label: "되돌리기",
        run: () => update((s) => ({ ...s, ...before })),
      },
    });
  }
  return (
    <>
      <Hero
        home
        title={<Two lines={["어떤 길이 맞을지", "함께 둘러볼까요?"]} />}
        description="관심 분야에 맞는 트랙 조합을 보여 드릴게요."
        watch={field}
        actions={
          <>
            <Button onClick={() => navigate("compare")}>트랙 비교하기</Button>
            <span className="h-interest">
              <span>관심 분야</span>
              <b>
                <button
                  type="button"
                  className="h-title-link"
                  aria-label={`관심 분야 ${FIELDS[field].name}, 바꾸러 가기`}
                  onClick={() => navigate("tracks")}
                >
                  {FIELDS[field].name}
                  <Icon name="right" />
                </button>
              </b>
              언제든 변경할 수 있습니다.
            </span>
          </>
        }
        aside={
          <div className="h-three">
            {[...new Set(pairs.flatMap((p) => [p.primary, p.secondary]))]
              .filter(Boolean)
              .slice(0, 3)
              .map((id) => (
                <h2 key={id} className="h-aside-title h-md" data-flow-to="">
                  {TRACKS[id].name}
                </h2>
              ))}
          </div>
        }
      />
      <div className="h-columns">
        <section>
          <h2 className="h-heading">둘러볼 트랙 조합</h2>
          <RowList>
            {pairs.map((p) => (
              <Row
                key={pairName(p)}
                title={pairName(p)}
                text={p.text}
                end={pair && pairName(pair) === pairName(p) ? "내 조합" : null}
                onClick={() => choose(p)}
              />
            ))}
          </RowList>
        </section>
        <section>
          <h2 className="h-heading">트랙 정하는 순서</h2>
          <Steps items={stepsFor(state, navigate)} />
        </section>
      </div>
    </>
  );
}
function FirstHomeFreshman({ update, navigate, notify, state }) {
  return (
    <>
      <Hero
        home
        grey
        title={<Two lines={["어떤 분야부터", "함께 둘러볼까요?"]} />}
        description="하나만 골라 주세요. 어울리는 트랙을 알려 드릴게요."
        actions={
          <Button kind="secondary" onClick={() => navigate("tracks")}>
            분야 먼저 둘러보기
          </Button>
        }
        aside={
          <>
            <p className="h-aside-label">관심 분야</p>
            <h2 className="h-aside-title h-xl" data-flow-to="">
              아직 비어 있어요
            </h2>
            <p className="h-aside-text">언제든 변경할 수 있습니다.</p>
          </>
        }
      />
      <section className="h-section">
        <h2 className="h-heading">관심 분야 고르기</h2>
        <div className="h-fields">
          {FIELD_TILES.map((f) => (
            <button
              type="button"
              key={f.id}
              onClick={() => {
                const before = state.interests;
                update((s) => withField(s, f.id));
                scrollTo(0, 0);
                notify({
                  text: `관심 분야를 ${withRo(f.name)} 골랐어요.`,
                  action: {
                    label: "되돌리기",
                    run: () => update((s) => ({ ...s, interests: before })),
                  },
                });
              }}
            >
              <b>{f.name}</b>
              <small>{f.example}</small>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
function FirstHome({ navigate, state }) {
  return (
    <>
      <Hero
        home
        grey
        title={<Two lines={["지나온 학기부터", "함께 돌아볼까요?"]} />}
        description="기록을 가져오면 남은 학점과 다음 과목을 알려 드릴게요."
        actions={
          <Button onClick={() => navigate("connect")}>
            학교 기록 가져오기
          </Button>
        }
        aside={
          <>
            <p className="h-aside-label">내 기록</p>
            <h2 className="h-aside-title h-xl" data-flow-to="">
              아직 비어 있어요
            </h2>
            <p className="h-aside-text">기록을 가져오면 길이 그려집니다.</p>
          </>
        }
      />
      <div className="h-columns">
        <section>
          <h2 className="h-heading">기록을 가져오는 방법</h2>
          <RowList>
            <Row
              title="학교 성적 표 붙여넣기"
              text="종합정보시스템에서 복사한 표가 있을 때. 학번과 비밀번호는 받지 않습니다."
              onClick={() => navigate("connect")}
            />
            <Row
              title="직접 입력하기"
              text="과목을 하나씩 골라 성적과 학기를 입력할 때."
              onClick={() => navigate("course")}
            />
            <Row
              title="저장한 파일 불러오기"
              text="전에 저장해 둔 HAR 파일을 가져올 때."
              onClick={() => navigate("profile")}
            />
          </RowList>
        </section>
        <section>
          <h2 className="h-heading">시작하는 순서</h2>
          <Steps
            items={[
              {
                title: "지난 학기 기록 가져오기",
                done: false,
                onClick: () => navigate("connect"),
              },
              {
                title: "재학 트랙 확인하기",
                done: studentContext(state).enrolled,
                onClick: () => navigate("profile"),
              },
              {
                title: "목표 직무 고르기",
                done: false,
                onClick: () => navigate("goal"),
              },
            ]}
          />
        </section>
      </div>
    </>
  );
}
/* 재학 트랙을 등록하기 전에는 로드맵을 그린 트랙을 '예상 트랙'으로 보여 준다. */
function Tracks({ state, plan }) {
  const c = studentContext(state),
    { primary, secondary } = c.enrolled ? c : plan;
  return (
    <>
      {!c.enrolled && <p className="h-aside-label">예상 트랙</p>}
      {[...new Set([primary, secondary])].map((id) => (
        <h2 key={id} className="h-aside-title h-md" data-flow-to="">
          {TRACKS[id].name}
        </h2>
      ))}
    </>
  );
}
function Main({ state, advice, navigate }) {
  const year = yearOf(state),
    head = HEADS[year],
    c = studentContext(state),
    credits = creditsOf(advice),
    names = trackLine(state, c.enrolled ? c : advice.roadmap),
    { courses, program } = currentSuggestions(state, advice);
  const rows =
    year === 4
      ? remainingRequirements(advice).map((r) => ({
          ...r,
          onClick: () => navigate(r.id === "points" ? "points" : "graduation"),
        }))
      : [
          // 같은 트랙끼리 모아 이름을 한 번만 적는다. 트랙 안의 순서는 추천 순서 그대로다.
          ...[
            ...courses.filter((x) => x.tone === "primary"),
            ...courses.filter((x) => x.tone !== "primary"),
          ].map((x) => ({
            id: x.id,
            label: x.track,
            tone: x.tone,
            title: x.name,
            text: x.reason,
            end: `${x.credits}학점`,
            onClick: () => navigate("roadmap", { course: x.id }),
          })),
          ...(year === 3 || program
            ? [
                {
                  id: "program",
                  label: "비교과",
                  tone: "program",
                  title: "비교과 활동 찾아보기",
                  text: "활동 기록과 비교과 포인트에 함께 반영됩니다.",
                  onClick: () => navigate("programs"),
                },
              ]
            : []),
        ];
  return (
    <>
      <Hero
        home
        title={<Two lines={head.title} />}
        description={head.description}
        actions={
          <Button onClick={() => navigate(head.action[1])}>
            {head.action[0]}
          </Button>
        }
        aside={
          year === 2 ? (
            <div className="h-two">
              <Tracks state={state} plan={advice.roadmap} />
              <Credits value={credits.earned} target={credits.target} />
              <p className="h-aside-text h-job">
                목표 직무{" "}
                <button
                  type="button"
                  className="h-title-link"
                  aria-label={`목표 직무 ${jobName(state)}, 바꾸러 가기`}
                  onClick={() => navigate("goal", { back: "home" })}
                >
                  <b>{jobName(state)}</b>
                  <Icon name="right" />
                </button>
              </p>
            </div>
          ) : year === 3 ? (
            <>
              <p className="h-aside-label">목표 직무</p>
              <AsideLink
                label={`목표 직무 ${jobName(state)}, 바꾸러 가기`}
                onClick={() => navigate("goal", { back: "home" })}
              >
                {jobName(state)}
              </AsideLink>
              <p className="h-aside-text">{names}</p>
              <div className="h-gap" />
              <Credits value={credits.earned} target={credits.target} />
            </>
          ) : (
            <>
              <p className="h-aside-label">졸업까지</p>
              <Credits value={credits.earned} target={credits.target} flow />
              <p className="h-aside-label h-gap-lg">목표 직무</p>
              <AsideLink
                size="h-md"
                flow={false}
                label={`목표 직무 ${jobName(state)}, 바꾸러 가기`}
                onClick={() => navigate("goal", { back: "home" })}
              >
                {jobName(state)}
              </AsideLink>
              <p className="h-aside-text">{names}</p>
            </>
          )
        }
      />
      <div className="h-columns">
        <section>
          <h2 className="h-heading">
            {year === 4
              ? "남은 졸업요건"
              : year === 3
                ? "이번 학기 추천"
                : "이번 학기 추천 과목"}
          </h2>
          <Grouped rows={rows} />
          {year !== 4 && !courses.length && (
            <p className="h-foot">이번 학기에 새로 추천할 과목이 없습니다.</p>
          )}
          {year !== 4 && (c.compare || !c.enrolled) && (
            <p className="h-foot">
              {c.compare
                ? "비교 중인 트랙 조합에 맞춘 추천입니다."
                : "재학 트랙을 등록하기 전이라 목표 직무에 맞춘 예상 트랙으로 추천합니다."}{" "}
              <button
                type="button"
                className="h-link"
                onClick={() => navigate(c.compare ? "goal" : "profile")}
              >
                {c.compare ? "트랙 변경하기" : "재학 트랙 등록하기"}
                <Icon name="right" />
              </button>
            </p>
          )}
        </section>
        <section>
          <h2 className="h-heading">
            {year === 4 ? "포트폴리오 준비" : "이번 학기에 할 일"}
          </h2>
          <Steps items={stepsFor(state, navigate)} />
        </section>
      </div>
    </>
  );
}
export default function Home(props) {
  const first = studentContext(props.state).firstYear;
  if (isFirstHome(props.state))
    return first ? <FirstHomeFreshman {...props} /> : <FirstHome {...props} />;
  return first ? <FirstYear {...props} /> : <Main {...props} />;
}
