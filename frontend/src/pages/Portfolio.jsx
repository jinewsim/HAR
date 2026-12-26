import React, { useEffect, useRef, useState } from "react";
import { download } from "../components/Common.jsx";
import Icon from "../components/Icon.jsx";
import { Fold, useKeptOpen } from "../components/parts.jsx";
import { Button, Hero, Progress, Row } from "../components/ui.jsx";
import { FIELDS } from "../domain/engine.js";
import { activePlan, planning } from "../domain/academic/academic-plan.js";
import { studentContext } from "../domain/student-context.js";
import { useKept } from "../state/useRoute.js";
import { gpaText } from "../view/graduation-view.js";
import {
  portfolioHtml,
  portfolioTitle,
  printPortfolio,
} from "../view/portfolio-document.js";
import {
  NOTHING,
  activitiesOf,
  courseGroups,
  courseLine,
  filledOf,
  goalOf,
  jobOf,
  optionsFor,
  opening,
  portfolioOf,
  reflectionOf,
  validEmail,
  withEmail,
  withGoal,
  withReflection,
} from "../view/portfolio-view.js";
import { restore } from "../view/records.js";
import { savedDate } from "../view/saved-plans.js";
import { fieldOf, trackLine } from "../view/student-view.js";
import { josa } from "../view/job-view.js";
import { FIELD_LINES } from "../view/track-guide.js";

function Part({ name, children }) {
  return (
    <section className="h-year" aria-label={name}>
      <p>
        <b>{name}</b>
      </p>
      <div>{children}</div>
    </section>
  );
}
/* 아직 비어 있는 항목. 옆의 글자를 눌러 바로 채우러 간다. */
function Blank({ title, text, action, onClick }) {
  return (
    <div className="h-row">
      <span className="h-row-text">
        <b>{title}</b>
        <span>{text}</span>
      </span>
      {action && (
        <button type="button" className="h-text-link" onClick={onClick}>
          {action}
        </button>
      )}
    </div>
  );
}
/* 진로 목표와 돌아보기는 이 화면에서 바로 적는다. 적던 글은 다른 화면에 다녀와도 남는다. */
function Written({ name, value, note, blank, prompt, max, onSave }) {
  const [draft, setDraft] = useKept(`draft-${name}`, null),
    box = useRef(null),
    wasOpen = useRef(draft !== null),
    open = draft !== null,
    [title, rest] = opening(value);
  useEffect(() => {
    if (wasOpen.current === open) return;
    wasOpen.current = open;
    const el = box.current?.querySelector(open ? "textarea" : "button");
    el?.focus({ preventScroll: true });
    if (open) el?.setSelectionRange(el.value.length, el.value.length);
  }, [open]);
  function save(e) {
    e.preventDefault();
    if (draft.trim() !== value) onSave(draft.trim());
    setDraft(null);
  }
  return (
    <Part name={name}>
      <div ref={box}>
        {open ? (
          <form className="h-written" onSubmit={save}>
            <label className="h-memo">
              <span>{prompt}</span>
              <textarea
                rows={3}
                maxLength={max}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              <small>문서에 그대로 들어갑니다.</small>
            </label>
            <div className="h-form-end">
              <Button
                kind="primary"
                type="submit"
                disabled={!draft.trim() && !value}
              >
                저장하기
              </Button>
              <button
                type="button"
                className="h-plain"
                onClick={() => setDraft(null)}
              >
                취소
              </button>
            </div>
          </form>
        ) : value ? (
          <Row
            title={title}
            text={note || rest}
            onClick={() => setDraft(value)}
          />
        ) : (
          <Blank {...blank} onClick={() => setDraft("")} />
        )}
      </div>
    </Part>
  );
}
function Activities({ list, navigate }) {
  const add = () => navigate("activity", { back: "portfolio" }),
    edit = (a) => navigate("activity", { activity: a.id, back: "portfolio" });
  return (
    <Part name="활동">
      {!list.length ? (
        <Blank
          title="활동과 배운 점"
          text="공모전, 상담, 교외 활동을 남길 때."
          action="활동 추가하기"
          onClick={add}
        />
      ) : (
        <>
          {list.map((a) =>
            a.learned ? (
              <Row
                key={a.id}
                title={a.name}
                text={opening(a.learned)[0]}
                end={a.month}
                onClick={() => edit(a)}
              />
            ) : (
              <Blank
                key={a.id}
                title={a.name}
                text={`${a.month}에 다녀온 활동입니다.`}
                action="배운 점 적기"
                onClick={() => edit(a)}
              />
            ),
          )}
          <button type="button" className="h-text-link h-add" onClick={add}>
            활동 추가하기
          </button>
        </>
      )}
    </Part>
  );
}
function Courses({ groups, grades, onConnect }) {
  const [open, toggle] = useKeptOpen("courses");
  return (
    <Part name="교과">
      {groups.map((g) => (
        <Fold
          key={g.key}
          title={g.screen}
          text={courseLine(g.rows)}
          end={<span className="h-row-end">{g.credits}학점</span>}
          open={open.includes(g.key)}
          onToggle={() => toggle(g.key)}
        >
          <ul className="h-taken">
            {g.rows.map((r) => (
              <li key={r.key}>
                <span>{r.name}</span>
                <small>{r.when}</small>
                {grades && <b>{r.grade}</b>}
              </li>
            ))}
          </ul>
        </Fold>
      ))}
      {!groups.length && (
        <Blank
          title="이수한 과목"
          text="학교 기록을 가져오면 한 번에 담깁니다."
          action={onConnect && "학교 기록 가져오기"}
          onClick={onConnect}
        />
      )}
    </Part>
  );
}
/* 밖으로 보내는 문서라 개인 기록은 고른 것만 넣는다. */
function Options({ items, options, setOptions, email }) {
  return (
    <section className="h-section">
      <h2 className="h-heading">문서에 넣을 내용</h2>
      <div className="h-options">
        {items.map(([key, name]) => (
          <label className="h-check" key={key}>
            <input
              type="checkbox"
              checked={options[key]}
              onChange={(e) =>
                setOptions({ ...options, [key]: e.target.checked })
              }
            />
            <i aria-hidden="true">
              <Icon name="check" size={16} />
            </i>
            {name}
          </label>
        ))}
        {options.email && (
          <div className="h-mail">
            <input
              ref={email.input}
              type="email"
              autoComplete="email"
              aria-label="문서에 적을 이메일"
              aria-invalid={email.wrong || undefined}
              placeholder="이메일 주소"
              maxLength={254}
              value={email.value}
              onChange={(e) => email.onChange(e.target.value)}
              onBlur={email.onBlur}
            />
            {email.wrong ? (
              <small className="h-bad" role="alert">
                이메일 주소를 확인해 주세요.
              </small>
            ) : (
              <small>
                주소는 내 기록에 남고, 이메일을 고른 문서에만 들어갑니다.
                지우려면 칸을 비워 주세요.
              </small>
            )}
          </div>
        )}
      </div>
      <p className="h-aside-small h-gap-sm">
        개인 기록이 담긴 문서입니다. 보내기 전에 확인해 주세요.
      </p>
    </section>
  );
}

export default function Portfolio({ state, update, advice, navigate, notify }) {
  const first = studentContext(state).firstYear,
    [options, setOptions] = useKept("options", NOTHING),
    [mail, setMail] = useKept("email", planning(state).email || ""),
    [wrong, setWrong] = useState(false),
    [printing, setPrinting] = useState(false),
    input = useRef(null),
    filled = filledOf(state, options),
    plan = activePlan(state),
    field = fieldOf(state),
    groups = courseGroups(state),
    gpa = options.grades && advice.analysis.gpa > 0,
    address = mail.trim(),
    connect = () => navigate("connect", { back: "portfolio" });
  /* 저장한 글은 알림에서 한 번에 되돌린다. */
  function write(name, change) {
    const before = state;
    update(change);
    notify({
      text: `${josa(name, "을", "를")} 저장했어요.`,
      action: {
        label: "되돌리기",
        run: () =>
          // 그사이 고치거나 지운 이메일은 되돌리지 않는다.
          update((s) =>
            withEmail(
              restore(s, before, ["planning", "savedPlans"]),
              planning(s).email,
            ),
          ),
      },
    });
  }
  function keepMail() {
    if (address && !validEmail(address)) return setWrong(true);
    if (address !== (planning(state).email || ""))
      update((s) => withEmail(s, address));
  }
  /* 이메일을 넣기로 했는데 주소가 틀리면 빠뜨린 채 내보내지 않는다. */
  function made() {
    if (options.email && !validEmail(address)) {
      setWrong(true);
      input.current?.focus();
      return null;
    }
    return portfolioOf(state, advice, options, address);
  }
  async function print() {
    const doc = made();
    if (!doc) return;
    setPrinting(true);
    try {
      await printPortfolio(doc);
    } catch {
      notify({
        text: "인쇄 창을 열지 못했습니다. 웹 문서로 저장해 주세요.",
        bad: true,
      });
    }
    setPrinting(false);
  }
  function save() {
    const doc = made();
    if (!doc) return;
    download(
      portfolioHtml(doc),
      `${portfolioTitle(doc)}.html`,
      "text/html;charset=utf-8",
    );
    notify({ text: "웹 문서로 저장했어요." });
  }
  return (
    <Hero
      title="내 포트폴리오"
      description={
        filled.empty
          ? "기록을 옮기면 한 문서로 정리해 드릴게요."
          : first
            ? "1학년의 배움을 하나씩 담아 드릴게요."
            : "쌓아 온 기록을 한 문서로 정리해 드릴게요."
      }
      grey={filled.empty}
      actions={
        filled.empty ? (
          <Button kind="primary" onClick={connect}>
            학교 기록 가져오기
          </Button>
        ) : (
          <>
            <Button kind="primary" onClick={print} disabled={printing}>
              PDF로 저장하기
            </Button>
            <Button kind="secondary" onClick={save}>
              웹 문서로 저장하기
            </Button>
          </>
        )
      }
      aside={
        <>
          <p className="h-aside-label">채운 항목</p>
          {filled.empty ? (
            <h2 className="h-aside-title" data-flow-to="">
              아직 비어 있어요
            </h2>
          ) : (
            <>
              <h2 className="h-number" data-flow-to="">
                <b>{filled.done}</b>개
                <span>
                  {filled.done}/{filled.total}
                </span>
              </h2>
              <Progress value={filled.done} total={filled.total} />
              <p className="h-aside-text h-filled">{filled.text}</p>
              <Options
                items={optionsFor(state)}
                options={options}
                setOptions={setOptions}
                email={{
                  input,
                  wrong,
                  value: mail,
                  onChange: (value) => {
                    setWrong(false);
                    setMail(value);
                  },
                  onBlur: keepMail,
                }}
              />
            </>
          )}
        </>
      }
    >
      <div className="h-lined h-years h-portfolio">
        {first ? (
          <Part name="관심 분야">
            {field ? (
              <Row
                title={FIELDS[field].name}
                text={FIELD_LINES[field]}
                onClick={() => navigate("profile")}
              />
            ) : (
              <Blank
                title="관심이 가는 분야"
                text="어떤 배움이 궁금한지 남길 때."
                action="관심 분야 고르기"
                onClick={() => navigate("profile")}
              />
            )}
          </Part>
        ) : (
          <>
            <Written
              name="진로 목표"
              value={goalOf(state)}
              note={`목표 직무는 ${jobOf(state)}입니다.`}
              blank={{
                title: "졸업한 뒤의 모습",
                text: "어떤 길을 가고 싶은지 남길 때.",
                action: "진로 목표 적기",
              }}
              prompt="졸업한 뒤에 가고 싶은 길"
              max={2000}
              onSave={(text) => write("진로 목표", (s) => withGoal(s, text))}
            />
            <Part name="로드맵">
              {plan ? (
                <Row
                  title={trackLine(state, plan)}
                  text={savedDate(plan).replace(
                    "저장했습니다.",
                    "저장한 대표 로드맵입니다.",
                  )}
                  onClick={() => navigate("saved")}
                />
              ) : (
                <Blank
                  title="대표 로드맵"
                  text="로드맵에서 저장하면 여기에 담깁니다."
                  action="로드맵 보기"
                  onClick={() => navigate("roadmap")}
                />
              )}
            </Part>
          </>
        )}
        <Activities list={activitiesOf(state, options)} navigate={navigate} />
        <Written
          name="돌아보기"
          value={reflectionOf(state)}
          blank={
            first
              ? {
                  title: "1학년 돌아보기",
                  text: "새로 알게 된 것과 궁금해진 것을 남길 때.",
                  action: "돌아보기 적기",
                }
              : {
                  title: "대학 생활 돌아보기",
                  text: "배운 점과 더 배우고 싶은 것을 남길 때.",
                  action: "돌아보기 적기",
                }
          }
          prompt={
            first
              ? "1학년에 새로 알게 된 것과 궁금해진 것"
              : "대학 생활에서 배운 점과 더 배우고 싶은 것"
          }
          max={10000}
          onSave={(text) => write("돌아보기", (s) => withReflection(s, text))}
        />
        <Courses
          groups={groups}
          grades={options.grades}
          onConnect={!filled.empty && connect}
        />
        {gpa && (
          <Part name="성적">
            <Row
              title={`평균 평점 ${gpaText(advice.analysis.gpa)}`}
              text="과목별 성적은 교과 내용 옆에 함께 적습니다."
            />
          </Part>
        )}
      </div>
    </Hero>
  );
}
