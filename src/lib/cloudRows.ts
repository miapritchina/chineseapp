import type { PostgrestError } from "@supabase/supabase-js";

// Supabase never answers with more than 1000 rows, whatever the query asks.
export const PAGE_SIZE = 1000;
const WRITE_SIZE = 500;

type Answer<T> = PromiseLike<{ data: T[] | null; error: PostgrestError | null }>;

// Every row of a query, page by page. The query must have a stable order.
// null when any page failed: a partial list must never pass for the whole.
export async function selectAll<T>(
  label: string,
  page: (from: number, to: number) => Answer<T>,
): Promise<T[] | null> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error || !data) {
      logCloudError(`${label} load`, error);
      return null;
    }
    rows.push(...data);
    if (data.length < PAGE_SIZE) return rows;
  }
}

// Writes `rows` in batches; false when any batch failed.
export async function writeAll<T>(
  label: string,
  rows: T[],
  write: (batch: T[]) => PromiseLike<{ error: PostgrestError | null }>,
): Promise<boolean> {
  for (let i = 0; i < rows.length; i += WRITE_SIZE) {
    const { error } = await write(rows.slice(i, i + WRITE_SIZE));
    if (error) {
      logCloudError(`${label} write`, error);
      return false;
    }
  }
  return true;
}

// A table whose migration hasn't run yet is expected (ADR-0005).
const NO_TABLE = /relation .* does not exist|could not find the table/i;

export function logCloudError(label: string, error: PostgrestError | null): void {
  if (!error || NO_TABLE.test(error.message || "")) return;
  console.warn(`${label} failed:`, error);
}
