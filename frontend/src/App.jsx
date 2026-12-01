import React, { useState, useEffect } from "react";
import Layout from "./components/Layout.jsx";
import Profile from "./components/Profile.jsx";
import { pages } from "./components/Common.jsx";
import { useHarState, useAdvice } from "./state/useHarState.js";
import Dashboard from "./pages/Dashboard.jsx";
import Replay from "./pages/Replay.jsx";
import Competency from "./pages/Competency.jsx";
import Roadmap from "./pages/Roadmap.jsx";
import Records from "./pages/Records.jsx";
import Graduation from "./pages/Graduation.jsx";
import Portfolio from "./pages/Portfolio.jsx";
import Connect from "./pages/Connect.jsx";
const components = {
  dashboard: Dashboard,
  replay: Replay,
  competency: Competency,
  roadmap: Roadmap,
  records: Records,
  graduation: Graduation,
  portfolio: Portfolio,
  connect: Connect,
};
const resolve = (id) =>
  Object.hasOwn(pages, id)
    ? id
    : { tracks: "roadmap", points: "records", monitoring: "dashboard" }[id] ||
      "dashboard";
export default function App() {
  const { state, update, storageError } = useHarState(),
    advice = useAdvice(state),
    [view, setView] = useState(() => resolve(location.hash.slice(1))),
    [profile, setProfile] = useState(false),
    [message, setMessage] = useState("");
  useEffect(() => {
    const changed = () => setView(resolve(location.hash.slice(1)));
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 4500);
    return () => clearTimeout(timer);
  }, [message]);
  function navigate(next) {
    const id = resolve(next);
    location.hash = id;
    setView(id);
    window.scrollTo(0, 0);
  }
  const Page = components[view];
  return (
    <>
      <Layout
        state={state}
        view={view}
        navigate={navigate}
        onProfile={() => setProfile(true)}
        storageError={storageError}
      >
        <Page
          state={state}
          update={update}
          advice={advice}
          navigate={navigate}
          notify={setMessage}
        />
      </Layout>
      {profile && (
        <Profile
          state={state}
          update={update}
          onClose={() => setProfile(false)}
        />
      )}
      <div
        id="toast"
        role="status"
        aria-live="polite"
        className={message ? "visible" : ""}
      >
        {message}
      </div>
    </>
  );
}
