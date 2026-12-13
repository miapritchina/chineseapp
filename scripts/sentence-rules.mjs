// Pure rules behind the sentence bank (scripts/build-sentence-bank.mjs),
// split out so they can be tested without the corpus or the segmenter.

const CJK = /[㐀-鿿]/;
const CJK_ONLY = /^[㐀-鿿]+$/;
const ALLOWED = /^[㐀-鿿0-9，。！？、；：“”‘’（）《》…—·%]+$/;

const PUNCT = { ",": "，", "?": "？", "!": "！", ":": "：", ";": "；", "(": "（", ")": "）" };

export const MIN_HANZI = 3;
export const MAX_HANZI = 22;

export function isCjkToken(tok) {
  return CJK_ONLY.test(tok);
}

// Tatoeba mixes ASCII and full-width punctuation and digits; settle on
// one form so duplicates collapse and the allow-list stays small.
export function normalizeSentence(text) {
  let s = text.replace(/\s+/g, "");
  s = s.replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0));
  s = s.replace(/[,?!:;()]/g, (p) => PUNCT[p]);
  s = s.replace(/\.$/, "。");
  return s;
}

// Sentences a learner can read as plain Chinese: no Latin, no odd
// symbols, short enough for one phone line or two.
export function isCleanSentence(s) {
  if (!ALLOWED.test(s)) return false;
  const hanzi = [...s].filter((c) => CJK.test(c)).length;
  return hanzi >= MIN_HANZI && hanzi <= MAX_HANZI;
}

// The segmenter's vocabulary is not the app's. A token the app's
// lexicon doesn't know (昨天晚上, 接电话) is re-cut into lexicon words so
// every word token is one the app can look up: fewest pieces wins, and
// between equal cuts the one made of more common words (几/分钟, not
// 几分/钟). Characters that match nothing stay single.
export function resplit(tok, isWord, rankOf = () => undefined, maxLen = 4) {
  if (!CJK_ONLY.test(tok) || isWord(tok)) return [tok];
  const chars = [...tok];
  const UNRANKED = 1e6;
  // best[i] = cheapest cut of chars[i..]: [pieces, rank sum, piece length]
  const best = new Array(chars.length + 1);
  best[chars.length] = [0, 0, 0];
  for (let i = chars.length - 1; i >= 0; i--) {
    for (let len = 1; len <= Math.min(maxLen, chars.length - i); len++) {
      const piece = chars.slice(i, i + len).join("");
      if (len > 1 && !isWord(piece)) continue;
      const rest = best[i + len];
      const cand = [rest[0] + 1, rest[1] + (rankOf(piece) ?? UNRANKED), len];
      const cur = best[i];
      if (!cur || cand[0] < cur[0] || (cand[0] === cur[0] && cand[1] < cur[1])) best[i] = cand;
    }
  }
  const out = [];
  for (let i = 0; i < chars.length; i += best[i][2]) {
    out.push(chars.slice(i, i + best[i][2]).join(""));
  }
  return out;
}

// Keep the easiest sentences that still give every word some context:
// walk from easy to hard and keep a sentence only while one of its
// words has fewer than `perWord` sentences. Easy = the rarest word in
// it is still common, then short.
export function pruneBank(sentences, rankOf, perWord) {
  const UNRANKED = 1e9;
  const scored = sentences.map((s) => {
    const words = [...new Set(s.tokens.filter(isCjkToken))];
    let hardest = 0;
    for (const w of words) hardest = Math.max(hardest, rankOf(w) ?? UNRANKED);
    return { s, words, hardest, len: s.tokens.join("").length };
  });
  scored.sort((a, b) => a.hardest - b.hardest || a.len - b.len || a.s.id - b.s.id);
  const kept = [];
  const count = new Map();
  for (const { s, words } of scored) {
    if (!words.some((w) => (count.get(w) ?? 0) < perWord)) continue;
    kept.push(s);
    for (const w of words) count.set(w, (count.get(w) ?? 0) + 1);
  }
  return kept;
}
