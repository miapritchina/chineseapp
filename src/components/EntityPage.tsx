import { useEffect, useRef } from "react";
import type { PhoneticComponent } from "../hooks/usePhoneticComponents";
import { useSavedCtx } from "../state/contexts";
import { MadeOf } from "./MadeOf";
import { StatusButton } from "./StatusButton";
import { WordConnections } from "./WordConnections";
import { WordHero } from "./WordHero";
import { Icon } from "./ui/Icon";
import { PageHeader } from "./ui/PageHeader";
import { SpeakButton } from "./ui/SpeakButton";

interface Props {
  // A word, a character or a component: one page for all three.
  itemKey: string;
  phonetics: Map<string, PhoneticComponent>;
  onBack: () => void;
  // Closes every page opened on the way here; absent on the first one.
  onClose?: () => void;
  onOpenWord: (word: string) => void;
  onOpenChar: (char: string) => void;
}

export function EntityPage({ itemKey, phonetics, onBack, onClose, onOpenWord, onOpenChar }: Props) {
  const { getStatus, setStatus } = useSavedCtx();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = 0;
  }, [itemKey]);

  return (
    <section
      className="page page-sheet"
      role="dialog"
      aria-modal="true"
      aria-label={itemKey}
      ref={ref}
    >
      <PageHeader
        onBack={onBack}
        actions={
          <>
            <SpeakButton text={itemKey} />
            <StatusButton
              status={getStatus(itemKey)}
              onChange={(next) => setStatus(itemKey, next)}
            />
            {onClose && (
              <button type="button" className="icon" aria-label="Close" onClick={onClose}>
                <Icon name="close" />
              </button>
            )}
          </>
        }
      />
      <div className="page-body">
        <WordHero itemKey={itemKey} />
        <MadeOf itemKey={itemKey} onOpenChar={onOpenChar} />
        <WordConnections
          key={itemKey}
          itemKey={itemKey}
          phonetics={phonetics}
          onOpenWord={onOpenWord}
          onOpenChar={onOpenChar}
        />
      </div>
    </section>
  );
}
