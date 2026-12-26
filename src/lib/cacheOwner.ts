// The device copy of user data belongs to one account. Without this, words
// and progress left by one account would be uploaded into the next one that
// signs in on the same device.

const OWNER_KEY = "chinese.cacheOwner";

const USER_DATA_KEYS = [
  "chinese.saves.v3",
  "chinese.saved",
  "chinese.learned",
  "chinese.wrote",
  "chinese.review",
  "chinese.fsrs.v1",
  "chinese.passiveCredit",
  "chinese.inferenceSeen",
  "chinese.siftKept",
  "chinese.classicProgress",
  "chinese.daodejingLines.v1",
  "chinese.daodejingBook.v1",
  "e2.sentences",
  "e2.draft",
];

// Call before anything reads or syncs `userId`'s data. True when another
// account's copy was cleared: hooks may hold it in memory, so reload. Data
// from before the first sign-in has no owner and joins the account.
export function claimCache(userId: string): boolean {
  try {
    const owner = localStorage.getItem(OWNER_KEY);
    if (owner === userId) return false;
    if (owner) for (const k of USER_DATA_KEYS) localStorage.removeItem(k);
    localStorage.setItem(OWNER_KEY, userId);
    return !!owner;
  } catch {
    return false;
  }
}
