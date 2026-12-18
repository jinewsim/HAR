import { useState, useEffect, useMemo } from "react";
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
export function useHarState() {
  const [state, setState] = useState(load),
    [storageError, setStorageError] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [state]);
  const update = (next) => {
    const result = typeof next === "function" ? next(state) : next;
    if (!validateState(result))
      throw Error("학업 기록의 필수 값·인정 트랙·재학 학기를 확인해 주세요.");
    setState(result);
  };
  return { state, update, storageError };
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
