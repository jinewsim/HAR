// 학교에서 복사한 표를 읽고, 학생이 확인할 과목만 골라낸다. 저장은 domain의 applySchoolImport가 맡는다.
import {
  TRACKS,
  courseMap,
  passedGrade,
  semesterName,
} from "../domain/engine.js";
import {
  currentAcademicTerm,
  fingerprint,
} from "../domain/academic/academic.js";
import {
  applySchoolImport,
  prepareSchoolImport,
} from "../domain/academic/school-import.js";
import {
  schoolCaptureFromTables,
  schoolColumn,
  schoolTerm,
  validateSchoolCapture,
} from "../domain/academic/school-parser.js";
import { studentContext } from "../domain/student-context.js";
import {
  courseLabel,
  gradeText,
  isMajor,
  nameKey,
  termText,
} from "./records.js";

export const SITES = {
  courses: "https://info.hansung.ac.kr/",
  points: "https://hsportal.hansung.ac.kr/",
};
const kindOf = (cells) => {
  const c = cells.map(schoolColumn);
  if (!c.includes("name")) return "";
  if (c.includes("credits") && c.includes("grade")) return "courses";
  return c.includes("points") ? "points" : "";
};
/* 제목 줄을 찾아 표를 나눈다. 학기마다 표가 따로 있으면 표 위의 학기 이름을 그 표에 붙인다. */
export function readTable(text) {
  const raw = text.trim();
  if (!raw) throw Error("복사한 표를 붙여넣어 주세요.");
  if (raw.startsWith("{")) {
    let packet;
    try {
      packet = JSON.parse(raw);
    } catch {
      throw Error("붙여넣은 내용을 끝까지 복사했는지 확인해 주세요.");
    }
    return validateSchoolCapture(packet);
  }
  const sep = raw.includes("\t") ? "\t" : ",",
    tables = [];
  let table = null,
    term = "",
    kind = "";
  for (const line of raw.split(/\r?\n/)) {
    const cells = line.split(sep).map((x) => x.replace(/^\uFEFF/, "").trim());
    if (!cells.some(Boolean)) continue;
    const found = kindOf(cells);
    if (found) {
      kind ||= found;
      table = { headers: cells, rows: [], contextTerm: term };
      tables.push(table);
    } else if (cells.filter(Boolean).length === 1) {
      const next = schoolTerm(cells.find(Boolean));
      if (!next) continue;
      term = next;
      if (table?.rows.length) {
        table = { headers: table.headers, rows: [], contextTerm: term };
        tables.push(table);
      }
    } else table?.rows.push(cells);
  }
  if (!tables.length)
    throw Error(
      "제목 줄을 찾지 못했습니다. 과목명, 학점, 성적 줄까지 함께 복사해 주세요.",
    );
  const packet = schoolCaptureFromTables({ source: SITES[kind], tables });
  if (!packet.courses.length && !packet.points.length)
    throw Error(
      packet.issues.length
        ? "표의 줄을 읽지 못했습니다. 학점과 성적이 적힌 내역인지 확인해 주세요."
        : "제목 줄만 있습니다. 아래에 있는 내역도 함께 복사해 주세요.",
    );
  return packet;
}
/* 입학한 뒤로 쉰 학기가 없으면 달력의 학기가 곧 재학 학기다. */
const semesterByYear = (term, state) =>
  (Number(term.slice(0, 4)) - (state.entryYear || 2025)) * 2 +
  Number(term.slice(-1));
const neverPaused = (state) =>
  semesterByYear(currentAcademicTerm(), state) === state.semester;
const calendar = (semester, state) =>
  `${(state.entryYear || 2025) + Math.floor((semester - 1) / 2)}${semester % 2 ? 1 : 2}`;
const options = (state, max) =>
  Array.from({ length: max }, (_, i) => ({
    value: i + 1,
    label: semesterName(i + 1),
  }));

/* 목록에 없는 과목이 이미 기록에 있는지. 이름이 같아도 학수번호가 서로 다르면 다른 과목이다. */
const sameSchoolCourse = (row, known) =>
  known.find((x) => x.id === row.course) ||
  known.find(
    (x) =>
      nameKey(x.name) === nameKey(row.name) &&
      (!x.code || !row.custom.code || x.code === row.custom.code),
  );
/* 확인할 것이 없는 과목은 checks가 비어 있다.
   same: 기록과 같은 내용, blocked: 로그인한 기록에 저장할 수 없는 과목(서버는 학점을 정수로만 받는다). */
export function reviewImport(packet, state, { student = false } = {}) {
  const c = studentContext(state),
    sample = !!state.demo && !student,
    prepared = prepareSchoolImport(packet, {
      ...state,
      track: c.enrolled ? c.primary : "auto",
      secondaryTrack: c.enrolled ? c.secondary : "auto",
    }),
    known = sample ? [] : state.schoolCourses || [],
    records = new Map(sample ? [] : state.records.map((r) => [r.course, r])),
    groups = new Map();
  let guessed = prepared.packet.issues.some((x) =>
    x.includes("이수 학기 순서"),
  );
  // 표에 빈 학기가 있으면 domain은 순서대로 학기를 매긴다. 쉰 학기가 없는 학생은 달력대로 읽는다.
  const byYear =
    guessed &&
    neverPaused(state) &&
    prepared.courses.every((r) => {
      const n = r.term ? semesterByYear(r.term, state) : 1;
      return n >= 1 && n <= state.semester;
    });
  if (byYear) guessed = false;
  for (const source of prepared.courses) {
    const row = {
        ...source,
        ...(byYear && source.term
          ? { semester: semesterByYear(source.term, state) }
          : {}),
      },
      mine = row.custom && sameSchoolCourse(row, known);
    if (mine) {
      row.course = mine.id;
      // 직접 적은 학점이 표와 다르면 학교 표를 따른다.
      row.custom =
        mine.credits === row.credits ? null : { ...mine, credits: row.credits };
    }
    if (c.firstYear) row.unit = null;
    if (!groups.has(row.course)) groups.set(row.course, []);
    groups.get(row.course).push(row);
  }
  const terms = options(state, student ? state.semester : 8),
    courses = [...groups.values()].map((rows) => {
      const checks = [],
        row = rows[0],
        before = records.get(row.course),
        late = student && rows.some((r) => r.semester > state.semester);
      if (rows.length > 1)
        checks.push({
          id: "pick",
          text: "표에 두 번 이상 나오는 과목입니다.",
          placeholder: "내역 선택",
          options: rows.map((r) => ({
            value: r.key,
            label: `${r.term ? termText(r.term) : "학기 없음"} ${gradeText(r.grade)}`,
          })),
        });
      if (!row.term || /재학 학기 확인/.test(row.warning) || late)
        checks.push({
          id: "semester",
          text: row.term
            ? "표의 학기가 입학연도나 지금 학기와 맞지 않습니다."
            : "표에 학기가 적혀 있지 않습니다.",
          placeholder: "학기 선택",
          options: terms,
        });
      const units = row.official ? courseMap.get(row.course).units : [];
      if (row.official && isMajor(row.category) && !c.firstYear) {
        const mine = c.enrolled
          ? [c.primary, c.secondary].filter((u) => units.includes(u))
          : units;
        if (mine.length > 1 && !(c.enrolled && row.trackOrder))
          checks.push({
            id: "unit",
            text: c.enrolled
              ? "재학 트랙 두 곳에 모두 있는 과목입니다."
              : "여러 트랙에 있는 과목입니다.",
            placeholder: "트랙 선택",
            options: mine.map((u) => ({ value: u, label: TRACKS[u].name })),
          });
      }
      // 학점이 다를 때만 학점도 함께 적는다.
      const credit = (x) => (row.custom ? `${x?.credits}학점 ` : "");
      const same =
        !!before &&
        rows.length === 1 &&
        before.grade === row.grade &&
        !row.custom &&
        (!row.term || before.semester === row.semester);
      if (before && !same)
        checks.push({
          id: "exist",
          text: `이미 기록에 있는 과목입니다. 기록은 ${credit(courseMap.get(before.course))}${gradeText(before.grade)}${
            rows.length === 1
              ? `, 표는 ${credit(row)}${gradeText(row.grade)}`
              : ""
          }입니다.`,
          options: [
            { value: "keep", label: "기존 기록 유지" },
            { value: "replace", label: "표의 내역으로 바꾸기" },
          ],
        });
      return {
        key: row.key,
        name: row.name,
        rows,
        before,
        same,
        blocked: student && !!row.custom && !Number.isInteger(row.credits),
        checks,
      };
    }),
    seen = new Set((state.pointEntries || []).map(fingerprint)),
    points = prepared.points.map((p) => ({
      key: p.key,
      name: p.name,
      row: p,
      // 반려되거나 취소된 내역은 넣지 않는다. 서버는 포인트를 정수로만 받는다.
      dropped: !p.selected || (student && !Number.isInteger(p.points)),
      same: seen.has(fingerprint(p)),
      checks: p.term
        ? []
        : [
            {
              id: "semester",
              text: "표에 학기가 적혀 있지 않습니다.",
              placeholder: "학기 선택",
              options: options(state, state.semester),
            },
          ],
    }));
  return {
    packet,
    sample,
    student,
    courses,
    points,
    unread: packet.issues.filter((x) => /^\d+행/.test(x)).length,
    guessed,
    // 학업 프로필에 합계로 적어 둔 학점은 가져온 과목과 겹칠 수 있다.
    extra:
      !sample && !student && state.generalCredits > 0 && courses.length > 0
        ? state.generalCredits
        : 0,
  };
}
/* 처음 답: 이미 있는 기록은 그대로 두는 쪽이 안전하다. 나머지는 학생이 고른다. */
const answerOf = (answers, item, check) =>
  answers[item.key]?.[check.id] ?? (check.id === "exist" ? "keep" : undefined);
/* 답을 반영해 저장할 줄을 정한다. */
export function resolveImport(review, answers, state) {
  const waiting = [],
    pending = [],
    courses = [],
    points = [];
  for (const item of review.courses) {
    if (item.blocked || item.same) continue;
    const get = (id) => {
      const check = item.checks.find((x) => x.id === id);
      return check && answerOf(answers, item, check);
    };
    const keep = get("exist") === "keep";
    if (
      !keep &&
      item.checks.some((x) => answerOf(answers, item, x) === undefined)
    ) {
      waiting.push(item.key);
      pending.push(item.rows[0]);
      continue;
    }
    if (keep) continue;
    const row = item.rows.find((r) => r.key === get("pick")) || item.rows[0],
      semester = get("semester") || row.semester;
    courses.push({
      ...row,
      selected: true,
      requiresTrackReview: false,
      semester,
      term: row.term || calendar(semester, state),
      unit: get("unit") || row.unit,
    });
  }
  for (const item of review.points) {
    if (item.dropped || item.same) continue;
    const semester = answers[item.key]?.semester;
    if (item.checks.length && !semester) {
      waiting.push(item.key);
      continue;
    }
    points.push({
      ...item.row,
      selected: true,
      term: item.row.term || calendar(semester, state),
    });
  }
  if (review.extra && courses.length && !answers.extra) waiting.push("extra");
  return { courses, points, waiting, pending };
}
const credit = (r) => (passedGrade(r.grade) ? r.credits : 0);
/* 저장한 뒤의 이수 학점. earned는 지금 이수한 학점이다. 아직 답하지 않은 과목도 더해 두어 고를 때마다 값이 바뀌지 않게 한다. */
export function creditsAfter(review, resolved, answers, state, earned) {
  const rows = [...resolved.courses, ...resolved.pending];
  let total = review.sample && rows.length ? 0 : earned;
  if (answers.extra === "inside") total -= review.extra;
  for (const r of rows) {
    const before =
      !review.sample && state.records.find((x) => x.course === r.course);
    if (before)
      total -= passedGrade(before.grade)
        ? courseMap.get(before.course)?.credits || 0
        : 0;
    total += credit(r);
  }
  return total;
}
export function applyImport(review, resolved, answers, state) {
  const base =
    answers.extra === "inside"
      ? {
          ...state,
          generalCredits: 0,
          generalBreakdown: { required: 0, elective: 0, free: 0, areas: 0 },
        }
      : state;
  return applySchoolImport(
    base,
    {
      packet: review.packet,
      courses: resolved.courses,
      points: resolved.points,
    },
    { updateExisting: true, replaceCourses: review.sample },
  );
}
export const importRow = (r, state, plan) => ({
  key: r.key,
  name: r.name,
  credits: r.credits,
  grade: r.grade,
  semester: r.semester,
  label: courseLabel(r, state, plan),
});
