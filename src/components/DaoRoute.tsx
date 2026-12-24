import { useEffect, useMemo } from "react";
import { useDaodejing } from "../hooks/useDaodejing";
import { useDaodejingBook } from "../hooks/useDaodejingBook";
import { useDaodejingMarks } from "../hooks/useDaodejingMarks";
import { bookChapters, ownChapters } from "../lib/daodejing";
import { ensureDaoFonts } from "../lib/fonts";
import { DaoPage } from "./DaoPage";

interface Props {
  userId: string | null;
  onOpenChar: (char: string) => void;
  onClose: () => void;
}

// Mounted only while #/dao is open, so the text, marks and fonts load then.
export function DaoRoute({ userId, onOpenChar, onClose }: Props) {
  const { data, error } = useDaodejing();
  const { marks, setDone } = useDaodejingMarks(userId);
  const { book, state, importPdf, removeBook } = useDaodejingBook(userId);

  useEffect(() => ensureDaoFonts(import.meta.env.BASE_URL), []);

  const chapters = useMemo(
    () => (data ? (book ? bookChapters(data, book) : ownChapters(data)) : null),
    [data, book],
  );

  return (
    <DaoPage
      chapters={chapters}
      error={error}
      marks={marks}
      onSetDone={setDone}
      onOpenChar={onOpenChar}
      onClose={onClose}
      book={{
        imported: !!book,
        signedIn: !!userId,
        state,
        onImport: (file) => void importPdf(file),
        onRemove: () => void removeBook(),
      }}
    />
  );
}
