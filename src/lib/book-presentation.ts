import type { Ebook } from "@/lib/ebooks";

/** Presentation only: permissions are still enforced by the existing file server. */
export function canShowDownload(book: Pick<Ebook, "allow_download" | "pdf_file_path">) {
  return book.allow_download && Boolean(book.pdf_file_path);
}

export function relatedBooks(book: Ebook, candidates: Ebook[]) {
  if (!book.category) return [];
  return candidates.filter((candidate) => candidate.id !== book.id && candidate.is_published && candidate.category === book.category).slice(0, 4);
}