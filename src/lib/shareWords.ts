import { encodeWords, makeShareToken, shareUrl } from "./share";
import { supabase } from "./supabase";

const TABLE = "user_shares";

// One link per account: whoever opens it gets the words of that day. The
// stored list is what versions before v110 read. null = no link possible.
async function profileToken(userId: string, words: string[]): Promise<string | null> {
  try {
    const { data } = await supabase
      .from(TABLE)
      .select("token")
      .eq("user_id", userId)
      .order("created_at", { ascending: true })
      .limit(1);
    const existing = data?.[0]?.token as string | undefined;
    if (existing) {
      void supabase
        .from(TABLE)
        .update({ words })
        .eq("token", existing)
        .then(() => {});
      return existing;
    }
    const token = makeShareToken();
    const { error } = await supabase.from(TABLE).insert({ token, user_id: userId, words });
    return error ? null : token;
  } catch {
    return null;
  }
}

// Opens the phone's share sheet, or copies the link where there is none.
// Signed out or offline, the link itself carries the words.
export async function shareWords(userId: string | null, words: string[]): Promise<void> {
  if (words.length === 0) {
    alert("You haven't saved any words yet — nothing to share.");
    return;
  }
  const label = `${words.length} word${words.length === 1 ? "" : "s"}`;
  const token = userId ? await profileToken(userId, words) : null;
  const url = shareUrl(token ?? encodeWords(words));

  if (navigator.share) {
    try {
      await navigator.share({
        title: "My Chinese words",
        text: `My Chinese profile — ${label}. Open the link to import them into your list.`,
        url,
      });
      return;
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    alert(
      `Share link copied (${label}). Send it to anyone — opening it adds these words to their saved list.`,
    );
  } catch {
    window.prompt(`Copy this link to share your ${label}:`, url);
  }
}
