// Three-way merge of a device's copy with the cloud's. `base` is what the
// cloud held when the two last agreed: it tells a row deleted elsewhere
// from one that never got uploaded.

export interface MergeInput<V> {
  local: Map<string, V>;
  remote: Map<string, V>;
  // null before the first sync on this device.
  base: Map<string, V> | null;
  same: (a: V, b: V) => boolean;
  // Which one stays when both sides have the row and neither is known to
  // be the older one.
  pick: (local: V, remote: V) => V;
  // Rows written while the cloud was being read: its answer may predate them.
  skip?: Set<string>;
}

export interface MergeResult<V> {
  merged: Map<string, V>;
  upload: string[];
  remove: string[];
}

export function mergeWithCloud<V>({
  local,
  remote,
  base,
  same,
  pick,
  skip,
}: MergeInput<V>): MergeResult<V> {
  const merged = new Map<string, V>();
  const upload: string[] = [];
  const remove: string[] = [];

  for (const key of new Set([...local.keys(), ...remote.keys()])) {
    const l = local.get(key);
    const r = remote.get(key);
    const b = base?.get(key);

    if (skip?.has(key)) {
      if (l !== undefined) merged.set(key, l);
      continue;
    }
    if (l === undefined) {
      if (b !== undefined && same(r!, b)) remove.push(key);
      else merged.set(key, r!);
      continue;
    }
    if (r === undefined) {
      const deletedElsewhere = b !== undefined && same(l, b);
      if (deletedElsewhere) continue;
      merged.set(key, l);
      upload.push(key);
      continue;
    }
    if (same(l, r) || (b !== undefined && same(l, b))) {
      merged.set(key, r);
      continue;
    }
    const kept = b !== undefined && same(r, b) ? l : pick(l, r);
    merged.set(key, kept);
    if (!same(kept, r)) upload.push(key);
  }
  return { merged, upload, remove };
}
