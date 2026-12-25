import { useEffect } from "react";
import type { PhoneticComponent } from "../hooks/usePhoneticComponents";
import { autoSpeak } from "../lib/speech";
import { useSavedCtx } from "../state/contexts";
import { MadeOf } from "./MadeOf";
import { StatusButton } from "./StatusButton";
import { WordConnections } from "./WordConnections";
import { WordHero } from "./WordHero";
import { SpeakButton } from "./ui/SpeakButton";

interface Props {
  word: string;
  phonetics: Map<string, PhoneticComponent>;
  continueLabel: string;
  onContinue: () => void;
  onOpenEntity: (key: string) => void;
}

// The sound and star a lesson keeps in its header.
export function LearnActions({ word }: { word: string }) {
  const { getStatus, setStatus } = useSavedCtx();
  return (
    <>
      <SpeakButton text={word} />
      <StatusButton status={getStatus(word)} onChange={(next) => setStatus(word, next)} />
    </>
  );
}

// One lesson: the word page, read aloud, with a way on at the end.
export function LearnCard({ word, phonetics, continueLabel, onContinue, onOpenEntity }: Props) {
  useEffect(() => {
    autoSpeak(word);
  }, [word]);

  return (
    <>
      <WordHero itemKey={word} />
      <MadeOf itemKey={word} onOpenChar={onOpenEntity} />
      <WordConnections
        itemKey={word}
        phonetics={phonetics}
        onOpenWord={onOpenEntity}
        onOpenChar={onOpenEntity}
      />
      <div className="page-foot">
        <button type="button" className="btn red" onClick={onContinue}>
          {continueLabel}
        </button>
      </div>
    </>
  );
}
