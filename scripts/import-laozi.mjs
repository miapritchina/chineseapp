// One-off: puts the text of Hatcher's Laozi PDF into the owner's private
// row of user_daodejing_book, for the #/dao page. Run by the "Import Laozi"
// workflow. The book is all rights reserved and this repo's logs are
// public, so never print its text (ADR-0023).
//
//   SUPABASE_PAT=... node scripts/import-laozi.mjs
//   node scripts/import-laozi.mjs --dry-run

import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { parseHatcher } from "./laozi-parser.mjs";

const PDF_URL = "https://www.onlineclarity.co.uk/wp-content/uploads/2023/02/Laozi-X-1a.pdf";
const QUERY_URL = `https://api.supabase.com/v1/projects/${process.env.PROJECT_REF ?? "oigbbgtzzqiceetasayy"}/database/query`;

async function readPages(data) {
  const doc = await getDocument({ data, verbosity: 0 }).promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const { items } = await (await doc.getPage(i)).getTextContent();
    pages.push(
      items
        .filter((it) => "str" in it)
        .map((it) => ({ x: it.transform[4], y: it.transform[5], str: it.str })),
    );
  }
  return pages;
}

async function sql(query) {
  const res = await fetch(QUERY_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.SUPABASE_PAT}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });
  if (!res.ok) throw new Error(`Supabase query failed: HTTP ${res.status}`);
  return res.json();
}

const res = await fetch(PDF_URL);
if (!res.ok) throw new Error(`PDF download failed: HTTP ${res.status}`);
const book = parseHatcher(await readPages(new Uint8Array(await res.arrayBuffer())));
if (!book) throw new Error("The PDF no longer has the expected layout");
const words = book.chapters.flatMap((c) => c.lines.flatMap((l) => l.words)).length;
console.log(`Read ${book.chapters.length} chapters, ${words} words`);
if (process.argv.includes("--dry-run")) process.exit(0);

// The owner is the account with by far the most saved words.
const [owner, next] = await sql(
  "SELECT user_id, count(*)::int AS n FROM user_saves GROUP BY user_id ORDER BY n DESC LIMIT 2",
);
if (!owner || (next && next.n * 3 > owner.n))
  throw new Error("Can't tell which account is the owner's");

const literal = `'${JSON.stringify(book).replaceAll("'", "''")}'`;
await sql(
  `INSERT INTO user_daodejing_book (user_id, book, updated_at)
   VALUES ('${owner.user_id}', ${literal}::jsonb, now())
   ON CONFLICT (user_id) DO UPDATE SET book = EXCLUDED.book, updated_at = EXCLUDED.updated_at`,
);
const [check] = await sql(
  "SELECT count(*)::int AS rows, max(jsonb_array_length(book->'chapters')) AS chapters FROM user_daodejing_book",
);
console.log(`Stored: ${check.rows} row, ${check.chapters} chapters`);
