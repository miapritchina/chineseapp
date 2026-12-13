// Sentence bank (v168): real sentences from Tatoeba, pre-cut into
// words at build time (scripts/build-sentence-bank.mjs →
// public/sentences.json). Powers the Context game: a saved word shown
// inside a sentence made, as far as possible, of words the user knows.
// The same file carries the partner-word data (lib/partners.ts).

import { shuffle, type Rand } from "./drillGen";

export interface BankSentence {
  id: number;
  tokens: string[];
  english: string;
}

// A verb that goes with a noun (接 with 电话) and the sentences showing
// it. Verbs of one `group` mean the same and are never offered against
// each other.
export interface Partner {
  partner: string;
  group: number;
  examples: number[];
}

export interface PartnerSet {
  base: string;
  // Verbs never seen with the noun: safe wrong answers.
  fillers: string[];
  partners: Partner[];
}

export interface SentenceBank {
  sentences: BankSentence[];
  // word → indexes into `sentences` where it appears as a whole token.
  byWord: Map<string, number[]>;
  // noun → its partner verbs.
  partners: Map<string, PartnerSet>;
}

export interface RawSentenceBank {
  sentences: [number, string, string][];
  pairs?: [string, string[], [string, number, number[]][]][];
}

const CJK_ONLY = /^[㐀-鿿]+$/;

export function isWordToken(tok: string): boolean {
  return CJK_ONLY.test(tok);
}

export function parseSentenceBank(raw: RawSentenceBank): SentenceBank {
  const sentences: BankSentence[] = [];
  const byWord = new Map<string, number[]>();
  for (const [id, joined, english] of raw.sentences) {
    const tokens = joined.split(" ");
    const idx = sentences.push({ id, tokens, english }) - 1;
    for (const w of new Set(tokens)) {
      if (!isWordToken(w)) continue;
      const list = byWord.get(w);
      if (list) list.push(idx);
      else byWord.set(w, [idx]);
    }
  }
  const partners = new Map<string, PartnerSet>();
  for (const [base, fillers, list] of raw.pairs ?? []) {
    partners.set(base, {
      base,
      fillers,
      partners: list.map(([partner, group, examples]) => ({ partner, group, examples })),
    });
  }
  return { sentences, byWord, partners };
}

export function sentenceText(s: BankSentence): string {
  return s.tokens.join("");
}

// The dictionary gives one citation reading per character, which for
// the commonest one-character words is not how they sound in a
// sentence (了 liǎo, 着 zhāo, 还 huán). Their usual running-text reading:
const RUNNING_READING: Record<string, string> = {
  了: "le",
  的: "de",
  着: "zhe",
  得: "de",
  地: "de",
  吗: "ma",
  呢: "ne",
  吧: "ba",
  啊: "a",
  们: "men",
  个: "gè",
  还: "hái",
  都: "dōu",
  要: "yào",
  会: "huì",
  行: "xíng",
  长: "cháng",
  为: "wèi",
  和: "hé",
  没: "méi",
  不: "bù",
  好: "hǎo",
  看: "kàn",
  大: "dà",
  只: "zhǐ",
  种: "zhǒng",
  中: "zhōng",
  少: "shǎo",
  过: "guò",
  那: "nà",
  哪: "nǎ",
  谁: "shéi",
  给: "gěi",
  说: "shuō",
  教: "jiāo",
  更: "gèng",
  当: "dāng",
  发: "fā",
  干: "gàn",
  分: "fēn",
  几: "jǐ",
  把: "bǎ",
  便: "biàn",
  重: "zhòng",
  正: "zhèng",
  难: "nán",
  数: "shù",
  空: "kōng",
  将: "jiāng",
  喝: "hē",
  累: "lèi",
  差: "chà",
  花: "huā",
};

// Pinyin to print over a sentence token. `dictPinyin` is the reading
// the caller found for it (dictionary row or character data).
export function tokenPinyin(tok: string, dictPinyin: string): string {
  return RUNNING_READING[tok] ?? dictPinyin;
}

export function tatoebaUrl(s: BankSentence): string {
  return `https://tatoeba.org/sentences/show/${s.id}`;
}

// A word counts as known when it is saved, or when every character in
// it appears in a saved word — the same "known characters" notion the
// New words game builds on. Function words (的, 了, 我) are rarely saved
// themselves but nearly always pass the character test.
export function makeKnown(savedWords: string[]): (word: string) => boolean {
  const saved = new Set(savedWords);
  const chars = new Set(savedWords.flatMap((w) => [...w]));
  return (word) => saved.has(word) || [...word].every((c) => chars.has(c));
}

// Share of the sentence's other words the user knows (0–1).
export function coverage(
  s: BankSentence,
  target: string,
  isKnown: (word: string) => boolean,
): number {
  const others = s.tokens.filter((t) => isWordToken(t) && t !== target);
  if (others.length === 0) return 0;
  return others.filter(isKnown).length / others.length;
}

const MIN_CONTEXT_WORDS = 3;
const TOP_CHOICES = 3;

// The sentence to show a word in: most-known first, shorter on ties,
// then a random pick among the best few so repeat rounds vary. A
// two-word sentence is no context at all, so it only wins by default.
export function pickSentence(
  bank: SentenceBank,
  word: string,
  isKnown: (word: string) => boolean,
  rand: Rand = Math.random,
  avoid: Set<number> = new Set(),
  // Sentence indexes to choose among; default: every sentence with the word.
  among: number[] = bank.byWord.get(word) ?? [],
): BankSentence | null {
  const candidates = among
    .map((i) => bank.sentences[i])
    .filter((s) => !avoid.has(s.id))
    .map((s) => {
      const words = s.tokens.filter(isWordToken).length;
      return {
        s,
        thin: words < MIN_CONTEXT_WORDS ? 1 : 0,
        cover: coverage(s, word, isKnown),
        words,
      };
    })
    .sort((a, b) => a.thin - b.thin || b.cover - a.cover || a.words - b.words || a.s.id - b.s.id);
  if (candidates.length === 0) return null;
  const top = candidates.slice(0, TOP_CHOICES).filter((c) => c.thin === candidates[0].thin);
  return top[Math.floor(rand() * top.length)].s;
}

export interface ContextCard {
  word: string;
  sentence: BankSentence;
}

export const CONTEXT_ROUND = 8;

// One round: words from the front of the pool (App orders it due-first)
// that have a sentence, lightly shuffled, each with its own sentence.
// `skip` holds words already played this session.
export function buildContextRound(
  bank: SentenceBank,
  pool: string[],
  isKnown: (word: string) => boolean,
  skip: Set<string> = new Set(),
  rand: Rand = Math.random,
  size = CONTEXT_ROUND,
): ContextCard[] {
  const eligible = pool.filter((w) => !skip.has(w) && bank.byWord.has(w));
  const chosen = shuffle(eligible.slice(0, size * 3), rand).slice(0, size);
  const used = new Set<number>();
  const cards: ContextCard[] = [];
  for (const word of chosen) {
    const sentence = pickSentence(bank, word, isKnown, rand, used);
    if (!sentence) continue;
    used.add(sentence.id);
    cards.push({ word, sentence });
  }
  return cards;
}
