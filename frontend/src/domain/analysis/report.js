import { SKILLS, courseMap, gradeValue, semesterName } from "../core.js";

// Keep this view model outside the v1 response. Both engines supply the same scores.
export function learningReport(state, analysis) {
  const hours = Array(state.semester).fill(0);
  let undatedHours = 0;
  const contributions = [];
  const addHours = (item) => {
    if (
      Number.isInteger(item.semester) &&
      item.semester >= 1 &&
      item.semester <= hours.length
    )
      hours[item.semester - 1] += item.hours;
    else undatedHours += item.hours;
  };
  for (const record of state.records) {
    addHours(record);
    const course = courseMap.get(record.course);
    const grade = gradeValue(record.grade);
    if (!course || !grade || !course.skills.some((x) => x > 0)) continue;
    contributions.push({
      label: `${course.name} (${record.grade})`,
      weights: course.skills.map((x) => x * (grade / 4.5)),
    });
  }
  for (const activity of state.activities) {
    addHours(activity);
  }

  let cumulative = 0;
  const terms = hours.map((value, index) => ({
    semester: index + 1,
    hours: value,
    cumulative: (cumulative += value),
  }));
  const peak = Math.max(0, ...hours);
  const peakTerms = terms.filter((t) => peak > 0 && t.hours === peak);
  const count = contributions.length;
  const status = count === 0 ? "noEvidence" : count < 3 ? "limited" : "ok";
  const rows = SKILLS.map((name, i) => {
    const sources = contributions
      .filter((c) => c.weights[i] > 0)
      .sort((a, b) => b.weights[i] - a.weights[i]);
    return {
      name,
      score: analysis.scores[i],
      target: analysis.target[i],
      gap: analysis.gaps[i],
      sourceCount: sources.length,
      evidence: sources.slice(0, 2).map((c) => c.label),
    };
  });
  const maxima = (key) => {
    const max = Math.max(...rows.map((row) => row[key]));
    return status === "ok" && max > 0
      ? rows.filter((row) => row[key] === max)
      : [];
  };
  const strengths = maxima("score");
  const priorities = maxima("gap");
  const summary =
    status === "noEvidence"
      ? "직무 역량을 계산하려면 등급 성적이 있는 이수 과목을 추가해 주세요. 비교과는 활동 시간에만 반영돼요."
      : status === "limited"
        ? `점수에 반영된 기록이 ${count}건이에요. 3건부터 강점과 보완 순위를 표시해요.`
        : priorities.length
          ? `${priorities.map((r) => r.name).join(" · ")} 역량은 목표와 ${priorities[0].gap}점 차이가 나요. 이 분야의 학습 계획을 먼저 확인해 보세요.`
          : "기록 기준으로 다섯 역량이 모두 목표에 도달했어요.";
  return {
    status,
    count,
    rows,
    strengths,
    priorities,
    summary,
    terms,
    undatedHours,
    highlight: peakTerms.length
      ? `${peakTerms.map((t) => semesterName(t.semester)).join(" · ")}에 가장 많은 ${Number(peak.toFixed(2))}시간을 기록했어요.`
      : "학기와 시간을 함께 기록하면 가장 많이 공부한 학기를 보여드려요.",
  };
}
