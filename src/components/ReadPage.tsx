import { zhSize } from "../lib/hanzi";
import { HASH, type Page } from "../lib/routes";

const BOOKS: [Page, string, string, string][] = [
  ["classic", "三字经", "Sān Zì Jīng", "Three Character Classic"],
  ["dao", "道德经", "Dào Dé Jīng", "Dao De Jing"],
];

export function ReadPage() {
  return (
    <main className="shell" aria-label="Read">
      <div className="books">
        {BOOKS.map(([page, title, pinyin, english]) => (
          <a key={page} href={HASH[page]} className="book">
            <span className="py">{pinyin}</span>
            <span className="zh" lang="zh-Hans" style={zhSize(122)} aria-label={title}>
              {[...title].map((c) => (
                <span key={c}>{c}</span>
              ))}
            </span>
            {english}
          </a>
        ))}
      </div>
      <a href={HASH.sentence} className="make">
        <span className="entity">
          <span className="py">zàojù</span>
          <span className="zh" lang="zh-Hans" style={zhSize(76)}>
            造句
          </span>
        </span>
        <span>Build a sentence</span>
      </a>
    </main>
  );
}
