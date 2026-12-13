// Partner words (v169, owner's idea — "coupled words"): which verb goes
// with a noun — 打 / 接 / 回 + 电话. The pairs are mined from the
// sentence corpus at build time (scripts/sentence-rules.mjs →
// `minePairs`) and ride in public/sentences.json. The Partners game
// shows a sentence with the verb missing and offers the noun's other
// partners as the wrong answers.

import { shuffle, type Rand } from "./drillGen";
import { pickSentence, type BankSentence, type Partner, type SentenceBank } from "./sentences";

// Words that may sit between the verb and its noun: 打了个电话.
// Mirrors PARTNER_GAP in scripts/sentence-rules.mjs.
const GAP = new Set(["了", "过", "着", "个", "一个", "一"]);
const MAX_GAP = 2;

export interface PartnerSpot {
  // Token holding the verb.
  index: number;
  // The verb and noun are one dictionary word (打电话) in that token.
  fused: boolean;
  // Token holding the noun (same as `index` when fused).
  baseIndex: number;
}

export function findPartner(tokens: string[], partner: string, base: string): PartnerSpot | null {
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] === partner + base) return { index: i, fused: true, baseIndex: i };
    if (tokens[i] !== partner) continue;
    let j = i + 1;
    while (j < tokens.length && j - i <= MAX_GAP && GAP.has(tokens[j])) j++;
    if (tokens[j] === base) return { index: i, fused: false, baseIndex: j };
  }
  return null;
}

export interface PartnerCard {
  base: string;
  partner: string;
  sentence: BankSentence;
  spot: PartnerSpot;
  options: string[];
  // The noun's other partners, for the "also" line after answering.
  family: string[];
}

export const PARTNER_OPTIONS = 4;
export const PARTNER_ROUND = 8;
const PER_BASE = 2;

// Wrong answers: the noun's other partners first (that is the lesson —
// 打 vs 接), never one that means the same as the answer; fillers top
// the set up when the noun has few partners.
export function partnerOptions(
  bank: SentenceBank,
  base: string,
  answer: Partner,
  rand: Rand = Math.random,
): string[] {
  const set = bank.partners.get(base);
  if (!set) return [answer.partner];
  const rivals = shuffle(
    set.partners.filter((p) => p.group !== answer.group).map((p) => p.partner),
    rand,
  );
  const wrong = [...new Set([...rivals, ...set.fillers])]
    .filter((w) => w !== answer.partner)
    .slice(0, PARTNER_OPTIONS - 1);
  return shuffle([answer.partner, ...wrong], rand);
}

// Nouns to play, in priority order: saved ones (and the noun inside a
// saved verb+noun word — 打电话 → 电话), then nouns the user can read
// because they know every character.
export function partnerBases(
  bank: SentenceBank,
  pool: string[],
  isKnown: (word: string) => boolean,
): string[] {
  const own: string[] = [];
  for (const w of pool) {
    if (bank.partners.has(w)) own.push(w);
    const inner = [...w].slice(1).join("");
    const set = bank.partners.get(inner);
    if (set?.partners.some((p) => p.partner + inner === w)) own.push(inner);
  }
  const readable = [...bank.partners.keys()].filter(isKnown);
  return [...new Set([...own, ...readable])];
}

// One round of cards. `played` holds "verb noun" keys already shown
// this session so further rounds bring new pairs.
export function buildPartnerRound(
  bank: SentenceBank,
  bases: string[],
  isKnown: (word: string) => boolean,
  played: Set<string> = new Set(),
  rand: Rand = Math.random,
  size = PARTNER_ROUND,
): PartnerCard[] {
  const cards: PartnerCard[] = [];
  const usedSentences = new Set<number>();
  // Walk the nouns in priority order, a few at a time, so saved nouns
  // fill the round before merely readable ones get a turn.
  for (let start = 0; start < bases.length && cards.length < size; start += size) {
    const combos = bases.slice(start, start + size).flatMap((base) =>
      shuffle(bank.partners.get(base)?.partners ?? [], rand)
        .filter((p) => !played.has(`${p.partner} ${base}`))
        .slice(0, PER_BASE)
        .map((p) => ({ base, p })),
    );
    for (const { base, p } of shuffle(combos, rand)) {
      if (cards.length >= size) break;
      const sentence = pickSentence(bank, base, isKnown, rand, usedSentences, p.examples);
      const spot = sentence && findPartner(sentence.tokens, p.partner, base);
      if (!sentence || !spot) continue;
      usedSentences.add(sentence.id);
      cards.push({
        base,
        partner: p.partner,
        sentence,
        spot,
        options: partnerOptions(bank, base, p, rand),
        family: bank.partners
          .get(base)!
          .partners.map((x) => x.partner)
          .filter((x) => x !== p.partner),
      });
    }
  }
  return shuffle(cards, rand);
}
