import { describe, it, expect, vi, beforeEach } from "vitest";

const { fromMock, rpcMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  rpcMock: vi.fn(),
}));

vi.mock("./supabase", () => ({
  supabase: {
    from: fromMock,
    rpc: rpcMock,
  },
}));

import { academicService, fetchAllRows, SUPABASE_DDL } from "./academicService";

describe("academicService._isNewRow & audit log action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rpcMock.mockResolvedValue({ error: null });
  });

  function mockCountAndUpsert(countResult: {
    count: number | null;
    error: { message: string } | null;
  }) {
    const eqMock = vi.fn().mockResolvedValue(countResult);
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock });
    const upsertMock = vi.fn().mockResolvedValue({ error: null });

    fromMock.mockReturnValue({
      select: selectMock,
      upsert: upsertMock,
    });

    return { selectMock, eqMock, upsertMock };
  }

  it("saveDosen mencatat insert saat count === 0 dan memanggil select dengan kolom PK nip", async () => {
    const { selectMock, eqMock } = mockCountAndUpsert({
      count: 0,
      error: null,
    });

    await academicService.saveDosen({
      nip: "198203152008121001",
      nama: "Dr. Budi",
      kode_dosen: "BD",
      golongan: "IV/a",
      pangkat: "Pembina",
      jabatan: "Lektor Kepala",
      is_dosen_wali: true,
    });

    expect(fromMock).toHaveBeenCalledWith("dosen");
    expect(selectMock).toHaveBeenCalledWith("nip", {
      count: "exact",
      head: true,
    });
    expect(eqMock).toHaveBeenCalledWith("nip", "198203152008121001");
    expect(rpcMock).toHaveBeenCalledWith(
      "audit_log_insert",
      expect.objectContaining({
        p_entitas: "dosen",
        p_aksi: "insert",
        p_entitas_id: "198203152008121001",
      }),
    );
  });

  it("saveDosen mencatat update saat count === 1", async () => {
    mockCountAndUpsert({ count: 1, error: null });

    await academicService.saveDosen({
      nip: "198203152008121001",
      nama: "Dr. Budi",
      kode_dosen: "BD",
      golongan: "IV/a",
      pangkat: "Pembina",
      jabatan: "Lektor Kepala",
      is_dosen_wali: true,
    });

    expect(rpcMock).toHaveBeenCalledWith(
      "audit_log_insert",
      expect.objectContaining({
        p_entitas: "dosen",
        p_aksi: "update",
        p_entitas_id: "198203152008121001",
      }),
    );
  });

  it("saveMahasiswa mencatat insert saat count === 0 dan memanggil select dengan kolom PK npm", async () => {
    const { selectMock, eqMock } = mockCountAndUpsert({
      count: 0,
      error: null,
    });

    await academicService.saveMahasiswa({
      npm: "140710220001",
      nama: "Andi",
      angkatan: 2022,
      jenis_kelamin: "L",
      fakultas: "FMIPA",
      prodi: "Geofisika",
      status: "Regulasi Akademik",
      nip_dosen_wali: null,
    });

    expect(fromMock).toHaveBeenCalledWith("mahasiswa");
    expect(selectMock).toHaveBeenCalledWith("npm", {
      count: "exact",
      head: true,
    });
    expect(eqMock).toHaveBeenCalledWith("npm", "140710220001");
    expect(rpcMock).toHaveBeenCalledWith(
      "audit_log_insert",
      expect.objectContaining({
        p_entitas: "mahasiswa",
        p_aksi: "insert",
        p_entitas_id: "140710220001",
      }),
    );
  });

  it("_isNewRow mencatat peringatan dan mengembalikan false bila query error", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockCountAndUpsert({
      count: null,
      error: { message: "permission denied" },
    });

    const result = await academicService._isNewRow(
      "mahasiswa",
      "npm",
      "140710220001",
    );

    expect(result).toBe(false);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });
});

describe("academicService transactional RPC & error handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rpcMock.mockResolvedValue({ error: null });
  });

  it("bulkReplaceAnggotaPrestasi memanggil RPC replace_anggota_prestasi tanpa id_anggota", async () => {
    await academicService.bulkReplaceAnggotaPrestasi("prestasi-1", [
      {
        id_anggota: "old-id",
        id_prestasi: "prestasi-1",
        npm: "140710220001",
        nama_lengkap: "Andi",
      },
    ]);

    expect(rpcMock).toHaveBeenCalledWith("replace_anggota_prestasi", {
      p_id_prestasi: "prestasi-1",
      p_anggota: [
        {
          id_prestasi: "prestasi-1",
          npm: "140710220001",
          nama_lengkap: "Andi",
        },
      ],
    });
    expect(fromMock).not.toHaveBeenCalled();
  });

  it("bulkReplaceAnggotaPrestasi melempar error jika RPC gagal", async () => {
    rpcMock.mockResolvedValueOnce({ error: { message: "validasi gagal" } });

    await expect(
      academicService.bulkReplaceAnggotaPrestasi("prestasi-1", []),
    ).rejects.toThrow("validasi gagal");
  });

  it("deleteDosen langsung menghapus dosen tanpa update manual mahasiswa", async () => {
    const eqMock = vi.fn().mockResolvedValue({ error: null });
    const deleteMock = vi.fn().mockReturnValue({ eq: eqMock });
    fromMock.mockReturnValue({ delete: deleteMock });

    await academicService.deleteDosen("198203152008121001");

    expect(fromMock).toHaveBeenCalledTimes(1);
    expect(fromMock).toHaveBeenCalledWith("dosen");
    expect(deleteMock).toHaveBeenCalled();
    expect(eqMock).toHaveBeenCalledWith("nip", "198203152008121001");
  });

  it("deleteDosen melempar error jika penghapusan gagal", async () => {
    const eqMock = vi
      .fn()
      .mockResolvedValue({ error: { message: "db error" } });
    const deleteMock = vi.fn().mockReturnValue({ eq: eqMock });
    fromMock.mockReturnValue({ delete: deleteMock });

    await expect(
      academicService.deleteDosen("198203152008121001"),
    ).rejects.toThrow("db error");
  });

  it("deleteMahasiswa memanggil RPC delete_mahasiswa dan melempar error bila gagal", async () => {
    await academicService.deleteMahasiswa("140710220001");
    expect(rpcMock).toHaveBeenCalledWith("delete_mahasiswa", {
      p_npm: "140710220001",
    });

    rpcMock.mockResolvedValueOnce({ error: { message: "Akses ditolak" } });
    await expect(
      academicService.deleteMahasiswa("140710220001"),
    ).rejects.toThrow(
      "Gagal menghapus mahasiswa (140710220001): Akses ditolak",
    );
  });

  it("importTracerBundle melempar error bila pengecekan mahasiswa eksisting gagal", async () => {
    const inMock = vi
      .fn()
      .mockResolvedValue({ data: null, error: { message: "network fail" } });
    const selectMock = vi.fn().mockReturnValue({ in: inMock });
    fromMock.mockReturnValue({ select: selectMock });

    await expect(
      academicService.importTracerBundle(
        [
          {
            npm: "140710220001",
            nama: "Andi",
            angkatan: 2022,
            jenis_kelamin: "L",
            fakultas: "FMIPA",
            prodi: "Geofisika",
            status: "Lulus",
            nip_dosen_wali: null,
          },
        ],
        [],
      ),
    ).rejects.toThrow("Gagal memeriksa data mahasiswa yang sudah terdaftar");
  });

  it("importTracerBundle melempar error bila upsert mahasiswa baru gagal", async () => {
    const inMock = vi.fn().mockResolvedValue({ data: [], error: null });
    const selectMock = vi.fn().mockReturnValue({ in: inMock });
    const upsertMock = vi
      .fn()
      .mockResolvedValue({ error: { message: "rls violation" } });
    fromMock.mockReturnValue({ select: selectMock, upsert: upsertMock });

    await expect(
      academicService.importTracerBundle(
        [
          {
            npm: "140710220001",
            nama: "Andi",
            angkatan: 2022,
            jenis_kelamin: "L",
            fakultas: "FMIPA",
            prodi: "Geofisika",
            status: "Lulus",
            nip_dosen_wali: null,
          },
        ],
        [],
      ),
    ).rejects.toThrow("Gagal mendaftarkan 1 mahasiswa baru ke data induk");
  });

  it("SUPABASE_DDL selaras dengan FK asli (prestasi CASCADE, tracer NO ACTION)", () => {
    expect(SUPABASE_DDL).toContain(
      "npm_mahasiswa VARCHAR REFERENCES public.mahasiswa(npm) ON DELETE CASCADE",
    );
    expect(SUPABASE_DDL).toContain(
      "npm_mahasiswa TEXT NOT NULL REFERENCES public.mahasiswa(npm),",
    );
  });
});

describe("fetchAllRows & get* pagination", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function mockPagedQuery(
    pages: Array<{ data: unknown[] | null; error: { message: string } | null }>,
  ) {
    const orderCalls: Array<{ col: string; opts: unknown }> = [];
    const rangeCalls: Array<[number, number]> = [];
    let callIdx = 0;

    const builder = {
      order: vi.fn((col: string, opts: unknown) => {
        orderCalls.push({ col, opts });
        return builder;
      }),
      range: vi.fn((from: number, to: number) => {
        rangeCalls.push([from, to]);
        const res = pages[callIdx] ?? { data: [], error: null };
        callIdx++;
        return Promise.resolve(res);
      }),
    };

    const selectMock = vi.fn().mockReturnValue(builder);
    fromMock.mockReturnValue({ select: selectMock });

    return { selectMock, orderCalls, rangeCalls };
  }

  it("mengambil multi-halaman secara bertahap dan berhenti saat halaman kosong (aman terhadap batas server)", async () => {
    const { orderCalls, rangeCalls } = mockPagedQuery([
      { data: [{ id: "1" }, { id: "2" }], error: null },
      { data: [{ id: "3" }], error: null },
      { data: [], error: null },
    ]);

    const rows = await fetchAllRows<{ id: string }>(
      "tracer_study",
      "*",
      ["id"],
      5,
    );

    expect(rows.map((r) => r.id)).toEqual(["1", "2", "3"]);
    expect(orderCalls).toEqual([
      { col: "id", opts: { ascending: true } },
      { col: "id", opts: { ascending: true } },
      { col: "id", opts: { ascending: true } },
    ]);
    expect(rangeCalls).toEqual([
      [0, 4],
      [2, 6],
      [3, 7],
    ]);
  });

  it("berhenti bersih saat halaman terakhir tepat kosong di batas pageSize", async () => {
    const { rangeCalls } = mockPagedQuery([
      { data: [{ id: "1" }, { id: "2" }], error: null },
      { data: [], error: null },
    ]);

    const rows = await fetchAllRows<{ id: string }>(
      "tracer_study",
      "*",
      ["id"],
      2,
    );

    expect(rows).toHaveLength(2);
    expect(rangeCalls).toEqual([
      [0, 1],
      [2, 3],
    ]);
  });

  it("melempar error bila halaman ke-2 gagal dimuat", async () => {
    mockPagedQuery([
      { data: [{ id: "1" }], error: null },
      { data: null, error: { message: "timeout halaman 2" } },
    ]);

    await expect(fetchAllRows("tracer_study", "*", ["id"], 10)).rejects.toThrow(
      "timeout halaman 2",
    );
  });

  it("mempertahankan urutan utama dan memakai primary key asli di semua fungsi get*", async () => {
    const cases: Array<{
      name: string;
      run: () => Promise<unknown>;
      table: string;
      expectedOrder: string[];
    }> = [
      {
        name: "getDosen",
        run: () => academicService.getDosen(),
        table: "dosen",
        expectedOrder: ["nama", "nip"],
      },
      {
        name: "getMahasiswa",
        run: () => academicService.getMahasiswa(),
        table: "mahasiswa",
        expectedOrder: ["npm"],
      },
      {
        name: "getPrestasi",
        run: () => academicService.getPrestasi(),
        table: "prestasi",
        expectedOrder: ["id_prestasi"],
      },
      {
        name: "getAnggotaPrestasi",
        run: () => academicService.getAnggotaPrestasi(),
        table: "anggota_prestasi",
        expectedOrder: ["id_anggota"],
      },
      {
        name: "getMBKM",
        run: () => academicService.getMBKM(),
        table: "riwayat_mbkm",
        expectedOrder: ["id_mbkm"],
      },
      {
        name: "getTracerAlumni",
        run: () => academicService.getTracerAlumni(),
        table: "tracer_study",
        expectedOrder: ["id"],
      },
    ];

    for (const c of cases) {
      vi.clearAllMocks();
      const { orderCalls } = mockPagedQuery([{ data: [], error: null }]);
      await c.run();
      expect(fromMock).toHaveBeenCalledWith(c.table);
      expect(orderCalls.map((o) => o.col)).toEqual(c.expectedOrder);
    }
  });
});

describe("academicService tracer_study PK id", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rpcMock.mockResolvedValue({ error: null });
  });

  it("deleteTracerAlumni menghapus berdasarkan kolom id dan mencatat audit log", async () => {
    const eqMock = vi.fn().mockResolvedValue({ error: null });
    const deleteMock = vi.fn().mockReturnValue({ eq: eqMock });
    fromMock.mockReturnValue({ delete: deleteMock });

    await academicService.deleteTracerAlumni("uuid-123");

    expect(fromMock).toHaveBeenCalledWith("tracer_study");
    expect(deleteMock).toHaveBeenCalled();
    expect(eqMock).toHaveBeenCalledWith("id", "uuid-123");
    expect(rpcMock).toHaveBeenCalledWith("audit_log_insert", {
      p_entitas: "tracer_study",
      p_aksi: "delete",
      p_entitas_id: "uuid-123",
      p_payload: { id: "uuid-123" },
    });
  });

  it("saveTracerAlumni (edit dengan id) memakai update tanpa menyertakan id di payload", async () => {
    const eqMock = vi.fn().mockResolvedValue({ error: null });
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock });
    fromMock.mockReturnValue({ update: updateMock });

    await academicService.saveTracerAlumni({
      id: "uuid-123",
      npm_mahasiswa: "140710220001",
      tahun_lulus: 2024,
      status_lulusan: "Bekerja",
      masa_tunggu_bulan: 2,
      instansi_pekerjaan: "PT GEO",
    });

    expect(fromMock).toHaveBeenCalledWith("tracer_study");
    const sentPayload = updateMock.mock.calls[0][0];
    expect(sentPayload).not.toHaveProperty("id");
    expect(sentPayload.instansi_pekerjaan).toBe("PT GEO");
    expect(eqMock).toHaveBeenCalledWith("id", "uuid-123");
    expect(rpcMock).toHaveBeenCalledWith(
      "audit_log_insert",
      expect.objectContaining({
        p_entitas: "tracer_study",
        p_aksi: "update",
        p_entitas_id: "uuid-123",
      }),
    );
  });

  it("saveTracerAlumni (edit) menampilkan pesan jelas saat unique violation (23505)", async () => {
    const eqMock = vi.fn().mockResolvedValue({
      error: {
        code: "23505",
        message: "duplicate key value violates unique constraint tracer_unique",
      },
    });
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock });
    fromMock.mockReturnValue({ update: updateMock });

    await expect(
      academicService.saveTracerAlumni({
        id: "uuid-123",
        npm_mahasiswa: "140710220001",
        tahun_lulus: 2024,
        status_lulusan: "Bekerja",
        masa_tunggu_bulan: 2,
      }),
    ).rejects.toThrow(
      "Data tracer untuk NPM 140710220001 pada tahun lulus 2024 sudah ada.",
    );
  });

  it("saveTracerAlumni (input baru) mengecek eksistensi (npm, tahun) dan mencatat insert/update", async () => {
    const setupNew = (count: number) => {
      const eq2 = vi.fn().mockResolvedValue({ count, error: null });
      const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
      const selectMock = vi.fn().mockReturnValue({ eq: eq1 });
      const upsertMock = vi.fn().mockResolvedValue({ error: null });
      fromMock.mockReturnValue({ select: selectMock, upsert: upsertMock });
      return { selectMock, eq1, eq2, upsertMock };
    };

    const insertCase = setupNew(0);
    await academicService.saveTracerAlumni({
      npm_mahasiswa: "140710220001",
      tahun_lulus: 2024,
      status_lulusan: "Bekerja",
      masa_tunggu_bulan: 1,
    });
    expect(insertCase.selectMock).toHaveBeenCalledWith("id", {
      count: "exact",
      head: true,
    });
    expect(insertCase.eq1).toHaveBeenCalledWith(
      "npm_mahasiswa",
      "140710220001",
    );
    expect(insertCase.eq2).toHaveBeenCalledWith("tahun_lulus", 2024);
    expect(insertCase.upsertMock).toHaveBeenCalledWith(
      expect.not.objectContaining({ id: expect.anything() }),
      { onConflict: "npm_mahasiswa, tahun_lulus" },
    );
    expect(rpcMock).toHaveBeenCalledWith(
      "audit_log_insert",
      expect.objectContaining({
        p_aksi: "insert",
        p_entitas_id: "140710220001|2024",
      }),
    );

    vi.clearAllMocks();
    rpcMock.mockResolvedValue({ error: null });
    setupNew(1);
    await academicService.saveTracerAlumni({
      npm_mahasiswa: "140710220001",
      tahun_lulus: 2024,
      status_lulusan: "Bekerja",
      masa_tunggu_bulan: 3,
    });
    expect(rpcMock).toHaveBeenCalledWith(
      "audit_log_insert",
      expect.objectContaining({
        p_aksi: "update",
        p_entitas_id: "140710220001|2024",
      }),
    );
  });

  it("bulkSaveTracerAlumni membuang kolom id sebelum upsert", async () => {
    const upsertMock = vi.fn().mockResolvedValue({ error: null });
    fromMock.mockReturnValue({ upsert: upsertMock });

    await academicService.bulkSaveTracerAlumni([
      {
        id: "uuid-lama",
        npm_mahasiswa: "140710220001",
        tahun_lulus: 2024,
        status_lulusan: "Bekerja",
        masa_tunggu_bulan: 2,
      },
    ]);

    const sentList = upsertMock.mock.calls[0][0];
    expect(sentList[0]).not.toHaveProperty("id");
    expect(upsertMock).toHaveBeenCalledWith(sentList, {
      onConflict: "npm_mahasiswa, tahun_lulus",
    });
  });
});
