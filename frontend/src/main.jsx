import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles/styles.css";
import "./styles/academic.css";
import "./styles/react.css";
import "./styles/har.css";
import "./styles/roadmap.css";
createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
