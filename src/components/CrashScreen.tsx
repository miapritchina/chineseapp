import { refreshApp } from "../lib/pullRefresh";
import { HASH } from "../lib/routes";

// Shown when rendering fails: a way out first, then what to report.
export function CrashScreen({ err }: { err: unknown }) {
  const restart = () => {
    history.replaceState(null, "", HASH.words);
    void refreshApp();
  };
  return (
    <main className="page page-form" role="alert">
      <div className="page-body crash">
        <div className="form">
          <h2>Something broke.</h2>
          <p>Your words and progress are safe.</p>
          <button type="button" className="btn red" onClick={restart}>
            Start again
          </button>
          <p className="mut crash-detail">
            {err instanceof Error ? (err.stack ?? err.message) : String(err)}
          </p>
        </div>
      </div>
    </main>
  );
}
