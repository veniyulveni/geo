-- ==============================================================================
-- GEO INFO — HAPUS POLICY LAMA (LEGACY) PADA public.profiles
-- File: supabase/migrations/010_drop_legacy_profile_policies.sql
-- ==============================================================================
-- Migrasi ini hanya mencatat perubahan yang sudah dijalankan secara manual di
-- database Supabase untuk membersihkan policy legacy pada tabel public.profiles.
-- ==============================================================================

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select" ON public.profiles;
DROP POLICY IF EXISTS "profiles_insert_guest" ON public.profiles;
