import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { PhoneticComponent } from "../hooks/usePhoneticComponents";
import { clusterFor, LEECH_LAPSES } from "../lib/confusionClusters";
import type { ClusterMemberResult } from "../lib/drillGen";
import { DRILL_HELP } from "../lib/drillHelp";
import { pickDrillFontStack } from "../lib/fonts";
import { scoreToRating, type RatingName } from "../lib/fsrs";
import { crossRefTargets, shortGloss } from "../lib/gloss";
import { idOf, type Cards, type ReviewCard } from "../lib/reviewCards";
import {
  contrastRows,
  idsShownWith,
  placeContrast,
  SessionOrder,
  sessionRows,
} from "../lib/reviewQueue";
import type { ReviewSettings } from "../lib/reviewSettings";
import { prefetchSpeech } from "../lib/speech";
import { strokeCount } from "../lib/strokes";
import type { Facet, ItemKind, Word } from "../lib/types";
import { useCharsCtx, useDictCtx, useSavedCtx } from "../state/contexts";
import { BlameCharacters } from "./BlameCharacters";
import { ClozeCharCard } from "./ClozeCharCard";
import { ClusterRecallCard } from "./ClusterRecallCard";
import { CombinedRecognitionCard } from "./CombinedRecognitionCard";
import { DisambiguationCard } from "./DisambiguationCard";
import { FamilySweepCard } from "./FamilySweepCard";
import { ProductionCard } from "./ProductionCard";
import { ReverseRecognitionCard } from "./ReverseRecognitionCard";
import { DrillShell } from "./ui/DrillShell";
import { EmptyState } from "./ui/EmptyState";
import { WordBuildCard } from "./WordBuildCard";
import { WordInferenceCard } from "./WordInferenceCard";

const WORDS_AHEAD = 5;
const STROKES_AHEAD = 8;
// A wrong pick among four options is weak evidence: from this many lapses on
// it grades Hard instead of adding another.
const CHOICE_LAPSE_LIMIT = 2;

interface Props {
  settings: ReviewSettings;
  dueCards: ReviewCard[];
  cards: Cards;
  // Drills without a card of their own: unsaved words made of known
  // characters, groups of related words, components for Family sweep.
  inferenceWords: Word[];
  clusters: string[][];
  sweepComponents: PhoneticComponent[];
  phoneticComponents: PhoneticComponent[];
  // Every card in its own typeface, so reading doesn't depend on one.
  randomFont: boolean;
  // `score` (0–1) comes from the drills that grade themselves.
  onGrade: (
    itemKey: string,
    rating: RatingName,
    kind: ItemKind,
    facet: Facet,
    score?: number,
  ) => void;
  onGradeCluster: (results: ClusterMemberResult[]) => void;
  onAttributeFailure: (char: string) => void;
  onInferenceResult: (word: string, gotIt: boolean) => void;
  // Once per graded card; the games never call it.
  onCardDone: () => void;
  onClose: () => void;
  // Called when the queue runs out, instead of showing the end.
  onComplete?: () => void;
  onOpenEntity: (key: string) => void;
}

// A review session: works through the queue (lib/reviewQueue.ts) and shows
// each card with its drill.
export function ReviewPage({
  settings,
  dueCards,
  cards,
  inferenceWords,
  clusters,
  sweepComponents,
  phoneticComponents,
  randomFont,
  onGrade,
  onGradeCluster,
  onAttributeFailure,
  onInferenceResult,
  onCardDone,
  onClose,
  onComplete,
  onOpenEntity,
}: Props) {
  const { chars } = useCharsCtx();
  const { findWord, ensureCached } = useDictCtx();
  const { saved, savedList } = useSavedCtx();
  const savedWords = useMemo(() => savedList.map((s) => s.word), [savedList]);

  const [done, setDone] = useState<Set<string>>(() => new Set());
  // The missed word whose characters can be blamed.
  const [blaming, setBlaming] = useState<string | null>(null);
  const [comparedKeys, setComparedKeys] = useState<Set<string>>(() => new Set());
  const [contrast, setContrast] = useState<{ leech: string; members: string[] } | null>(null);
  const [order] = useState(() => new SessionOrder(settings.sessionSize, settings.randomOrder));

  const queue = useMemo(() => {
    const rows = sessionRows({
      settings,
      dueCards,
      cards,
      saved,
      done,
      newWords: inferenceWords.map((w) => w.word),
      clusters,
      sweep: sweepComponents.map((c) => c.char),
    });
    return placeContrast(
      order.arrange(rows),
      contrast?.leech ?? null,
      contrastRows(contrast?.members ?? [], cards, done),
    );
  }, [
    settings,
    dueCards,
    cards,
    saved,
    done,
    inferenceWords,
    clusters,
    sweepComponents,
    contrast,
    order,
  ]);
  const current = queue[0] as ReviewCard | undefined;

  // Fetches what the next cards need: dictionary rows, the words their
  // meanings refer to, audio and strokes.
  const findWordRef = useRef(findWord);
  findWordRef.current = findWord;
  const upcoming = queue
    .slice(0, WORDS_AHEAD)
    .flatMap((c) => c.itemKey.split("+"))
    .join("+");
  useEffect(() => {
    if (!upcoming) return;
    const keys = upcoming.split("+");
    prefetchSpeech(keys);
    void ensureCached(keys).then(() =>
      ensureCached(keys.flatMap((k) => crossRefTargets(findWordRef.current(k)?.definitions ?? []))),
    );
  }, [upcoming, ensureCached]);
  const toTrace = queue
    .slice(0, STROKES_AHEAD)
    .flatMap((c) => (c.facet === "production" ? c.itemKey : []))
    .join("");
  useEffect(() => {
    for (const c of toTrace) void strokeCount(c);
  }, [toTrace]);

  const answeredRef = useRef<string | null>(null);
  const finished = !current && !blaming;
  useEffect(() => {
    if (finished) onComplete?.();
  }, [finished, onComplete]);

  if (blaming) {
    return (
      <BlameCharacters
        word={blaming}
        onBlame={(picked) => {
          picked.forEach(onAttributeFailure);
          setBlaming(null);
        }}
        onSkip={() => setBlaming(null)}
        onClose={onClose}
      />
    );
  }

  if (!current) {
    return (
      <DrillShell label="Review" onClose={onClose}>
        <EmptyState title="All caught up." hint="Nothing is due right now." />
      </DrillShell>
    );
  }

  const { itemKey, itemKind, facet, card } = current;
  const isLongWord = itemKind === "word" && [...itemKey].length > 1;
  const next = () => setDone((prev) => new Set([...prev, ...idsShownWith(current)]));
  const gradedNext = () => {
    onCardDone();
    next();
  };

  const confusable = [...itemKey].length === 1 ? clusterFor(itemKey) : null;
  if (confusable && card.lapses >= LEECH_LAPSES && !comparedKeys.has(itemKey)) {
    const members = confusable.filter((c) => c !== itemKey);
    return (
      <DrillShell
        label="Easily confused"
        onClose={onClose}
        onSkip={next}
        help={DRILL_HELP.confusable}
      >
        <DisambiguationCard
          focus={itemKey}
          neighbors={members}
          onContinue={() => {
            setComparedKeys((prev) => new Set(prev).add(itemKey));
            setContrast({ leech: itemKey, members });
          }}
          onOpenEntity={onOpenEntity}
        />
      </DrillShell>
    );
  }

  const answerScore = (score: number, failedChar?: string) => {
    // A fast double tap must not grade twice.
    if (answeredRef.current === idOf(current)) return;
    answeredRef.current = idOf(current);
    let rating = scoreToRating(score);
    const isChoice = facet === "reverseRecognition" || facet === "clozeChar";
    if (rating === "Again" && isChoice && card.lapses >= CHOICE_LAPSE_LIMIT) rating = "Hard";
    onGrade(itemKey, rating, itemKind, facet, score);
    if (score < 1) {
      // Fill the gap knows the character that failed; Reverse has to ask.
      if (failedChar) onAttributeFailure(failedChar);
      else if (facet === "reverseRecognition" && isLongWord) setBlaming(itemKey);
    }
    gradedNext();
  };

  // Meaning and sound are answered on one card, each with its own schedule.
  const answerRecognition = (meaning: RatingName, sound: RatingName) => {
    onGrade(itemKey, meaning, itemKind, "meaningRecognition");
    onGrade(itemKey, sound, itemKind, "soundRecognition");
    if ((meaning === "Again" || sound === "Again") && isLongWord) setBlaming(itemKey);
    gradedNext();
  };

  const answerNewWord = (gotIt: boolean) => {
    onInferenceResult(itemKey, gotIt);
    next();
  };

  const word = itemKind === "word" ? findWord(itemKey) : null;
  const choice = {
    gloss: shortGloss(itemKey, findWord, chars),
    savedWords,
    onScore: answerScore,
    onOpenEntity,
  };

  // Half the new words are built from characters, half guessed from them.
  const newWordDrill = () => {
    if (!word) return <EmptyState title="Loading…" />;
    const answers = {
      onGotIt: () => answerNewWord(true),
      onMissed: () => answerNewWord(false),
      onOpenEntity,
    };
    const build = [...itemKey].reduce((h, c) => h + c.charCodeAt(0), 0) % 2 === 1;
    if (build) return <WordBuildCard word={word} savedWords={savedWords} {...answers} />;
    const glossPool = [
      ...inferenceWords
        .filter((w) => w.word !== itemKey)
        .map((w) => w.definitions.slice(0, 2).join("; ")),
      ...savedWords.map((w) => findWord(w)?.definitions[0] ?? ""),
    ].filter(Boolean);
    return <WordInferenceCard word={word} glossPool={glossPool} {...answers} />;
  };

  const drill = (): { label: string; help: ReactNode; body: ReactNode } => {
    switch (facet) {
      case "wordInference":
        return { label: "New word", help: DRILL_HELP.newWord, body: newWordDrill() };
      case "reverseRecognition":
        return {
          label: "Reverse",
          help: DRILL_HELP.reverse,
          body: <ReverseRecognitionCard answer={itemKey} {...choice} />,
        };
      case "clozeChar":
        return {
          label: "Fill the gap",
          help: DRILL_HELP.cloze,
          body: <ClozeCharCard word={itemKey} {...choice} />,
        };
      case "familySweep":
        return {
          label: "Family sweep",
          help: DRILL_HELP.familySweep,
          body: (
            <FamilySweepCard
              component={sweepComponents.find((c) => c.char === itemKey)!}
              pool={phoneticComponents}
              charExists={(c) => !!chars[c]}
              onScore={next}
              onOpenEntity={onOpenEntity}
            />
          ),
        };
      case "production":
        return {
          label: "Write",
          help: DRILL_HELP.write,
          body: chars[itemKey] ? (
            <ProductionCard
              char={itemKey}
              charData={chars[itemKey]}
              onScore={answerScore}
              onOpenEntity={onOpenEntity}
            />
          ) : (
            <EmptyState title="Loading…" />
          ),
        };
      case "clusterRecall":
        return {
          label: "Cluster",
          help: DRILL_HELP.cluster,
          body: (
            <ClusterRecallCard
              cluster={itemKey.split("+")}
              onGraded={(results) => {
                onGradeCluster(results);
                gradedNext();
              }}
              onOpenEntity={onOpenEntity}
            />
          ),
        };
      default:
        return {
          label: itemKind === "word" ? "Word" : "Character",
          help: DRILL_HELP.recognition,
          body: (
            <CombinedRecognitionCard
              itemKey={itemKey}
              itemKind={itemKind}
              word={word}
              charData={chars[itemKey]}
              onGraded={answerRecognition}
              onOpenEntity={onOpenEntity}
            />
          ),
        };
    }
  };
  const { label, help, body } = drill();
  // Tracing follows the stroke data's own shapes.
  const style =
    randomFont && facet !== "production"
      ? ({ "--font-hanzi": pickDrillFontStack(idOf(current), itemKey) } as CSSProperties)
      : undefined;

  return (
    <DrillShell
      key={idOf(current)}
      style={style}
      label={label}
      onClose={onClose}
      onSkip={next}
      help={help}
    >
      {body}
    </DrillShell>
  );
}
