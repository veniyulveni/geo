// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useMahasiswaActions } from "./useMahasiswaActions";

vi.mock("../lib/academicService", () => ({
  academicService: {
    getMahasiswa: vi.fn().mockResolvedValue([]),
    saveMahasiswa: vi.fn().mockResolvedValue(undefined),
    bulkInsertMahasiswa: vi.fn().mockResolvedValue(undefined),
    deleteMahasiswa: vi.fn().mockResolvedValue(undefined),
  },
}));

describe("useMahasiswaActions.handleDeleteMahasiswa", () => {
  it("menampilkan jumlah data terkait dan peringatan tidak dapat dibatalkan", () => {
    const triggerToast = vi.fn();
    const setConfirmAction = vi.fn();
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    const getRelatedCounts = vi.fn().mockReturnValue({
      prestasi: 2,
      anggota: 3,
      mbkm: 1,
      tracer: 1,
    });

    const { result } = renderHook(() =>
      useMahasiswaActions(
        triggerToast,
        setConfirmAction,
        onRefresh,
        getRelatedCounts,
      ),
    );

    act(() => {
      result.current.handleDeleteMahasiswa("140710220001");
    });

    expect(getRelatedCounts).toHaveBeenCalledWith("140710220001");
    expect(setConfirmAction).toHaveBeenCalledTimes(1);
    const dialog = setConfirmAction.mock.calls[0][0];
    expect(dialog.detail).toContain("2 data prestasi (beserta 3 anggota tim)");
    expect(dialog.detail).toContain("1 riwayat magang/penelitian");
    expect(dialog.detail).toContain("1 data tracer study");
    expect(dialog.detail).toContain("tidak dapat dibatalkan");
  });

  it("tetap memberi peringatan tidak dapat dibatalkan saat tidak ada data terkait", () => {
    const triggerToast = vi.fn();
    const setConfirmAction = vi.fn();
    const onRefresh = vi.fn().mockResolvedValue(undefined);

    const { result } = renderHook(() =>
      useMahasiswaActions(triggerToast, setConfirmAction, onRefresh),
    );

    act(() => {
      result.current.handleDeleteMahasiswa("140710220001");
    });

    const dialog = setConfirmAction.mock.calls[0][0];
    expect(dialog.detail).toBe("Tindakan ini tidak dapat dibatalkan.");
  });
});
