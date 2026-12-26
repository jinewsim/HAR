import React, { useRef, useState } from "react";
import { useKept } from "../state/useRoute.js";
import CourseSearch from "../components/CourseSearch.jsx";
import Select from "../components/Select.jsx";
import { BigField, Choice, FormRow, Missing } from "../components/Form.jsx";
import { Button, Hero, Row } from "../components/ui.jsx";
import {
  TRACKS,
  courseMap,
  passedGrade,
  semesterName,
} from "../domain/engine.js";
import { studentContext } from "../domain/student-context.js";
import {
  CATEGORY,
  GRADES,
  categoryIn,
  courseRow,
  courseUnit,
  gradeText,
  isMajor,
  manualCourse,
  restore,
  sameNameRecord,
} from "../view/records.js";

const CREDITS = [1, 2, 3];
const BLANK = {
  course: null,
  query: "",
  direct: false,
  name: "",
  credits: 0,
  grade: "",
  unit: "",
  category: "",
};
/* 과목을 고르면 HAR이 아는 것만 채운다. 두 재학 트랙에 모두 있으면 어느 쪽인지는 학생만 안다. */
function filled(course, state) {
  const { mine, unit } = courseUnit(course, state),
    major = !!course.official;
  return {
    course,
    query: course.name,
    unit:
      major && studentContext(state).enrolled && mine.length === 1
        ? mine[0]
        : "",
    category: major ? categoryIn(course, unit) || "전선" : "",
  };
}
function Form({ state, update, advice, navigate, leave, notify, record }) {
  const known = record && courseMap.get(record.course),
    c = studentContext(state),
    [form, setForm] = useKept(`form-${record?.id || "new"}`, () =>
      record
        ? {
            ...BLANK,
            course: known,
            query: known?.name || "",
            direct: !!known?.manual,
            name: known?.name || "",
            credits: known?.credits || 0,
            grade: record.grade,
            unit: record.unit || "",
            category: record.category || "전선",
            semester: record.semester,
          }
        : { ...BLANK, semester: state.semester },
    ),
    [error, setError] = useState(""),
    [saved, setSaved] = useKept("saved", 0),
    [pulse, setPulse] = useState(0),
    input = useRef(null),
    set = (values) => {
      setError("");
      setForm((f) => ({ ...f, ...values }));
    },
    { course, direct } = form,
    ready = direct ? !!form.name.trim() : !!course,
    major = !!course?.official && !direct,
    mine = major && c.enrolled ? courseUnit(course, state).mine : [],
    needsUnit = mine.length > 1 && !form.unit,
    missing = !ready
      ? "course"
      : !form.grade
        ? "grade"
        : needsUnit
          ? "unit"
          : !form.category
            ? "category"
            : direct && !form.credits
              ? "credits"
              : "",
    kinds = major
      ? ["전기", "전필", "전선", "일선"]
      : [...(c.firstYear ? ["전기"] : []), "교필", "선필교", "자율"];
  if (form.category && !kinds.includes(form.category))
    kinds.push(form.category);
  const here = state.records
    .filter((r) => r.semester === form.semester && r.id !== record?.id)
    .map((r) => courseRow(r, state, advice.roadmap))
    .sort((a, b) => a.label.order - b.label.order);

  function save(e) {
    e.preventDefault();
    if (missing) return;
    const twin =
      direct && sameNameRecord(form.name, state, record && record.course);
    if (twin) {
      setError(
        `${semesterName(twin.semester)} 기록에 이미 있습니다. 다시 들었다면 그 기록을 수정해 주세요.`,
      );
      return;
    }
    const custom = direct
        ? record
          ? {
              ...(state.schoolCourses || []).find(
                (x) => x.id === record.course,
              ),
              name: form.name.trim(),
              credits: form.credits,
            }
          : manualCourse(form.name, form.credits, state.schoolCourses)
        : null,
      id = custom?.id || course.id,
      { unit: _, ...old } = record || {},
      next = {
        // 학습 시간은 묻지 않는다. 전에 적어 둔 시간은 그대로 둔다.
        hours: 0,
        ...old,
        id: record?.id || crypto.randomUUID(),
        course: id,
        grade: form.grade,
        semester: form.semester,
        category: form.category,
        ...(form.unit && isMajor(form.category) ? { unit: form.unit } : {}),
      },
      before = state;
    try {
      update((s) => ({
        ...s,
        demo: false,
        ...(custom
          ? {
              schoolCourses: [
                ...(s.schoolCourses || []).filter((x) => x.id !== id),
                custom,
              ],
            }
          : {}),
        records: record
          ? s.records.map((r) => (r.id === record.id ? next : r))
          : [...s.records, next],
      }));
    } catch {
      setError("저장하지 못했습니다. 과목과 학기를 다시 확인해 주세요.");
      return;
    }
    const passed = passedGrade(form.grade),
      name = custom?.name || course.name;
    notify({
      text: record
        ? `${name}, 기록을 수정했어요.`
        : `${name}, ${passed ? "이수로" : "미이수로"} 기록했어요.`,
      action: {
        label: "되돌리기",
        run: () => {
          update((s) =>
            restore(s, before, ["demo", "records", "schoolCourses"]),
          );
          if (!record) {
            setSaved((n) => n - 1);
            if (passed) setPulse((n) => n - 1);
          }
        },
      },
    });
    if (record) {
      leave("records", { tab: "courses" });
      return;
    }
    // 여러 과목을 이어서 적을 수 있게 이 화면에 머문다. 저장한 과목은 오른쪽에 모인다.
    setSaved((n) => n + 1);
    if (passed) setPulse((n) => n + 1);
    setForm({ ...BLANK, semester: form.semester });
    input.current?.focus({ preventScroll: true });
  }
  function remove() {
    const before = state.records;
    update((s) => ({
      ...s,
      records: s.records.filter((r) => r.id !== record.id),
    }));
    leave("records", { tab: "courses" });
    notify({
      text: `${known?.name || "과목"}, 기록을 지웠어요.`,
      action: {
        label: "되돌리기",
        run: () => update((s) => ({ ...s, records: before })),
      },
    });
  }
  const hint = (id, text) => (missing === id ? text : undefined);
  return (
    <Hero
      title={record ? "교과 수정하기" : "교과 추가하기"}
      description={
        record
          ? "학교 기록과 다른 내용을 고쳐 주세요."
          : direct
            ? "검색되지 않는 교양 과목은 직접 적어 주세요."
            : "과목 이름만 고르면 학점과 이수 구분을 채워 드릴게요."
      }
      grey="keep"
      pulse={pulse}
      watch={direct}
      aside={
        <>
          <h2 className="h-heading h-target" data-flow-to="">
            {semesterName(form.semester)} 기록
          </h2>
          <div className="h-lined">
            {here.length ? (
              here.map((r) => (
                <Row
                  key={r.key}
                  title={r.name}
                  text={`${r.label.text} · ${r.credits}학점`}
                  end={<strong>{gradeText(r.record.grade)}</strong>}
                />
              ))
            ) : record ? (
              <Row title="다른 과목 기록이 없습니다." />
            ) : (
              <Row
                title="아직 기록이 없습니다."
                text="추가한 과목이 여기에 모입니다."
              />
            )}
          </div>
        </>
      }
    >
      <form className="h-form" onSubmit={save} noValidate>
        {direct ? (
          <>
            <BigField
              label="과목 이름"
              inputRef={input}
              autoFocus={!record}
              maxLength={100}
              value={form.name}
              onChange={(e) => set({ name: e.target.value })}
              error={error}
            />
            {!record && (
              <p className="h-under-field">
                전공 과목인가요?{" "}
                <button
                  type="button"
                  className="h-text-link"
                  onClick={() => {
                    set({
                      ...BLANK,
                      query: form.name,
                      semester: form.semester,
                    });
                    setTimeout(() => input.current?.focus());
                  }}
                >
                  목록에서 찾기
                </button>
              </p>
            )}
          </>
        ) : record ? (
          <div className="h-big">
            <span>과목</span>
            <strong>{known?.name || record.course}</strong>
            <small>
              {[known?.code, `${known?.credits || 0}학점`]
                .filter(Boolean)
                .join(" · ")}
            </small>
          </div>
        ) : (
          <CourseSearch
            state={state}
            course={course}
            query={form.query}
            inputRef={input}
            onQuery={(query) =>
              set({
                ...BLANK,
                query,
                grade: form.grade,
                semester: form.semester,
              })
            }
            onPick={(x) => set(filled(x, state))}
            onRecorded={(r) => navigate("course", { record: r.id })}
            onDirect={(name) =>
              set({
                ...BLANK,
                direct: true,
                name,
                grade: form.grade,
                semester: form.semester,
              })
            }
          />
        )}
        <FormRow label="이수 학기">
          <Select
            kind="row"
            label="이수 학기"
            value={form.semester}
            onChange={(semester) => set({ semester })}
            options={Array.from({ length: state.semester }, (_, i) => ({
              value: state.semester - i,
              label: semesterName(state.semester - i),
            }))}
          />
        </FormRow>
        <FormRow label="성적" hint={hint("grade", "성적을 골라 주세요.")}>
          <Choice
            label="성적"
            value={form.grade}
            onChange={(grade) => set({ grade })}
            options={GRADES.map((g) => ({ value: g, label: gradeText(g) }))}
          />
        </FormRow>
        {major && !c.firstYear && (
          <FormRow label="인정 트랙">
            <Select
              kind="row"
              label="인정 트랙"
              placeholder={
                mine.length || !c.enrolled
                  ? "트랙 선택"
                  : "재학 트랙이 아닌 과목"
              }
              note={
                needsUnit
                  ? "두 재학 트랙에 모두 있습니다. 인정받은 트랙을 골라 주세요."
                  : mine.length === 1 && form.unit === mine[0] && c.enrolled
                    ? "과목이 속한 재학 트랙으로 채웠습니다."
                    : undefined
              }
              value={form.unit}
              onChange={(unit) =>
                set({
                  unit,
                  category: categoryIn(course, unit) || form.category,
                })
              }
              options={[
                ...mine,
                ...course.units.filter((u) => !mine.includes(u)),
              ].map((u) => ({ value: u, label: TRACKS[u]?.name || u }))}
            />
          </FormRow>
        )}
        {(ready || direct) &&
          (major ? (
            <FormRow label="이수 구분">
              <Select
                kind="row"
                label="이수 구분"
                note="학교 기록과 다르면 바꿔 주세요."
                value={form.category}
                onChange={(category) => set({ category })}
                options={kinds.map((k) => ({ value: k, label: CATEGORY[k] }))}
              />
            </FormRow>
          ) : (
            <FormRow
              label="이수 구분"
              hint={hint("category", "이수 구분을 골라 주세요.")}
            >
              <Choice
                label="이수 구분"
                value={form.category}
                onChange={(category) => set({ category })}
                options={kinds.map((k) => ({ value: k, label: CATEGORY[k] }))}
              />
            </FormRow>
          ))}
        {direct && (
          <FormRow label="학점" hint={hint("credits", "학점을 골라 주세요.")}>
            <Choice
              label="학점"
              value={form.credits}
              onChange={(credits) => set({ credits })}
              options={[
                ...new Set([
                  ...CREDITS,
                  ...(form.credits ? [form.credits] : []),
                ]),
              ].map((n) => ({ value: n, label: `${n}학점` }))}
            />
          </FormRow>
        )}
        <div className="h-form-end">
          <Button kind="primary" type="submit" disabled={!!missing}>
            저장하기
          </Button>
          <button
            type="button"
            className="h-plain"
            onClick={() =>
              leave("records", { tab: "courses", saved: saved > 0 })
            }
          >
            {saved > 0 ? "마치기" : "취소"}
          </button>
          {record && (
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
              !ready && (direct ? "과목 이름" : "과목"),
              !form.grade && "성적",
              ready && needsUnit && "인정 트랙",
              (ready || direct) && !form.category && "이수 구분",
              direct && !form.credits && "학점",
            ]}
          />
          {error && !direct && (
            <small className="h-bad" role="alert">
              {error}
            </small>
          )}
        </div>
      </form>
    </Hero>
  );
}
export default function CourseRecord(props) {
  const record = props.state.records.find((r) => r.id === props.intent?.record);
  return <Form key={record?.id || "new"} {...props} record={record} />;
}
