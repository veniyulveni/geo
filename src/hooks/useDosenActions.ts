import { useState, useCallback } from "react";
import { academicService } from "../lib/academicService";
import { Dosen, Mahasiswa } from "../types";
import { errMsg } from "../lib/format";
import { validators, val, formatImportRowError } from "../lib/validators";
import { ToastOptions } from "../components/Toast";

export function useDosenActions(
  mahasiswa: Mahasiswa[],
  triggerToast: (opts: ToastOptions) => void,
  setConfirmAction: (
    action: {
      title: string;
      message: string;
      detail?: string;
      onConfirm: () => void;
    } | null,
  ) => void,
  refreshMahasiswa: () => Promise<boolean | void>,
) {
  const [dosen, setDosen] = useState<Dosen[]>([]);

  const refreshDosen = useCallback(
    async (options?: { silent?: boolean }): Promise<boolean> => {
      try {
        const data = await academicService.getDosen();
        setDosen(data);
        return true;
      } catch (err) {
        console.error("Gagal memuat dosen:", err);
        if (!options?.silent) {
          triggerToast({
            kind: "error",
            title: "Gagal Memuat Data Dosen",
            message: errMsg(
              err,
              "Terjadi kendala saat membaca data dosen dari server.",
            ),
          });
        }
        return false;
      }
    },
    [triggerToast],
  );

  const handleSaveDosen = async (d: Dosen) => {
    try {
      await academicService.saveDosen(d);
      await refreshDosen();
      triggerToast({
        kind: "success",
        title: "Dosen Wali Disimpan",
        message: `Berhasil menyimpan data dosen ${d.nama}.`,
      });
    } catch {
      triggerToast({
        kind: "error",
        title: "Gagal Menyimpan",
        message: "Tidak dapat menyimpan data dosen.",
      });
    }
  };

  const handleDeleteDosen = (nip: string) => {
    const dObj = dosen.find((d) => d.nip === nip);
    const nama = dObj ? dObj.nama : "Dosen";
    const studentsWithThisAdvisor = mahasiswa.filter(
      (m) => m.nip_dosen_wali === nip,
    );

    setConfirmAction({
      title: "Hapus Dosen",
      message: `Apakah Anda yakin ingin menghapus data dosen ${nama} dari sistem?`,
      detail:
        studentsWithThisAdvisor.length > 0
          ? `Ada ${studentsWithThisAdvisor.length} mahasiswa bimbingan yang akan diplot ulang ke 'Belum Diplot'.`
          : undefined,
      onConfirm: async () => {
        try {
          await academicService.deleteDosen(nip);
          await refreshDosen();
          await refreshMahasiswa();
          triggerToast({
            kind: "success",
            title: "Dosen Wali Dihapus",
            message: `Berhasil menghapus dosen ${nama} dari sistem.`,
          });
        } catch (err) {
          triggerToast({
            kind: "error",
            title: "Gagal Menghapus",
            message: errMsg(err, "Tidak dapat menghapus data dosen."),
          });
        }
      },
    });
  };

  const handleBulkImportDosen = async (data: Record<string, unknown>[]) => {
    try {
      const formattedData: Dosen[] = [];
      const rowErrors: string[] = [];

      data.forEach((row, idx) => {
        const rowNum = idx + 1;
        const nama = String(row.NAMA || row.Nama || row.nama || "").trim();
        const nip = String(row.NIP || row.nip || "").replace(/\s+/g, "");
        const golongan =
          String(row.GOL || row.Golongan || row.golongan || "").trim() ||
          "III/b";
        const pangkat =
          String(row.PANGKAT || row.Pangkat || row.pangkat || "").trim() ||
          "Penata Muda Tk. I";
        const jabatan =
          String(row.JABATAN || row.Jabatan || row.jabatan || "").trim() ||
          "Asisten Ahli";

        const isWaliVal =
          row["IS DOSEN WALI"] !== undefined
            ? row["IS DOSEN WALI"]
            : row["Is Dosen Wali"] !== undefined
              ? row["Is Dosen Wali"]
              : row.is_dosen_wali;
        const is_dosen_wali =
          isWaliVal === "true" ||
          isWaliVal === true ||
          String(isWaliVal || "").toLowerCase() === "ya" ||
          String(isWaliVal || "").toLowerCase() === "true";

        const sandi_dosen =
          String(
            row["SANDI DOSEN"] || row["Sandi Dosen"] || row.sandi_dosen || "",
          ).trim() || undefined;

        const errs: string[] = [];
        const nipErr = val(validators.nip(nip));
        if (nipErr)
          errs.push(
            formatImportRowError({
              rowIndex: rowNum,
              field: "NIP",
              message: nipErr,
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
        if (sandi_dosen) {
          const sandiErr = val(validators.sandi(sandi_dosen));
          if (sandiErr)
            errs.push(
              formatImportRowError({
                rowIndex: rowNum,
                field: "Sandi Dosen",
                message: sandiErr,
              }),
            );
        }

        if (errs.length > 0) {
          rowErrors.push(...errs);
          return;
        }

        const cleanName = nama
          .replace(
            /(Prof\.|Dr\.|S\.T\.|M\.T\.|M\.Sc\.|M\.Kom\.|S\.Kom\.|Ph\.D\.|,|\.)/gi,
            "",
          )
          .trim();
        const parts = cleanName.split(/\s+/).filter(Boolean);
        let initials = parts
          .map((p) => p[0])
          .join("")
          .toUpperCase()
          .slice(0, 3);
        if (initials.length < 2) {
          initials = cleanName
            .replace(/[^a-zA-Z]/g, "")
            .slice(0, 3)
            .toUpperCase();
        }
        if (initials.length < 2) {
          initials = "DSN";
        }
        const kode_dosen = String(
          row["Kode Dosen"] || row.kode_dosen || initials,
        )
          .trim()
          .toUpperCase();

        formattedData.push({
          nip,
          nama,
          kode_dosen,
          sandi_dosen,
          golongan,
          pangkat,
          jabatan,
          is_dosen_wali,
        });
      });

      if (formattedData.length === 0) {
        const sample = rowErrors.slice(0, 3).join("; ");
        throw new Error(
          sample
            ? `Tidak ada data dosen valid. ${sample}`
            : "Tidak ada data dosen valid yang ditemukan dalam file.",
        );
      }

      await academicService.bulkInsertDosen(formattedData);
      await refreshDosen();
      if (rowErrors.length > 0) {
        console.warn("[Import Dosen] Baris dilewati:", rowErrors);
      }
      triggerToast({
        kind: rowErrors.length > 0 ? "warning" : "success",
        title:
          rowErrors.length > 0
            ? "Import Dosen Berhasil Sebagian"
            : "Import Dosen Berhasil",
        message:
          rowErrors.length > 0
            ? `${formattedData.length} disimpan, ${rowErrors.length} error dilewati (${rowErrors.slice(0, 2).join(" | ")}).`
            : `Berhasil menambahkan/memperbarui ${formattedData.length} data dosen.`,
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

  return {
    dosen,
    setDosen,
    refreshDosen,
    handleSaveDosen,
    handleDeleteDosen,
    handleBulkImportDosen,
  };
}
