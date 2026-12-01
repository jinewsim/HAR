import React from "react";
import { TRACKS, semesterName } from "../domain/engine.js";
import { studentContext } from "../domain/student-context.js";
export default function StudentContextBanner({ state, onProfile }) {
  const c = studentContext(state);
  return (
    <section
      className={`student-context ${c.stage} ${c.compare ? "comparison" : ""}`}
      aria-label="나의 학년과 재학 트랙"
    >
      <div>
        <span>
          {semesterName(state.semester)} · {c.label}
        </span>
        <strong>
          {c.firstYear
            ? "관심 분야를 탐색하고 트랙 조합을 비교하는 시기"
            : c.enrolled
              ? `${TRACKS[c.primary].name} + ${TRACKS[c.secondary].name}`
              : "학교에서 선택한 제1·제2트랙을 등록해 주세요."}
        </strong>
        <p>
          {c.firstYear
            ? "추천 트랙은 탐색 후보이며 학교에서 선택한 전공을 의미하지 않습니다."
            : !c.enrolled
              ? "등록 전 추천·전공 현황은 탐색용 가정입니다. 희망 직무에서 재학 트랙을 추정하지 않습니다."
              : c.compare
                ? "현재 다른 조합을 비교 중입니다. 재학 트랙과 졸업 확인 기준은 그대로 유지됩니다."
                : "직접 입력한 재학 트랙 기준 · 희망 직무를 바꿔도 재학 트랙은 유지됩니다."}
        </p>
      </div>
      <button className="btn small-btn" onClick={onProfile}>
        {c.firstYear
          ? "학업 프로필"
          : c.enrolled
            ? "재학 트랙 확인·수정"
            : "재학 트랙 등록"}
      </button>
    </section>
  );
}
