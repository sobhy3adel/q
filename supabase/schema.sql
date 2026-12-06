-- =====================================================================
-- PPT Class Arena (تحدي الفصل) — Supabase PostgreSQL Schema
-- Run this script inside: Supabase Dashboard -> SQL Editor -> New Query
-- =====================================================================

-- 1. Enable pgcrypto for secure random IDs & optional SQL password hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Teacher Accounts Table
CREATE TABLE IF NOT EXISTS public.teacher_accounts (
  id text PRIMARY KEY DEFAULT ('tch_' || encode(gen_random_bytes(6), 'hex')),
  full_name text NOT NULL,
  username text NOT NULL,
  password_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  active boolean NOT NULL DEFAULT true,
  notes text NOT NULL DEFAULT '',
  offline_exports_count integer NOT NULL DEFAULT 0,
  last_offline_export_at timestamptz NULL,
  last_login_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enforce unique username (case-insensitive)
CREATE UNIQUE INDEX IF NOT EXISTS teacher_accounts_username_lower_uidx
  ON public.teacher_accounts (lower(username));

-- Speed up expiry & status filtering
CREATE INDEX IF NOT EXISTS teacher_accounts_expires_at_idx
  ON public.teacher_accounts (expires_at);

-- 3. Admin Portal Settings Table (stores salted scrypt admin hash & session key)
CREATE TABLE IF NOT EXISTS public.admin_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Auto-update updated_at timestamp trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_teacher_accounts_updated_at ON public.teacher_accounts;
CREATE TRIGGER trg_teacher_accounts_updated_at
  BEFORE UPDATE ON public.teacher_accounts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_admin_settings_updated_at ON public.admin_settings;
CREATE TRIGGER trg_admin_settings_updated_at
  BEFORE UPDATE ON public.admin_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 5. Enable Row Level Security (blocks direct anonymous/browser access;
--    backend connects securely using SUPABASE_SERVICE_ROLE_KEY)
ALTER TABLE public.teacher_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_settings ENABLE ROW LEVEL SECURITY;

-- =====================================================================
-- Optional: Create a teacher account directly via SQL Editor (example):
--
-- INSERT INTO public.teacher_accounts (full_name, username, password_hash, expires_at, notes)
-- VALUES (
--   'أ. أحمد محمد',
--   'ahmed_teacher',
--   crypt('123456', gen_salt('bf', 10)),
--   now() + interval '30 days',
--   'حساب مضاف من Supabase SQL'
-- );
-- =====================================================================
