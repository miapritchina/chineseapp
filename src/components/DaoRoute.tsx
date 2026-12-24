import { useDaodejing } from "../hooks/useDaodejing";
import { useDaodejingMarks } from "../hooks/useDaodejingMarks";
import { DaoPage } from "./DaoPage";

interface Props {
  userId: string | null;
  onOpenChar: (char: string) => void;
  onClose: () => void;
}

// Mounted only while #/dao is open, so the text and the marks load then.
export function DaoRoute({ userId, onOpenChar, onClose }: Props) {
  const { data, error } = useDaodejing();
  const { marks, setDone } = useDaodejingMarks(userId);
  return (
    <DaoPage
      data={data}
      error={error}
      marks={marks}
      onSetDone={setDone}
      onOpenChar={onOpenChar}
      onClose={onClose}
    />
  );
}
