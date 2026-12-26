import React from "react";
import { Button, Hero } from "../components/ui.jsx";

const Lines = ({ widths }) => (
  <div className="h-skeleton" aria-hidden="true">
    {widths.map((w, i) => (
      <i key={i} style={{ width: `${w}%` }} />
    ))}
  </div>
);
export function Loading() {
  return (
    <div className="h-new" role="status">
      <Hero
        home
        grey
        waiting
        title={
          <>
            지나온 학기를
            <br />
            불러오고 있어요
          </>
        }
        description="잠시만 기다려 주세요."
        aside={
          <div data-flow-to="">
            <Lines widths={[30, 62, 100]} />
          </div>
        }
      />
      <div className="h-columns">
        <Lines widths={[28, 92, 64, 92, 58, 92, 70]} />
        <Lines widths={[52, 88, 80, 88]} />
      </div>
    </div>
  );
}
export function LoadFailed({ onRetry, onLeave }) {
  return (
    <div className="h-new">
      <Hero
        home
        grey
        waiting
        broken
        title={
          <>
            기록을 불러오지
            <br />
            못했어요
          </>
        }
        description={
          <>
            서버 연결을 확인한 뒤 다시 시도해 주세요.
            <br />
            저장한 기록은 그대로 유지됩니다.
          </>
        }
        actions={
          <>
            <Button kind="primary" onClick={onRetry}>
              다시 시도하기
            </Button>
            <button type="button" className="h-link" onClick={onLeave}>
              로그아웃
            </button>
          </>
        }
        aside={<div className="h-broken" data-flow-to="" />}
      />
    </div>
  );
}
