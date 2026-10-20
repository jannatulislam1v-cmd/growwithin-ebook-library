import { createServerFn } from "@tanstack/react-start";

type Kind = "pdf" | "cover" | "download";

/** Issues a short-lived link to a published book's file. Storage itself has no public read rule. */
export const getPublishedFileUrl = createServerFn({ method: "POST" })
  .inputValidator((input: { id: string; kind: Kind }) => {
    if (typeof input?.id !== "string" || !/^[0-9a-f-]{36}$/i.test(input.id)) throw new Error("Invalid book");
    if (!["pdf", "cover", "download"].includes(input.kind)) throw new Error("Invalid file type");
    return input;
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: book, error } = await supabaseAdmin
      .from("ebooks")
      .select("pdf_file_path, cover_image_path, allow_download, original_filename, slug")
      .eq("id", data.id)
      .eq("is_published", true)
      .maybeSingle();
    if (error || !book) throw new Error("File unavailable");
    if (data.kind === "cover") {
      if (!book.cover_image_path) throw new Error("No cover");
      const r = await supabaseAdmin.storage.from("ebook-covers").createSignedUrl(book.cover_image_path, 3600);
      if (r.error || !r.data) throw new Error("File unavailable");
      return { url: r.data.signedUrl };
    }
    if (!book.pdf_file_path) throw new Error("File unavailable");
    if (data.kind === "download" && !book.allow_download) throw new Error("Download not allowed");
    const name = (book.original_filename || `${book.slug}.pdf`).replace(/[^a-zA-Z0-9._-]/g, "_");
    const r = await supabaseAdmin.storage
      .from("ebook-files")
      .createSignedUrl(book.pdf_file_path, data.kind === "download" ? 120 : 60 * 60 * 3, data.kind === "download" ? { download: name } : undefined);
    if (r.error || !r.data) throw new Error("File unavailable");
    return { url: r.data.signedUrl };
  });
