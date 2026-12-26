import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import { CrashScreen } from "./components/CrashScreen";
import { isOpaqueErrorEvent, reportError, track } from "./lib/analytics";

declare global {
  interface Window {
    // Read by the start-up check in index.html.
    appStarted?: boolean;
  }
}

const root = document.getElementById("root");
if (!root) throw new Error("Root element not found");

// Errors outside rendering leave the app usable, so nothing covers it. The
// analytics SDK reports the ones that name an error.
window.addEventListener(
  "error",
  (e) => {
    if (!isOpaqueErrorEvent(e)) return;
    const t = e.target as { tagName?: string; src?: string; href?: string } | null;
    track("opaque_error_event", {
      ctor: e.constructor.name,
      target: e.target === window ? "window" : (t?.tagName ?? String(e.target)),
      src: t?.src ?? t?.href ?? e.filename ?? "",
      message: e.message ?? "",
    });
  },
  true,
);

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { err: unknown }> {
  state = { err: null as unknown };
  static getDerivedStateFromError(err: unknown) {
    return { err };
  }
  componentDidMount() {
    window.appStarted = true;
    document.getElementById("start-error")?.remove();
  }
  componentDidCatch(err: unknown) {
    reportError(err);
  }
  render() {
    return this.state.err ? <CrashScreen err={this.state.err} /> : this.props.children;
  }
}

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
