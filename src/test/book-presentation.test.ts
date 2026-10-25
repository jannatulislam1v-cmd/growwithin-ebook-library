import { describe, expect, it } from "vitest";
import { canShowDownload } from "@/lib/book-presentation";

describe("Existing download permissions", () => {
  it("does not offer a download when the book disallows it", () => {
    expect(canShowDownload({ allow_download: false, pdf_file_path: "existing.pdf" })).toBe(false);
  });
  it("offers a download only with permission and an existing PDF", () => {
    expect(canShowDownload({ allow_download: true, pdf_file_path: "existing.pdf" })).toBe(true);
    expect(canShowDownload({ allow_download: true, pdf_file_path: null })).toBe(false);
  });
});