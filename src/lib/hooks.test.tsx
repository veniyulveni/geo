// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React, { useRef, useState } from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { useFocusTrap } from "./hooks";

function ModalHarness() {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(open, dialogRef);

  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Buka Modal
      </button>
      {open && (
        <div ref={dialogRef} role="dialog" aria-modal="true">
          <button type="button">Pertama</button>
          <input type="text" aria-label="Input Tengah" />
          <button type="button" onClick={() => setOpen(false)}>
            Tutup
          </button>
        </div>
      )}
    </div>
  );
}

describe("useFocusTrap", () => {
  const originalGetClientRects = HTMLElement.prototype.getClientRects;

  beforeEach(() => {
    vi.useFakeTimers();
    HTMLElement.prototype.getClientRects = () =>
      [{ width: 100, height: 24 }] as unknown as DOMRectList;
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    HTMLElement.prototype.getClientRects = originalGetClientRects;
  });

  it("memfokuskan elemen interaktif pertama saat modal dibuka", () => {
    render(<ModalHarness />);
    const trigger = screen.getByRole("button", { name: "Buka Modal" });
    trigger.focus();

    fireEvent.click(trigger);
    vi.advanceTimersByTime(60);

    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Pertama" }),
    );
  });

  it("memutar fokus Tab dari elemen terakhir ke pertama dan Shift+Tab sebaliknya", () => {
    render(<ModalHarness />);
    fireEvent.click(screen.getByRole("button", { name: "Buka Modal" }));
    vi.advanceTimersByTime(60);

    const dialog = screen.getByRole("dialog");
    const first = screen.getByRole("button", { name: "Pertama" });
    const last = screen.getByRole("button", { name: "Tutup" });

    last.focus();
    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(document.activeElement).toBe(first);

    first.focus();
    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it("mengembalikan fokus ke elemen pemicu dan melepas listener saat modal ditutup", () => {
    render(<ModalHarness />);
    const trigger = screen.getByRole("button", { name: "Buka Modal" });
    trigger.focus();

    fireEvent.click(trigger);
    vi.advanceTimersByTime(60);
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Pertama" }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Tutup" }));
    expect(document.activeElement).toBe(trigger);
  });
});
