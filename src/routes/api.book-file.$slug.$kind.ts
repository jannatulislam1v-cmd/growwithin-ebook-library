import { createFileRoute } from "@tanstack/react-router";
import { isPublishedFileKind, resolveFileAccess } from "@/lib/file-access";
import type { Database } from "@/integrations/supabase/types";

const protectedHeaders = {
  "cache-control": "private, no-store, max-age=0",
  "x-content-type-options": "nosniff",
};

function unavailable(status = 404) {
  return new Response("File unavailable", { status, headers: protectedHeaders });
}

async function hasCurrentAdminAccess(request: Request): Promise<boolean> {
  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token || token.split(".").length !== 3) return false;

  const supabaseUrl = process.env["SUPABASE_URL"];
  const publishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!supabaseUrl || !publishableKey) return false;

  const { createClient } = await import("@supabase/supabase-js");
  const userClient = createClient<Database>(supabaseUrl, publishableKey, {
    global: {
      fetch: (input, init) => {
        const headers = new Headers(
          typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
        );
        if (init?.headers) new Headers(init.headers).forEach((value, key) => headers.set(key, value));
        if (publishableKey.startsWith("sb_") && headers.get("Authorization") === `Bearer ${publishableKey}`) {
          headers.delete("Authorization");
        }
        headers.set("Authorization", `Bearer ${token}`);
        headers.set("apikey", publishableKey);
        return fetch(input, { ...init, headers });
      },
    },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });

  const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(token);
  const userId = claimsData?.claims?.sub;
  if (claimsError || typeof userId !== "string") return false;

  const { data: role, error: roleError } = await userClient
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  return !roleError && role?.role === "admin";
}

async function serveBookFile(request: Request, slug: string, rawKind: string): Promise<Response> {
  if (!slug || slug.length > 160 || slug.includes("/") || !isPublishedFileKind(rawKind)) {
    return unavailable();
  }

  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: book, error } = await supabaseAdmin
      .from("ebooks")
      .select("slug, is_published, allow_download, pdf_file_path, cover_image_path, original_filename")
      .eq("slug", slug)
      .maybeSingle();

    if (error || !book) return unavailable();
    const isAdmin = book.is_published ? false : await hasCurrentAdminAccess(request);
    const access = resolveFileAccess(book, rawKind, isAdmin);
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
      GET: ({ request, params }) => serveBookFile(request, params.slug, params.kind),
    },
  },
});