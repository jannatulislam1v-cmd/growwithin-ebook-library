import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Ebook = Database["public"]["Tables"]["ebooks"]["Row"];
export type EbookInsert = Database["public"]["Tables"]["ebooks"]["Insert"];

export const PDF_BUCKET = "ebook-files";
export const COVER_BUCKET = "ebook-covers";
export const MAX_PDF_BYTES = 50 * 1024 * 1024;
export const MAX_COVER_BYTES = 5 * 1024 * 1024;
export const PAGE_SIZE = 12;

export type SortOption = "newest" | "title" | "featured";

export function displayTitle(book: Pick<Ebook, "title" | "original_filename">) {
  return book.title?.trim() || titleFromFilename(book.original_filename) || "Untitled";
}

export function titleFromFilename(name: string | null | undefined) {
  if (!name) return "";
  return name
    .replace(/\.pdf$/i, "")
    .replace(/[_\-.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function slugify(input: string) {
  const base = input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 60);
  return base || "book";
}

export function uniqueSlug(input: string) {
  return `${slugify(input)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function safeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
}

export function formatBytes(bytes: number | null | undefined) {
  if (!bytes) return "—";
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

export function validatePdf(file: File): string | null {
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) return "Please choose a PDF file.";
  if (file.size > MAX_PDF_BYTES) return `PDF is larger than ${formatBytes(MAX_PDF_BYTES)}.`;
  if (file.size === 0) return "This file is empty.";
  return null;
}

export function validateCover(file: File | Blob): string | null {
  if (!file.type.startsWith("image/")) return "Cover must be an image (JPG, PNG or WebP).";
  if (file.size > MAX_COVER_BYTES) return "Cover image must be under 5 MB.";
  return null;
}

export async function signedUrl(bucket: string, path: string, expires = 3600) {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, expires);
  if (error || !data) throw new Error(error?.message ?? "File unavailable");
  return data.signedUrl;
}

export interface LibraryQuery {
  q?: string | undefined;
  category?: string | undefined;
  sort?: SortOption | undefined;
  page?: number | undefined;
}

export async function fetchPublishedBooks({ q, category, sort = "newest", page = 1 }: LibraryQuery) {
  let query = supabase
    .from("ebooks")
    .select("*", { count: "exact" })
    .eq("is_published", true);
  if (q?.trim()) {
    const term = q.trim().replace(/[%,()]/g, " ");
    query = query.or(`title.ilike.%${term}%,author.ilike.%${term}%,description.ilike.%${term}%`);
  }
  if (category) query = query.eq("category", category);
  if (sort === "title") query = query.order("title", { ascending: true, nullsFirst: false });
  else if (sort === "featured")
    query = query.order("is_featured", { ascending: false }).order("created_at", { ascending: false });
  else query = query.order("created_at", { ascending: false });
  const from = (page - 1) * PAGE_SIZE;
  const { data, error, count } = await query.range(from, from + PAGE_SIZE - 1);
  if (error) throw error;
  return { books: data ?? [], total: count ?? 0 };
}

export async function fetchCategories() {
  const { data, error } = await supabase
    .from("ebooks")
    .select("category")
    .eq("is_published", true)
    .not("category", "is", null);
  if (error) throw error;
  const counts = new Map<string, number>();
  for (const row of data ?? []) {
    const c = row.category?.trim();
    if (c) counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));
}

export async function fetchBookBySlug(slug: string) {
  const { data, error } = await supabase.from("ebooks").select("*").eq("slug", slug).maybeSingle();
  if (error) throw error;
  return data;
}

/** Upload with progress via the storage REST endpoint (supabase-js has no progress events). */
export async function uploadWithProgress(
  bucket: string,
  path: string,
  file: Blob,
  onProgress?: (pct: number) => void,
) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Your session expired. Please sign in again.");
  const url = `${import.meta.env["VITE_SUPABASE_URL"]}/storage/v1/object/${bucket}/${path}`;
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"]);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else {
        let msg = `Upload failed (${xhr.status})`;
        try {
          const body = JSON.parse(xhr.responseText);
          msg = body.message || body.error || msg;
        } catch {
          /* ignore */
        }
        reject(new Error(msg));
      }
    };
    xhr.onerror = () => reject(new Error("Network error during upload. Check your connection."));
    xhr.send(file);
  });
  return path;
}

/** Render page 1 of a PDF into a JPEG blob for use as a cover. Browser only. */
export async function coverFromPdf(source: File | string): Promise<Blob> {
  const pdfjs = await import("pdfjs-dist");
  const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const data = typeof source === "string" ? { url: source } : { data: new Uint8Array(await source.arrayBuffer()) };
  const doc = await pdfjs.getDocument(data).promise;
  const page = await doc.getPage(1);
  const base = page.getViewport({ scale: 1 });
  const scale = 900 / base.height;
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport }).promise;
  void doc.cleanup();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not create cover"))), "image/jpeg", 0.85),
  );
}

/** Published files come from the server; drafts are only reachable by admins through storage rules. */
export async function bookFileUrl(book: Ebook, kind: "pdf" | "cover" | "download") {
  if (book.is_published) {
    const { getPublishedFileUrl } = await import("@/lib/files.functions");
    const { url } = await getPublishedFileUrl({ data: { id: book.id, kind } });
    return url;
  }
  const path = kind === "cover" ? book.cover_image_path : book.pdf_file_path;
  if (!path) throw new Error("File unavailable");
  const bucket = kind === "cover" ? COVER_BUCKET : PDF_BUCKET;
  if (kind === "download") {
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 120, { download: safeFileName(book.original_filename || `${book.slug}.pdf`) });
    if (error || !data) throw new Error("File unavailable");
    return data.signedUrl;
  }
  return signedUrl(bucket, path, 3600);
}
