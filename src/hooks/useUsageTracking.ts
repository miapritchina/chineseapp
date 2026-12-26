import { useEffect, useRef } from "react";
import { currentSurface, setSurface, startAnalytics, track } from "../lib/analytics";

interface Opts {
  userId: string | null;
  version: string;
  savedWords: number;
  // The screen the user is on (lib/analytics.ts → activeSurface).
  surface: string;
}

export function useUsageTracking({ userId, version, savedWords, surface }: Opts) {
  const savedWordsRef = useRef(savedWords);
  savedWordsRef.current = savedWords;
  useEffect(() => {
    if (!userId) return;
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    startAnalytics(userId, { app_version: version, standalone });
    track("app_open", { standalone, saved_words: savedWordsRef.current });
  }, [userId, version]);

  const sinceRef = useRef(Date.now());
  useEffect(() => {
    const from = currentSurface();
    if (from === surface) return;
    const seconds = Math.round((Date.now() - sinceRef.current) / 1000);
    track("surface_leave", { surface: from, seconds });
    setSurface(surface);
    track("surface_view", { surface, from });
    sinceRef.current = Date.now();
  }, [surface]);
}
