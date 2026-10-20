import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import {
  COVER_BUCKET,
  PDF_BUCKET,
  safeFileName,
  titleFromFilename,
  uniqueSlug,
  uploadWithProgress,
  type Ebook,
} from "@/lib/ebooks";

export interface BookFormValues {
  title: string;
  author: string;
  description: string;
  category: string;
  tags: string;
  language: string;
  is_published: boolean;
  is_featured: boolean;
  allow_download: boolean;
}

export async function inspectPdf(file: File): Promise<{ pageCount: number; cover: Blob | null }> {
  const pdfjs = await import("pdfjs-dist");
  const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  let doc;
  try {
    doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  } catch {
    throw new Error("This PDF appears to be damaged or isn't a real PDF.");
  }
  let cover: Blob | null = null;
  try {
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: 900 / base.height });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport }).promise;
    cover = await new Promise((r) => canvas.toBlob((b) => r(b), "image/jpeg", 0.85));
    console.warn("cover dbg", canvas.width, canvas.height, cover?.size);
  } catch (e) {
    console.warn("Cover generation failed", e);
    cover = null;
  }
  const pageCount = doc.numPages;
  void doc.cleanup();
  return { pageCount, cover };
}

function toRow(v: BookFormValues, filename?: string | null) {
  return {
    title: v.title.trim() || titleFromFilename(filename) || null,
    author: v.author.trim() || null,
    description: v.description.trim() || null,
    category: v.category.trim() || null,
    tags: v.tags.split(",").map((t) => t.trim()).filter(Boolean),
    language: v.language.trim() || null,
    is_published: v.is_published,
    is_featured: v.is_featured,
    allow_download: v.allow_download,
  };
}

async function removeQuiet(bucket: string, paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => !!p);
  if (list.length) await supabase.storage.from(bucket).remove(list);
}

export async function createBook(opts: {
  values: BookFormValues;
  pdf: File;
  cover: Blob | null;
  pageCount: number | null;
  onProgress: (pct: number) => void;
}) {
  const folder = crypto.randomUUID();
  const pdfPath = `${folder}/${Date.now()}-${safeFileName(opts.pdf.name)}`;
  const coverPath = opts.cover ? `${folder}/cover-${Date.now()}.jpg` : null;
  await uploadWithProgress(PDF_BUCKET, pdfPath, opts.pdf, opts.onProgress);
  try {
    if (opts.cover && coverPath) await uploadWithProgress(COVER_BUCKET, coverPath, opts.cover);
    const row = toRow(opts.values, opts.pdf.name);
    const { data, error } = await supabase
      .from("ebooks")
      .insert({
        ...row,
        slug: uniqueSlug(row.title ?? "book"),
        pdf_file_path: pdfPath,
        cover_image_path: coverPath,
        original_filename: opts.pdf.name,
        file_size: opts.pdf.size,
        page_count: opts.pageCount,
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  } catch (e) {
    await removeQuiet(PDF_BUCKET, [pdfPath]);
    await removeQuiet(COVER_BUCKET, [coverPath]);
    throw e;
  }
}

export async function updateBook(opts: {
  book: Ebook;
  values: BookFormValues;
  pdf: File | null;
  cover: Blob | null;
  removeCover: boolean;
  pageCount: number | null;
  onProgress: (pct: number) => void;
}) {
  const { book } = opts;
  const folder = book.pdf_file_path?.split("/")[0] || book.id;
  const newPdfPath = opts.pdf ? `${folder}/${Date.now()}-${safeFileName(opts.pdf.name)}` : null;
  const newCoverPath = opts.cover ? `${folder}/cover-${Date.now()}.jpg` : null;
  if (opts.pdf && newPdfPath) await uploadWithProgress(PDF_BUCKET, newPdfPath, opts.pdf, opts.onProgress);
  try {
    if (opts.cover && newCoverPath) await uploadWithProgress(COVER_BUCKET, newCoverPath, opts.cover);
    const patch: Database["public"]["Tables"]["ebooks"]["Update"] = { ...toRow(opts.values, opts.pdf?.name ?? book.original_filename) };
    if (newPdfPath && opts.pdf) {
      Object.assign(patch, { pdf_file_path: newPdfPath, original_filename: opts.pdf.name, file_size: opts.pdf.size, page_count: opts.pageCount });
    }
    if (newCoverPath) patch.cover_image_path = newCoverPath;
    else if (opts.removeCover) patch.cover_image_path = null;
    if (!opts.values.is_published) patch.published_at = book.published_at;
    const { data, error } = await supabase.from("ebooks").update(patch).eq("id", book.id).select().single();
    if (error) throw error;
    // Old files are removed only after the record points at the new ones.
    if (newPdfPath) await removeQuiet(PDF_BUCKET, [book.pdf_file_path]);
    if (newCoverPath || opts.removeCover) await removeQuiet(COVER_BUCKET, [book.cover_image_path]);
    return data;
  } catch (e) {
    await removeQuiet(PDF_BUCKET, [newPdfPath]);
    await removeQuiet(COVER_BUCKET, [newCoverPath]);
    throw e;
  }
}

export async function setPublished(book: Ebook, is_published: boolean) {
  const { error } = await supabase.from("ebooks").update({ is_published }).eq("id", book.id);
  if (error) throw error;
}

export async function deleteBook(book: Ebook) {
  const { error } = await supabase.from("ebooks").delete().eq("id", book.id);
  if (error) throw error;
  await removeQuiet(PDF_BUCKET, [book.pdf_file_path]);
  await removeQuiet(COVER_BUCKET, [book.cover_image_path]);
}

export async function fetchAllBooks() {
  const { data, error } = await supabase.from("ebooks").select("*").order("created_at", { ascending: false }).limit(1000);
  if (error) throw error;
  return data ?? [];
}
