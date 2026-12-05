import { describe, expect, it } from "vitest";
import { isPublishedFileKind, resolveFileAccess, type FileRecord } from "@/lib/file-access";

const publishedBook: FileRecord = {
  is_published: true,
  allow_download: false,
  pdf_file_path: "books/example.pdf",
  cover_image_path: "covers/example.jpg",
};

describe("per-request published file access", () => {
  it("requires a current administrator for unpublished files", () => {
    const unpublished = { ...publishedBook, is_published: false };

    expect(resolveFileAccess(unpublished, "pdf", false)).toBeNull();
    expect(resolveFileAccess(unpublished, "cover", false)).toBeNull();
    expect(resolveFileAccess(unpublished, "download", false)).toBeNull();
    expect(resolveFileAccess(unpublished, "pdf", true)).not.toBeNull();
  });

  it("keeps reading and covers available when downloads are disabled", () => {
    expect(resolveFileAccess(publishedBook, "pdf", false)).toEqual({
      bucket: "ebook-files",
      path: "books/example.pdf",
      download: false,
    });
    expect(resolveFileAccess(publishedBook, "cover", false)).toEqual({
      bucket: "ebook-covers",
      path: "covers/example.jpg",
      download: false,
    });
    expect(resolveFileAccess(publishedBook, "download", false)).toBeNull();
  });

  it("allows a download only when the current book setting permits it", () => {
    expect(resolveFileAccess({ ...publishedBook, allow_download: true }, "download", false)).toEqual({
      bucket: "ebook-files",
      path: "books/example.pdf",
      download: true,
    });
  });

  it("rejects missing stored files and unsupported file kinds", () => {
    expect(resolveFileAccess({ ...publishedBook, cover_image_path: null }, "cover", false)).toBeNull();
    expect(resolveFileAccess({ ...publishedBook, pdf_file_path: null }, "pdf", false)).toBeNull();
    expect(isPublishedFileKind("cover")).toBe(true);
    expect(isPublishedFileKind("admin")).toBe(false);
  });

  it("keeps download settings in force for administrators", () => {
    const unpublished = { ...publishedBook, is_published: false };
    expect(resolveFileAccess(unpublished, "download", true)).toBeNull();
  });
});