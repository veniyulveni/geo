-- ==============================================================================
-- GEO INFO — IZINKAN HAPUS USER AUTH TANPA MENGHAPUS RIWAYAT AUDIT LOG
-- File: supabase/migrations/014_audit_log_actor_on_delete_set_null.sql
-- ==============================================================================
-- Mengubah FK audit_log.actor_id -> auth.users(id) dari NO ACTION menjadi
-- ON DELETE SET NULL agar akun di Supabase Authentication dapat dihapus tanpa
-- error, sementara jejak riwayat audit_log tetap tersimpan.
-- ==============================================================================

ALTER TABLE public.audit_log
  DROP CONSTRAINT IF EXISTS audit_log_actor_id_fkey;

ALTER TABLE public.audit_log
  ADD CONSTRAINT audit_log_actor_id_fkey
  FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL;
