import React, { useRef, useState } from "react";
import Icon, { Logo } from "../components/Icon.jsx";
import LoginFlow from "../components/LoginFlow.jsx";
import Select from "../components/Select.jsx";
import { Button } from "../components/ui.jsx";
import { STUDENTS } from "../state/useHarState.js";

const NOTICE = {
  LOGIN_THROTTLED: [
    "여러 번 틀려서 잠시 잠갔어요.",
    "1분쯤 뒤에 다시 해 주세요.",
  ],
  down: [
    "로그인 서버에 연결하지 못했습니다.",
    "서버를 확인한 뒤 다시 시도해 주세요.",
  ],
};
export default function Login({ session, navigate }) {
  const intro = useRef(null),
    input = useRef(null),
    // 로그인이 만료되었으면 쓰던 학생을 그대로 골라 둔다.
    [id, setId] = useState(
      (session.status === "expired" && session.last) || STUDENTS[0].id,
    ),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    expired = session.status === "expired";
  async function submit(e) {
    e.preventDefault();
    if (!password) {
      setError("empty");
      input.current.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      await session.login(id, password);
      navigate("home", null, { replace: true });
    } catch (problem) {
      setBusy(false);
      setPassword("");
      setError(
        problem.status === 401 || problem.status === 400
          ? "wrong"
          : problem.code === "LOGIN_THROTTLED"
            ? problem.code
            : "down",
      );
      input.current?.focus();
    }
  }
  const field = error === "wrong" || error === "empty";
  const warn = NOTICE[error];
  const note =
    warn ||
    (expired && !error
      ? [
          "30분 동안 쓰지 않아 로그아웃되었습니다.",
          "저장한 기록은 그대로 유지됩니다.",
        ]
      : null);
  return (
    <div className="h-login h-new">
      <LoginFlow intro={intro} />
      <a
        className="h-login-logo"
        href="#home"
        aria-label="HAR 홈"
        onClick={(e) => {
          e.preventDefault();
          navigate("home");
        }}
      >
        <Logo />
      </a>
      <main>
        <div className="h-login-intro" ref={intro}>
          <h1>
            지나온 학기를 돌아보며
            <br />
            다음 길을 함께 찾아볼까요?
          </h1>
          <p>들은 과목과 활동을 HAR이 분석해 앞으로 갈 길을 알려 드릴게요.</p>
        </div>
        <form className="h-login-card h-glass" onSubmit={submit} noValidate>
          <h2>{expired ? "다시 로그인해 주세요" : "로그인"}</h2>
          <p>가상 학생으로 로그인할 수 있습니다.</p>
          {note && (
            <p
              className={`h-login-note ${warn ? "h-warn" : ""}`}
              role={warn ? "alert" : undefined}
            >
              <Icon name="alert" />
              <span>
                {note[0]}
                <br />
                {note[1]}
              </span>
            </p>
          )}
          <div className="h-field">
            <span>가상 학생</span>
            <Select
              label="가상 학생"
              value={id}
              onChange={setId}
              options={STUDENTS.map((s) => ({ value: s.id, label: s.label }))}
            />
          </div>
          <label className="h-field">
            <span>비밀번호</span>
            <input
              ref={input}
              className="h-input"
              type="password"
              name="demo-password"
              autoComplete="off"
              maxLength={72}
              value={password}
              aria-invalid={field || undefined}
              aria-describedby="h-login-help"
              onChange={(e) => {
                setPassword(e.target.value);
                if (field) setError("");
              }}
            />
          </label>
          <small
            id="h-login-help"
            className={`h-help ${field ? "h-bad" : ""}`}
            role={field ? "alert" : undefined}
          >
            {error === "wrong"
              ? "비밀번호를 확인해 주세요."
              : error === "empty"
                ? "비밀번호를 입력해 주세요."
                : "학교 포털 비밀번호는 넣지 마세요."}
          </small>
          <Button kind="primary" type="submit" disabled={busy}>
            {busy ? "로그인하는 중" : "로그인"}
          </Button>
          <small className="h-help">
            30분 동안 쓰지 않으면 자동으로 로그아웃됩니다.
          </small>
        </form>
      </main>
    </div>
  );
}
