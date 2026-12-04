import { createFileRoute } from "@tanstack/react-router";
import { isPublishedFileKind, resolvePublishedFileAccess } from "@/lib/file-access";

const protectedHeaders = {
  "cache-control": "private, no-store, max-age=0",
  "x-content-type-options": "nosniff",
};

function unavailable(status = 404) {
  return new Response("File unavailable", { status, headers: protectedHeaders });
}

async function servePublishedFile(request: Request, slug: string, rawKind: string): Promise<Response> {
  if (!slug || slug.length > 160 || slug.includes("/") || !isPublishedFileKind(rawKind)) {
    return unavailable();
  }

  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: book, error } = await supabaseAdmin
      .from("ebooks")
      .select("slug, is_published, allow_download, pdf_file_path, cover_image_path, original_filename")
      .eq("slug", slug)
      .eq("is_published", true)
      .maybeSingle();

    if (error || !book) return unavailable();
    const access = resolvePublishedFileAccess(book, rawKind);
    if (!access) return unavailable();

    // The signed Storage URL never leaves this request; policy is checked again for every range.
    const { data: signed, error: signedError } = await supabaseAdmin.storage
      .from(access.bucket)
      .createSignedUrl(access.path, 60);
    if (signedError || !signed) return unavailable(502);

    const upstreamHeaders = new Headers();
    for (const headerName of ["range", "if-range"]) {
      const value = request.headers.get(headerName);
      if (value) upstreamHeaders.set(headerName, value);
    }

    const upstream = await fetch(signed.signedUrl, {
      headers: upstreamHeaders,
      redirect: "manual",
    });
    if (upstream.status !== 200 && upstream.status !== 206) return unavailable(502);

    const headers = new Headers(protectedHeaders);
    headers.set("content-type", upstream.headers.get("content-type") ?? (rawKind === "cover" ? "application/octet-stream" : "application/pdf"));
    headers.set("accept-ranges", upstream.headers.get("accept-ranges") ?? "bytes");
    for (const headerName of ["content-length", "content-range", "etag", "last-modified"]) {
      const value = upstream.headers.get(headerName);
      if (value) headers.set(headerName, value);
    }

    if (access.download) {
      const fileName = (book.original_filename || `${book.slug}.pdf`)
        .replace(/[^a-zA-Z0-9._-]/g, "_")
        .slice(-80);
      headers.set("content-disposition", `attachment; filename="${fileName}"`);
    } else {
      headers.set("content-disposition", "inline");
    }

    return new Response(upstream.body, { status: upstream.status, headers });
  } catch {
    return unavailable(502);
  }
}

export const Route = createFileRoute("/api/book-file/$slug/$kind")({
  server: {
    handlers: {
      GET: ({ request, params }) => servePublishedFile(request, params.slug, params.kind),
    },
  },
});