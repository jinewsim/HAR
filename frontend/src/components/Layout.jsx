import StudentContextBanner from "./StudentContextBanner.jsx";
import React, { useState } from "react";
import { pages } from "./Common.jsx";
export default function Layout({
  state,
  view,
  navigate,
  onProfile,
  storageError,
  children,
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="주 메뉴">
        <a href="#dashboard" className="brand" aria-label="HAR 대시보드">
          <span className="brand-name">
            HAR<span style={{ color: "#81addd" }}>.</span>
          </span>
        </a>
        <p className="brand-caption">HSU ACADEMIC REPLAY</p>
        <p className="nav-label">MY ACADEMIC JOURNEY</p>
        <nav className="nav">
          {Object.entries(pages).map(([id, title], i) => (
            <button
              key={id}
              className={`nav-item ${view === id ? "active" : ""}`}
              aria-current={view === id ? "page" : undefined}
              onClick={() => {
                navigate(id);
                setOpen(false);
              }}
            >
              <span className="nav-glyph">
                {["◫", "↺", "◎", "▤", "▣", "▥", "▧", "⇄"][i]}
              </span>
              <span>{title}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <div className="note-title">작은 배움이 모여, 큰 가능성으로</div>
            <p>
              나의 속도로 채워가는
              <br />
              오직 나만의 성장 지도.
            </p>
          </div>
          <div className="side-footer">
            <span className="school-seal">HSU</span>
            <div className="school-name">
              한성대학교<small>학생을 위한 학업 설계 프로토타입</small>
            </div>
          </div>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button mobile-menu"
              aria-label="메뉴 열기"
              onClick={() => setOpen(!open)}
            >
              ☰
            </button>
            <div className="breadcrumb">
              MY SPACE · <strong>{pages[view]}</strong>
            </div>
          </div>
          <div className="topbar-right">
            <span className="demo-badge">HSU ACADEMIC WORKSPACE</span>
            <button
              className="profile-btn"
              onClick={onProfile}
              aria-label={`${state.name} 프로필 설정`}
            >
              <span className="avatar">{state.name.slice(-2)}</span>
              {state.name}
            </button>
          </div>
        </header>
        <div className="content fade-in">
          <StudentContextBanner state={state} onProfile={onProfile} />
          {children}
          <footer className="footer">
            <span>© 2026 HAR · HSU Academic Replay</span>
            <span>
              {storageError
                ? "브라우저 저장 공간을 확인해 주세요."
                : "학습 기록은 이 브라우저에 저장됩니다."}
            </span>
          </footer>
        </div>
      </main>
    </>
  );
}
