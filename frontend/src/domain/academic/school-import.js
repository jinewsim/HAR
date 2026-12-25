import { studentContext } from "../student-context.js";
import { OFFICIAL } from "../../data/official-data.js";
import {
  courseMap,
  membership,
  registerSchoolCourses,
  validateState,
} from "../engine.js";
import { validateSchoolCapture, schoolClean } from "./school-parser.js";
import { mergePointEntries } from "./academic.js";
import { majorCategory } from "../recommendation/restrictions.js";
const schoolNameKey = (s) =>
  schoolClean(s)
    .toLowerCase()
    .replace(/[\s·ㆍ\-()]/g, "");
export function schoolStableId(s) {
  let n = 2166136261;
  for (const c of s) {
    n ^= c.charCodeAt(0);
    n = Math.imul(n, 16777619);
  }
  return (n >>> 0).toString(16);
}
export function prepareSchoolImport(raw, state, defaultTerm = "") {
  const academicContext = studentContext(state);
  if (academicContext.enrolled)
    state = {
      ...state,
      track: academicContext.primary,
      secondaryTrack: academicContext.secondary,
    };

  const packet = validateSchoolCapture(raw),
    entryYear = state.entryYear || 2025;
  const orderedTerms = [
      ...new Set(packet.courses.map((r) => r.term).filter(Boolean)),
    ].sort(),
    termPosition = (t) => Number(t.slice(0, 4)) * 2 + Number(t.slice(-1)),
    hasCalendarGap = orderedTerms.some(
      (t, i) =>
        i > 0 && termPosition(t) - termPosition(orderedTerms[i - 1]) > 1,
    );
  const sequential = hasCalendarGap && orderedTerms.length <= 8;
  if (sequential)
    packet.issues.push(
      "달력 연도에 공백이 있어 이수 학기 순서로 재학 학기를 배정했어요. 휴학·계절학기 이력과 대조해 주세요.",
    );
  const rows = packet.courses.map((r, i) => {
    const exact = r.code
        ? OFFICIAL.courses.find((c) => c.code === r.code)
        : null,
      names = OFFICIAL.courses.filter(
        (c) => schoolNameKey(c.name) === schoolNameKey(r.name),
      ),
      matched = exact || (!r.code && names.length === 1 ? names[0] : null),
      conflict = !!matched && matched.credits !== r.credits;
    const official = matched && !conflict ? matched : null,
      key = r.code || schoolNameKey(r.name),
      id = official?.id || "school-" + schoolStableId(key),
      term = r.term || defaultTerm,
      computed = sequential
        ? orderedTerms.indexOf(term) + 1
        : term
          ? (Number(term.slice(0, 4)) - entryYear) * 2 + Number(term.slice(-1))
          : 0,
      semester = computed >= 1 && computed <= 8 ? computed : state.semester;
    const warning = [
      !r.term ? "학기 확인 필요" : "",
      conflict ? "공식 목록과 학점이 달라 별도 이력으로 보관" : "",
      !official ? "가져온 교과 · 전공 인정은 별도 확인" : "",
      computed < 1 || computed > 8 ? "재학 학기 확인 필요" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const allocated =
      r.trackOrder === 1
        ? state.track
        : r.trackOrder === 2
          ? state.secondaryTrack
          : null;
    const unit =
      official && ["전기", "전필", "전선"].includes(r.category)
        ? allocated && official.units.includes(allocated)
          ? allocated
          : official.units.includes(state.track)
            ? state.track
            : official.units.includes(state.secondaryTrack)
              ? state.secondaryTrack
              : official.units[0]
        : null;
    return {
      ...r,
      term,
      semester,
      course: id,
      unit,
      official: !!official,
      warning,
      key: "c" + i,
      selected: true,
      custom: official
        ? null
        : {
            id,
            code: r.code,
            name: r.name,
            credits: r.credits,
            source: packet.source,
          },
      category:
        r.category || majorCategory(membership(official || {}, unit)) || "일선",
    };
  });
  // Repeated attempts require one explicit choice; preselect only the latest calendar term.
  const groups = new Map();
  for (const r of rows) {
    if (!groups.has(r.course)) groups.set(r.course, []);
    groups.get(r.course).push(r);
  }
  for (const same of groups.values())
    if (same.length > 1) {
      same.sort((a, b) => b.term.localeCompare(a.term));
      for (const [i, r] of same.entries()) {
        r.selected = i === 0;
        r.warning += " · 동일 과목 여러 내역: 반영할 한 건 확인";
      }
    }
  return {
    packet,
    courses: rows,
    points: packet.points.map((r, i) => ({
      ...r,
      key: "p" + i,
      term: r.term || defaultTerm,
      selected: !["반려", "취소", "미승인"].includes(r.status),
    })),
  };
}
export function applySchoolImport(state, draft, options = {}) {
  if (draft.packet.sample)
    throw Error("체험용 내역은 실제 학습 기록에 적용할 수 없어요.");
  const copy = JSON.parse(JSON.stringify(state)),
    courses = draft.courses.filter((r) => r.selected),
    points = draft.points.filter((r) => r.selected),
    seen = new Set();
  if (!courses.length && !points.length)
    throw Error("가져올 항목을 한 개 이상 선택해 주세요.");
  if (options.replaceCourses && courses.length) {
    copy.records = [];
    copy.generalCredits = 0;
    copy.generalBreakdown = { required: 0, elective: 0, free: 0, areas: 0 };
    copy.schoolCourses = [];
    copy.checked = [];
  }
  const custom = new Map((copy.schoolCourses || []).map((c) => [c.id, c]));
  let added = 0,
    updated = 0,
    skipped = 0;
  for (const r of courses) {
    if (seen.has(r.course))
      throw Error("동일한 과목은 반영할 내역 한 개만 선택해 주세요.");
    seen.add(r.course);
    if (
      !Number.isInteger(r.semester) ||
      r.semester < 1 ||
      r.semester > 8 ||
      !/^20\d{2}[12]$/.test(r.term)
    )
      throw Error(`${r.name}의 학기와 재학 학기를 확인해 주세요.`);
    if (r.requiresTrackReview && !r.unit)
      throw Error(
        `${r.name}의 인정 트랙을 학교 내역과 대조해 선택하거나 재학 트랙을 먼저 등록해 주세요.`,
      );
    const index = copy.records.findIndex((x) => x.course === r.course);
    if (index >= 0 && !options.updateExisting) {
      skipped++;
      continue;
    }
    if (r.custom) custom.set(r.custom.id, r.custom);
    const record = {
      id:
        index >= 0
          ? copy.records[index].id
          : "school-record-" + crypto.randomUUID(),
      course: r.course,
      grade: r.grade,
      semester: r.semester,
      hours: index >= 0 ? copy.records[index].hours : 0,
      category: r.category,
      schoolTerm: r.term,
      source: draft.packet.source,
      ...(r.unit ? { unit: r.unit } : {}),
    };
    if (index >= 0) {
      copy.records[index] = record;
      updated++;
    } else {
      copy.records.push(record);
      added++;
    }
    copy.semester = Math.max(copy.semester, r.semester);
  }
  copy.schoolCourses = [...custom.values()];
  for (const r of points)
    if (!/^20\d{2}[12]$/.test(r.term))
      throw Error(`${r.name}의 인정 학기를 확인해 주세요.`);
  const pointResult = mergePointEntries(
    copy.pointEntries || [],
    points.map((r) => ({
      name: r.name,
      points: r.points,
      term: r.term,
      approved: r.approved,
      ledgerKey: r.ledgerKey || "",
      source: draft.packet.source,
    })),
  );
  copy.pointEntries = pointResult.entries;
  if (draft.packet.pointCarry && points.length)
    copy.schoolPointCarry = draft.packet.pointCarry;
  copy.demo = false;
  copy.version = 3;
  copy.schoolImports = [
    {
      at: new Date().toISOString(),
      source: draft.packet.source,
      courses: added + updated,
      points: pointResult.added,
    },
    ...(copy.schoolImports || []),
  ].slice(0, 10);
  if (!validateState(copy))
    throw Error(
      "이력 형식이 맞지 않아 반영하지 않았어요. 학기·과목·포인트를 확인해 주세요.",
    );
  registerSchoolCourses(copy.schoolCourses);
  return {
    state: copy,
    added,
    updated,
    skipped,
    points: pointResult.added,
    pointDuplicates: pointResult.duplicates,
  };
}
