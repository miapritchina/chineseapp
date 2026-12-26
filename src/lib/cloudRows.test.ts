import { afterEach, describe, expect, it, vi } from "vitest";
import type { PostgrestError } from "@supabase/supabase-js";
import { PAGE_SIZE, selectAll, writeAll } from "./cloudRows";

const failure = { message: "network" } as PostgrestError;
const table = Array.from({ length: PAGE_SIZE * 2 + 5 }, (_, i) => i);

afterEach(() => vi.restoreAllMocks());

describe("selectAll", () => {
  it("reads past the 1000 rows one answer can hold", async () => {
    const rows = await selectAll("t", async (from, to) => ({
      data: table.slice(from, to + 1),
      error: null,
    }));
    expect(rows).toEqual(table);
  });

  it("a failed page makes the whole read fail", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const rows = await selectAll("t", async (from, to) =>
      from === 0
        ? { data: table.slice(from, to + 1), error: null }
        : { data: null, error: failure },
    );
    expect(rows).toBeNull();
  });
});

describe("writeAll", () => {
  it("writes everything in batches and reports a failure", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const sent: number[] = [];
    const ok = await writeAll("t", table, async (batch) => {
      sent.push(...batch);
      return { error: null };
    });
    expect(ok).toBe(true);
    expect(sent).toEqual(table);
    expect(await writeAll("t", table, async () => ({ error: failure }))).toBe(false);
  });
});
