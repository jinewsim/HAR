// Every occupation contributes once. Only names, never scores, leave this step.
export function topAreas(areas, rows) {
  if (!rows.length || areas.length !== 33 || new Set(areas).size !== 33)
    throw Error("직업과 지식 항목 구성을 확인해 주세요.");
  const totals = areas.map((name, index) => {
    let sum = 0;
    for (const row of rows) {
      const score = row.get(name);
      if (!Number.isFinite(score) || score < 0 || score > 100)
        throw Error("지식 중요도 누락 또는 범위 오류");
      sum += score;
    }
    return { name, index, sum };
  });
  return totals
    .sort((a, b) => b.sum - a.sum || a.index - b.index)
    .slice(0, 8)
    .map(({ name }) => name);
}
