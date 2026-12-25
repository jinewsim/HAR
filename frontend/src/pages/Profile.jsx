import React, { useRef, useState } from "react";
import Select from "../components/Select.jsx";
import { BigField, Choice, FormRow } from "../components/Form.jsx";
import { download } from "../components/Common.jsx";
import { Button, Confirm, Hero, Row, RowList } from "../components/ui.jsx";
import {
  FIELDS,
  TRACKS,
  defaultState,
  semesterName,
  validateState,
} from "../domain/engine.js";
import {
  TRACK_POLICY_SOURCE,
  studentContext,
} from "../domain/student-context.js";
import { fieldOf, withField } from "../view/student-view.js";
import { homeUnitGroups, trackGroups } from "../view/track-options.js";
import { withTrackUnits } from "../view/records.js";

const ENTRY = { freshman: "신입학", transfer: "편입" };
const monthText = (v) => {
  const [y, m] = (v || "").split("-");
  return y && m ? `${y}년 ${Number(m)}월` : "미정";
};
const Facts = ({ rows }) => (
  <dl className="h-facts">
    {rows.map(([name, value]) => (
      <div key={name}>
        <dt>{name}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);
/* 로그인한 가상 학생의 정보는 보기만 한다. */
function ReadOnly({ state, session, onLogout }) {
  const c = studentContext(state),
    field = fieldOf(state);
  return (
    <Hero
      title="학업 프로필"
      description="로그인 후에는 조회만 가능합니다."
      aside={
        <>
          <h2 className="h-heading h-target" data-flow-to="">
            {c.firstYear ? "관심 분야" : "재학 트랙"}
          </h2>
          {c.firstYear && (
            <p className="h-aside-text h-under">홈에서 고를 수 있습니다.</p>
          )}
          <Facts
            rows={
              c.firstYear
                ? [["분야", field ? FIELDS[field].name : "아직 비어 있어요"]]
                : c.enrolled
                  ? [
                      ["제1트랙", TRACKS[c.primary].name],
                      ["제2트랙", TRACKS[c.secondary].name],
                    ]
                  : [["트랙", "아직 비어 있어요"]]
            }
          />
          <section className="h-section">
            <h2 className="h-heading h-tight">
              {session.student?.name}로 로그인했어요
            </h2>
            <p className="h-aside-text">
              30분 동안 쓰지 않으면 자동으로 로그아웃됩니다.
            </p>
            <Button kind="secondary" className="h-wide" onClick={onLogout}>
              로그아웃
            </Button>
          </section>
        </>
      }
    >
      <section className="h-section">
        <h2 className="h-heading">내 정보</h2>
        <Facts
          rows={[
            ["이름", state.name],
            ["입학연도", state.entryYear],
            ["지금 학기", semesterName(state.semester)],
            ["입학 유형", ENTRY[state.entryType]],
            ["소속", state.homeUnit || "미정"],
            ["졸업 예정", monthText(state.expectedGraduation)],
          ]}
        />
      </section>
    </Hero>
  );
}

const formOf = (state) => ({
  name: state.name,
  entryYear: String(state.entryYear),
  semester: state.semester,
  entryType: state.entryType,
  homeUnit: state.homeUnit || "",
  graduation: state.expectedGraduation || "",
  credits: String(state.generalCredits),
  primary: state.enrollment?.primary || "",
  secondary: state.enrollment?.secondary || "",
  field: fieldOf(state) || "",
});
function Editor({ state, update, navigate, notify }) {
  const file = useRef(null),
    name = useRef(null),
    [form, setForm] = useState(() => formOf(state)),
    [error, setError] = useState(null),
    [reset, setReset] = useState(false),
    set = (key) => (value) => {
      setError(null);
      setForm((f) => ({ ...f, [key]: value }));
    },
    typed = (key) => (e) => set(key)(e.target.value),
    first = form.semester <= 2,
    both = form.primary && form.secondary,
    now = formOf(state),
    // 화면에 없는 칸은 세지 않는다. 1학년에게는 트랙이, 2학년부터는 관심 분야가 보이지 않는다.
    changed = Object.keys(now).some(
      (key) =>
        !(first ? ["primary", "secondary"] : ["field"]).includes(key) &&
        String(form[key]).trim() !== String(now[key]).trim(),
    ),
    tracks = (second) =>
      trackGroups({
        second,
        other: second ? form.primary : form.secondary,
        current: second ? form.secondary : form.primary,
        homeUnit: form.homeUnit,
        records: state.records,
        empty: true,
      });
  function check() {
    if (!form.name.trim()) return ["name", "이름을 입력해 주세요."];
    const year = Number(form.entryYear);
    if (!Number.isInteger(year) || year < 2000 || year > 2030)
      return ["entryYear", "입학연도는 2000년부터 2030년까지 적어 주세요."];
    if (!first && !!form.primary !== !!form.secondary)
      return [
        form.primary ? "secondary" : "primary",
        "두 트랙을 모두 골라 주세요. 아직 정하지 않았다면 둘 다 비워 두세요.",
      ];
    const credits = Number(form.credits);
    if (!(credits >= 0 && credits <= 200) || (credits * 2) % 1)
      return ["credits", "기록에 없는 학점은 0부터 200까지 적어 주세요."];
    return null;
  }
  function save(e) {
    e.preventDefault();
    const problem = check();
    if (problem) {
      setError({ key: problem[0], text: problem[1] });
      if (problem[0] === "name") name.current.focus();
      return;
    }
    const before = state.enrollment,
      same =
        form.primary === before?.primary &&
        form.secondary === before?.secondary;
    try {
      update((s) => {
        const next = {
          ...s,
          name: form.name.trim(),
          semester: form.semester,
          entryYear: Number(form.entryYear),
          entryType: form.entryType,
          expectedGraduation: form.graduation,
          homeUnit: form.homeUnit.trim(),
          generalCredits: Number(form.credits),
          enrollment:
            !first && both
              ? same
                ? before
                : {
                    primary: form.primary,
                    secondary: form.secondary,
                    source: "manual",
                    confirmedAt: new Date().toISOString(),
                  }
              : undefined,
          trackScenario: "enrolled",
        };
        if (next.enrollment && !same)
          next.records = withTrackUnits(
            s.records,
            form.primary,
            form.secondary,
          );
        return first && form.field && form.field !== fieldOf(s)
          ? withField(next, form.field)
          : next;
      });
      notify("학업 프로필을 저장했어요.");
    } catch {
      setError({
        key: "form",
        text: "이미 기록한 과목의 학기보다 앞선 학기로는 바꿀 수 없습니다.",
      });
    }
  }
  function open(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > 2e6) {
      notify("2MB 이하의 파일을 골라 주세요.");
      return;
    }
    f.text()
      .then((text) => {
        const next = JSON.parse(text);
        if (!validateState(next)) throw Error();
        const before = state;
        update(next);
        navigate("home");
        notify({
          text: "저장한 파일을 불러왔어요.",
          action: { label: "되돌리기", run: () => update(before) },
        });
      })
      .catch(() => notify("HAR에서 저장한 파일인지 확인해 주세요."));
  }
  const months = [];
  for (let y = Number(form.entryYear) + 3 || 2028; months.length < 14; y++)
    months.push(`${y}-02`, `${y}-08`);
  if (form.graduation && !months.includes(form.graduation))
    months.unshift(form.graduation);
  return (
    <Hero
      title="학업 프로필"
      description={
        first
          ? "관심 분야에 맞춰 둘러볼 트랙을 보여 드릴게요."
          : "학기와 재학 트랙이 추천과 졸업요건의 기준이 됩니다."
      }
      aside={
        <>
          <h2 className="h-heading h-target" data-flow-to="">
            저장하면
          </h2>
          <div className="h-lined">
            {first ? (
              <Row
                title="트랙 비교"
                text={
                  form.field
                    ? `${FIELDS[form.field].name}에 맞는 트랙 조합을 보여 드릴게요.`
                    : "관심 분야를 고르면 맞는 조합을 보여 드릴게요."
                }
              />
            ) : (
              <>
                <Row
                  title="이번 학기 추천"
                  text={
                    both
                      ? `${semesterName(form.semester)}와 두 트랙에 맞춰 보여 드릴게요.`
                      : `${semesterName(form.semester)}와 목표 직무에 맞춰 보여 드릴게요.`
                  }
                />
                <Row
                  title="졸업요건"
                  text={`${form.entryYear}학번 ${ENTRY[form.entryType]} 기준으로 계산합니다.`}
                />
              </>
            )}
          </div>
          {first && (
            <section className="h-section">
              <h2 className="h-heading">트랙 신청</h2>
              <div className="h-lined">
                <Row
                  title="학교 트랙 선택 안내"
                  text="신청 시기와 방법을 확인할 때."
                  href={TRACK_POLICY_SOURCE}
                />
              </div>
            </section>
          )}
          <section className="h-section">
            <h2 className="h-heading">기록 관리</h2>
            <div className="h-lined">
              <Row
                title="기록 파일로 저장하기"
                text="다른 기기로 옮길 때."
                onClick={() =>
                  download(
                    JSON.stringify(state, null, 2),
                    "HAR-학업기록.json",
                    "application/json",
                  )
                }
              />
              <Row
                title="저장한 파일 불러오기"
                text="전에 저장해 둔 HAR 파일을 가져올 때."
                onClick={() => file.current.click()}
              />
              <Row
                danger
                title="새 기록으로 시작하기"
                text="지금 기록을 모두 삭제할 때."
                onClick={() => setReset(true)}
              />
            </div>
          </section>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            hidden
            aria-label="저장한 HAR 파일"
            onChange={open}
          />
        </>
      }
    >
      <form className="h-form" onSubmit={save} noValidate>
        <BigField
          label="이름"
          inputRef={name}
          maxLength={30}
          value={form.name}
          onChange={typed("name")}
          error={error?.key === "name" && error.text}
        />
        <FormRow label="입학연도" as="label">
          <input
            inputMode="numeric"
            maxLength={4}
            value={form.entryYear}
            onChange={typed("entryYear")}
            aria-invalid={error?.key === "entryYear" || undefined}
          />
        </FormRow>
        <FormRow label="지금 학기">
          <Select
            kind="row"
            label="지금 학기"
            value={form.semester}
            onChange={set("semester")}
            options={Array.from({ length: 8 }, (_, i) => ({
              value: i + 1,
              label: semesterName(i + 1),
            }))}
          />
        </FormRow>
        <FormRow label="소속">
          <Select
            kind="row"
            label="소속"
            placeholder="학부 또는 학과"
            value={form.homeUnit}
            onChange={set("homeUnit")}
            groups={homeUnitGroups(state.homeUnit)}
          />
        </FormRow>
        {first ? (
          <FormRow label="관심 분야">
            <Select
              kind="row"
              label="관심 분야"
              placeholder="아직 고르지 않음"
              note="언제든 변경할 수 있습니다."
              value={form.field}
              onChange={set("field")}
              options={Object.entries(FIELDS).map(([id, f]) => ({
                value: id,
                label: f.name,
              }))}
            />
          </FormRow>
        ) : (
          <>
            <FormRow label="제1트랙">
              <Select
                kind="row"
                label="제1트랙"
                note="현재 학교에서 이수하고 있는 트랙입니다."
                value={form.primary}
                onChange={set("primary")}
                groups={tracks(false)}
                invalid={error?.key === "primary"}
              />
            </FormRow>
            <FormRow label="제2트랙">
              <Select
                kind="row"
                label="제2트랙"
                value={form.secondary}
                onChange={set("secondary")}
                groups={tracks(true)}
                invalid={error?.key === "secondary"}
              />
            </FormRow>
          </>
        )}
        <FormRow label="입학 유형">
          <Choice
            label="입학 유형"
            value={form.entryType}
            onChange={set("entryType")}
            options={Object.entries(ENTRY).map(([value, label]) => ({
              value,
              label,
            }))}
          />
        </FormRow>
        <FormRow label="졸업 예정">
          <Select
            kind="row"
            label="졸업 예정"
            placeholder="미정"
            value={form.graduation}
            onChange={set("graduation")}
            options={months.map((v) => ({ value: v, label: monthText(v) }))}
          />
        </FormRow>
        <FormRow
          label="기록에 없는 학점"
          hint="편입할 때 인정받은 학점처럼 과목으로 기록하지 않은 학점만 적어 주세요."
          as="label"
        >
          <input
            className="h-short"
            inputMode="decimal"
            maxLength={5}
            style={{ width: `${Math.max(1, form.credits.length) + 0.4}ch` }}
            value={form.credits}
            onChange={typed("credits")}
            aria-invalid={error?.key === "credits" || undefined}
          />
          학점
        </FormRow>
        <div className="h-form-end">
          <Button kind="primary" type="submit" disabled={!changed}>
            저장하기
          </Button>
          {!changed && <small role="status">바꾼 내용이 없습니다.</small>}
          {error && error.key !== "name" && (
            <small className="h-bad" role="alert">
              {error.text}
            </small>
          )}
        </div>
      </form>
      {reset && (
        <Confirm
          danger
          title="새 기록으로 시작할까요?"
          text={
            "현재 기록이 모두 삭제되며 되돌릴 수 없습니다.\n필요한 기록은 먼저 파일로 저장해 주세요."
          }
          action="모두 삭제하기"
          onClose={() => setReset(false)}
          onConfirm={() => {
            update({
              ...defaultState(),
              demo: false,
              name: state.name,
              records: [],
              activities: [],
              generalCredits: 0,
              generalBreakdown: { required: 0, elective: 0, free: 0, areas: 0 },
              pointEntries: [],
              pointBaseline: 0,
              schoolCourses: [],
              savedPlans: [],
              checked: [],
              planning: {},
              enrollment: undefined,
              trackScenario: "enrolled",
            });
            navigate("home");
            notify("새 기록으로 시작했어요.");
          }}
        />
      )}
    </Hero>
  );
}
export default function Profile({ session, navigate, ...props }) {
  return session.kind === "student" ? (
    <ReadOnly
      state={props.state}
      session={session}
      onLogout={() => {
        session.logout();
        navigate("login", null, { replace: true });
      }}
    />
  ) : (
    <Editor navigate={navigate} {...props} />
  );
}
