import { TRACKS } from "../core.js";

// 팀 자체 기준(학교 자료 아님): 과목명에 목표 직무 이름이나 직무 대표 트랙 키워드가 있으면
// 같은 이수 구분 안에서 먼저 추천한다. 전필·졸업필수·학점 상한보다 앞서지 않는다.
// backend RoadmapPlanner.jobKeywords/jobFocus와 같은 규칙이다.
export const JOB_FOCUS_WEIGHT = [300, 150];
const ROLE_WORDS = new Set([
  "엔지니어",
  "기획자",
  "전문가",
  "분석가",
  "개발자",
  "담당자",
  "디자이너",
  "사업개발자",
  "md",
]);
const normalize = (text) => text.replace(/\s/g, "").toLowerCase();

export function jobKeywords(job) {
  const words = new Map();
  const add = (text, rank) => {
    const word = normalize(text);
    if (word.length >= 2 && !ROLE_WORDS.has(word) && !words.has(word))
      words.set(word, rank);
  };
  for (const part of (job?.name || "").split(/[·,/\s]+/)) add(part, 0);
  (job?.tracks || []).forEach((id, index) => {
    for (const part of (TRACKS[id]?.keywords || "").split(/[·,/]+/))
      add(part, index === 0 ? 0 : 1);
  });
  return [...words].map(([word, rank]) => ({ word, rank }));
}

export function jobFocus(course, keywords) {
  const name = normalize(course?.name || "");
  let rank = JOB_FOCUS_WEIGHT.length;
  for (const k of keywords)
    if (name.includes(k.word)) rank = Math.min(rank, k.rank);
  return JOB_FOCUS_WEIGHT[rank] || 0;
}
