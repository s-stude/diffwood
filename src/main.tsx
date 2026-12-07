import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "./styles/app.css";
import App from "./app/App";
import { devLog } from "./services/git";

// Measurement builds only (dev_log is a no-op otherwise): report CSP violations to the log.
document.addEventListener("securitypolicyviolation", (e) =>
  devLog(
    `csp: ${e.violatedDirective} blocked ${e.blockedURI || "inline"} (${e.sourceFile}:${e.lineNumber})`,
  ),
);

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
