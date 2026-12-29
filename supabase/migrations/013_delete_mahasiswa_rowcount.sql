-- ==============================================================================
-- GEO INFO — PENGETATAN VALIDASI ROW_COUNT & EKSISTENSI PRESTASI PADA RPC
-- File: supabase/migrations/013_delete_mahasiswa_rowcount.sql
-- ==============================================================================
-- Memperbarui dua RPC transaksional:
-- 1. delete_mahasiswa: memeriksa GET DIAGNOSTICS ROW_COUNT setelah DELETE
--    mahasiswa; jika 0, melempar exception agar DELETE tracer_study ikut rollback.
-- 2. replace_anggota_prestasi: memastikan baris prestasi dengan p_id_prestasi
--    benar-benar ada sebelum menghapus anggota lama.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.delete_mahasiswa(p_npm TEXT)
RETURNS VOID AS $$
DECLARE
  v_deleted_count INTEGER;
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

  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;

  IF v_deleted_count = 0 THEN
    RAISE EXCEPTION 'Mahasiswa tidak ditemukan atau tidak boleh dihapus.'
      USING ERRCODE = 'P0002';
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.delete_mahasiswa(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_mahasiswa(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.replace_anggota_prestasi(
  p_id_prestasi UUID,
  p_anggota JSONB
)
RETURNS VOID AS $$
DECLARE
  v_item JSONB;
BEGIN
  IF COALESCE(public.get_current_role(), '') NOT IN ('admin', 'operator') THEN
    RAISE EXCEPTION 'Akses ditolak: hanya admin atau operator yang dapat mengganti anggota prestasi.'
      USING ERRCODE = '42501';
  END IF;

  IF p_id_prestasi IS NULL THEN
    RAISE EXCEPTION 'id_prestasi wajib diisi.'
      USING ERRCODE = '22004';
  END IF;

  IF p_anggota IS NULL OR jsonb_typeof(p_anggota) <> 'array' THEN
    RAISE EXCEPTION 'Parameter p_anggota harus berupa array JSON.'
      USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.prestasi WHERE id_prestasi = p_id_prestasi
  ) THEN
    RAISE EXCEPTION 'Prestasi tidak ditemukan atau tidak boleh diakses.'
      USING ERRCODE = 'P0002';
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_anggota)
  LOOP
    IF jsonb_typeof(v_item) <> 'object' THEN
      RAISE EXCEPTION 'Setiap elemen p_anggota harus berupa objek JSON.'
        USING ERRCODE = '22023';
    END IF;

    IF COALESCE(btrim(v_item->>'nama_lengkap'), '') = '' THEN
      RAISE EXCEPTION 'Field wajib nama_lengkap pada setiap anggota prestasi tidak boleh kosong.'
        USING ERRCODE = '22023';
    END IF;
  END LOOP;

  DELETE FROM public.anggota_prestasi
  WHERE id_prestasi = p_id_prestasi;

  IF jsonb_array_length(p_anggota) > 0 THEN
    INSERT INTO public.anggota_prestasi (
      id_prestasi,
      npm,
      nama_lengkap,
      prodi,
      universitas,
      peran
    )
    SELECT
      p_id_prestasi,
      NULLIF(btrim(elem->>'npm'), ''),
      btrim(elem->>'nama_lengkap'),
      NULLIF(btrim(elem->>'prodi'), ''),
      NULLIF(btrim(elem->>'universitas'), ''),
      NULLIF(btrim(elem->>'peran'), '')
    FROM jsonb_array_elements(p_anggota) AS elem;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.replace_anggota_prestasi(UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.replace_anggota_prestasi(UUID, JSONB) TO authenticated;
