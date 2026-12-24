-- Finished lines on the 道德经 page: one row per line the user has ever
-- marked. Unmarking keeps the row with done = false, so a newer unmark
-- on one device beats an older mark cached on another.
-- line_id is '<chapter>.<line>' (both 1-based) in public/daodejing.json.
--
-- Idempotent + additive, mirrors 0008_user_mnemonics.sql.

CREATE TABLE IF NOT EXISTS user_daodejing_lines (
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  line_id     TEXT NOT NULL,
  done        BOOLEAN NOT NULL DEFAULT true,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, line_id)
);

ALTER TABLE user_daodejing_lines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "owner read"   ON user_daodejing_lines;
DROP POLICY IF EXISTS "owner insert" ON user_daodejing_lines;
DROP POLICY IF EXISTS "owner update" ON user_daodejing_lines;

CREATE POLICY "owner read"   ON user_daodejing_lines FOR SELECT
  USING (auth.uid() = user_id);
CREATE POLICY "owner insert" ON user_daodejing_lines FOR INSERT
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "owner update" ON user_daodejing_lines FOR UPDATE
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
