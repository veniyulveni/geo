-- ==============================================================================
-- GEO INFO — VIEW AGREGAT PUBLIK RINGKASAN DATA PRODI (BEBAS PII)
-- File: supabase/migrations/009_v_publik_ringkasan.sql
-- ==============================================================================
-- View ini terpisah dari public.v_publik_rekap (yang dipakai PublicTracerDashboard
-- untuk agregasi tracer study per tahun kelulusan) agar kedua komponen memiliki
-- skema yang stabil dan tidak saling menimpa.
-- ==============================================================================

DROP VIEW IF EXISTS public.v_publik_ringkasan;

CREATE VIEW public.v_publik_ringkasan AS
SELECT
  (SELECT count(*) FROM public.mahasiswa WHERE status = 'Regulasi Akademik')::INTEGER AS total_mahasiswa,
  (SELECT count(*) FROM public.dosen)::INTEGER AS total_dosen,
  (SELECT count(*) FROM public.prestasi)::INTEGER AS total_prestasi,
  (SELECT count(*) FROM public.riwayat_mbkm)::INTEGER AS total_mbkm,
  (SELECT count(*) FROM public.tracer_study)::INTEGER AS total_alumni;

COMMENT ON VIEW public.v_publik_ringkasan IS
  'View agregat publik (1 baris, bebas PII) untuk kartu Ringkasan Data Prodi di PublicLanding. Disengaja berjalan sebagai definer untuk isolasi tabel sumber dari publik.';

-- Cabut akses default publik, lalu berikan SELECT ke anon hanya untuk view ini.
REVOKE ALL ON public.v_publik_ringkasan FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.v_publik_ringkasan TO anon;
