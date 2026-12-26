import { useEffect } from "react";
import "./styles.css";

import { useAuth } from "./hooks/useAuth";
import { useAutoImport } from "./hooks/useAutoImport";
import { useChars } from "./hooks/useChars";
import { useDictionary } from "./hooks/useDictionary";
import { useNavigation } from "./hooks/useNavigation";
import { usePhoneticComponents } from "./hooks/usePhoneticComponents";
import { usePracticeMaterial } from "./hooks/usePracticeMaterial";
import { sessionSurface, usePracticeSession } from "./hooks/usePracticeSession";
import { useReview } from "./hooks/useReview";
import { useSaved } from "./hooks/useSaved";
import { useTypeface } from "./hooks/useTypeface";
import { useUsageTracking } from "./hooks/useUsageTracking";
import { useWordInference } from "./hooks/useWordInference";

import { activeSurface } from "./lib/analytics";
import { buildBugContext } from "./lib/bugReport";
import { PAIRS_PER_BOARD } from "./lib/pairs";
import { loadSettings } from "./lib/reviewSettings";
import { HASH } from "./lib/routes";
import { shareWords } from "./lib/shareWords";
import { setAutoSpeakEnabled } from "./lib/speech";
import { wakeUp } from "./lib/supabase";

import { BugReportModal } from "./components/BugReportModal";
import { ClassicRoute } from "./components/ClassicRoute";
import { DaoRoute } from "./components/DaoRoute";
import { EntityPage } from "./components/EntityPage";
import { FlashcardsPage } from "./components/FlashcardsPage";
import { MenuPage } from "./components/MenuPage";
import { PracticePage } from "./components/PracticePage";
import { PracticeSession } from "./components/PracticeSession";
import { PullToRefresh } from "./components/PullToRefresh";
import { ReadPage } from "./components/ReadPage";
import { SentenceStudio } from "./components/SentenceStudio";
import { SignInModal } from "./components/SignInModal";
import { StatsPage } from "./components/StatsPage";
import { TabBar } from "./components/TabBar";
import { WordsPage } from "./components/WordsPage";

import { AppStateProvider } from "./state/contexts";
import { useUIStore } from "./state/uiStore";

// Shown at the foot of the menu and sent with every bug report.
const APP_VERSION = "chinese v175";

export function App() {
  const auth = useAuth();
  const userId = auth.user?.id ?? null;
  const saved = useSaved({ userId });
  const { savedList } = saved;
  const dict = useDictionary(saved.saved);
  const { ensureCached } = dict;
  const charsData = useChars();
  const phonetics = usePhoneticComponents();
  const review = useReview({ userId, savedWords: saved.saved, chars: charsData.chars });
  const { creditPassiveView } = review;
  const newWords = useWordInference({
    userId,
    savedList,
    ensureCached,
    findWord: dict.findWord,
  });
  const material = usePracticeMaterial({
    savedList,
    saved: saved.saved,
    cards: review.cards,
    dueCards: review.dueCards,
    components: phonetics.components,
    componentsByChar: phonetics.byChar,
    chars: charsData.chars,
  });

  const nav = useNavigation();
  const { page, tab, entity, openWord, openChar, openEntity, closePage } = nav;
  const practice = usePracticeSession(material);
  const { session, close: closeSession } = practice;
  const typeface = useTypeface();

  const half = useUIStore((s) => s.half);
  const showSignIn = useUIStore((s) => s.showSignIn);
  const setShowSignIn = useUIStore((s) => s.setShowSignIn);
  const showBugReport = useUIStore((s) => s.showBugReport);
  const setShowBugReport = useUIStore((s) => s.setShowBugReport);

  useEffect(() => {
    // The database sleeps when unused; knocking early hides the wait.
    wakeUp();
    setAutoSpeakEnabled(loadSettings().autoSpeak);
  }, []);

  useEffect(() => {
    void ensureCached([...saved.saved]);
  }, [saved.saved, ensureCached]);

  useEffect(() => {
    if (page !== "practice") closeSession();
  }, [page, closeSession]);

  useEffect(() => {
    if (auth.user) setShowSignIn(false);
  }, [auth.user, setShowSignIn]);

  useAutoImport({ saved, authLoading: auth.loading });

  useUsageTracking({
    userId,
    version: APP_VERSION,
    savedWords: savedList.length,
    surface: activeSurface({ page, half, session: session && sessionSurface(session) }),
  });

  // Reading a saved word's page counts a little (v108). Not during a
  // review: that would move the open card's date and drop it unanswered.
  const reviewing = !!session && "settings" in session;
  const readKey = entity && !reviewing && saved.saved.has(entity.key) ? entity.key : null;
  useEffect(() => {
    if (readKey) creditPassiveView(readKey);
  }, [readKey, creditPassiveView]);

  const covered = page !== tab || !!session || !!entity || showSignIn || showBugReport;

  return (
    <AppStateProvider saved={saved} dict={dict} chars={charsData} auth={auth}>
      <PullToRefresh enabled={!covered} />
      <div {...(covered ? { inert: "" } : {})}>
        {tab === "words" && (
          <WordsPage
            components={phonetics.components}
            weakness={material.strengths}
            onOpenWord={openWord}
            onOpenChar={openChar}
          />
        )}
        {tab === "practice" && (
          <PracticePage
            nextWord={review.dueCards.find((c) => c.itemKind === "word")?.itemKey ?? null}
            facetCounts={material.counts}
            decksReady={{
              learn: material.learnable.length > 0,
              sift: material.siftable.length > 0,
              focus: material.problems.length > 0,
              flashcards: material.flashcards.length > 0,
            }}
            gamesReady={{
              context: material.gameWords.length > 0,
              partners: material.gameWords.length > 0,
              chain: material.chainReady,
              forge: material.forgeReady,
              pairs: material.gameWords.length >= PAIRS_PER_BOARD,
              sweep: material.sweepable.length > 0,
              newWords: newWords.words.length > 0,
            }}
            onJustStart={practice.justStart}
            onStart={practice.startReview}
            onOpenDeck={(deck) => {
              if (deck === "flashcards") window.location.hash = HASH.cards;
              else practice.openDeck(deck);
            }}
            onPlay={practice.play}
          />
        )}
        {tab === "read" && <ReadPage />}
        <TabBar page={tab} />
      </div>

      {page === "practice" && (
        <PracticeSession
          practice={practice}
          material={material}
          review={review}
          newWords={newWords.words}
          onNewWordSeen={newWords.markSeen}
          components={phonetics.components}
          componentsByChar={phonetics.byChar}
          randomFont={typeface.random}
          onOpenEntity={openEntity}
        />
      )}
      {page === "cards" && (
        <FlashcardsPage
          words={material.flashcards}
          onClose={closePage}
          onGrade={(word, rating) => {
            review.grade(word, rating, "word", "meaningRecognition");
            review.grade(word, rating, "word", "soundRecognition");
          }}
          onBrowse={creditPassiveView}
        />
      )}
      {page === "classic" && (
        <ClassicRoute userId={userId} onOpenChar={openChar} onClose={closePage} />
      )}
      {page === "dao" && <DaoRoute userId={userId} onOpenChar={openChar} onClose={closePage} />}
      {page === "sentence" && <SentenceStudio userId={userId} onClose={closePage} />}
      {page === "stats" && (
        <StatsPage
          userId={userId}
          totalWords={savedList.length}
          learnedCount={saved.learned.size}
          stabilities={[...material.strengths.values()]}
          onClose={closePage}
        />
      )}
      {page === "menu" && (
        <MenuPage
          version={APP_VERSION}
          signedIn={!!auth.user}
          typeface={typeface.label}
          onCycleTypeface={typeface.cycle}
          randomTypeface={typeface.random}
          onToggleRandomTypeface={typeface.toggleRandom}
          onShare={() =>
            void shareWords(
              userId,
              savedList.map((s) => s.word),
            )
          }
          onReportBug={() => setShowBugReport(true)}
          onSignIn={() => setShowSignIn(true)}
          onSignOut={() => void auth.signOut()}
          onClose={closePage}
        />
      )}

      {showSignIn && (
        <SignInModal
          onClose={() => setShowSignIn(false)}
          onSignIn={auth.signInWithEmail}
          onVerifyCode={auth.verifyEmailCode}
        />
      )}
      {showBugReport && (
        <BugReportModal
          userId={userId}
          context={buildBugContext({
            hash: window.location.hash,
            top: entity,
            version: APP_VERSION,
          })}
          onClose={() => setShowBugReport(false)}
        />
      )}
      {entity && (
        <EntityPage
          itemKey={entity.key}
          phonetics={phonetics.byChar}
          onBack={nav.back}
          onClose={nav.entityDepth > 1 ? nav.closeEntities : undefined}
          onOpenWord={openWord}
          onOpenChar={openChar}
        />
      )}

      {dict.error && <div className="error-banner">{dict.error}</div>}
    </AppStateProvider>
  );
}
