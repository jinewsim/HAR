import React, { createContext, useEffect, useRef, useState } from "react";
import { useLayer } from "../state/useRoute.js";
import { Reveal, useOpen } from "./parts.jsx";
import { TRACKS, FIELDS, semesterName } from "../domain/engine.js";
import { studentContext } from "../domain/student-context.js";
import {
  VIEWS,
  fieldOf,
  menuFor,
  parentOf,
  submenuOf,
  withRo,
} from "../view/student-view.js";
import { FlowLayer } from "./Flow.jsx";
import Icon, { Logo } from "./Icon.jsx";

/* 스크롤을 내렸을 때 화면이 상단 바 아래에 이어 붙일 자리. 로드맵의 학기 줄이 쓴다. */
export const TopSlot = createContext(null);
/* 화면 이름의 왼쪽 자리. 한 화면 안에서 단계가 나뉘는 직무 준비가 뒤로 가는 화살표를 넣는다. */
export const LeadSlot = createContext(null);

/* 하위 화면이 있는 메뉴는 오른쪽 화살표로 펼친다. 이름을 누르면 그 화면으로 간다. */
function NavItem({ id, here, view, onGo, sub = [], open, onToggle }) {
  return (
    <li className={sub.length ? "h-has-sub" : ""}>
      <a
        className="h-nav"
        href={`#${id}`}
        aria-current={here === id ? "page" : undefined}
        onClick={(e) => {
          e.preventDefault();
          onGo(id);
        }}
      >
        <Icon name={VIEWS[id].icon} />
        {VIEWS[id].title}
      </a>
      {sub.length > 0 && (
        <button
          type="button"
          className="h-sub-toggle"
          aria-expanded={open}
          aria-label={`${VIEWS[id].title} 상세 메뉴`}
          onClick={onToggle}
        >
          <Icon name="down" size={16} />
        </button>
      )}
      {sub.length > 0 && (
        <Reveal open={open}>
          <ul className="h-sub">
            {sub.map(([to, title]) => (
              <li key={to}>
                <a
                  href={`#${to}`}
                  aria-current={view === to ? "page" : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    onGo(to);
                  }}
                >
                  {title}
                </a>
              </li>
            ))}
          </ul>
        </Reveal>
      )}
    </li>
  );
}
function Account({ open, state, session, onGo, onLogout }) {
  const c = studentContext(state),
    field = fieldOf(state),
    student = session.kind === "student";
  return (
    <div className={`h-account h-glass ${open ? "h-open" : ""}`} id="h-account">
      <div>
        <h2>
          {state.name}
          {(student || state.demo) && <span className="h-mark">예시 기록</span>}
        </h2>
        <p>
          {[state.homeUnit, semesterName(state.semester)]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {c.enrolled && (
          <p>
            <b>
              {TRACKS[c.primary].name} + {TRACKS[c.secondary].name}
            </b>
          </p>
        )}
        {c.firstYear && field && (
          <p>
            관심 분야 <b>{FIELDS[field].name}</b>
          </p>
        )}
      </div>
      <ul>
        <li>
          <button type="button" onClick={() => onGo("profile")}>
            <span>
              <b>학업 프로필</b>
              {student
                ? "내 정보를 조회할 때."
                : c.firstYear
                  ? "내 정보를 수정할 때."
                  : "내 정보와 트랙을 수정할 때."}
            </span>
            <Icon name="right" />
          </button>
        </li>
        <li>
          {student ? (
            <button type="button" onClick={onLogout}>
              <span>
                <b>로그아웃</b>다른 학생으로 바꿀 때.
              </span>
            </button>
          ) : (
            <button type="button" onClick={() => onGo("login")}>
              <span>
                <b>로그인</b>가상 학생의 기록을 볼 때.
              </span>
            </button>
          )}
        </li>
      </ul>
    </div>
  );
}
export default function Layout({
  state,
  view,
  navigate,
  session,
  onLogout,
  storageError,
  ready = true,
  up,
  onUp,
  children,
}) {
  const menu = menuFor(state),
    parent = parentOf(view, state),
    here = parent || view,
    [slot, setSlot] = useState(null),
    [lead, setLead] = useState(null),
    [more, setMore] = useState(menu.more.includes(here)),
    [groups, toggleGroup, setGroups] = useOpen([here]),
    [account, setAccount] = useState(false),
    [side, setSide] = useState(false),
    main = useRef(null),
    first = useRef(true),
    me = useRef(null);
  useEffect(() => {
    if (menu.more.includes(here)) setMore(true);
    // 지금 있는 메뉴를 펼친다. 이미 펼쳐 둔 다른 메뉴는 접지 않는다.
    setGroups((list) => (list.includes(here) ? list : [...list, here]));
    setAccount(false);
    setSide(false);
    if (first.current) first.current = false;
    else main.current.focus({ preventScroll: true });
  }, [view]);
  useEffect(() => {
    if (!account && !side) return;
    const key = (e) => {
        if (e.key !== "Escape") return;
        setAccount(false);
        setSide(false);
        me.current?.focus();
      },
      away = (e) => {
        if (!e.target.closest("#h-account,.h-me")) setAccount(false);
      };
    addEventListener("keydown", key);
    addEventListener("pointerdown", away);
    return () => {
      removeEventListener("keydown", key);
      removeEventListener("pointerdown", away);
    };
  }, [account, side]);
  // 휴대폰에서 뒤로 가면 메뉴만 닫힌다.
  useLayer(side, () => setSide(false));
  const go = (id) => {
    setAccount(false);
    setSide(false);
    navigate(id, null, { menu: true });
  };
  return (
    <>
      <aside className={`h-side ${side ? "h-open" : ""}`}>
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            go("home");
          }}
          aria-label="HAR 홈"
        >
          <Logo />
        </a>
        <nav aria-label="주 메뉴">
          <ul>
            {menu.main.map((id) => (
              <NavItem
                key={id}
                id={id}
                here={here}
                view={view}
                onGo={go}
                sub={submenuOf(id, state)}
                open={groups.includes(id)}
                onToggle={() => toggleGroup(id)}
              />
            ))}
            <li className="h-more-item">
              <button
                type="button"
                className="h-nav-more"
                aria-expanded={more}
                onClick={() => setMore(!more)}
              >
                더보기
                <Icon name="down" size={16} />
              </button>
              <Reveal open={more}>
                <ul className="h-rest">
                  {menu.more.map((id) => (
                    <NavItem key={id} id={id} here={here} onGo={go} />
                  ))}
                </ul>
              </Reveal>
            </li>
          </ul>
        </nav>
      </aside>
      {side && <div className="h-shade" onClick={() => setSide(false)} />}
      <main className="h-main" ref={main} tabIndex={-1}>
        <div className="h-wrap">
          <div className="h-topwrap">
            <header className="h-top h-glass">
              <div className="h-bar">
                <button
                  type="button"
                  className="h-menu-button"
                  aria-label="메뉴 열기"
                  aria-expanded={side}
                  onClick={() => setSide(true)}
                >
                  <Icon name="menu" />
                </button>
                {/* 메뉴가 접히는 좁은 창에서도 어디서든 홈으로 간다. */}
                <a
                  href="#home"
                  className="h-top-logo"
                  aria-label="홈으로 가기"
                  onClick={(e) => {
                    e.preventDefault();
                    go("home");
                  }}
                >
                  <Logo />
                </a>
                {!up && <span className="h-lead" ref={setLead} />}
                {up && (
                  <button
                    type="button"
                    className="h-back"
                    aria-label={`${withRo(VIEWS[up].title)} 돌아가기`}
                    onClick={onUp}
                  >
                    <Icon name="left" />
                  </button>
                )}
                <strong>{VIEWS[up || here].title}</strong>
                {ready && (
                  <button
                    type="button"
                    ref={me}
                    className="h-me"
                    aria-expanded={account}
                    aria-controls="h-account"
                    onClick={() => setAccount(!account)}
                  >
                    <small>{semesterName(state.semester)}</small>
                    {state.name}
                    <Icon name="down" />
                  </button>
                )}
              </div>
              <div ref={setSlot} />
            </header>
            {ready && (
              <Account
                open={account}
                state={state}
                session={session}
                onGo={go}
                onLogout={() => {
                  setAccount(false);
                  onLogout();
                }}
              />
            )}
          </div>
          {storageError && (
            <p className="h-notice" role="alert">
              브라우저 저장 공간이 부족해 기록을 저장하지 못했습니다. 학업
              프로필에서 기록을 파일로 저장해 주세요.
            </p>
          )}
          <LeadSlot.Provider value={lead}>
            <TopSlot.Provider value={slot}>
              <div className="h-flow-page">
                <FlowLayer />
                {children}
              </div>
            </TopSlot.Provider>
          </LeadSlot.Provider>
        </div>
      </main>
    </>
  );
}
