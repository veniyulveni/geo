-- ==============================================================================
-- GEO INFO — PERBAIKAN KEAMANAN: CLEANUP AUDIT LOG & RLS PROFILES
-- File: supabase/migrations/008_fix_security.sql
-- ==============================================================================
-- Catatan:
--   Migrasi ini tidak mengubah data role yang sudah ada di public.profiles.
--   Setelah migrasi dijalankan, periksa manual daftar admin dengan:
--     SELECT id, email, role FROM public.profiles ORDER BY role, email;
--   dan sesuaikan role akun non-admin secara manual.
-- ==============================================================================

-- 1. BATASI cleanup_old_audit_logs() HANYA UNTUK ADMIN
--    Mengecek role pemanggil di dalam fungsi SECURITY DEFINER dan mencabut
--    hak eksekusi dari PUBLIC dan anon.
CREATE OR REPLACE FUNCTION public.cleanup_old_audit_logs()
RETURNS VOID AS $$
BEGIN
  IF COALESCE(public.get_current_role(), '') <> 'admin' THEN
    RAISE EXCEPTION 'Akses ditolak: hanya admin yang dapat membersihkan log audit.'
      USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.audit_log
  WHERE created_at < (now() - interval '3 years');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.cleanup_old_audit_logs() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cleanup_old_audit_logs() TO authenticated;

-- 2. PULIHKAN POLICY RLS public.profiles
--    - Hanya pemilik profil atau admin yang dapat membaca baris profiles.
--    - Pengguna non-admin tidak dapat menyisipkan/mengubah kolom role menjadi admin.
--    - Hanya admin yang dapat mengelola penuh seluruh profil (termasuk mengubah role).
--    Catatan: public.get_current_role() bertipe SECURITY DEFINER sehingga membaca
--    public.profiles sebagai pemilik fungsi (tanpa rekursi RLS pada owner standar).
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated read profiles" ON public.profiles;
DROP POLICY IF EXISTS "Allow user update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Allow user insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own guest profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile without role change" ON public.profiles;
DROP POLICY IF EXISTS "Admin can manage profiles" ON public.profiles;

CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.get_current_role() = 'admin');

CREATE POLICY "Users can insert own guest profile" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid() AND role = 'guest');

CREATE POLICY "Users can update own profile without role change" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = public.get_current_role());

CREATE POLICY "Admin can manage profiles" ON public.profiles
  FOR ALL TO authenticated
  USING (public.get_current_role() = 'admin')
  WITH CHECK (public.get_current_role() = 'admin');
