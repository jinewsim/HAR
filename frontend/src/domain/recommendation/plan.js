import { JOBS, TRACKS, courseMap, membership, passedGrade } from "../core.js";
import { COLLEGES } from "../../data/catalog.js";
import { OFFICIAL } from "../../data/official-data.js";
import { recommendationTracks } from "../student-context.js";
import { analyze } from "../analysis/learning.js";
import { jobFocus, jobKeywords } from "./job-focus.js";
import {
  RESTRICTED_TEXT,
  majorCategory,
  restrictedCourse,
} from "./restrictions.js";
export function recommend(s) {
  const a = analyze(s),
    job = JOBS[s.job],
    keywords = jobKeywords(job);
  const { primary, secondary } = recommendationTracks(s, job);
  const singleMajor = primary === secondary;
  const preferred = singleMajor ? [primary] : [primary, secondary],
    done = new Set(a.completed),
    terms = [];
  const earned = Object.fromEntries(
    preferred.map((u) => [
      u,
      s.records
        .filter(
          (r) =>
            passedGrade(r.grade) &&
            courseMap.get(r.course)?.official &&
            (!r.category || ["전기", "전필", "전선"].includes(r.category)) &&
            (r.unit || courseMap.get(r.course)?.unit) === u &&
            !courseMap.get(r.course)?.legacy,
        )
        .reduce((n, r) => n + courseMap.get(r.course).credits, 0),
    ]),
  );
  const targets = Object.fromEntries(
      preferred.map((u) => [u, Math.max(singleMajor ? 78 : 39, earned[u])]),
    ),
    allocation = {};
  const candidates = OFFICIAL.courses.filter(
    (c) => c.units.some((u) => preferred.includes(u)) && !done.has(c.id),
  );
  const now = new Date(),
    today = now.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }),
    currentAcademicYear = now.getFullYear() - (now.getMonth() < 2 ? 1 : 0),
    entryYear = currentAcademicYear - Math.floor((s.semester - 1) / 2);
  const usedPrograms = new Set(s.activities.map((a) => a.program));
  const gradRequired = (c, u) =>
    (OFFICIAL.units[u]?.review?.graduationCoursePatterns || []).some((p) =>
      c.name
        .replace(/\s/g, "")
        .toLowerCase()
        .includes(p.replace(/\s/g, "").toLowerCase()),
    );
  const gradSatisfied = new Set(
    preferred.filter((u) =>
      s.records.some(
        (r) =>
          passedGrade(r.grade) &&
          courseMap.get(r.course)?.official &&
          (r.unit || courseMap.get(r.course)?.unit) === u &&
          gradRequired(courseMap.get(r.course), u),
      ),
    ),
  );
  const needsGrad = (c, u) => !gradSatisfied.has(u) && gradRequired(c, u);
  // 과목 ID가 달라도 이름이 같은 과목은 한 번만 추천한다(이미 이수한 과목 포함).
  const sameName = (c) => c.name.replace(/\s/g, "").toLowerCase();
  const takenNames = new Set(
    [...done]
      .map((id) => courseMap.get(id))
      .filter(Boolean)
      .map(sameName),
  );
  for (let sem = s.semester; sem <= 8; sem++) {
    const termYear = entryYear + Math.floor((sem - 1) / 2),
      season = sem % 2 ? 1 : 2,
      termCode = String(termYear) + season;
    let credits = 0;
    const selected = [],
      units = {};
    const choices = [];
    for (const c of candidates) {
      if (done.has(c.id)) continue;
      for (const unit of preferred) {
        if (
          !c.units.includes(unit) ||
          (earned[unit] >= targets[unit] && !needsGrad(c, unit))
        )
          continue;
        const m = membership(c, unit);
        if (
          !m ||
          m.year > Math.ceil(sem / 2) ||
          (m.semester && m.semester !== season)
        )
          continue;
        // 신청·선발 과목은 전공필수이거나 졸업필수일 때만 자동 배치한다.
        if (
          restrictedCourse(c) &&
          majorCategory(m) !== "전필" &&
          !needsGrad(c, unit)
        )
          continue;
        const priority =
          (needsGrad(c, unit) ? 5000 : 0) +
          (majorCategory(m) === "전필"
            ? 3000
            : majorCategory(m) === "전기"
              ? 2500
              : 1000) +
          c.skills.reduce((n, v, i) => n + v * a.gaps[i], 0) +
          (unit === primary ? 120 : 0) +
          (targets[unit] - earned[unit]) * 5 +
          jobFocus(c, keywords);
        choices.push({ c, unit, priority });
      }
    }
    choices.sort(
      (x, y) => y.priority - x.priority || x.c.code.localeCompare(y.c.code),
    );
    for (const { c, unit } of choices) {
      if (
        done.has(c.id) ||
        (earned[unit] >= targets[unit] && !needsGrad(c, unit)) ||
        credits + c.credits > s.creditLimit ||
        takenNames.has(sameName(c))
      )
        continue;
      if (gradSatisfied.has(unit) && gradRequired(c, unit)) continue;
      selected.push(c.id);
      takenNames.add(sameName(c));
      if (gradRequired(c, unit)) gradSatisfied.add(unit);
      units[c.id] = unit;
      allocation[c.id] = unit;
      credits += c.credits;
      earned[unit] += c.credits;
      done.add(c.id);
    }
    const programs = OFFICIAL.programs
      .filter(
        (p) =>
          !usedPrograms.has(p.id) &&
          p.start &&
          p.deadline >= today &&
          (!p.end || p.end >= today) &&
          (preferred.some((u) => TRACKS[u].field === p.track) ||
            p.track === "all") &&
          Number(p.start.slice(0, 4)) -
            (Number(p.start.slice(5, 7)) < 3 ? 1 : 0) ===
            termYear &&
          (Number(p.start.slice(5, 7)) >= 3 && Number(p.start.slice(5, 7)) <= 8
            ? 1
            : 2) === season &&
          !COLLEGES.some(
            (college) =>
              p.institution.includes(college) &&
              !preferred.some((u) => TRACKS[u].college === college),
          ) &&
          (!/외국인|유학생/.test(p.name) ||
            preferred.some((u) => TRACKS[u].special?.includes("외국인"))),
      )
      .sort((x, y) => (y.points || 0) - (x.points || 0));
    const program = programs[0]?.id;
    if (program) usedPrograms.add(program);
    terms.push({
      semester: sem,
      calendarTerm: termCode,
      credits,
      courses: selected,
      units,
      ...(program ? { program } : {}),
    });
  }
  const shortfalls = preferred
    .filter((u) => earned[u] < targets[u])
    .map((unit) => ({ unit, credits: targets[unit] - earned[unit] }));
  const remaining = candidates
    .filter(
      (c) =>
        !done.has(c.id) &&
        c.units.some((u) => shortfalls.some((s) => s.unit === u)),
    )
    .map((c) => c.id);
  const placedIn = new Map(
    terms.flatMap((t) => t.courses.map((id) => [id, t.semester])),
  );
  const restricted = candidates
    .filter(
      (c) => restrictedCourse(c) && (!done.has(c.id) || placedIn.has(c.id)),
    )
    .map((c) => ({
      course: c.id,
      semester: placedIn.get(c.id) ?? null,
      placed: placedIn.has(c.id),
      text: RESTRICTED_TEXT[placedIn.has(c.id) ? "placed" : "excluded"],
    }));
  return {
    primary,
    secondary,
    terms,
    remaining,
    restricted,
    shortfalls,
    allocation,
    totalCredits: terms.reduce((n, t) => n + t.credits, 0),
    courseBasis: "official",
    note: "공식 교과·권장 학년/학기를 참고한 계획. 미래 개설, 선수조건, 이수 인정은 학교 확인 필요.",
  };
}
