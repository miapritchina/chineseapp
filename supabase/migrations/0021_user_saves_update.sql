-- 1. user_saves had policies for SELECT, INSERT and DELETE only. The app
--    writes statuses as an upsert, which on an existing row is an UPDATE,
--    so marking an already saved word as learned was refused.
-- 2. bug_reports accepts anonymous inserts: cap their size, and leave
--    github_issue / synced_at to the sync job.
-- 3. words_from_chars gets the same ceiling discover_words has.
--
-- Idempotent + additive (ADR-0005). Safe to re-run.

DROP POLICY IF EXISTS "owner update" ON user_saves;
CREATE POLICY "owner update" ON user_saves FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
GRANT UPDATE ON user_saves TO authenticated;

DROP POLICY IF EXISTS "anyone insert" ON bug_reports;
CREATE POLICY "anyone insert" ON bug_reports FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    (user_id IS NULL OR auth.uid() = user_id)
    AND char_length(note) <= 4000
    AND octet_length(context::text) <= 8000
    AND github_issue IS NULL
    AND synced_at IS NULL
  );

CREATE OR REPLACE FUNCTION words_from_chars(chars text[], max_results int DEFAULT 500)
RETURNS TABLE(word text, rank int)
LANGUAGE sql STABLE AS $$
  SELECT w.word, w.rank
  FROM words w
  WHERE char_length(w.word) = 2
    AND substr(w.word, 1, 1) = ANY(chars)
    AND substr(w.word, 2, 1) = ANY(chars)
  ORDER BY w.rank ASC NULLS LAST
  LIMIT LEAST(max_results, 1000);
$$;
