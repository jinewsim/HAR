import React, { useEffect, useRef, useState } from "react";
import Layout from "./components/Layout.jsx";
import { Confirm, Toast } from "./components/ui.jsx";
import { useHarState, useAdvice } from "./state/useHarState.js";
import { Route, useRoute } from "./state/useRoute.js";
import { insideSteps, wayOut } from "./view/route.js";
import { VIEWS, parentOf, resolveView } from "./view/student-view.js";
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import Profile from "./pages/Profile.jsx";
import Roadmap from "./pages/Roadmap.jsx";
import RoadmapGoal from "./pages/RoadmapGoal.jsx";
import SavedRoadmaps from "./pages/SavedRoadmaps.jsx";
import { LoadFailed, Loading } from "./pages/Status.jsx";
import PublicRoadmaps from "./pages/PublicRoadmaps.jsx";
import TrackExplorer from "./pages/Tracks.jsx";
import Fields from "./pages/Fields.jsx";
import TrackDetail from "./pages/TrackDetail.jsx";
import Compare from "./pages/Compare.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Replay from "./pages/Replay.jsx";
import Competency from "./pages/Competency.jsx";
import Records from "./pages/Records.jsx";
import CourseRecord from "./pages/CourseRecord.jsx";
import ActivityRecord from "./pages/ActivityRecord.jsx";
import Points from "./pages/Points.jsx";
import Programs from "./pages/Programs.jsx";
import Graduation from "./pages/Graduation.jsx";
import Portfolio from "./pages/Portfolio.jsx";
import Connect from "./pages/Connect.jsx";

const NEW = {
  home: Home,
  profile: Profile,
  roadmap: Roadmap,
  goal: RoadmapGoal,
  saved: SavedRoadmaps,
  records: Records,
  course: CourseRecord,
  activity: ActivityRecord,
  connect: Connect,
  points: Points,
  programs: Programs,
  competency: Competency,
  graduation: Graduation,
  tracks: Fields,
  track: TrackDetail,
  compare: Compare,
};
// 새 디자인으로 아직 옮기지 않은 화면. 내용은 그대로 두고 새 틀 안에서 보여 준다.
const OLD = {
  alltracks: TrackExplorer,
  replay: Replay,
  portfolio: Portfolio,
  public: PublicRoadmaps,
  monitoring: Dashboard,
};
const PROBLEM = {
  unsaved: "저장하지 못했어요.",
  rejected: "저장하지 못해 이전 기록으로 되돌렸어요.",
};
export default function App() {
  const { state, update, storageError, session } = useHarState(),
    advice = useAdvice(state),
    [toast, setToast] = useState(null),
    problem = session.problem?.kind,
    waiting = session.status === "loading" || session.status === "failed",
    { entry, route } = useRoute(resolveView, !waiting),
    { view, intent } = entry;
  useEffect(() => {
    document.title =
      view === "home"
        ? "HAR · HSU Academic Replay"
        : `${VIEWS[view].title} · HAR`;
  }, [view]);
  /* intent: 옮겨 간 화면에서 바로 열 것. 예) 홈에서 누른 추천 과목
     options: replace는 지금 화면을 대신하고, menu는 메뉴에서 바로 갔다는 뜻이다. */
  function navigate(next, what = null, options) {
    if (session.status === "expired" && next !== "login") session.dismiss();
    route.open(resolveView(next), what, options);
  }
  /* 예전 화면은 글만 보낸다. '했어요'로 끝나지 않는 글은 확인이 필요하다는 뜻이다. */
  const notify = (message) =>
    setToast(
      typeof message === "string"
        ? { text: message, bad: !/[했었았왔겼웠]어요/.test(message) }
        : message,
    );
  const shown = useRef(null),
    who = session.student?.id,
    seen = useRef(who);
  // 다른 학생으로 바뀌면 앞 학생의 되돌리기와 열어 둔 항목을 남기지 않는다.
  useEffect(() => {
    setToast(null);
    if (seen.current && seen.current !== who) route.clear();
    seen.current = who;
  }, [who]);
  useEffect(() => {
    if (session.status === "expired")
      navigate("login", null, { replace: true });
  }, [session.status]);
  useEffect(() => {
    if (problem === "unsaved")
      setToast({
        text: PROBLEM.unsaved,
        bad: true,
        stay: true,
        action: { label: "다시 저장", run: session.resend },
      });
    else if (problem === "rejected") {
      setToast({ text: PROBLEM.rejected, bad: true });
      session.clearProblem();
    } else if (problem === "conflict" || shown.current === "unsaved")
      // 저장했다는 안내가 최신 기록을 묻는 창과 함께 보이면 서로 다른 말이 된다.
      setToast(null);
    shown.current = problem;
  }, [session.problem]);

  const confirm = problem === "conflict" && (
    <Confirm
      title="최신 기록을 불러올까요?"
      text={
        "다른 곳에서 기록을 먼저 수정했습니다.\n최신 기록을 불러오면 방금 고친 내용은 사라집니다."
      }
      action="최신 기록 불러오기"
      onConfirm={session.reload}
      onClose={session.clearProblem}
    />
  );
  if (view === "login" && !waiting)
    return <Login session={session} navigate={navigate} />;
  const Page = NEW[view] || OLD[view],
    props = {
      state,
      update,
      advice,
      navigate,
      leave: route.leave,
      returnTo: route.returnTo,
      notify,
      session,
      intent,
      // 방금 들어올 때 받은 것. 뒤로 가기로 돌아왔을 때는 비어 있다.
      news: entry.news,
      ...(view === "public" ? { onDesign: () => navigate("roadmap") } : {}),
    };
  const parent = intent?.back || parentOf(view, state),
    // 직무 준비 안에서 단계를 옮긴 뒤에는 그 화면의 화살표가 한 단계씩 돌아간다.
    stepped = view === "competency" && insideSteps(entry) > 0;
  return (
    <Route.Provider value={{ entry, route }}>
      <Layout
        state={state}
        view={view === "login" ? "home" : view}
        navigate={navigate}
        session={session}
        onLogout={() => {
          session.logout();
          navigate("login", null, { replace: true });
        }}
        storageError={storageError}
        ready={!waiting}
        up={parent && !stepped && wayOut(entry, parent)}
        onUp={() => route.leave(parent)}
      >
        {session.status === "loading" ? (
          <Loading />
        ) : session.status === "failed" ? (
          <LoadFailed
            onRetry={session.reload}
            onLeave={() => {
              session.logout();
              navigate("login", null, { replace: true });
            }}
          />
        ) : (
          <div className={NEW[view] ? "h-new" : "h-old"} key={entry.page}>
            <Page {...props} />
          </div>
        )}
      </Layout>
      {confirm}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </Route.Provider>
  );
}
