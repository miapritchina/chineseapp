import { useState } from "react";
import { useBugReport } from "../hooks/useBugReport";
import { PageHeader } from "./ui/PageHeader";
import type { BugContext } from "../lib/bugReport";

interface Props {
  context: BugContext;
  userId: string | null;
  onClose: () => void;
}

// "Report a bug" form. The note is the only thing the user types; everything
// else (page, active character, version, device, time) is captured
// automatically so a report needs no screenshot.
export function BugReportModal({ context, userId, onClose }: Props) {
  const [note, setNote] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const { status, submit } = useBugReport(userId);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!note.trim() || status === "sending") return;
    const ok = await submit(note.trim(), context);
    if (ok) setTimeout(onClose, 900);
  };

  return (
    <section className="page page-form" role="dialog" aria-modal="true" aria-label="Report a bug">
      <PageHeader onBack={onClose} />
      <div className="page-body">
        {status === "sent" ? (
          <div className="form" role="status">
            <h2>Thanks, sent.</h2>
          </div>
        ) : (
          <form className="form" onSubmit={send}>
            <h2>What went wrong?</h2>
            <textarea
              autoFocus
              required
              rows={4}
              maxLength={4000}
              aria-label="What went wrong?"
              placeholder="The pinyin overlaps this character"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={status === "sending"}
            />
            {status === "error" && (
              <p className="red">Couldn&rsquo;t send. Check your connection and try again.</p>
            )}
            <button
              className="btn red"
              type="submit"
              disabled={status === "sending" || !note.trim()}
            >
              {status === "sending" ? "Sending…" : "Send"}
            </button>
            <button
              type="button"
              className="btn small mut"
              aria-expanded={showDetails}
              onClick={() => setShowDetails((v) => !v)}
            >
              What gets attached
            </button>
            {showDetails && (
              <dl>
                <dt>Page</dt>
                <dd>{context.page}</dd>
                {context.entity && (
                  <>
                    <dt>Item</dt>
                    <dd>{context.entity}</dd>
                  </>
                )}
                <dt>Version</dt>
                <dd>{context.version}</dd>
                <dt>Screen</dt>
                <dd>{context.viewport}</dd>
                <dt>Device</dt>
                <dd>{context.userAgent}</dd>
              </dl>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
