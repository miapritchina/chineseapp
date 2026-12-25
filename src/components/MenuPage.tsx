import { HASH } from "../lib/routes";
import { PageHeader } from "./ui/PageHeader";

interface Props {
  version: string;
  signedIn: boolean;
  typeface: string;
  onCycleTypeface: () => void;
  randomTypeface: boolean;
  onToggleRandomTypeface: () => void;
  onShare: () => void;
  onReportBug: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onClose: () => void;
}

export function MenuPage({
  version,
  signedIn,
  typeface,
  onCycleTypeface,
  randomTypeface,
  onToggleRandomTypeface,
  onShare,
  onReportBug,
  onSignIn,
  onSignOut,
  onClose,
}: Props) {
  return (
    <section className="page" aria-label="Menu">
      <PageHeader onBack={onClose} />
      <div className="page-fill">
        <div className="menu-list">
          <a href={HASH.stats}>Stats</a>
          <button type="button" onClick={onShare}>
            Share my words
          </button>
          <button type="button" aria-label={`Typeface: ${typeface}`} onClick={onCycleTypeface}>
            <span>Typeface</span>
            <span className="zh" lang="zh-Hans">
              书
            </span>
          </button>
          <button
            type="button"
            role="switch"
            aria-checked={randomTypeface}
            onClick={onToggleRandomTypeface}
          >
            <span>Random typeface in drills</span>
            <span>{randomTypeface ? "on" : "off"}</span>
          </button>
          <button type="button" onClick={onReportBug}>
            Report a bug
          </button>
          <button
            type="button"
            className={signedIn ? "mut" : "red"}
            onClick={signedIn ? onSignOut : onSignIn}
          >
            {signedIn ? "Sign out" : "Sign in"}
          </button>
        </div>
        <p className="page-foot mut small">{version}</p>
      </div>
    </section>
  );
}
