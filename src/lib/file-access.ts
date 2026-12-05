export type PublishedFileKind = "pdf" | "cover" | "download";

export type FileRecord = {
  is_published: boolean;
  allow_download: boolean;
  pdf_file_path: string | null;
  cover_image_path: string | null;
};

export type PublishedFileAccess = {
  bucket: "ebook-files" | "ebook-covers";
  path: string;
  download: boolean;
};

export function isPublishedFileKind(kind: string): kind is PublishedFileKind {
  return kind === "pdf" || kind === "cover" || kind === "download";
}

export function resolveFileAccess(
  book: FileRecord,
  kind: PublishedFileKind,
  isAdmin: boolean,
): PublishedFileAccess | null {
  if (!book.is_published && !isAdmin) return null;

  if (kind === "cover") {
    return book.cover_image_path
      ? { bucket: "ebook-covers", path: book.cover_image_path, download: false }
      : null;
  }

  if (kind === "download" && !book.allow_download) return null;
  return book.pdf_file_path
    ? { bucket: "ebook-files", path: book.pdf_file_path, download: kind === "download" }
    : null;
}