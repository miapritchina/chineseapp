// A small in-memory Supabase for hook tests: the queries the hooks make,
// answered from arrays, at most 1000 rows at a time like the real one.

type Row = Record<string, unknown>;
const MAX_ROWS = 1000;

export function fakeCloud(userId: string, keys: Record<string, string[]>) {
  const tables = new Map<string, Row[]>(Object.keys(keys).map((t) => [t, []]));
  const readCount = new Map<string, number>();
  const failure = { message: "Failed to fetch" };

  const query = (table: string) => {
    const filters: ((r: Row) => boolean)[] = [];
    let action: "select" | "delete" = "select";
    let range = [0, MAX_ROWS - 1];
    const id = (r: Row) => (keys[table] ?? []).map((k) => r[k]).join("|");
    const run = () => {
      if (action === "select") readCount.set(table, (readCount.get(table) ?? 0) + 1);
      if (cloud.offline) return { data: null, error: failure };
      const all = tables.get(table) ?? [];
      const hit = all.filter((r) => filters.every((f) => f(r)));
      if (action === "delete")
        tables.set(
          table,
          all.filter((r) => !hit.includes(r)),
        );
      return {
        data: hit.slice(range[0], Math.min(range[1] + 1, range[0] + MAX_ROWS)),
        error: null,
      };
    };
    const write = (rows: Row | Row[], keep: boolean) => {
      if (cloud.offline) return Promise.resolve({ error: failure });
      const byId = new Map((tables.get(table) ?? []).map((r) => [id(r), r]));
      for (const r of [rows].flat()) if (!keep || !byId.has(id(r))) byId.set(id(r), r);
      tables.set(table, [...byId.values()]);
      return Promise.resolve({ error: null });
    };
    const builder = {
      select: () => builder,
      order: () => builder,
      delete: () => ((action = "delete"), builder),
      eq: (k: string, v: unknown) => (filters.push((r) => r[k] === v), builder),
      in: (k: string, v: unknown[]) => (filters.push((r) => v.includes(r[k])), builder),
      range: (from: number, to: number) => ((range = [from, to]), builder),
      upsert: (rows: Row | Row[], opts?: { ignoreDuplicates?: boolean }) =>
        write(rows, !!opts?.ignoreDuplicates),
      insert: (row: Row) => {
        if (!cloud.offline) tables.set(table, [...(tables.get(table) ?? []), row]);
        return Promise.resolve({ error: cloud.offline ? failure : null });
      },
      then: (ok: (v: unknown) => unknown, bad?: (e: unknown) => unknown) =>
        Promise.resolve().then(run).then(ok, bad),
    };
    return builder;
  };

  const cloud = {
    offline: false,
    client: {
      from: query,
      auth: { getSession: async () => ({ data: { session: { user: { id: userId } } } }) },
    },
    rows: (table: string) => tables.get(table) ?? [],
    reads: (table: string) => readCount.get(table) ?? 0,
    put: (table: string, rows: Row[]) => void tables.set(table, rows),
  };
  return cloud;
}
