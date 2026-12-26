import { useClassicProgress } from "../hooks/useClassicProgress";
import { useSanzijing } from "../hooks/useSanzijing";
import { ClassicPage } from "./ClassicPage";

interface Props {
  userId: string | null;
  onOpenChar: (char: string) => void;
  onClose: () => void;
}

// Mounted only while #/classic is open, so the text and the bookmark load
// then.
export function ClassicRoute({ userId, onOpenChar, onClose }: Props) {
  const { data, error } = useSanzijing();
  const { index, advanceTo } = useClassicProgress(userId);
  return (
    <ClassicPage
      data={data}
      error={error}
      bookmarkIndex={index}
      onAdvance={advanceTo}
      onOpenChar={onOpenChar}
      onClose={onClose}
    />
  );
}
