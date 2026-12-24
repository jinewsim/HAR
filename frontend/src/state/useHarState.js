import { useState, useEffect, useMemo, useRef } from "react";
import {
  defaultState,
  validateState,
  registerSchoolCourses,
  analyze,
  recommend,
  projected,
} from "../domain/engine.js";
import { graduationStats, pointStats, pointPlan } from "../domain/academic/academic.js";
import { api } from "../api/client.js";
export const STORAGE_KEY = "har-academic-replay-v2";
function load() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (validateState(value))
      return { ...defaultState(), ...value, version: 3 };
  } catch {}
  return defaultState();
}

/* 가상 학생. 화면 구성이 학년마다 달라서 학년을 함께 적는다. */
export const STUDENTS = [
  { id: "it", name: "학생 A", label: "학생 A · 2학년 빅데이터" },
  { id: "business", name: "학생 B", label: "학생 B · 2학년 기업경영" },
  { id: "design", name: "학생 C", label: "학생 C · 2학년 시각디자인" },
  { id: "freshman", name: "학생 D", label: "학생 D · 1학년 트랙 탐색" },
  { id: "junior", name: "학생 E", label: "학생 E · 3학년 웹공학" },
  { id: "senior", name: "학생 F", label: "학생 F · 4학년 기업경영" },
];
/* 로그인한 학생의 프로필은 서버가 바꾸지 못하게 한다. 예전 화면이 함께 고치는 값은 되돌려 놓고 보낸다. */
const FIXED = [
  "version",
  "demo",
  "name",
  "semester",
  "entryYear",
  "entryType",
  "expectedGraduation",
  "homeUnit",
  "enrollment",
  "creditLimit",
  "generalCredits",
  "generalBreakdown",
  "pointBaseline",
  "graduationChecks",
  "schoolCourses",
  "schoolImports",
  "schoolPointCarry",
];
export function keepProfile(next, saved) {
  const result = { ...next };
  for (const key of FIXED)
    if (saved[key] === undefined) delete result[key];
    else result[key] = saved[key];
  return result;
}
const SESSION_KEY = "har-student";
function remembered() {
  try {
    const value = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
    return STUDENTS.some((s) => s.id === value?.id) ? value : null;
  } catch {
    return null;
  }
}
function remember(value) {
  try {
    if (value) sessionStorage.setItem(SESSION_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {}
}

/* 기록은 두 가지다. 로그인하지 않으면 이 브라우저에 저장한 기록을, 로그인하면 서버의 가상 학생 기록을 쓴다.
   학생 기록은 브라우저의 기록을 덮어쓰지 않는다.
   status: local | loading | student | failed | expired */
export function useHarState() {
  const [local, setLocal] = useState(load),
    [student, setStudent] = useState(null),
    [status, setStatus] = useState(() => (remembered() ? "loading" : "local")),
    [problem, setProblem] = useState(null),
    [storageError, setStorageError] = useState(false),
    server = useRef({}),
    last = useRef(null),
    state = student?.state || local,
    current = useRef(state);
  current.current = state;
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(local));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [local]);
  useEffect(() => {
    const known = remembered();
    if (known) open(known.id).catch(() => {});
  }, []);

  function close(next) {
    last.current = server.current.id || remembered()?.id || last.current;
    remember(null);
    server.current = {};
    setStudent(null);
    setProblem(null);
    setStatus(next);
  }
  async function open(id) {
    setStatus("loading");
    setProblem(null);
    try {
      const data = await api.records(id);
      if (!validateState(data.state)) throw Error("INVALID_STATE");
      server.current = { id, revision: data.revision, saved: data.state };
      remember({ id, semester: data.state.semester });
      setStudent({ id, state: data.state });
      setStatus("student");
    } catch (error) {
      if (error.status === 401) close("expired");
      else setStatus("failed");
      throw error;
    }
  }
  /* 한 번에 하나씩 보낸다. 보내는 동안 바뀐 내용은 마지막 것만 이어서 보낸다. */
  async function send() {
    const s = server.current;
    if (s.busy || !s.next) return;
    const sending = s.next;
    s.busy = true;
    s.next = null;
    try {
      const data = await api.saveRecords(s.id, s.revision, sending);
      s.revision = data.revision;
      s.saved = sending;
      s.busy = false;
      if (s === server.current) send();
    } catch (error) {
      s.busy = false;
      if (s !== server.current) return;
      if (error.status === 401) close("expired");
      else if (error.status === 422) {
        s.next = null;
        setStudent({ id: s.id, state: s.saved });
        setProblem({ kind: "rejected" });
      } else {
        s.next ||= sending;
        setProblem({ kind: error.status === 409 ? "conflict" : "unsaved" });
      }
    }
  }
  const update = (next) => {
    let result = typeof next === "function" ? next(current.current) : next;
    if (student) result = keepProfile(result, server.current.saved);
    if (!validateState(result))
      throw Error("학업 기록의 필수 값·인정 트랙·재학 학기를 확인해 주세요.");
    current.current = result;
    if (student) {
      setStudent({ id: student.id, state: result });
      server.current.next = result;
      send();
    } else setLocal(result);
  };
  const known = status === "loading" || status === "failed" ? remembered() : null;
  return {
    state: known?.semester ? { ...state, semester: known.semester } : state,
    update,
    storageError,
    session: {
      status,
      kind: student ? "student" : "local",
      student: STUDENTS.find((s) => s.id === student?.id),
      last: last.current,
      problem,
      clearProblem: () => setProblem(null),
      resend: () => {
        setProblem(null);
        send();
      },
      reload: () =>
        open(server.current.id || remembered()?.id).catch(() => {}),
      async login(id, password) {
        await api.login(id, password);
        remember({ id });
        await open(id);
      },
      // 만료 안내를 보고 로그인하지 않기로 하면 이 브라우저의 기록으로 돌아간다.
      dismiss: () => close("local"),
      logout() {
        api.logout().catch(() => {});
        close("local");
      },
    },
  };
}
export function useAdvice(state) {
  const [backend, setBackend] = useState(false),
    [remote, setRemote] = useState(null);
  const key = JSON.stringify(state);
  const local = useMemo(() => {
    registerSchoolCourses(state.schoolCourses || []);
    const analysis = analyze(state),
      roadmap = recommend(state);
    return {
      analysis,
      roadmap,
      graduation: graduationStats(state, roadmap),
      points: pointStats(state),
      pointPlan: pointPlan(state, roadmap),
      projection: projected(state, roadmap),
    };
  }, [state]);
  useEffect(() => {
    if (!["127.0.0.1", "localhost"].includes(location.hostname)) return;
    let active = true;
    api
      .health()
      .then((data) => {
        if (active && data.service === "har-backend") setBackend(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!backend) return;
    const controller = new AbortController();
    const timer = setTimeout(
      () =>
        api
          .advice(state, controller.signal)
          .then((data) => {
            data.analysis.completed = new Set(data.analysis.completed);
            data.projection.completed = new Set(data.projection.completed);
            setRemote({ key, data });
          })
          .catch(() => {}),
      250,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [backend, key]);
  return remote?.key === key ? remote.data : local;
}
