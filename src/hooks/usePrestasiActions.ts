import { useState, useCallback } from "react";
import { academicService } from "../lib/academicService";
import { Prestasi, AnggotaPrestasi } from "../types";
import { errMsg } from "../lib/format";
import {
  validators,
  val,
  JENIS_TINGKAT_PRESTASI,
  formatImportRowError,
} from "../lib/validators";
import { ToastOptions } from "../components/Toast";

export function usePrestasiActions(
  triggerToast: (opts: ToastOptions) => void,
  setConfirmAction: (
    action: {
      title: string;
      message: string;
      detail?: string;
      onConfirm: () => void;
    } | null,
  ) => void,
) {
  const [prestasi, setPrestasi] = useState<Prestasi[]>([]);
  const [anggotaPrestasi, setAnggotaPrestasi] = useState<AnggotaPrestasi[]>([]);

  const refreshPrestasi = useCallback(
    async (options?: { silent?: boolean }): Promise<boolean> => {
      try {
        const data = await academicService.getPrestasi();
        setPrestasi(data);
        return true;
      } catch (err) {
        console.error("Gagal memuat prestasi:", err);
        if (!options?.silent) {
          triggerToast({
            kind: "error",
            title: "Gagal Memuat Data Prestasi",
            message: errMsg(
              err,
              "Terjadi kendala saat membaca data prestasi dari server.",
            ),
          });
        }
        return false;
      }
    },
    [triggerToast],
  );

  const refreshAnggota = useCallback(
    async (options?: { silent?: boolean }): Promise<boolean> => {
      try {
        const data = await academicService.getAnggotaPrestasi();
        setAnggotaPrestasi(data);
        return true;
      } catch (err) {
        console.error("Gagal memuat anggota prestasi:", err);
        if (!options?.silent) {
          triggerToast({
            kind: "error",
            title: "Gagal Memuat Anggota Prestasi",
            message: errMsg(
              err,
              "Terjadi kendala saat membaca data anggota prestasi dari server.",
            ),
          });
        }
        return false;
      }
    },
    [triggerToast],
  );

  const handleSavePrestasi = async (p: Prestasi) => {
    try {
      await academicService.savePrestasi(p);
      await refreshPrestasi();
      triggerToast({
        kind: "success",
        title: "Prestasi Tersimpan",
        message: `Data prestasi ${p.nama_kompetisi} berhasil disimpan.`,
      });
    } catch (err) {
      triggerToast({
        kind: "error",
        title: "Gagal Menyimpan",
        message: errMsg(err, "Terjadi kesalahan saat menyimpan data prestasi."),
      });
    }
  };

  const handleDeletePrestasi = (id: string) => {
    setConfirmAction({
      title: "Hapus Prestasi",
      message:
        "Apakah Anda yakin ingin menghapus pencatatan prestasi ini dari sistem?",
      onConfirm: async () => {
        try {
          await academicService.deletePrestasi(id);
          await refreshPrestasi();
          await refreshAnggota();
          triggerToast({
            kind: "success",
            title: "Prestasi Dihapus",
            message: "Pencatatan prestasi berhasil dihapus.",
          });
        } catch (err) {
          triggerToast({
            kind: "error",
            title: "Gagal Menghapus",
            message: errMsg(err, "Gagal menghapus data prestasi."),
          });
        }
      },
    });
  };

  const handleSaveAnggota = async (anggota: AnggotaPrestasi) => {
    try {
      await academicService.saveAnggotaPrestasi(anggota);
      await refreshAnggota();
      triggerToast({
        kind: "success",
        title: "Anggota Tersimpan",
        message: `Data anggota prestasi berhasil disimpan.`,
      });
    } catch (err) {
      triggerToast({
        kind: "error",
        title: "Gagal Menyimpan",
        message: errMsg(
          err,
          "Terjadi kesalahan saat menyimpan data anggota prestasi.",
        ),
      });
    }
  };

  const handleDeleteAnggota = async (id: string) => {
    try {
      await academicService.deleteAnggotaPrestasi(id);
      await refreshAnggota();
      triggerToast({
        kind: "success",
        title: "Anggota Dihapus",
        message: "Anggota prestasi berhasil dihapus.",
      });
    } catch (err) {
      triggerToast({
        kind: "error",
        title: "Gagal Menghapus",
        message: errMsg(err, "Gagal menghapus data anggota prestasi."),
      });
    }
  };

  const handleBulkReplaceAnggota = async (
    id_prestasi: string,
    anggota: AnggotaPrestasi[],
  ) => {
    try {
      await academicService.bulkReplaceAnggotaPrestasi(id_prestasi, anggota);
      await refreshAnggota();
    } catch (err) {
      triggerToast({
        kind: "error",
        title: "Gagal Simpan Anggota",
        message: errMsg(
          err,
          "Terjadi kesalahan saat menyimpan anggota prestasi.",
        ),
      });
    }
  };

  const handleBulkImportPrestasi = async (data: Record<string, unknown>[]) => {
    const listToInsert: Prestasi[] = [];
    const rowErrors: string[] = [];

    data.forEach((row, idx) => {
      const rowNum = idx + 1;
      const npm = String(
        row.npm_mahasiswa ||
          row["NPM Mahasiswa"] ||
          row["NPM"] ||
          row["npm"] ||
          "",
      ).trim();
      const namaMhs = String(
        row.nama_mahasiswa || row["Nama Mahasiswa"] || row["Nama"] || "",
      ).trim();
      const namaKompetisi = String(
        row.nama_kompetisi || row["Nama Kompetisi"] || "",
      ).trim();
      const tingkat = String(
        row.tingkat || row["Tingkat"] || "Nasional",
      ).trim() as Prestasi["tingkat"];
      const juaraRaw = row.juara_ke ?? row["Juara Ke"] ?? "";
      const juaraStr = String(juaraRaw).trim().toLowerCase();
      const juaraNum = (() => {
        if (!juaraStr) return NaN;
        if (/(harapan|lainnya|finalis)/.test(juaraStr)) return 4;
        const n = Number(juaraStr);
        if (!isNaN(n)) return n;
        const m = juaraStr.match(/(\d+)/);
        return m ? parseInt(m[1], 10) : NaN;
      })();
      const tahunRaw =
        row.tahun_kegiatan ?? row["Tahun"] ?? row["Tahun Kegiatan"];
      const tahunVal =
        tahunRaw !== undefined && String(tahunRaw).trim() !== ""
          ? Number(tahunRaw)
          : undefined;

      const errs: string[] = [];
      if (!npm && !namaMhs) {
        errs.push(
          formatImportRowError({
            rowIndex: rowNum,
            field: "npm_mahasiswa/nama_mahasiswa",
            message: "Minimal salah satu harus diisi.",
          }),
        );
      } else {
        if (npm) {
          const npmErr = val(validators.npm(npm));
          if (npmErr)
            errs.push(
              formatImportRowError({
                rowIndex: rowNum,
                field: "npm_mahasiswa",
                message: npmErr,
              }),
            );
        }
        if (namaMhs) {
          const namaErr = val(
            validators.nonNumericText(namaMhs, "Nama mahasiswa"),
          );
          if (namaErr)
            errs.push(
              formatImportRowError({
                rowIndex: rowNum,
                field: "nama_mahasiswa",
                message: namaErr,
              }),
            );
        }
      }

      const kompErr = val(
        validators.nonNumericText(namaKompetisi, "Nama kompetisi", true),
      );
      if (kompErr)
        errs.push(
          formatImportRowError({
            rowIndex: rowNum,
            field: "nama_kompetisi",
            message: kompErr,
          }),
        );

      const tingkatErr = val(
        validators.enum(tingkat, JENIS_TINGKAT_PRESTASI, "Tingkat"),
      );
      if (tingkatErr)
        errs.push(
          formatImportRowError({
            rowIndex: rowNum,
            field: "tingkat",
            message: tingkatErr,
          }),
        );

      const juaraErr = val(validators.juaraKe(juaraNum));
      if (juaraErr)
        errs.push(
          formatImportRowError({
            rowIndex: rowNum,
            field: "juara_ke",
            message: juaraErr,
          }),
        );

      if (tahunVal !== undefined) {
        const tahunErr = val(validators.tahun(tahunVal, "Tahun kegiatan"));
        if (tahunErr)
          errs.push(
            formatImportRowError({
              rowIndex: rowNum,
              field: "tahun_kegiatan",
              message: tahunErr,
            }),
          );
      }

      if (errs.length > 0) {
        rowErrors.push(...errs);
        return;
      }

      listToInsert.push({
        npm_mahasiswa: npm || undefined,
        nama_mahasiswa: namaMhs || undefined,
        nama_kompetisi: namaKompetisi,
        tingkat,
        juara_ke: juaraNum,
        jenis_peserta: (row.jenis_peserta ||
          row["Jenis Peserta"] ||
          "Individu") as "Individu" | "Kelompok",
        tahun_kegiatan: tahunVal,
        tempat: String(row.tempat || row["Tempat"] || "").trim() || undefined,
        dosen_pembimbing:
          String(
            row.dosen_pembimbing ||
              row["Dosen Pembimbing"] ||
              row["Dospem"] ||
              "",
          ).trim() || undefined,
      });
    });

    if (listToInsert.length === 0) {
      const sample = rowErrors.slice(0, 3).join("; ");
      const msg = sample
        ? `Tidak ada data prestasi valid. ${sample}`
        : "Tidak ada data prestasi valid yang dapat diimport.";
      triggerToast({
        kind: "error",
        title: "Import Gagal",
        message: msg,
      });
      throw new Error(msg);
    }

    try {
      await academicService.bulkInsertPrestasi(listToInsert);
      await refreshPrestasi();
      if (rowErrors.length > 0) {
        console.warn("[Import Prestasi] Baris dilewati:", rowErrors);
      }
      triggerToast({
        kind: rowErrors.length > 0 ? "warning" : "success",
        title:
          rowErrors.length > 0
            ? "Import Prestasi Berhasil Sebagian"
            : "Import Prestasi Berhasil",
        message:
          rowErrors.length > 0
            ? `${listToInsert.length} disimpan, ${rowErrors.length} error dilewati (${rowErrors.slice(0, 2).join(" | ")}).`
            : `Berhasil menambahkan/memperbarui ${listToInsert.length} data prestasi.`,
      });
    } catch (err) {
      triggerToast({
        kind: "error",
        title: "Import Gagal",
        message: errMsg(
          err,
          "Terjadi kesalahan saat menyimpan data batch prestasi.",
        ),
      });
      throw err;
    }
  };

  return {
    prestasi,
    setPrestasi,
    anggotaPrestasi,
    setAnggotaPrestasi,
    refreshPrestasi,
    refreshAnggota,
    handleSavePrestasi,
    handleDeletePrestasi,
    handleSaveAnggota,
    handleDeleteAnggota,
    handleBulkReplaceAnggota,
    handleBulkImportPrestasi,
  };
}
