-- The user's own copy of Hatcher's word-by-word Laozi, extracted on
-- their device from the PDF they pick on the 道德经 page. The PDF is all
-- rights reserved, so its text never ships with the app: one private
-- row per user, readable by that user alone (ADR-0022).
--
-- Idempotent + additive, mirrors 0019_user_daodejing_lines.sql.

CREATE TABLE IF NOT EXISTS user_daodejing_book (
  user_id     UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  book        JSONB NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE user_daodejing_book ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "owner read"   ON user_daodejing_book;
DROP POLICY IF EXISTS "owner insert" ON user_daodejing_book;
DROP POLICY IF EXISTS "owner update" ON user_daodejing_book;
DROP POLICY IF EXISTS "owner delete" ON user_daodejing_book;

CREATE POLICY "owner read"   ON user_daodejing_book FOR SELECT
  USING (auth.uid() = user_id);
CREATE POLICY "owner insert" ON user_daodejing_book FOR INSERT
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "owner update" ON user_daodejing_book FOR UPDATE
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "owner delete" ON user_daodejing_book FOR DELETE
  USING (auth.uid() = user_id);
