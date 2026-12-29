-- ==============================================================================
-- GEO INFO — RPC TRANSAKSIONAL HAPUS MAHASISWA
-- File: supabase/migrations/012_delete_mahasiswa_rpc.sql
-- ==============================================================================
-- Menghapus tracer_study terlebih dahulu (karena FK tracer_study.npm_mahasiswa
-- bertipe NO ACTION), lalu menghapus mahasiswa dalam satu transaksi atomik.
-- Data prestasi, anggota_prestasi, dan riwayat_mbkm ikut terhapus lewat CASCADE.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.delete_mahasiswa(p_npm TEXT)
RETURNS VOID AS $$
BEGIN
  IF COALESCE(public.get_current_role(), '') NOT IN ('admin', 'operator') THEN
    RAISE EXCEPTION 'Akses ditolak: hanya admin atau operator yang dapat menghapus mahasiswa.'
      USING ERRCODE = '42501';
  END IF;

  IF COALESCE(btrim(p_npm), '') = '' THEN
    RAISE EXCEPTION 'NPM mahasiswa wajib diisi.'
      USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.tracer_study
  WHERE npm_mahasiswa = p_npm;

  DELETE FROM public.mahasiswa
  WHERE npm = p_npm;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Mahasiswa dengan NPM % tidak ditemukan.', p_npm
      USING ERRCODE = 'P0002';
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.delete_mahasiswa(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_mahasiswa(TEXT) TO authenticated;
