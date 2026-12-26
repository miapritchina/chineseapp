import type { PhoneticComponent } from "../hooks/usePhoneticComponents";
import type { PracticeMaterial } from "../hooks/usePracticeMaterial";
import type { usePracticeSession } from "../hooks/usePracticeSession";
import type { useReview } from "../hooks/useReview";
import { currentSurface, track } from "../lib/analytics";
import { isDue } from "../lib/fsrs";
import type { Word } from "../lib/types";
import { ChainPage } from "./ChainPage";
import { ContextPage } from "./ContextPage";
import { FocusPage } from "./FocusPage";
import { ForgePage } from "./ForgePage";
import { GameRoundEnd } from "./GameRoundEnd";
import { LearnPage } from "./LearnPage";
import { PairsPage } from "./PairsPage";
import { PartnersPage } from "./PartnersPage";
import { ReviewPage } from "./ReviewPage";
import { SiftPage } from "./SiftPage";

interface Props {
  practice: ReturnType<typeof usePracticeSession>;
  material: PracticeMaterial;
  review: ReturnType<typeof useReview>;
  newWords: Word[];
  onNewWordSeen: (word: string, gotIt: boolean) => void;
  components: PhoneticComponent[];
  componentsByChar: Map<string, PhoneticComponent>;
  randomFont: boolean;
  onOpenEntity: (key: string) => void;
}

const noteCardDone = () => track("card_done", { surface: currentSurface() });

// The drill, lesson or game that is open over the Practice page.
export function PracticeSession({
  practice,
  material,
  review,
  newWords,
  onNewWordSeen,
  components,
  componentsByChar,
  randomFont,
  onOpenEntity,
}: Props) {
  const { session, close, nextStage } = practice;
  if (!session) return null;
  const common = { onClose: close, onOpenEntity };

  switch (session.kind) {
    case "game":
      switch (session.game) {
        case "forge":
          return <ForgePage {...common} />;
        case "chain":
          return <ChainPage {...common} />;
        case "pairs":
          return <PairsPage words={material.gameWords} {...common} />;
        case "context":
          return <ContextPage words={material.gameWords} {...common} />;
        case "partners":
          return <PartnersPage words={material.gameWords} {...common} />;
      }
      break;

    case "focus":
      return (
        <FocusPage
          words={session.words}
          phonetics={componentsByChar}
          randomFont={randomFont}
          onGrade={review.grade}
          onAttributeFailure={review.attributeFailure}
          onCardDone={noteCardDone}
          {...common}
        />
      );

    case "sift":
      return (
        <SiftPage
          words={session.words}
          phonetics={componentsByChar}
          onComplete={nextStage}
          onKnow={(word) => {
            // Counts as repeated in every drill due today, except tracing:
            // recognizing a character doesn't show you can write it.
            const now = new Date();
            for (const c of review.cards.values()) {
              if (c.itemKey !== word || c.facet === "production" || !isDue(c.card, now)) continue;
              review.grade(word, "Good", c.itemKind, c.facet);
            }
          }}
          onKeep={material.keepInSift}
          onLessonDone={(word) => {
            // Just studied: asking again today would measure nothing.
            review.creditPassiveView(word);
            review.snoozeItem(word);
          }}
          onCardDone={noteCardDone}
          {...common}
        />
      );

    case "learn":
      return (
        <LearnPage
          words={session.words}
          phonetics={componentsByChar}
          onComplete={nextStage}
          onIntroduced={review.creditPassiveView}
          {...common}
        />
      );

    default:
      if (session.kind === "newWords" && session.over) {
        const { right, answered } = session;
        return (
          <GameRoundEnd
            label="New words"
            title={answered > 0 ? `${right} of ${answered} right` : "Round done"}
            hint={
              newWords.length === 0
                ? "That's every new word your characters can build right now."
                : right > 0
                  ? "The ones you got right won't come back."
                  : undefined
            }
            onAgain={newWords.length > 0 ? () => practice.play("newWords") : undefined}
            onClose={close}
          />
        );
      }
      return (
        <ReviewPage
          key={session.kind === "newWords" ? session.round : session.kind}
          settings={session.settings}
          dueCards={review.dueCards}
          cards={review.cards}
          inferenceWords={newWords}
          clusters={material.clusters}
          sweepComponents={session.kind === "sweep" ? session.components : []}
          phoneticComponents={components}
          randomFont={randomFont}
          onGrade={review.grade}
          onGradeCluster={review.gradeCluster}
          onAttributeFailure={review.attributeFailure}
          onInferenceResult={(word, gotIt) => {
            onNewWordSeen(word, gotIt);
            review.recordInference(word, gotIt);
            practice.countNewWord(gotIt);
          }}
          onCardDone={noteCardDone}
          onComplete={session.kind === "newWords" ? practice.endNewWordsRound : nextStage}
          {...common}
        />
      );
  }
}
