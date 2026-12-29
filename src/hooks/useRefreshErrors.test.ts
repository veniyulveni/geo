// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  getDosen: vi.fn(),
  getMahasiswa: vi.fn(),
  getPrestasi: vi.fn(),
  getAnggotaPrestasi: vi.fn(),
  getMBKM: vi.fn(),
  getTracerAlumni: vi.fn(),
}));

vi.mock("../lib/academicService", () => ({
  academicService: mocks,
}));

import { useDosenActions } from "./useDosenActions";
import { useMahasiswaActions } from "./useMahasiswaActions";
import { usePrestasiActions } from "./usePrestasiActions";
import { useMagangActions } from "./useMagangActions";
import { useTracerActions } from "./useTracerActions";

describe("refresh* error handling & silent mode", () => {
  let errSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    errSpy.mockRestore();
  });

  it("menampilkan toast error saat dipanggil normal dan gagal", async () => {
    const triggerToast = vi.fn();
    const setConfirmAction = vi.fn();
    const noop = vi.fn().mockResolvedValue(undefined);
    const failure = new Error("koneksi putus");

    mocks.getDosen.mockRejectedValueOnce(failure);
    mocks.getMahasiswa.mockRejectedValueOnce(failure);
    mocks.getPrestasi.mockRejectedValueOnce(failure);
    mocks.getAnggotaPrestasi.mockRejectedValueOnce(failure);
    mocks.getMBKM.mockRejectedValueOnce(failure);
    mocks.getTracerAlumni.mockRejectedValueOnce(failure);

    const dosenHook = renderHook(() =>
      useDosenActions([], triggerToast, setConfirmAction, noop),
    );
    const mhsHook = renderHook(() =>
      useMahasiswaActions(triggerToast, setConfirmAction, noop),
    );
    const presHook = renderHook(() =>
      usePrestasiActions(triggerToast, setConfirmAction),
    );
    const mbkmHook = renderHook(() =>
      useMagangActions([], triggerToast, setConfirmAction),
    );
    const tracerHook = renderHook(() =>
      useTracerActions(triggerToast, setConfirmAction),
    );

    let results: boolean[] = [];
    await act(async () => {
      results = await Promise.all([
        dosenHook.result.current.refreshDosen(),
        mhsHook.result.current.refreshMahasiswa(),
        presHook.result.current.refreshPrestasi(),
        presHook.result.current.refreshAnggota(),
        mbkmHook.result.current.refreshMbkm(),
        tracerHook.result.current.refreshAlumni(),
      ]);
    });

    expect(results).toEqual([false, false, false, false, false, false]);
    expect(triggerToast).toHaveBeenCalledTimes(6);
    for (const call of triggerToast.mock.calls) {
      expect(call[0].kind).toBe("error");
    }
    expect(errSpy).toHaveBeenCalledTimes(6);
  });

  it("mode silent tidak memicu toast terpisah tetapi tetap mencatat console.error dan mengembalikan false", async () => {
    const triggerToast = vi.fn();
    const setConfirmAction = vi.fn();
    const noop = vi.fn().mockResolvedValue(undefined);
    const failure = new Error("server timeout");

    mocks.getDosen.mockRejectedValueOnce(failure);
    mocks.getMahasiswa.mockRejectedValueOnce(failure);
    mocks.getPrestasi.mockRejectedValueOnce(failure);
    mocks.getAnggotaPrestasi.mockRejectedValueOnce(failure);
    mocks.getMBKM.mockRejectedValueOnce(failure);
    mocks.getTracerAlumni.mockRejectedValueOnce(failure);

    const dosenHook = renderHook(() =>
      useDosenActions([], triggerToast, setConfirmAction, noop),
    );
    const mhsHook = renderHook(() =>
      useMahasiswaActions(triggerToast, setConfirmAction, noop),
    );
    const presHook = renderHook(() =>
      usePrestasiActions(triggerToast, setConfirmAction),
    );
    const mbkmHook = renderHook(() =>
      useMagangActions([], triggerToast, setConfirmAction),
    );
    const tracerHook = renderHook(() =>
      useTracerActions(triggerToast, setConfirmAction),
    );

    let results: boolean[] = [];
    await act(async () => {
      results = await Promise.all([
        dosenHook.result.current.refreshDosen({ silent: true }),
        mhsHook.result.current.refreshMahasiswa({ silent: true }),
        presHook.result.current.refreshPrestasi({ silent: true }),
        presHook.result.current.refreshAnggota({ silent: true }),
        mbkmHook.result.current.refreshMbkm({ silent: true }),
        tracerHook.result.current.refreshAlumni({ silent: true }),
      ]);
    });

    expect(results).toEqual([false, false, false, false, false, false]);
    expect(triggerToast).not.toHaveBeenCalled();
    expect(errSpy).toHaveBeenCalledTimes(6);
  });
});
