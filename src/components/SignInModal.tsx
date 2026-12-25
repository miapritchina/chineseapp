import { useState } from "react";
import { PageHeader } from "./ui/PageHeader";

interface Props {
  onClose: () => void;
  onSignIn: (email: string) => Promise<{ error: string | null }>;
  onVerifyCode: (email: string, code: string) => Promise<{ error: string | null }>;
}

export function SignInModal({ onClose, onSignIn, onVerifyCode }: Props) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    setError(null);
    const { error: err } = await onSignIn(email.trim());
    setSubmitting(false);
    if (err) setError(err);
    else {
      setSent(true);
      setCode("");
    }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setSubmitting(true);
    setError(null);
    const { error: err } = await onVerifyCode(email.trim(), code);
    setSubmitting(false);
    // On success the auth state change closes the modal from App.
    if (err) setError(err);
  };

  return (
    <section className="page page-form" role="dialog" aria-modal="true" aria-label="Sign in">
      <PageHeader onBack={sent ? () => setSent(false) : onClose} />
      <div className="page-body">
        {sent ? (
          <form className="form" onSubmit={verify}>
            <h2>Enter your code</h2>
            <p className="mut">We emailed it to {email}.</p>
            {/* Supabase OTP length is a project setting (6–10 digits) —
                don't assume 6. */}
            <input
              type="text"
              autoFocus
              required
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={10}
              autoComplete="one-time-code"
              aria-label="Code"
              placeholder="12345678"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              disabled={submitting}
            />
            {error && <p className="red">{error}</p>}
            <div className="row">
              <button
                className="btn red"
                type="submit"
                disabled={submitting || code.trim().length < 6}
              >
                {submitting ? "Checking…" : "Sign in"}
              </button>
              <button
                type="button"
                className="btn mut"
                disabled={submitting}
                onClick={(e) => void send(e)}
              >
                Resend code
              </button>
            </div>
          </form>
        ) : (
          <form className="form" onSubmit={send}>
            <h2>Sign in</h2>
            <p className="mut">We&rsquo;ll email you a code. No password.</p>
            <input
              type="email"
              autoFocus
              required
              autoComplete="email"
              aria-label="Email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
            />
            {error && <p className="red">{error}</p>}
            <button className="btn red" type="submit" disabled={submitting || !email.trim()}>
              {submitting ? "Sending…" : "Send code"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
