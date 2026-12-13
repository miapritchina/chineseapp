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

// Tatoeba is unmoderated for tone; a study card should not surprise.
const UNSAVORY =
  /\b(sex|sexy|sexual\w*|naked|nude|strip(ped|per|pers|ping)?|porn\w*|rape[ds]?|raping|rapist|fuck\w*|shit\w*|bitch\w*|whore\w*|prostitut\w*|masturbat\w*|orgasm\w*|penis|vagina|condoms?|horny|boobs?|breasts?|suicide)\b/i;

export function isUnsavory(english) {
  return UNSAVORY.test(english);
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
export function sentenceEase(tokens, rankOf) {
  const UNRANKED = 1e9;
  let hardest = 0;
  for (const w of new Set(tokens.filter(isCjkToken))) {
    hardest = Math.max(hardest, rankOf(w) ?? UNRANKED);
  }
  return { hardest, len: tokens.join("").length };
}

// Orders sentences easy → hard.
export function easierBy(rankOf) {
  const cache = new Map();
  const ease = (s) => {
    if (!cache.has(s.id)) cache.set(s.id, sentenceEase(s.tokens, rankOf));
    return cache.get(s.id);
  };
  return (a, b) => {
    const [x, y] = [ease(a), ease(b)];
    return x.hardest - y.hardest || x.len - y.len || a.id - b.id;
  };
}

// `mustKeep` (sentence ids) survive regardless — the partner-word
// examples have to be in the bank they point into.
export function pruneBank(sentences, rankOf, perWord, mustKeep = new Set()) {
  const kept = [];
  const count = new Map();
  for (const s of [...sentences].sort(easierBy(rankOf))) {
    const words = [...new Set(s.tokens.filter(isCjkToken))];
    if (!mustKeep.has(s.id) && !words.some((w) => (count.get(w) ?? 0) < perWord)) continue;
    kept.push(s);
    for (const w of words) count.set(w, (count.get(w) ?? 0) + 1);
  }
  return kept;
}

// ── Partner words (verb + noun: 打/接 + 电话) ─────────────────────────

// Words that may sit between the verb and its noun: 打了个电话.
export const PARTNER_GAP = new Set(["了", "过", "着", "个", "一个", "一"]);
const MAX_GAP = 2;

// Verbs that go with every noun and so teach nothing about any one.
export const PARTNER_STOP = new Set(
  "是 有 没 没有 有没有 还有 要 想 想要 需要 喜欢 爱 会 能 可以 知道 觉得 完 错 去 到 来 请 成 像".split(
    " ",
  ),
);

export const MIN_PAIR_COUNT = 3;
export const MIN_PAIR_PMI = 3.5;
export const MAX_PAIR_EXAMPLES = 4;
const FILLERS_PER_BASE = 6;

// Every verb+noun pair in one sentence, as [partner, base, fused]. Two
// shapes: neighbours (接 电话, with at most two gap words between), and
// one lexicon word that is itself verb+noun (打电话) — `fused`.
export function pairsIn(tokens, isVerb, isNoun, isWord) {
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (!isCjkToken(t)) continue;
    const chars = [...t];
    if (chars.length >= 3) {
      const base = chars.slice(1).join("");
      if (isWord(base) && isVerb(chars[0]) && isNoun(base)) out.push([chars[0], base, true]);
    }
    if (!isVerb(t)) continue;
    let j = i + 1;
    while (j < tokens.length && j - i <= MAX_GAP && PARTNER_GAP.has(tokens[j])) j++;
    const base = tokens[j];
    if (base && isCjkToken(base) && [...base].length >= 2 && isNoun(base)) {
      out.push([t, base, false]);
    }
  }
  return out;
}

// Verb+noun pairs the corpus attests often and specifically. A pair
// must recur (`MIN_PAIR_COUNT`) and be characteristic of that noun
// rather than of nouns in general (pointwise mutual information ≥
// `MIN_PAIR_PMI`), which is what separates 接电话 from 有电话. A fused
// word only counts if the pair is also seen apart (打了个电话): that is
// what tells a verb and its object from a plain compound (办公室). The
// noun's own measure word (一通电话) is not a partner.
//
// Returns, per base noun: its partners (most frequent first) with the
// sentences showing each, partners that mean the same grouped so they
// are never offered against each other, and filler verbs never seen
// with the noun at all — safe wrong answers when a noun has too few
// partners of its own.
export function minePairs(sentences, { isVerb, isNoun, isWord, isMeasureOf, sameMeaning, easier }) {
  const wordCount = new Map();
  const pairCount = new Map();
  const pairSentences = new Map();
  const seenApart = new Set();
  const seenWith = new Map();
  let total = 0;
  const inc = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);
  for (const s of sentences) {
    for (const t of s.tokens) {
      if (!isCjkToken(t)) continue;
      total++;
      inc(wordCount, t);
    }
    for (const [partner, base, fused] of pairsIn(s.tokens, isVerb, isNoun, isWord)) {
      const key = `${partner} ${base}`;
      inc(pairCount, key);
      if (!fused) seenApart.add(key);
      // A verb inside a lexicon word (打电话) was not counted as a token.
      if (!s.tokens.includes(partner)) inc(wordCount, partner);
      if (!s.tokens.includes(base)) inc(wordCount, base);
      if (!pairSentences.has(key)) pairSentences.set(key, []);
      pairSentences.get(key).push(s);
      if (!seenWith.has(base)) seenWith.set(base, new Set());
      seenWith.get(base).add(partner);
    }
  }

  const byBase = new Map();
  const partnerTotals = new Map();
  for (const [key, count] of pairCount) {
    const [partner, base] = key.split(" ");
    if (count < MIN_PAIR_COUNT || !seenApart.has(key)) continue;
    if (PARTNER_STOP.has(partner) || [...partner].length > 2 || isMeasureOf(partner, base))
      continue;
    const pmi = Math.log2((count * total) / (wordCount.get(partner) * wordCount.get(base)));
    if (pmi < MIN_PAIR_PMI) continue;
    if (!byBase.has(base)) byBase.set(base, []);
    byBase.get(base).push({ partner, count });
    partnerTotals.set(partner, (partnerTotals.get(partner) ?? 0) + count);
  }

  const commonPartners = [...partnerTotals].sort((a, b) => b[1] - a[1]).map(([p]) => p);
  const result = [];
  for (const [base, all] of byBase) {
    // A sentence shows one partner only if none of the noun's other
    // partners is in it too (她打了一通电话 cannot ask for 通 with 打 on
    // offer), and a partner with no such sentence is dropped.
    const names = all.map((p) => p.partner);
    const partners = [];
    for (const p of all) {
      const rivals = names.filter((n) => n !== p.partner);
      const clean = pairSentences
        .get(`${p.partner} ${base}`)
        .filter((s) => !s.tokens.some((t) => rivals.some((r) => t === r || t === r + base)));
      if (clean.length === 0) continue;
      partners.push({ ...p, examples: [...clean].sort(easier).slice(0, MAX_PAIR_EXAMPLES) });
    }
    if (partners.length === 0) continue;
    partners.sort((a, b) => b.count - a.count || a.partner.localeCompare(b.partner));
    const groups = [];
    for (const p of partners) {
      const g = groups.findIndex((rep) => sameMeaning(rep, p.partner));
      p.group = g === -1 ? groups.push(p.partner) - 1 : g;
    }
    const fillers = commonPartners
      .filter((p) => !seenWith.get(base).has(p) && !groups.some((rep) => sameMeaning(rep, p)))
      .slice(0, FILLERS_PER_BASE);
    result.push({ base, partners, fillers });
  }
  return result.sort((a, b) => a.base.localeCompare(b.base));
}
