import { createServerFn } from "@tanstack/react-start";
import { isPublishedFileKind, resolvePublishedFileAccess, type PublishedFileKind } from "@/lib/file-access";

/** Returns the same-origin file endpoint; each file request checks current book access. */
export const getPublishedFileUrl = createServerFn({ method: "POST" })
  .inputValidator((input: { id: string; kind: PublishedFileKind }) => {
    if (typeof input?.id !== "string" || !/^[0-9a-f-]{36}$/i.test(input.id)) throw new Error("Invalid book");
    if (!isPublishedFileKind(input?.kind)) throw new Error("Invalid file type");
    return input;
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: book, error } = await supabaseAdmin
      .from("ebooks")
      .select("is_published, pdf_file_path, cover_image_path, allow_download, slug")
      .eq("id", data.id)
      .eq("is_published", true)
      .maybeSingle();
    if (error || !book) throw new Error("File unavailable");
    if (!resolvePublishedFileAccess(book, data.kind)) throw new Error("File unavailable");
    return { url: `/api/book-file/${encodeURIComponent(book.slug)}/${data.kind}` };
  });
