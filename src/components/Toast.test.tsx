import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToString } from "react-dom/server";
import Toast from "./Toast";

describe("Toast", () => {
  it("memakai --color-danger untuk kind error", () => {
    const html = renderToString(
      <Toast
        toast={{ id: "1", kind: "error", title: "Gagal Memuat" }}
        onClose={vi.fn()}
      />,
    );
    expect(html).toContain("--color-danger");
    expect(html).not.toContain("--color-warning");
  });

  it("memakai --color-warning untuk kind warning", () => {
    const html = renderToString(
      <Toast
        toast={{ id: "2", kind: "warning", title: "Peringatan" }}
        onClose={vi.fn()}
      />,
    );
    expect(html).toContain("--color-warning");
    expect(html).not.toContain("--color-danger");
  });

  it("memakai --color-success untuk kind success", () => {
    const html = renderToString(
      <Toast
        toast={{ id: "3", kind: "success", title: "Berhasil" }}
        onClose={vi.fn()}
      />,
    );
    expect(html).toContain("--color-success");
  });
});
