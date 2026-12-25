import { HASH, type Page } from "../lib/routes";

const TABS: [Page, string, string][] = [
  ["words", "词", "Words"],
  ["practice", "练", "Practice"],
  ["read", "读", "Read"],
];

export function TabBar({ page }: { page: Page }) {
  return (
    <nav className="tabbar" aria-label="Main">
      <ul>
        {TABS.map(([id, hanzi, label]) => (
          <li key={id}>
            <a href={HASH[id]} aria-current={page === id ? "page" : undefined}>
              <span className="zh" lang="zh-Hans" aria-hidden="true">
                {hanzi}
              </span>
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
