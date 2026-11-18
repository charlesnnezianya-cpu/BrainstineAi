/*
# Brainstine Quiz & Examination System — examinations table

## Overview
Adds the `examinations` table to store AI-generated quizzes and exams,
student answers, graded results, scores, duration, and performance history.
Each examination is fully owned by the student who created it.

## New Tables

### examinations
Stores a complete examination record including generated questions,
student answers, graded results, and timing metadata.
- id (uuid, PK)
- user_id (uuid, not null, defaults to auth.uid(), references auth.users)
- title (text, not null) — quiz title / subject
- format (text, not null) — 'objective', 'theory', or 'mixed'
- difficulty (text, not null) — 'easy', 'intermediate', 'advanced', or 'mixed'
- question_count (integer, not null) — 10, 20, 30, or 40
- source_type (text, not null) — 'material', 'summary', 'text', or 'topic'
- source_ref (text, nullable) — material_id, summary_id, or topic name
- status (text, not null, default 'in_progress') — 'in_progress', 'completed', 'abandoned'
- questions (jsonb, not null) — array of generated question objects
- student_answers (jsonb, not null, default '[]') — array of student answer objects
- graded_answers (jsonb, nullable) — array of graded answer objects with feedback
- score (numeric, nullable) — total marks achieved
- max_score (numeric, nullable) — total possible marks
- percentage (numeric, nullable) — score as percentage
- duration_seconds (integer, nullable) — time taken to complete
- started_at (timestamptz, not null, default now())
- submitted_at (timestamptz, nullable)
- performance_assessment (text, nullable) — AI-generated performance summary
- created_at, updated_at (timestamptz)

## Security
- RLS enabled on examinations.
- Full CRUD scoped to own user_id (defaulted to auth.uid()).
- Grants limited to authenticated role only.
- service_role granted for edge function access (quiz generation + grading).

## Important Notes
1. All questions, answers, and graded results are stored as JSONB arrays
   within a single row — no separate questions table needed, since each
   exam is a self-contained record.
2. user_id defaults to auth.uid() so frontend inserts that omit user_id
   still satisfy the WITH CHECK ownership predicate.
3. The existing update_updated_at trigger function is reused.
*/

CREATE TABLE IF NOT EXISTS examinations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  format text NOT NULL CHECK (format IN ('objective', 'theory', 'mixed')),
  difficulty text NOT NULL CHECK (difficulty IN ('easy', 'intermediate', 'advanced', 'mixed')),
  question_count integer NOT NULL,
  source_type text NOT NULL CHECK (source_type IN ('material', 'summary', 'text', 'topic')),
  source_ref text,
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'abandoned')),
  questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  student_answers jsonb NOT NULL DEFAULT '[]'::jsonb,
  graded_answers jsonb,
  score numeric,
  max_score numeric,
  percentage numeric,
  duration_seconds integer,
  started_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  performance_assessment text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE examinations ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON examinations TO authenticated;
GRANT SELECT, INSERT, UPDATE ON examinations TO service_role;

CREATE INDEX IF NOT EXISTS idx_examinations_user_id ON examinations(user_id);
CREATE INDEX IF NOT EXISTS idx_examinations_status ON examinations(user_id, status);
CREATE INDEX IF NOT EXISTS idx_examinations_created_at ON examinations(created_at DESC);

DROP POLICY IF EXISTS "select_own_examinations" ON examinations;
CREATE POLICY "select_own_examinations"
  ON examinations FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_examinations" ON examinations;
CREATE POLICY "insert_own_examinations"
  ON examinations FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_examinations" ON examinations;
CREATE POLICY "update_own_examinations"
  ON examinations FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_examinations" ON examinations;
CREATE POLICY "delete_own_examinations"
  ON examinations FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Reuse the existing update_updated_at() function
DROP TRIGGER IF EXISTS trigger_examinations_updated_at ON examinations;
CREATE TRIGGER trigger_examinations_updated_at
  BEFORE UPDATE ON examinations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
