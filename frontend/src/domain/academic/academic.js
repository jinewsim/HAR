import { majorCategory } from "../recommendation/restrictions.js";
import { studentContext } from "../student-context.js";
import {
  COURSES,
  TRACKS,
  courseMap,
  membership,
  gradeValue,
  passedGrade,
  analyze,
  recommend,
} from "../engine.js";
import { OFFICIAL } from "../../data/official-data.js";
export function currentAcademicTerm(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
    }).formatToParts(now),
    year = Number(parts.find((p) => p.type === "year").value),
    month = Number(parts.find((p) => p.type === "month").value);
  return (
    String(year - (month < 3 ? 1 : 0)) + (month >= 3 && month <= 8 ? "1" : "2")
  );
}
export function pointStats(s, term = currentAcademicTerm()) {
  const entries = s.pointEntries || [],
    approved = entries.filter((p) => p.approved),
    pending = entries.filter((p) => !p.approved),
    baseline = s.pointBaseline || 0;
  const required =
    (s.entryYear || 2025) < 2016 ? 0 : s.entryType === "transfer" ? 400 : 800;
  const total = baseline + approved.reduce((n, p) => n + p.points, 0),
    byTerm = {};
  for (const p of approved) byTerm[p.term] = (byTerm[p.term] || 0) + p.points;
  const termIndex = (t) => Number(t.slice(0, 4)) * 2 + Number(t.slice(-1));
  const capFor = (t) =>
    s.semester + termIndex(t) - termIndex(term) === 8 ? 400 : 200;
  const current = byTerm[term] || 0,
    currentCap = capFor(term),
    carry = s.schoolPointCarry?.term === term ? s.schoolPointCarry.points : 0,
    previousTerm = term.endsWith("1")
      ? String(Number(term.slice(0, 4)) - 1) + "2"
      : term.slice(0, 4) + "1";
  return {
    required,
    total,
    remaining: Math.max(0, required - total),
    pending: pending.reduce((n, p) => n + p.points, 0),
    current,
    currentCap,
    currentTerm: term,
    carry,
    currentAvailable: Math.max(0, currentCap - current - carry),
    overLimit: Object.entries(byTerm)
      .filter(([t, p]) => p > capFor(t) + (t === previousTerm ? carry : 0))
      .map(([term, points]) => ({ term, points, cap: capFor(term) })),
    byTerm,
    baseline,
  };
}
export function pointPlan(s, plan = recommend(s)) {
  const p = pointStats(s);
  let remain = p.remaining;
  const terms = plan.terms.map((t, i) => {
    const cap =
      t.calendarTerm === p.currentTerm
        ? p.currentAvailable
        : t.semester === 8
          ? 400
          : 200;
    const target = Math.min(remain, Math.min(cap, Math.ceil(remain / (plan.terms.length - i))));
    remain -= target;
    return { semester: t.semester, term: t.calendarTerm, target, cap };
  });
  return { terms, unplanned: remain };
}
export function graduationStats(s, plan = recommend(s)) {
  const a = analyze(s),
    point = pointStats(s),
    old = (s.entryYear || 2025) < 2016,
    general = {
      ...(s.generalBreakdown || {
        required: 0,
        elective: 0,
        free: 0,
        areas: 0,
      }),
    };
  for (const record of s.records) {
    if (!passedGrade(record.grade)) continue;
    const key = { 교필: "required", 선필교: "elective", 자율: "free" }[
      record.category
    ];
    if (key) general[key] += courseMap.get(record.course)?.credits || 0;
  }
  const context = studentContext(s);
  const { primary, secondary } = context.enrolled ? context : plan;
  const singleMajor = primary === secondary;
  const graduationTracks = singleMajor ? [primary] : [primary, secondary];
  const major = graduationTracks.map((unit) => {
    const counts = { basic: 0, required: 0, elective: 0, total: 0 };
    const recorded = [];
    for (const r of s.records) {
      const c = courseMap.get(r.course);
      if (!c?.official || !passedGrade(r.grade) || (r.unit || c.unit) !== unit)
        continue;
      const cat = r.category || majorCategory(membership(c, unit)) || "전선";
      if (!["전기", "전필", "전선"].includes(cat)) continue;
      counts.total += c.credits;
      if (cat === "전기") counts.basic += c.credits;
      else if (cat === "전필") counts.required += c.credits;
      else counts.elective += c.credits;
      recorded.push(c.id);
    }
    return {
      unit,
      ...counts,
      recorded,
      goal: singleMajor ? 78 : 39,
      source:
        OFFICIAL.units[unit]?.sources.graduation?.[0]?.url ||
        OFFICIAL.meta.rules.graduation,
    };
  });
  const requirements = [
    {
      id: "total",
      name: "총 이수 학점",
      value: a.credits,
      target: old ? 140 : 130,
      unit: "학점",
      source: OFFICIAL.meta.rules.overall,
    },
    {
      id: "points",
      name: "비교과 포인트",
      value: point.total,
      target: point.required,
      unit: "pt",
      source: OFFICIAL.meta.rules.points,
    },
    {
      id: "gpa",
      name: "기록한 교과 평균 평점",
      value: a.gpa,
      target: 2,
      unit: "/ 4.5",
      source: OFFICIAL.meta.rules.graduation,
    },
  ];
  return {
    requirements,
    major,
    general,
    point,
    oldCohort: old,
    hasDetailedGeneral: (s.entryYear || 2025) >= 2024,
    legacyRecords: s.records.filter((r) => courseMap.get(r.course)?.legacy)
      .length,
    checks: s.graduationChecks || [],
    basis: "입력 기록 기준의 참고 현황. 학교 졸업사정을 대신하지 않습니다.",
  };
}
export function parsePointImport(text) {
  const rows = [];
  let row = [],
    cell = "",
    quoted = false;
  const sep = text.includes("\t") ? "\t" : ",";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === sep && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell.trim());
    rows.push(row);
  }
  if (quoted) throw Error("따옴표가 닫히지 않은 행이 있어요.");
  if (rows.length < 2) throw Error("열 제목과 한 개 이상의 내역이 필요해요.");
  if (rows.length > 1001)
    throw Error("한 번에 1,000개 이하의 내역을 가져올 수 있어요.");
  const headers = rows
    .shift()
    .map((x) => x.replace(/^\uFEFF/, "").replace(/\s/g, ""));
  const find = (names) => headers.findIndex((h) => names.includes(h));
  const nameAt = find(["활동명", "프로그램명", "프로그램", "name"]),
    pointsAt = find([
      "포인트",
      "취득포인트",
      "이수포인트",
      "승인포인트",
      "points",
    ]),
    termAt = find(["학년도학기", "학기", "term"]),
    yearAt = find(["학년도", "연도", "year"]),
    approvedAt = find(["승인여부", "상태", "이수상태", "approved"]);
  if (nameAt < 0 || pointsAt < 0 || termAt < 0)
    throw Error(
      "필수 열은 활동명, 포인트, 학기입니다. 학기는 20262 또는 학년도와 1·2학기를 나누어 입력해 주세요.",
    );
  return rows.map((r, i) => {
    const name = r[nameAt]?.trim(),
      points = Number(r[pointsAt]),
      raw = (r[termAt] || "").replace(/[^0-9]/g, ""),
      year = yearAt >= 0 ? (r[yearAt] || "").replace(/[^0-9]/g, "") : "";
    const term = raw.length === 1 && year.length === 4 ? year + raw : raw;
    const status = approvedAt < 0 ? "대기" : r[approvedAt] || "";
    const approved = [
      "승인",
      "승인완료",
      "이수",
      "이수완료",
      "확정",
      "true",
      "1",
    ].includes(status);
    if (
      !name ||
      name.length > 200 ||
      !Number.isFinite(points) ||
      points < 0 ||
      points > 200 ||
      !/^20\d{2}[12]$/.test(term)
    )
      throw Error(
        `${i + 2}행의 활동명·포인트·학기를 확인해 주세요. 프로그램당 0~200pt, 학기는 20262 형식입니다.`,
      );
    return { name, points, term, approved, source: "사용자 가져오기" };
  });
}
export const fingerprint = (p) =>
  p.ledgerKey
    ? `school-ledger|${p.ledgerKey}`
    : `${p.name.trim().replace(/\s+/g, " ")}|${p.term}|${p.points}`;
export function mergePointEntries(existing, incoming) {
  const seen = new Set(existing.map(fingerprint));
  const added = incoming
    .filter((p) => {
      const key = fingerprint(p);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((p, i) => ({ ...p, id: p.id || `point-${Date.now()}-${i}` }));
  return {
    entries: [...existing, ...added],
    added: added.length,
    duplicates: incoming.length - added.length,
  };
}
