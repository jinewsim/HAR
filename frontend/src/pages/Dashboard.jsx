import { planMatchesEnrollment } from "../domain/student-context.js";
import React, { useState } from "react";
import { COURSES, semesterName } from "../domain/engine.js";
import {
  activePlan,
  semesterProgress,
  planning,
  reportPlanning,
} from "../domain/academic/academic-plan.js";
import { Heading, Metric, gpaText } from "../components/Common.jsx";
export default function Dashboard({ state, update, advice, navigate }) {
  const [semester, setSemester] = useState(state.semester),
    plan = activePlan(state),
    progress = semesterProgress(state, plan, semester),
    p = reportPlanning(state, plan);
  return (
    <>
      <Heading
        title="계획과 실적을 한눈에"
        description="저장한 대표 로드맵과 실제 이수·활동 기록을 비교합니다."
      />
      {!planMatchesEnrollment(state, plan) && (
        <p className="notice orange">
          선택한 대표 로드맵은 현재 재학 트랙과 다른 조합입니다. 현재 트랙
          기준으로 계획을 저장하거나 비교안임을 확인하세요.
        </p>
      )}
      <section className="card">
        <div className="form-row">
          <label className="field">
            모니터링 학기
            <select
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
            >
              {Array.from({ length: 8 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {semesterName(i + 1)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            비교할 대표 로드맵
            <select
              value={plan?.id || ""}
              onChange={(e) =>
                update((s) => ({
                  ...s,
                  planning: { ...planning(s), activePlanId: e.target.value },
                }))
              }
            >
              <option value="" disabled>
                로드맵을 먼저 저장하세요
              </option>
              {state.savedPlans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p>학기 목표: {p.semesterGoals[semester] || "등록된 목표 없음"}</p>
      </section>
      <div className="metrics">
        <Metric
          label="계획 이행"
          value={`${progress.done}/${progress.total}`}
          unit="건"
          note="교과 통과·활동 기록 연결 기준"
          progress={progress.total ? (progress.done / progress.total) * 100 : 0}
        />
        <Metric label="총 이수" value={advice.analysis.credits} unit="학점" />
        <Metric
          label="평균 평점"
          value={gpaText(advice.analysis.gpa)}
          unit="/4.5"
        />
        <Metric
          label="비교과"
          value={advice.points.total}
          unit={`/${advice.points.required}pt`}
          note={`목표까지 ${advice.points.remaining}pt`}
        />
      </div>
      <section className="card">
        <h2>HAR 학습 분석과 연결</h2>
        <p>
          지난 배움은 학습 리플레이에서, 목표 직무와의 차이는 역량 GAP에서
          확인하고 다음 학기 계획에 반영하세요.
        </p>
        <div className="har-actions">
          <button className="btn" onClick={() => navigate("replay")}>
            학습 리플레이 보기
          </button>
          <button className="btn" onClick={() => navigate("competency")}>
            직무 역량 GAP 보기
          </button>
          <button className="btn primary" onClick={() => navigate("roadmap")}>
            맞춤 로드맵 설계
          </button>
        </div>
      </section>
      <section className="card">
        <h2>확인할 사항</h2>
        {!progress.hasPlan && (
          <p className="notice orange">
            이 학기의 저장된 교과 계획이 없습니다. 로드맵을 설계하고 대표
            로드맵으로 저장하세요.
          </p>
        )}
        {progress.overdue.map((t) => (
          <p className="notice orange" key={t.id}>
            기한 경과 · {t.name} ({t.dueDate})
          </p>
        ))}
        {progress.missingCourses.length > 0 && (
          <p className="notice">
            계획 교과 {progress.missingCourses.length}개가 아직 통과 이수로
            기록되지 않았습니다.
          </p>
        )}
        {advice.analysis.gpa < 2 && state.records.length > 0 && (
          <p className="notice orange">
            기록한 평균평점이 참고 기준 2.0보다 낮습니다.
          </p>
        )}
        <p>졸업까지 총 학점·전공 필수·별도 인증을 함께 확인하세요.</p>
        <button className="btn" onClick={() => navigate("graduation")}>
          졸업요건 확인
        </button>
      </section>
      <div className="grid-2">
        <section className="card">
          <h2>계획 교과 이수</h2>
          {progress.courseIds.map((id) => (
            <div className="activity" key={id}>
              <b>{COURSES.find((c) => c.id === id)?.name || id}</b>
              <span className="pill">
                {progress.doneCourses.includes(id)
                  ? "이수 완료"
                  : "미완료·미기록"}
              </span>
            </div>
          ))}
        </section>
        <section className="card">
          <h2>비교과·교외·상담 계획</h2>
          {progress.tasks.map((t) => (
            <div className="activity" key={t.id}>
              <div>
                <b>{t.name}</b>
                <p>
                  {t.type} · {t.dueDate || "기한 미정"}
                </p>
              </div>
              <span className="pill">
                {t.completed
                  ? "활동 기록 연결됨"
                  : t.overdue
                    ? "기한 경과"
                    : "예정"}
              </span>
            </div>
          ))}
        </section>
      </div>
      <p className="notice">
        단순 계획 확인 체크는 이행 완료로 계산하지 않습니다. 교과는 통과 성적,
        활동은 계획에 연결한 실제 활동 기록이 있어야 완료로 집계합니다. 학교
        실시간 승인과 별개인 입력 기록 기준입니다.
      </p>
    </>
  );
}
