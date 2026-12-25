// Strip combining tone marks + spaces → ASCII lowercase, so "laoshi"
// matches "lǎo shī".
export function normalizePinyin(s: string): string {
  return (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, "").toLowerCase();
}

export const HAN_RE = /[㐀-鿿豈-﫿]/;

// Cuts a word's reading into one syllable per character, guided by each
// character's own reading ("péngyou" → péng, you). The word's reading
// wins where they differ (银行 is yínháng, whatever 行 says alone).
export function splitPinyin(pinyin: string, readings: string[]): string[] {
  const spaced = pinyin.trim().split(/\s+/);
  if (spaced.length === readings.length) return spaced;
  let rest = pinyin.normalize("NFC").replace(/[\s'’]/g, "");
  const out: string[] = [];
  for (let i = 0; i < readings.length; i++) {
    if (i === readings.length - 1) {
      out.push(rest);
      break;
    }
    const own = normalizePinyin(readings[i]).length;
    if (own > 0 && normalizePinyin(rest.slice(0, own)) === normalizePinyin(readings[i])) {
      out.push(rest.slice(0, own));
      rest = rest.slice(own);
      continue;
    }
    const at = normalizePinyin(rest).indexOf(normalizePinyin(readings[i + 1]), 1);
    if (at < 1) return readings;
    out.push(rest.slice(0, at));
    rest = rest.slice(at);
  }
  return out;
}
