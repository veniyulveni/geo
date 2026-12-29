import { useState, useCallback } from "react";
import { academicService } from "../lib/academicService";
import { Mahasiswa } from "../types";
import { errMsg } from "../lib/format";
import {
  validators,
  val,
  JENIS_STATUS_MAHASISWA,
  formatImportRowError,
} from "../lib/validators";
import { ToastOptions } from "../components/Toast";

export interface MahasiswaRelatedCounts {
  prestasi: number;
  anggota: number;
  mbkm: number;
  tracer: number;
}

export function useMahasiswaActions(
  triggerToast: (opts: ToastOptions) => void,
  setConfirmAction: (
    action: {
      title: string;
      message: string;
      detail?: string;
      onConfirm: () => void;
    } | null,
  ) => void,
  onRefresh: () => Promise<void>,
  getRelatedCounts?: (npm: string) => MahasiswaRelatedCounts,
) {
  const [mahasiswa, setMahasiswa] = useState<Mahasiswa[]>([]);

  const refreshMahasiswa = useCallback(
    async (options?: { silent?: boolean }): Promise<boolean> => {
      try {
        const data = await academicService.getMahasiswa();
        setMahasiswa(data);
        return true;
      } catch (err) {
        console.error("Gagal memuat mahasiswa:", err);
        if (!options?.silent) {
          triggerToast({
            kind: "error",
            title: "Gagal Memuat Data Mahasiswa",
            message: errMsg(
              err,
              "Terjadi kendala saat membaca data mahasiswa dari server.",
            ),
          });
        }
        return false;
      }
    },
    [triggerToast],
  );

  const handleSaveMahasiswa = async (mhs: Mahasiswa) => {
    try {
      await academicService.saveMahasiswa(mhs);
      await refreshMahasiswa();
      triggerToast({
        kind: "success",
        title: "Data Disimpan",
        message: `Berhasil menyimpan data mahasiswa ${mhs.nama}.`,
      });
    } catch (err) {
      triggerToast({
        kind: "error",
        title: "Gagal Menyimpan",
        message: errMsg(err, "Tidak dapat menyimpan data mahasiswa."),
      });
    }
  };

  const normalizeGender = (val: string): string => {
    const v = val.trim().toLowerCase();
    if (v === "l" || v === "laki-laki") return "L";
    if (v === "p" || v === "perempuan") return "P";
    return "L";
  };

  const handleBulkImportMahasiswa = async (data: Record<string, unknown>[]) => {
    try {
      const formattedData: Mahasiswa[] = [];
      const rowErrors: string[] = [];

      data.forEach((row, idx) => {
        const rowNum = idx + 1;
        const npm = String(row.NPM || row.npm || "").trim();
        const nama = String(row.Nama || row.nama || "").trim();
        const angkatanRaw = row.Angkatan ?? row.angkatan;
        const angkatan =
          angkatanRaw !== undefined && String(angkatanRaw).trim() !== ""
            ? Number(angkatanRaw)
            : NaN;
        const status =
          (String(
            row.Status || row.status || "",
          ).trim() as Mahasiswa["status"]) || "Regulasi Akademik";
        const nipWali =
          String(row["NIP Dosen Wali"] || row.nip_dosen_wali || "").replace(
            /\s+/g,
            "",
          ) || null;
        const tahunLulusRaw = row["Tahun Lulus"] ?? row.tahun_lulus;
        const tahun_lulus =
          tahunLulusRaw !== undefined && String(tahunLulusRaw).trim() !== ""
            ? Number(tahunLulusRaw)
            : undefined;

        const errs: string[] = [];
        const npmErr = val(validators.npm(npm));
        if (npmErr)
          errs.push(
            formatImportRowError({
              rowIndex: rowNum,
              field: "NPM",
              message: npmErr,
            }),
          );
        const namaErr = val(validators.nama(nama));
        if (namaErr)
          errs.push(
            formatImportRowError({
              rowIndex: rowNum,
              field: "Nama",
              message: namaErr,
            }),
          );
        const angkatanErr = val(validators.angkatan(angkatan));
        if (angkatanErr)
          errs.push(
            formatImportRowError({
              rowIndex: rowNum,
              field: "Angkatan",
              message: angkatanErr,
            }),
          );
        const statusErr = val(
          validators.enum(status, JENIS_STATUS_MAHASISWA, "Status"),
        );
        if (statusErr)
          errs.push(
            formatImportRowError({
              rowIndex: rowNum,
              field: "Status",
              message: statusErr,
            }),
          );
        if (status === "Lulus" && tahun_lulus !== undefined) {
          const tlErr = val(validators.tahunLulus(tahun_lulus, angkatan));
          if (tlErr)
            errs.push(
              formatImportRowError({
                rowIndex: rowNum,
                field: "Tahun Lulus",
                message: tlErr,
              }),
            );
        } else if (status === "Lulus" && tahun_lulus === undefined) {
          errs.push(
            formatImportRowError({
              rowIndex: rowNum,
              field: "Tahun Lulus",
              message: "Tahun lulus wajib diisi untuk status Lulus.",
            }),
          );
        }
        if (nipWali) {
          const nipErr = val(validators.nip(nipWali));
          if (nipErr)
            errs.push(
              formatImportRowError({
                rowIndex: rowNum,
                field: "NIP Dosen Wali",
                message: nipErr,
              }),
            );
        }

        if (errs.length > 0) {
          rowErrors.push(...errs);
          return;
        }

        formattedData.push({
          npm,
          nama,
          angkatan,
          jenis_kelamin: normalizeGender(
            String(row["Jenis Kelamin"] || row.jenis_kelamin || ""),
          ),
          fakultas:
            String(row.Fakultas || row.fakultas || "").trim() || "FMIPA",
          prodi: String(row.Prodi || row.prodi || "").trim() || "Geofisika",
          status,
          nip_dosen_wali: nipWali,
          tahun_lulus,
        });
      });

      if (formattedData.length === 0) {
        const sample = rowErrors.slice(0, 3).join("; ");
        throw new Error(
          sample
            ? `Tidak ada data mahasiswa valid. ${sample}`
            : "Tidak ada data mahasiswa valid yang ditemukan dalam file.",
        );
      }

      await academicService.bulkInsertMahasiswa(formattedData);
      await refreshMahasiswa();
      if (rowErrors.length > 0) {
        console.warn("[Import Mahasiswa] Baris dilewati:", rowErrors);
      }
      triggerToast({
        kind: rowErrors.length > 0 ? "warning" : "success",
        title:
          rowErrors.length > 0 ? "Import Berhasil Sebagian" : "Import Berhasil",
        message:
          rowErrors.length > 0
            ? `${formattedData.length} disimpan, ${rowErrors.length} error dilewati (${rowErrors.slice(0, 2).join(" | ")}).`
            : `Berhasil menambahkan/memperbarui ${formattedData.length} data mahasiswa.`,
      });
    } catch (err) {
      triggerToast({
        kind: "error",
        title: "Import Gagal",
        message: errMsg(err, "Terjadi kesalahan format data atau koneksi."),
      });
      throw err;
    }
  };

  const handleDeleteMahasiswa = (npm: string) => {
    const mObj = mahasiswa.find((m) => m.npm === npm);
    const label = mObj ? `${mObj.nama} (${npm})` : npm;
    const counts = getRelatedCounts?.(npm) ?? {
      prestasi: 0,
      anggota: 0,
      mbkm: 0,
      tracer: 0,
    };

    const impacts: string[] = [];
    if (counts.prestasi > 0) {
      impacts.push(
        counts.anggota > 0
          ? `${counts.prestasi} data prestasi (beserta ${counts.anggota} anggota tim)`
          : `${counts.prestasi} data prestasi`,
      );
    }
    if (counts.mbkm > 0) {
      impacts.push(`${counts.mbkm} riwayat magang/penelitian`);
    }
    if (counts.tracer > 0) {
      impacts.push(`${counts.tracer} data tracer study`);
    }

    const detail =
      impacts.length > 0
        ? `Data terkait yang akan ikut terhapus: ${impacts.join(", ")}. Tindakan ini tidak dapat dibatalkan.`
        : "Tindakan ini tidak dapat dibatalkan.";

    setConfirmAction({
      title: "Hapus Mahasiswa",
      message: `Apakah Anda yakin ingin menghapus mahasiswa ${label} dari sistem akademik?`,
      detail,
      onConfirm: async () => {
        try {
          await academicService.deleteMahasiswa(npm);
          await refreshMahasiswa();
          // Cascaded relations might also change (prestasi, mbkm, tracer)
          await onRefresh();
          triggerToast({
            kind: "success",
            title: "Data Dihapus",
            message: "Berhasil menghapus mahasiswa dari sistem.",
          });
        } catch (err) {
          triggerToast({
            kind: "error",
            title: "Gagal Menghapus",
            message: errMsg(err, "Tidak dapat menghapus data mahasiswa."),
          });
        }
      },
    });
  };

  return {
    mahasiswa,
    setMahasiswa,
    refreshMahasiswa,
    handleSaveMahasiswa,
    handleBulkImportMahasiswa,
    handleDeleteMahasiswa,
  };
}
