import React, { useState } from "react";
import { useKept } from "../state/useRoute.js";
import { BigField } from "../components/Form.jsx";
import { Button, Hero, Row } from "../components/ui.jsx";
import { passedGrade, semesterName } from "../domain/engine.js";
import { activePlan, planning } from "../domain/academic/academic-plan.js";
import { courseOf } from "../view/student-view.js";
import { planSummary, savePlan, savedDate } from "../view/saved-plans.js";

function Detail({ plan, state, main, onMain, onRename, onRemove }) {
  const [name, setName] = useState(null),
    terms = plan.terms.filter((t) => t.courses.length);
  return (
    <section className="h-saved-detail">
      {name === null ? (
        <>
          <header>
            <h2>{plan.label}</h2>
            <span className="h-pair-actions">
              <button type="button" onClick={() => setName(plan.label)}>
                이름 바꾸기
              </button>
              <button type="button" className="h-danger" onClick={onRemove}>
                지우기
              </button>
            </span>
          </header>
          <p className="h-saved-date">{savedDate(plan)}</p>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            onRename(name.trim());
            setName(null);
          }}
        >
          <BigField
            label="로드맵 이름"
            autoFocus
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <div className="rd-actions">
            <Button kind="primary" type="submit" disabled={!name.trim()}>
              저장하기
            </Button>
            <button
              type="button"
              className="h-plain"
              onClick={() => setName(null)}
            >
              취소
            </button>
          </div>
        </form>
      )}
      {terms.length ? (
        <dl className="h-saved-terms">
          {terms.map((t) => (
            <div key={t.semester}>
              <dt>{semesterName(t.semester)}</dt>
              <dd>
                {t.courses.map((id) => (
                  <span key={id}>
                    {courseOf(id)?.name || id}
                    {state.records.some(
                      (r) => r.course === id && !passedGrade(r.grade),
                    ) && " 재수강"}
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="h-foot">이 계획에는 추천 과목이 없습니다.</p>
      )}
      {!main && name === null && (
        <Button kind="primary" className="h-wide" onClick={onMain}>
          대표로 정하기
        </Button>
      )}
    </section>
  );
}
export default function SavedRoadmaps({ state, update, advice, notify }) {
  const plans = [...state.savedPlans].reverse(),
    main = activePlan(state),
    [open, setOpen] = useKept("open", main?.id),
    shown = plans.find((p) => p.id === open) || main;
  const keep = {
    savedPlans: state.savedPlans,
    activePlanId: planning(state).activePlanId,
  };
  const restore = () =>
    update((s) => ({
      ...s,
      savedPlans: keep.savedPlans,
      planning: { ...planning(s), activePlanId: keep.activePlanId },
    }));
  const setMain = (id) =>
    update((s) => ({
      ...s,
      planning: { ...planning(s), activePlanId: id },
    }));
  if (!main)
    return (
      <>
        <Hero
          grey
          title="저장한 로드맵"
          description="로드맵을 저장하면 여기에서 다시 볼 수 있습니다."
          aside={
            <>
              <p className="h-aside-label">대표 로드맵</p>
              <h2 className="h-aside-title" data-flow-to="">
                아직 비어 있어요
              </h2>
              <p className="h-aside-text">포트폴리오에 담길 계획입니다.</p>
            </>
          }
        />
        <div className="h-columns h-columns-near">
          <section className="h-saved-empty">
            <h2 className="h-heading">아직 저장한 로드맵이 없습니다.</h2>
            <p>
              현재 로드맵을 저장해 두면 나중에 바꾼 계획과 비교할 수 있습니다.
            </p>
            <Button
              kind="primary"
              onClick={() => {
                update(savePlan(state, advice));
                notify("대표 로드맵으로 저장했어요.");
              }}
            >
              현재 로드맵 저장하기
            </Button>
          </section>
        </div>
      </>
    );
  return (
    <>
      <Hero
        title="저장한 로드맵"
        description="저장한 계획을 보고 대표 로드맵을 골라 주세요."
        watch={main.id}
        aside={
          <>
            <p className="h-aside-label">대표 로드맵</p>
            <h2 className="h-aside-title" data-flow-to="">
              {main.label}
            </h2>
            <p className="h-aside-text">{planSummary(main)}</p>
          </>
        }
      />
      <div className="h-columns h-columns-near">
        <section>
          <div className="h-lined h-saved-list">
            {plans.map((p) => (
              <Row
                key={p.id}
                title={p.label}
                text={planSummary(p)}
                chosen={p.id === shown.id}
                end={p.id === main.id && <b>대표</b>}
                onClick={() => setOpen(p.id)}
              />
            ))}
          </div>
          <p className="h-foot h-foot-small">
            대표 로드맵은 포트폴리오에 담깁니다. 10개까지 저장할 수 있습니다.
          </p>
        </section>
        <Detail
          key={shown.id}
          plan={shown}
          state={state}
          main={shown.id === main.id}
          onMain={() => {
            setMain(shown.id);
            notify({
              text: "대표 로드맵을 바꿨어요.",
              action: { label: "되돌리기", run: () => setMain(main.id) },
            });
          }}
          onRename={(label) => {
            update((s) => ({
              ...s,
              savedPlans: s.savedPlans.map((p) =>
                p.id === shown.id ? { ...p, label } : p,
              ),
            }));
            notify("이름을 바꿨어요.");
          }}
          onRemove={() => {
            const next = state.savedPlans.filter((p) => p.id !== shown.id);
            update((s) => ({
              ...s,
              savedPlans: next,
              planning: {
                ...planning(s),
                activePlanId:
                  shown.id === main.id ? next.at(-1)?.id || "" : main.id,
              },
            }));
            setOpen(null);
            notify({
              text: `${shown.label}, 지웠어요.`,
              action: { label: "되돌리기", run: restore },
            });
          }}
        />
      </div>
    </>
  );
}
