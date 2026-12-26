import React, { useRef, useState } from "react";
import { useKept } from "../state/useRoute.js";
import { BigField, Choice, FormRow, Missing } from "../components/Form.jsx";
import { Button, Hero, Row } from "../components/ui.jsx";
import { semesterName } from "../domain/engine.js";
import {
  ACTIVITY_TYPES,
  planning,
  safeEvidence,
} from "../domain/academic/academic-plan.js";
import {
  activityRows,
  restore,
  semesterOfDate,
  today,
} from "../view/records.js";

const NO_SKILLS = [0, 0, 0, 0, 0];
const chars = (v) => ({ width: `${Math.max(1, v.length) + 0.4}ch` });

function Form({ state, update, leave, notify, activity, task, draft, back }) {
  const [form, setForm] = useKept("form", {
      name: activity?.name || task?.name || draft?.name || "",
      type: activity
        ? activity.type || "기타"
        : task?.type || draft?.type || "",
      date:
        activity?.date ||
        (task?.dueDate && task.dueDate <= today() ? task.dueDate : ""),
      hours: activity?.hours ? String(activity.hours) : "",
      description: activity?.description || "",
      organization: activity?.organization || "",
      evidenceUrl: activity?.evidenceUrl || "",
      planTaskId: activity?.planTaskId || task?.id || "",
    }),
    [more, setMore] = useState({
      organization: !!activity?.organization,
      evidenceUrl: !!activity?.evidenceUrl,
    }),
    [error, setError] = useState(null),
    page = useRef(null),
    set = (key) => (value) => {
      setError(null);
      setForm((f) => ({ ...f, [key]: value }));
    },
    typed = (key) => (e) => set(key)(e.target.value),
    // 날짜를 바꾸지 않았으면 전에 저장한 학기를 그대로 둔다.
    semester = !form.date
      ? state.semester
      : activity?.semester && activity.date === form.date
        ? activity.semester
        : semesterOfDate(form.date, state),
    wrongDate =
      form.date &&
      (form.date > today() || semester > state.semester
        ? "아직 오지 않은 날짜입니다."
        : semester < 1
          ? "입학하기 전 날짜입니다."
          : ""),
    ready = form.name.trim() && form.type && form.date && !wrongDate,
    shown = wrongDate ? state.semester : semester,
    done = new Set(
      state.activities
        .filter((a) => a.id !== activity?.id)
        .map((a) => a.planTaskId)
        .filter(Boolean),
    ),
    tasks = planning(state).tasks.filter(
      (t) =>
        !done.has(t.id) && (t.semester === shown || t.id === form.planTaskId),
    ),
    others = activityRows(state).filter(
      (r) =>
        r.semester === shown && r.activity && r.activity.id !== activity?.id,
    );
  const cancel = () => leave(back || "records", { tab: "activities" });
  function save(e) {
    e.preventDefault();
    if (!ready) return;
    const hours = form.hours.trim() === "" ? 0 : Number(form.hours);
    if (!(hours >= 0 && hours <= 1000)) {
      setError({ key: "hours", text: "0부터 1000까지 적어 주세요." });
      return;
    }
    const link = form.evidenceUrl.trim();
    if (!safeEvidence(link)) {
      setError({
        key: "evidenceUrl",
        text: "https로 시작하는 주소를 적어 주세요.",
      });
      return;
    }
    const before = state,
      next = {
        // 활동 분야는 묻지 않는다. 새 활동은 역량 점수에 더하지 않는다.
        track: "all",
        skills: NO_SKILLS,
        ...activity,
        id: activity?.id || crypto.randomUUID(),
        name: form.name.trim(),
        type: form.type,
        date: form.date,
        semester,
        hours,
        description: form.description.trim(),
        organization: form.organization.trim(),
        evidenceUrl: link,
        planTaskId: form.planTaskId,
      };
    try {
      update((s) => ({
        ...s,
        demo: false,
        activities: activity
          ? s.activities.map((a) => (a.id === activity.id ? next : a))
          : [...s.activities, next],
      }));
    } catch {
      setError({
        key: "form",
        text: "저장하지 못했습니다. 적은 내용을 다시 확인해 주세요.",
      });
      return;
    }
    leave(back || "records", { tab: "activities", saved: !activity });
    notify({
      text: `${next.name}, ${activity ? "기록을 수정했어요." : "활동으로 기록했어요."}`,
      action: {
        label: "되돌리기",
        run: () => update((s) => restore(s, before, ["demo", "activities"])),
      },
    });
  }
  function remove() {
    const before = state.activities;
    update((s) => ({
      ...s,
      activities: s.activities.filter((a) => a.id !== activity.id),
    }));
    leave(back || "records", { tab: "activities" });
    notify({
      text: `${activity.name}, 기록을 지웠어요.`,
      action: {
        label: "되돌리기",
        run: () => update((s) => ({ ...s, activities: before })),
      },
    });
  }
  function open(key) {
    setMore((m) => ({ ...m, [key]: true }));
    setTimeout(() => page.current?.querySelector(`[name="${key}"]`)?.focus());
  }
  return (
    <Hero
      title={activity ? "활동 수정하기" : "활동 추가하기"}
      description="공모전, 상담, 교외 활동에서 배운 점을 남겨 주세요."
      grey="keep"
      aside={
        <>
          <h2 className="h-heading h-target" data-flow-to="">
            {semesterName(shown)} 활동
          </h2>
          <div className="h-lined">
            {tasks.map((t) => {
              const on = t.id === form.planTaskId;
              return (
                <Row
                  key={t.id}
                  title={t.name}
                  text={
                    on
                      ? "로드맵에 있던 계획이 이수로 바뀝니다."
                      : "로드맵에 있는 계획입니다."
                  }
                  end={on ? <strong>연결됨</strong> : "연결하기"}
                  onClick={() => set("planTaskId")(on ? "" : t.id)}
                />
              );
            })}
            {others.map((r) => (
              <Row
                key={r.key}
                title={r.name}
                text={r.text}
                end={r.entry && `${r.entry.points}pt`}
              />
            ))}
            {!tasks.length && !others.length && (
              <Row
                title="아직 활동 기록이 없습니다."
                text="추가한 활동이 여기에 모입니다."
              />
            )}
          </div>
          {(!more.organization || !more.evidenceUrl) && (
            <section className="h-section">
              <h2 className="h-heading">더 적을 내용</h2>
              <div className="h-lined">
                {!more.organization && (
                  <Row
                    title="운영 기관"
                    text="선택 사항입니다."
                    onClick={() => open("organization")}
                  />
                )}
                {!more.evidenceUrl && (
                  <Row
                    title="결과물 링크"
                    text="발표 자료나 보고서 주소를 남길 때."
                    onClick={() => open("evidenceUrl")}
                  />
                )}
              </div>
            </section>
          )}
        </>
      }
    >
      <form className="h-form" ref={page} onSubmit={save} noValidate>
        <BigField
          label="활동 이름"
          autoFocus={!form.name}
          maxLength={200}
          value={form.name}
          onChange={typed("name")}
        />
        <FormRow
          label="활동 구분"
          hint={
            form.name.trim() && !form.type
              ? "활동 구분을 골라 주세요."
              : undefined
          }
        >
          <Choice
            label="활동 구분"
            value={form.type}
            onChange={set("type")}
            options={ACTIVITY_TYPES.map((t) => ({ value: t, label: t }))}
          />
        </FormRow>
        <FormRow
          label="날짜"
          as="label"
          hint={
            wrongDate ||
            (form.name.trim() && form.type && !form.date
              ? "활동한 날을 골라 주세요."
              : undefined)
          }
        >
          <input
            type="date"
            min="2000-01-01"
            max={today()}
            value={form.date}
            onChange={typed("date")}
            aria-invalid={!!wrongDate || undefined}
          />
        </FormRow>
        <FormRow
          label="활동 시간"
          as="label"
          hint={error?.key === "hours" ? error.text : undefined}
        >
          <input
            className="h-short"
            inputMode="decimal"
            maxLength={5}
            placeholder="0"
            style={chars(form.hours)}
            value={form.hours}
            onChange={typed("hours")}
            aria-invalid={error?.key === "hours" || undefined}
          />
          시간
        </FormRow>
        {more.organization && (
          <FormRow label="운영 기관" as="label">
            <input
              name="organization"
              maxLength={120}
              value={form.organization}
              onChange={typed("organization")}
            />
          </FormRow>
        )}
        {more.evidenceUrl && (
          <FormRow
            label="결과물 링크"
            as="label"
            hint={error?.key === "evidenceUrl" ? error.text : undefined}
          >
            <input
              name="evidenceUrl"
              type="url"
              inputMode="url"
              maxLength={1000}
              placeholder="https://"
              value={form.evidenceUrl}
              onChange={typed("evidenceUrl")}
              aria-invalid={error?.key === "evidenceUrl" || undefined}
            />
          </FormRow>
        )}
        <label className="h-memo">
          <span>배운 점</span>
          <textarea
            rows={3}
            maxLength={4000}
            value={form.description}
            onChange={typed("description")}
          />
          <small>나중에 포트폴리오에 그대로 옮겨 드릴게요.</small>
        </label>
        <div className="h-form-end">
          <Button kind="primary" type="submit" disabled={!ready}>
            저장하기
          </Button>
          <button type="button" className="h-plain" onClick={cancel}>
            취소
          </button>
          {activity && (
            <button
              type="button"
              className="h-plain h-danger h-end"
              onClick={remove}
            >
              기록 지우기
            </button>
          )}
          <Missing
            items={[
              !form.name.trim() && "활동 이름",
              !form.type && "활동 구분",
              wrongDate ? "맞는 날짜" : !form.date && "날짜",
            ]}
          />
          {error?.key === "form" && (
            <small className="h-bad" role="alert">
              {error.text}
            </small>
          )}
        </div>
      </form>
    </Hero>
  );
}
/* intent: 고칠 활동, 로드맵에서 온 계획, 이름만 아는 활동(draft) */
export default function ActivityRecord(props) {
  const { state, intent } = props,
    activity = state.activities.find((a) => a.id === intent?.activity),
    task = planning(state).tasks.find((t) => t.id === intent?.task);
  return (
    <Form
      key={activity?.id || task?.id || "new"}
      {...props}
      activity={activity}
      task={task}
      draft={intent?.draft}
      back={intent?.back}
    />
  );
}
