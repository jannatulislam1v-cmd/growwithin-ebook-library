import { describe, expect, it } from "vitest";
import { isPublishedFileKind, resolvePublishedFileAccess, type PublishedFileRecord } from "@/lib/file-access";

const publishedBook: PublishedFileRecord = {
  is_published: true,
  allow_download: false,
  pdf_file_path: "books/example.pdf",
  cover_image_path: "covers/example.jpg",
};

describe("per-request published file access", () => {
  it("blocks every file after the book is unpublished", () => {
    const unpublished = { ...publishedBook, is_published: false };

    expect(resolvePublishedFileAccess(unpublished, "pdf")).toBeNull();
    expect(resolvePublishedFileAccess(unpublished, "cover")).toBeNull();
    expect(resolvePublishedFileAccess(unpublished, "download")).toBeNull();
  });

  it("keeps reading and covers available when downloads are disabled", () => {
    expect(resolvePublishedFileAccess(publishedBook, "pdf")).toEqual({
      bucket: "ebook-files",
      path: "books/example.pdf",
      download: false,
    });
    expect(resolvePublishedFileAccess(publishedBook, "cover")).toEqual({
      bucket: "ebook-covers",
      path: "covers/example.jpg",
      download: false,
    });
    expect(resolvePublishedFileAccess(publishedBook, "download")).toBeNull();
  });

  it("allows a download only when the current book setting permits it", () => {
    expect(resolvePublishedFileAccess({ ...publishedBook, allow_download: true }, "download")).toEqual({
      bucket: "ebook-files",
      path: "books/example.pdf",
      download: true,
    });
  });

  it("rejects missing stored files and unsupported file kinds", () => {
    expect(resolvePublishedFileAccess({ ...publishedBook, cover_image_path: null }, "cover")).toBeNull();
    expect(resolvePublishedFileAccess({ ...publishedBook, pdf_file_path: null }, "pdf")).toBeNull();
    expect(isPublishedFileKind("cover")).toBe(true);
    expect(isPublishedFileKind("admin")).toBe(false);
  });
});