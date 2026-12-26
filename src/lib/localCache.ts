// Readers and writers for the device copies of cloud data (ADR-0001). All
// fail silently: localStorage may be off or full.

// Timestamps per word, as stored before v175: a versioned list, or a bare
// list of words.
export function loadTimestampMap(storageKey: string): Map<string, number> {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (Array.isArray(parsed)) {
      const now = Date.now();
      return new Map(parsed.filter((w) => typeof w === "string").map((w) => [w, now]));
    }
    if (parsed?.version === 2 && Array.isArray(parsed.items)) {
      return new Map(
        (parsed.items as unknown[]).filter(
          (it): it is [string, number] =>
            Array.isArray(it) && typeof it[0] === "string" && typeof it[1] === "number",
        ),
      );
    }
  } catch {
    /* unreadable */
  }
  return new Map();
}

// Plain object-shaped storage: { [key]: value }.
export function loadObjectMap<V>(
  storageKey: string,
  isValidValue: (v: unknown) => v is V,
): Map<string, V> {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return new Map();
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const out = new Map<string, V>();
      for (const [k, v] of Object.entries(parsed)) {
        if (isValidValue(v)) out.set(k, v);
      }
      return out;
    }
  } catch {
    /* ignore */
  }
  return new Map();
}

export function persistObjectMap<V>(storageKey: string, items: Map<string, V>): void {
  try {
    const obj: Record<string, V> = {};
    for (const [k, v] of items) obj[k] = v;
    localStorage.setItem(storageKey, JSON.stringify(obj));
  } catch {
    /* quota / private mode */
  }
}
