/*
# Brainstine Core Schema — Profiles, Materials, Summaries

## Overview
Creates the foundational database schema for Brainstine, an AI-powered academic
study companion. This migration establishes three core tables for user profiles,
uploaded study materials, and AI-generated summaries, along with a private
storage bucket for file uploads.

## New Tables

### 1. profiles
Stores user display information and preferences. One row per authenticated user,
linked to auth.users by id.
- id (uuid, PK, references auth.users) — same as the auth user id
- email (text, not null) — copied from auth for convenience
- display_name (text, not null) — shown on dashboard and in greetings
- avatar_url (text, nullable) — future profile picture support
- theme_preference (text, default 'system') — 'light', 'dark', or 'system'
- created_at, updated_at (timestamptz)

### 2. materials
Stores metadata about uploaded study materials (PDFs, images, text, audio).
The actual files are stored in Supabase Storage; this table tracks extraction
status and extracted text.
- id (uuid, PK)
- user_id (uuid, not null, defaults to auth.uid(), references auth.users)
- title (text, not null) — filename or user-provided title
- type (text, not null) — 'pdf', 'image', 'text', or 'audio'
- status (text, not null, default 'pending') — 'pending', 'processing', 'ready', 'failed'
- storage_path (text, nullable) — path in the materials storage bucket
- file_size (bigint, nullable) — size in bytes
- mime_type (text, nullable)
- extracted_text (text, nullable) — extracted content from the material
- word_count (integer, nullable)
- error_message (text, nullable) — extraction failure details
- created_at, updated_at (timestamptz)

### 3. summaries
Stores AI-generated summaries, their type, revision notes, and follow-up Q&A history.
- id (uuid, PK)
- user_id (uuid, not null, defaults to auth.uid(), references auth.users)
- material_id (uuid, nullable, references materials) — source material if applicable
- title (text, not null)
- summary_type (text, not null) — 'short', 'detailed', or 'comprehensive'
- content (text, not null) — the full summary markdown
- source_text_preview (text, nullable) — first ~500 chars of source
- word_count (integer, nullable)
- is_saved (boolean, default false) — whether the user has bookmarked it
- revision_notes (text, nullable) — generated revision notes
- follow_up_history (jsonb, default '[]') — array of {question, answer, timestamp}
- created_at, updated_at (timestamptz)

## Storage
- Creates a private storage bucket 'materials' for user file uploads.
- Storage policies allow authenticated users to manage only their own files
  (path pattern: {user_id}/{filename}).

## Security
- RLS enabled on all three tables.
- profiles: users can read and update only their own profile row.
- materials: full CRUD scoped to own user_id (defaulted to auth.uid()).
- summaries: full CRUD scoped to own user_id (defaulted to auth.uid()).
- Grants limited to the authenticated role only — this app requires sign-in.
- service_role granted on materials and summaries for edge function access.

## Important Notes
1. user_id columns default to auth.uid() so frontend inserts that omit
   user_id still satisfy the WITH CHECK ownership predicate.
2. The materials storage bucket is private — files are only accessible via
   signed URLs or through the authenticated client with matching RLS policies.
3. follow_up_history uses jsonb for flexible Q&A storage without a separate table.
*/

-- ===================== PROFILES =====================
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  display_name text NOT NULL DEFAULT 'Student',
  avatar_url text,
  theme_preference text NOT NULL DEFAULT 'system' CHECK (theme_preference IN ('light', 'dark', 'system')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

GRANT SELECT, UPDATE ON profiles TO authenticated;

DROP POLICY IF EXISTS "select_own_profile" ON profiles;
CREATE POLICY "select_own_profile"
  ON profiles FOR SELECT TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "update_own_profile" ON profiles;
CREATE POLICY "update_own_profile"
  ON profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "insert_own_profile" ON profiles;
CREATE POLICY "insert_own_profile"
  ON profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

-- ===================== MATERIALS =====================
CREATE TABLE IF NOT EXISTS materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  type text NOT NULL CHECK (type IN ('pdf', 'image', 'text', 'audio')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'ready', 'failed')),
  storage_path text,
  file_size bigint,
  mime_type text,
  extracted_text text,
  word_count integer,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE materials ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON materials TO authenticated;
GRANT SELECT, INSERT, UPDATE ON materials TO service_role;

CREATE INDEX IF NOT EXISTS idx_materials_user_id ON materials(user_id);
CREATE INDEX IF NOT EXISTS idx_materials_created_at ON materials(created_at DESC);

DROP POLICY IF EXISTS "select_own_materials" ON materials;
CREATE POLICY "select_own_materials"
  ON materials FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_materials" ON materials;
CREATE POLICY "insert_own_materials"
  ON materials FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_materials" ON materials;
CREATE POLICY "update_own_materials"
  ON materials FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_materials" ON materials;
CREATE POLICY "delete_own_materials"
  ON materials FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- ===================== SUMMARIES =====================
CREATE TABLE IF NOT EXISTS summaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  material_id uuid REFERENCES materials(id) ON DELETE SET NULL,
  title text NOT NULL,
  summary_type text NOT NULL CHECK (summary_type IN ('short', 'detailed', 'comprehensive')),
  content text NOT NULL,
  source_text_preview text,
  word_count integer,
  is_saved boolean NOT NULL DEFAULT false,
  revision_notes text,
  follow_up_history jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE summaries ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON summaries TO authenticated;
GRANT SELECT, INSERT, UPDATE ON summaries TO service_role;

CREATE INDEX IF NOT EXISTS idx_summaries_user_id ON summaries(user_id);
CREATE INDEX IF NOT EXISTS idx_summaries_is_saved ON summaries(user_id, is_saved);
CREATE INDEX IF NOT EXISTS idx_summaries_created_at ON summaries(created_at DESC);

DROP POLICY IF EXISTS "select_own_summaries" ON summaries;
CREATE POLICY "select_own_summaries"
  ON summaries FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_summaries" ON summaries;
CREATE POLICY "insert_own_summaries"
  ON summaries FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_summaries" ON summaries;
CREATE POLICY "update_own_summaries"
  ON summaries FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_summaries" ON summaries;
CREATE POLICY "delete_own_summaries"
  ON summaries FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- ===================== STORAGE BUCKET =====================
INSERT INTO storage.buckets (id, name, public)
VALUES ('materials', 'materials', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies: users can manage only their own files (path: {user_id}/...)
DROP POLICY IF EXISTS "Users can upload own materials" ON storage.objects;
CREATE POLICY "Users can upload own materials"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'materials' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can read own materials" ON storage.objects;
CREATE POLICY "Users can read own materials"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'materials' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can update own materials" ON storage.objects;
CREATE POLICY "Users can update own materials"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'materials' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'materials' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can delete own materials" ON storage.objects;
CREATE POLICY "Users can delete own materials"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'materials' AND (storage.foldername(name))[1] = auth.uid()::text);

-- Service role can read materials storage for processing
DROP POLICY IF EXISTS "Service role can read materials" ON storage.objects;
CREATE POLICY "Service role can read materials"
  ON storage.objects FOR SELECT TO service_role
  USING (bucket_id = 'materials');

-- ===================== AUTO-UPDATE updated_at =====================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_profiles_updated_at ON profiles;
CREATE TRIGGER trigger_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS trigger_materials_updated_at ON materials;
CREATE TRIGGER trigger_materials_updated_at
  BEFORE UPDATE ON materials
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS trigger_summaries_updated_at ON summaries;
CREATE TRIGGER trigger_summaries_updated_at
  BEFORE UPDATE ON summaries
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
