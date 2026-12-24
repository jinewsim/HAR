import React, { createContext, useEffect, useRef, useState } from "react";
import { TRACKS, FIELDS, semesterName } from "../domain/engine.js";
import { studentContext } from "../domain/student-context.js";
import { VIEWS, fieldOf, menuFor, withRo } from "../view/student-view.js";
import Icon, { Logo } from "./Icon.jsx";

/* 스크롤을 내렸을 때 화면이 상단 바 아래에 이어 붙일 자리. 로드맵의 학기 줄이 쓴다. */
export const TopSlot = createContext(null);

function NavItem({ id, here, onGo }) {
  return (
    <li>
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
    </li>
  );
}
function Account({ state, session, onGo, onLogout }) {
  const c = studentContext(state),
    field = fieldOf(state),
    student = session.kind === "student";
  return (
    <div className="h-account h-glass" id="h-account">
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
  back,
  children,
}) {
  const menu = menuFor(state),
    parent = VIEWS[view].parent,
    here = parent || view,
    [slot, setSlot] = useState(null),
    [more, setMore] = useState(menu.more.includes(here)),
    [account, setAccount] = useState(false),
    [side, setSide] = useState(false),
    main = useRef(null),
    first = useRef(true),
    me = useRef(null);
  useEffect(() => {
    if (menu.more.includes(here)) setMore(true);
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
  const go = (id) => {
    setAccount(false);
    setSide(false);
    navigate(id);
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
              <NavItem key={id} id={id} here={here} onGo={go} />
            ))}
            <li>
              <button
                type="button"
                className="h-nav"
                aria-expanded={more}
                onClick={() => setMore(!more)}
              >
                <Icon name={more ? "up" : "down"} />
                더보기
              </button>
            </li>
            {more &&
              menu.more.map((id) => (
                <NavItem key={id} id={id} here={here} onGo={go} />
              ))}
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
                {parent && (
                  <button
                    type="button"
                    className="h-back"
                    aria-label={`${withRo(VIEWS[back || parent].title)} 돌아가기`}
                    onClick={() => go(back || parent)}
                  >
                    <Icon name="left" />
                  </button>
                )}
                <strong>{VIEWS[here].title}</strong>
                {ready && (
                  <button
                    type="button"
                    ref={me}
                    className="h-me"
                    aria-expanded={account}
                    aria-controls={account ? "h-account" : undefined}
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
            {account && (
              <Account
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
          <TopSlot.Provider value={slot}>{children}</TopSlot.Provider>
        </div>
      </main>
    </>
  );
}
