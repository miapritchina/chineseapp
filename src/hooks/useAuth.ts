import { useCallback, useEffect, useState, useMemo } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { stopAnalytics } from "../lib/analytics";
import { claimCache } from "../lib/cacheOwner";
import { supabase } from "../lib/supabase";

export function useAuth() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const accept = (next: Session | null) => {
      if (cancelled) return;
      if (next && claimCache(next.user.id)) {
        window.location.reload();
        return;
      }
      if (!next) stopAnalytics();
      setSession(next);
      setLoading(false);
    };
    supabase.auth.getSession().then(
      ({ data }) => accept(data.session),
      () => accept(null),
    );
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => accept(next));

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signInWithEmail = useCallback(async (email: string): Promise<{ error: string | null }> => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        // Land back on the same path the user came from.
        emailRedirectTo: window.location.origin + window.location.pathname,
      },
    });
    return { error: error?.message ?? null };
  }, []);

  const verifyEmailCode = useCallback(
    async (email: string, code: string): Promise<{ error: string | null }> => {
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: code.trim(),
        type: "email",
      });
      return { error: error?.message ?? null };
    },
    [],
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const user: User | null = session?.user ?? null;

  // One object per change: it is a context value.
  return useMemo(
    () => ({ user, loading, signInWithEmail, verifyEmailCode, signOut }),
    [user, loading, signInWithEmail, verifyEmailCode, signOut],
  );
}
