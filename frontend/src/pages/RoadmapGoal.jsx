import React, { useEffect, useState } from "react";
import { useKept } from "../state/useRoute.js";
import Select from "../components/Select.jsx";
import { Choice, FormRow } from "../components/Form.jsx";
import { Button, Hero, Row } from "../components/ui.jsx";
import { JOBS, TRACKS } from "../domain/engine.js";
import {
  careerRecommendations,
  chooseCareer,
} from "../domain/analysis/career-recommendations.js";
import { planning } from "../domain/academic/academic-plan.js";
import { studentContext } from "../domain/student-context.js";
import { withRo } from "../view/student-view.js";
import { trackGroups } from "../view/track-options.js";

const LIMITS = [6, 9, 12, 15, 18];
const LEVELS = {
  direct: "내 트랙에서 이어지는 직무",
  faculty: "같은 학부에서 이어지는 직무",
  field: "비슷한 분야의 직무",
};
export default function RoadmapGoal({
  state,
  update,
  advice,
  navigate,
  leave,
  returnTo,
  notify,
  session,
  intent,
}) {
  const c = studentContext(state),
    { primary, secondary } = advice.roadmap,
    now = {
      job: state.job,
      primary,
      secondary,
      limit: state.creditLimit,
      goal: planning(state).goal,
    },
    // 트랙 비교에서 들어오면 비교하던 조합을 미리 골라 둔다. 저장하기 전까지 로드맵은 그대로다.
    [form, setForm] = useKept("form", {
      ...now,
      ...(TRACKS[intent?.primary] && TRACKS[intent.secondary]
        ? { primary: intent.primary, secondary: intent.secondary }
        : {}),
    }),
    set = (key) => (value) => setForm((f) => ({ ...f, [key]: value })),
    jobs = careerRecommendations(state, advice.analysis),
    chosen = jobs.find((j) => j.id === form.job),
    fixed = session.kind === "student",
    tracks = (second) =>
      trackGroups({
        second,
        other: second ? form.primary : form.secondary,
        current: second ? form.secondary : form.primary,
        homeUnit: state.homeUnit,
        records: state.records,
        legacy: false,
      });
  /* 1학년은 직무 대신 트랙 조합을 비교한다. */
  useEffect(() => {
    if (c.firstYear) navigate("compare", null, { replace: true });
  }, []);
  if (c.firstYear) return null;

  const changed = [
    form.job !== now.job && [
      `${JOBS[now.job].name}에서 ${withRo(JOBS[form.job].name)}`,
      "직무에 맞춰 추천하는 과목이 달라집니다.",
    ],
    form.primary !== now.primary && [
      `${TRACKS[now.primary].name}에서 ${withRo(TRACKS[form.primary].name)}`,
      "꼭 듣는 과목과 남은 학점이 달라집니다.",
    ],
    form.secondary !== now.secondary && [
      `${TRACKS[now.secondary].name}에서 ${withRo(TRACKS[form.secondary].name)}`,
      "꼭 듣는 과목과 남은 학점이 달라집니다.",
    ],
    form.limit !== now.limit && [
      `학기마다 ${now.limit}학점에서 ${form.limit}학점으로`,
      "학기마다 듣는 과목 수가 달라집니다.",
    ],
    form.goal.trim() !== now.goal.trim() && [
      "진로 목표",
      "포트폴리오의 첫머리에 담깁니다.",
    ],
  ].filter(Boolean);
  function save(e) {
    e.preventDefault();
    const before = state;
    update((s) => {
      const next = {
        ...s,
        creditLimit: form.limit,
        planning: { ...planning(s), goal: form.goal.trim() },
      };
      if (form.primary !== now.primary || form.secondary !== now.secondary) {
        const mine =
          c.enrolled &&
          form.primary === c.primary &&
          form.secondary === c.secondary;
        next.trackScenario = c.enrolled && !mine ? "compare" : "enrolled";
        next.track = form.primary;
        next.secondaryTrack = form.secondary;
      }
      return form.job === s.job ? next : chooseCareer(next, form.job);
    });
    returnTo("roadmap");
    notify({
      text: "로드맵을 다시 그렸어요.",
      action: {
        label: "되돌리기",
        run: () =>
          update((s) => ({
            ...s,
            job: before.job,
            track: before.track,
            secondaryTrack: before.secondaryTrack,
            trackScenario: before.trackScenario,
            creditLimit: before.creditLimit,
            planning: { ...planning(s), goal: now.goal },
          })),
      },
    });
  }
  return (
    <Hero
      title="목표·트랙 변경하기"
      description="바꾼 목표에 맞춰 남은 학기를 다시 그려 드릴게요."
      aside={
        <>
          <h2 className="h-heading h-target" data-flow-to="">
            {changed.length ? "바뀌는 항목" : "바꾸면 달라지는 것"}
          </h2>
          <div className="h-lined">
            {changed.length ? (
              changed.map(([title, text]) => (
                <Row key={title} title={title} text={text} />
              ))
            ) : (
              <>
                <Row title="목표 직무" text="직무에 맞춘 추천 과목" />
                <Row title="트랙" text="꼭 듣는 과목과 남은 학점" />
                {!fixed && (
                  <Row title="학기 최대 학점" text="학기마다 듣는 과목 수" />
                )}
              </>
            )}
          </div>
          <section className="h-section">
            <h2 className="h-heading">정하기 어렵다면</h2>
            <div className="h-lined">
              <Row
                title="직무 알아보기"
                text="직무마다 무엇을 배우는지 볼 때."
                onClick={() => navigate("competency")}
              />
              <Row
                title="내 트랙 살펴보기"
                text="트랙마다 남은 과목을 볼 때."
                onClick={() =>
                  navigate("track", { track: primary, back: "goal" })
                }
              />
              <Row
                title="트랙 비교하기"
                text="지나온 과목이 어디까지 이어지는지 볼 때."
                onClick={() => navigate("compare", { back: "goal" })}
              />
            </div>
          </section>
        </>
      }
    >
      <form className="h-form" onSubmit={save}>
        <div className="h-big">
          <span>목표 직무</span>
          <Select
            kind="row"
            label="목표 직무"
            value={form.job}
            onChange={set("job")}
            disabled={!jobs.length}
            groups={
              jobs.length
                ? Object.entries(LEVELS)
                    .map(([level, label]) => ({
                      label,
                      options: jobs
                        .filter((j) => j.level === level)
                        .map((j) => ({ value: j.id, label: j.name })),
                    }))
                    .filter((g) => g.options.length)
                : [
                    {
                      options: [
                        { value: form.job, label: JOBS[form.job].name },
                      ],
                    },
                  ]
            }
          />
          <small>
            {chosen
              ? chosen.level === "direct"
                ? `${chosen.linked.map((id) => TRACKS[id].name).join(", ")}에서 이어지는 직무입니다.`
                : `${LEVELS[chosen.level]}입니다.`
              : jobs.length
                ? "재학 트랙과 바로 이어지지 않는 직무입니다."
                : "재학 트랙을 등록하면 이어지는 직무를 고를 수 있습니다."}
          </small>
        </div>
        <FormRow label="제1트랙">
          <Select
            kind="row"
            label="제1트랙"
            note={c.enrolled ? "바꿔도 학교의 재학 트랙은 그대로입니다." : ""}
            value={form.primary}
            onChange={set("primary")}
            groups={tracks(false)}
          />
        </FormRow>
        <FormRow label="제2트랙">
          <Select
            kind="row"
            label="제2트랙"
            value={form.secondary}
            onChange={set("secondary")}
            groups={tracks(true)}
          />
        </FormRow>
        {!fixed && (
          <FormRow label="학기 최대 학점" hint="전공 과목만 계산합니다.">
            <Choice
              label="학기 최대 학점"
              value={form.limit}
              onChange={set("limit")}
              options={LIMITS.map((n) => ({ value: n, label: `${n}학점` }))}
            />
          </FormRow>
        )}
        <FormRow label="진로 목표" as="label">
          <input
            maxLength={2000}
            value={form.goal}
            placeholder="졸업 후 하고 싶은 일"
            onChange={(e) => set("goal")(e.target.value)}
          />
        </FormRow>
        <div className="h-form-end">
          <Button kind="primary" type="submit" disabled={!changed.length}>
            로드맵에 반영하기
          </Button>
          <button
            type="button"
            className="h-plain"
            onClick={() => leave("roadmap")}
          >
            취소
          </button>
          <small>
            {changed.length
              ? "반영한 뒤에도 되돌릴 수 있습니다."
              : "바꿀 항목을 골라 주세요."}
          </small>
        </div>
      </form>
    </Hero>
  );
}
