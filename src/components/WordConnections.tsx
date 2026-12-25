import { useMemo, useState, type ReactNode } from "react";
import type { PhoneticComponent } from "../hooks/usePhoneticComponents";
import { useWordsWith } from "../hooks/useWordsWith";
import { connectionsOf } from "../lib/explore";
import { useCharsCtx, useSavedCtx } from "../state/contexts";
import { Entity } from "./Entity";
import { WordList } from "./WordList";

const GRID_LIMIT = 18;

interface Props {
  itemKey: string;
  phonetics: Map<string, PhoneticComponent>;
  onOpenWord: (word: string) => void;
  onOpenChar: (char: string) => void;
}

const Zh = ({ children }: { children: string }) => (
  <span className="zh" lang="zh-Hans">
    {children}
  </span>
);

// Everything a word or character leads to, under the scroll: words that
// share a character, and characters that share a piece or a sound.
export function WordConnections({ itemKey, phonetics, onOpenWord, onOpenChar }: Props) {
  const unique = [...new Set(itemKey)];
  const isWord = unique.length > 1 || itemKey !== unique[0];
  if (isWord) {
    return (
      <>
        {unique.map((c) => (
          <WordsWith key={c} char={c} except={itemKey} limit={4} onOpen={onOpenWord} />
        ))}
      </>
    );
  }
  return (
    <CharConnections
      char={itemKey}
      phonetics={phonetics}
      onOpenWord={onOpenWord}
      onOpenChar={onOpenChar}
    />
  );
}

function WordsWith(props: {
  char: string;
  except: string;
  limit: number;
  onOpen: (word: string) => void;
}) {
  const words = useWordsWith(props.char, props.except);
  return (
    <WordList
      title={
        <>
          Words with <Zh>{props.char}</Zh>
        </>
      }
      words={words}
      limit={props.limit}
      onOpen={props.onOpen}
    />
  );
}

function CharConnections({
  char,
  phonetics,
  onOpenWord,
  onOpenChar,
}: {
  char: string;
} & Omit<Props, "itemKey">) {
  const { chars } = useCharsCtx();
  const { savedList } = useSavedCtx();
  const { mine, builtWith } = useMemo(
    () =>
      connectionsOf(
        char,
        savedList.map((s) => s.word),
        chars,
      ),
    [char, savedList, chars],
  );

  const own = phonetics.get(char);
  const soundPiece = chars[char]?.components.find((p) => p.type === "sound")?.char;
  const from = soundPiece ? phonetics.get(soundPiece) : undefined;
  const members = (c: PhoneticComponent | undefined) =>
    (c?.family ?? []).filter((m) => m && m !== char && chars[m]);
  const family = members(own);
  const others = builtWith.filter((c) => !family.includes(c));

  return (
    <>
      <WordList title="Your words with it inside" words={mine} onOpen={onOpenWord} />
      <WordsWith char={char} except={char} limit={5} onOpen={onOpenWord} />
      <CharGrid
        title={
          <>
            Shares its sound with <Zh>{char}</Zh>
          </>
        }
        items={family}
        onOpen={onOpenChar}
      />
      {from && (
        <CharGrid
          title={
            <>
              Shares its sound with <Zh>{from.char}</Zh>
            </>
          }
          items={members(from)}
          onOpen={onOpenChar}
        />
      )}
      <CharGrid
        title={
          <>
            Characters with <Zh>{char}</Zh> inside
          </>
        }
        items={others}
        onOpen={onOpenChar}
      />
    </>
  );
}

function CharGrid({
  title,
  items,
  onOpen,
}: {
  title: ReactNode;
  items: string[];
  onOpen: (char: string) => void;
}) {
  const [all, setAll] = useState(false);
  if (items.length === 0) return null;
  const shown = all ? items : items.slice(0, GRID_LIMIT);
  return (
    <section className="list">
      <h2 className="h">{title}</h2>
      <div className="grid" style={{ ["--cols" as string]: 6, ["--gap" as string]: "20px" }}>
        {shown.map((c) => (
          <Entity key={c} itemKey={c} size={50} onTap={onOpen} />
        ))}
      </div>
      {shown.length < items.length && (
        <button type="button" className="btn" onClick={() => setAll(true)}>
          More
        </button>
      )}
    </section>
  );
}
