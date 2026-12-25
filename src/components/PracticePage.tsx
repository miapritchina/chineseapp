import { useEffect, useState, type ReactNode } from "react";
import { fitSize, zhSize } from "../lib/hanzi";
import {
  DRILL_FACETS,
  expandFacets,
  loadSettings,
  saveSettings,
  type DrillFacet,
  type ReviewSettings,
} from "../lib/reviewSettings";
import { setAutoSpeakEnabled } from "../lib/speech";

export type GameId = "context" | "partners" | "chain" | "forge" | "pairs" | "sweep" | "newWords";
export type WordDeck = "learn" | "sift" | "focus" | "flashcards";

const Hanzi = ({ text, size = 60, dim }: { text: string; size?: number; dim?: boolean }) => (
  <span className={`zh${dim ? " dim" : ""}`} lang="zh-Hans" style={zhSize(size)}>
    {text}
  </span>
);
const Gap = ({ size = 56 }: { size?: number }) => <span className="gap" style={zhSize(size)} />;

const DRILLS: Record<DrillFacet, { name: string; hint: string; example: ReactNode }> = {
  meaningRecognition: {
    name: "Recognition",
    hint: "recall sound and meaning",
    example: <Hanzi text="云" />,
  },
  reverseRecognition: { name: "Reverse", hint: "pick the character", example: "cloud" },
  clozeChar: {
    name: "Fill the gap",
    hint: "find the missing character",
    example: (
      <>
        <Hanzi text="电" />
        <Gap />
      </>
    ),
  },
  clusterRecall: {
    name: "Cluster recall",
    hint: "related words together",
    example: <Hanzi text="蓝白" />,
  },
  production: { name: "Write", hint: "trace it by hand", example: <Hanzi text="水" dim /> },
};

const DECKS: [WordDeck, string, string][] = [
  ["learn", "Learn", "meet new words"],
  ["sift", "Sift", "swipe away what you know"],
  ["focus", "Focus", "words that keep slipping"],
  ["flashcards", "Flashcards", "flip, no pressure"],
];

// Each example shows the move the game asks for.
const GAMES: [GameId, string, ReactNode][] = [
  ["context", "Context", <Hanzi key="e" text="电影" size={50} />],
  [
    "partners",
    "Partners",
    <>
      <Hanzi text="打" size={50} />
      <Gap size={46} />
    </>,
  ],
  ["chain", "Chain", <Hanzi key="e" text="晴天" size={50} />],
  ["forge", "Forge", <Hanzi key="e" text="苹果" size={50} />],
  [
    "pairs",
    "Pairs",
    <>
      <Hanzi text="海" size={50} />
      <Hanzi text="〇" size={46} dim />
    </>,
  ],
  ["sweep", "Sweep", <Hanzi key="e" text="央英" size={50} />],
  ["newWords", "New words", <Hanzi key="e" text="海水" size={50} />],
];

const SIZE_STEP = 5;
const SIZE_MAX = 100;
// The far-right stop past the maximum means everything due (null).
const SIZE_ALL = SIZE_MAX + SIZE_STEP;

interface Props {
  // The next word due, shown large as the way in.
  nextWord: string | null;
  // Cards due per drill; a drill with nothing due is dimmed.
  facetCounts: Record<string, number>;
  decksReady: Record<WordDeck, boolean>;
  gamesReady: Record<GameId, boolean>;
  // "Just start" (v114): one tap, App builds the whole session from the
  // saved settings.
  onJustStart: () => void;
  onStart: (settings: ReviewSettings) => void;
  onOpenDeck: (deck: WordDeck) => void;
  onPlay: (game: GameId) => void;
}

export function PracticePage({
  nextWord,
  facetCounts,
  decksReady,
  gamesReady,
  onJustStart,
  onStart,
  onOpenDeck,
  onPlay,
}: Props) {
  const [settings, setSettings] = useState<ReviewSettings>(loadSettings);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { enabledFacets, sessionSize } = settings;

  useEffect(() => {
    saveSettings(settings);
    setAutoSpeakEnabled(settings.autoSpeak);
  }, [settings]);

  const change = (patch: Partial<ReviewSettings>) => setSettings((s) => ({ ...s, ...patch }));
  const toggleFacet = (f: DrillFacet) => {
    const next = enabledFacets.includes(f)
      ? enabledFacets.filter((x) => x !== f)
      : [...enabledFacets, f];
    if (next.length > 0) change({ enabledFacets: next });
  };

  const nothingToDo = nextWord === null && !decksReady.learn;

  return (
    <main className="shell practice" aria-label="Practice">
      <button type="button" className="start" onClick={onJustStart} disabled={nothingToDo}>
        {nextWord && (
          <span
            className="zh"
            lang="zh-Hans"
            style={zhSize(fitSize(nextWord, 166))}
            aria-hidden="true"
          >
            {nextWord}
          </span>
        )}
        <strong>{nothingToDo ? "All caught up" : "Just start"}</strong>
        <span className="mut">
          {nothingToDo
            ? "Nothing is due right now."
            : `Your usual drills${decksReady.learn ? ", then a few new words" : ""}.`}
        </span>
      </button>

      <div className="row practice-head">
        <h2 className="h">One drill</h2>
        <button
          type="button"
          className="btn small mut"
          aria-expanded={settingsOpen}
          aria-label="Session settings"
          onClick={() => setSettingsOpen((v) => !v)}
        >
          {sessionSize === null ? "all due" : `${sessionSize} cards`}
        </button>
      </div>
      {settingsOpen && (
        <div className="size-row">
          <input
            type="range"
            min={SIZE_STEP}
            max={SIZE_ALL}
            step={SIZE_STEP}
            value={sessionSize ?? SIZE_ALL}
            aria-label="Cards per session"
            aria-valuetext={sessionSize === null ? "All due" : `${sessionSize} cards`}
            onChange={(e) => {
              const n = Number(e.target.value);
              change({ sessionSize: n >= SIZE_ALL ? null : n });
            }}
          />
          <Switch
            label="Shuffle"
            on={settings.randomOrder}
            onChange={(randomOrder) => change({ randomOrder })}
          />
          <Switch
            label="Speak answers"
            on={settings.autoSpeak}
            onChange={(autoSpeak) => change({ autoSpeak })}
          />
          <Switch
            label="Characters of my words too"
            on={settings.includeSubchars}
            onChange={(includeSubchars) => change({ includeSubchars })}
          />
          <h3 className="h">In “Just start”</h3>
          {DRILL_FACETS.map((f) => (
            <Switch
              key={f}
              label={DRILLS[f].name}
              on={enabledFacets.includes(f)}
              onChange={() => toggleFacet(f)}
            />
          ))}
        </div>
      )}
      {DRILL_FACETS.map((f) => {
        const { name, hint, example } = DRILLS[f];
        const due = (facetCounts[f] ?? 0) > 0;
        return (
          <button
            key={f}
            type="button"
            className="drill-row"
            disabled={!due}
            onClick={() => onStart({ ...settings, enabledFacets: expandFacets([f]) })}
          >
            <span className="drill-eg" aria-hidden="true">
              {example}
            </span>
            <span className="drill-text">
              <span className="drill-name">{name}</span>
              <span className="mut small">{due ? hint : "nothing due"}</span>
            </span>
          </button>
        );
      })}

      <h2 className="h">Your words</h2>
      {DECKS.map(([id, name, hint]) => (
        <button
          key={id}
          type="button"
          className="drill-row is-line"
          disabled={!decksReady[id]}
          onClick={() => onOpenDeck(id)}
        >
          <span className="drill-name">{name}</span>
          <span className="mut small">{hint}</span>
        </button>
      ))}

      <h2 className="h">Games</h2>
      <div className="grid games">
        {GAMES.map(([id, name, example]) => (
          <button
            key={id}
            type="button"
            className="game"
            disabled={!gamesReady[id]}
            onClick={() => onPlay(id)}
          >
            <span className="drill-eg" aria-hidden="true">
              {example}
            </span>
            {name}
          </button>
        ))}
      </div>
    </main>
  );
}

function Switch({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      className="switch"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
    >
      <span>{label}</span>
      <span>{on ? "on" : "off"}</span>
    </button>
  );
}
