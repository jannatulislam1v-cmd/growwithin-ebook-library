import { createFileRoute, Link } from "@tanstack/react-router";
import { ClientOnly } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { bookFileUrl, displayTitle, fetchBookBySlug } from "@/lib/ebooks";
import { supabase } from "@/integrations/supabase/client";

const PdfReader = lazy(() => import("@/components/reader/PdfReader"));

export const Route = createFileRoute("/read/$slug")({
  head: () => ({
    meta: [
      { title: "Reading — GROW WITHIN" },
      { name: "description", content: "Read a GROW WITHIN e-book online." },
      { property: "og:title", content: "Reading — GROW WITHIN" },
      { property: "og:description", content: "Read a GROW WITHIN e-book online." },
    ],
  }),
  component: ReadPage,
});

function ReadPage() {
  const { slug } = Route.useParams();
  const book = useQuery({ queryKey: ["book", slug], queryFn: () => fetchBookBySlug(slug) });
  const path = book.data?.pdf_file_path;
  const [accessToken, setAccessToken] = useState<string | undefined>();
  const [draftAccessReady, setDraftAccessReady] = useState(false);
  useEffect(() => {
    if (!book.data) return;
    if (book.data.is_published) {
      setAccessToken(undefined);
      setDraftAccessReady(true);
      return;
    }
    let active = true;
    setDraftAccessReady(false);
    void supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setAccessToken(data.session?.access_token);
        setDraftAccessReady(true);
      }
    });
    return () => { active = false; };
  }, [book.data]);
  const fileAccessReady = book.data?.is_published === true || draftAccessReady;
  const url = useQuery({
    queryKey: ["pdf-url", path, book.data?.is_published],
    queryFn: () => bookFileUrl(book.data!, "pdf"),
    enabled: !!path && fileAccessReady,
    staleTime: 2 * 60 * 60 * 1000,
    retry: false,
  });

  useEffect(() => {
    if (book.data?.is_published) {
      const key = `gw-viewed-${book.data.id}`;
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, "1");
        void supabase.rpc("record_ebook_view", { _id: book.data.id }).then(() => undefined);
      }
    }
  }, [book.data]);

  const title = book.data ? displayTitle(book.data) : "";

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-12 items-center gap-3 border-b border-border bg-background px-3">
        <Button asChild size="sm" variant="ghost">
          <Link to={book.data ? "/books/$slug" : "/library"} params={{ slug }}><ArrowLeft className="h-4 w-4" /> Back</Link>
        </Button>
        <p className="truncate font-display text-base text-foreground">{title}</p>
      </header>
      <div className="min-h-0 flex-1">
        {book.isLoading || (path && !fileAccessReady) || (path && url.isLoading) ? (
          <Centered>Loading book…</Centered>
        ) : !book.data || !path ? (
          <Centered>
            This book isn't available. <Link to="/library" className="ml-1 text-primary underline">Browse the library</Link>
          </Centered>
        ) : url.isError || !url.data ? (
          <Centered>The PDF file is missing or you don't have access to it.</Centered>
        ) : (
          <ClientOnly fallback={<Centered>Opening reader…</Centered>}>
            <Suspense fallback={<Centered>Opening reader…</Centered>}>
              <PdfReader url={url.data} {...(accessToken ? { accessToken } : {})} bookId={book.data.id} title={title} />
            </Suspense>
          </ClientOnly>
        )}
      </div>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex h-full items-center justify-center p-6 text-center text-sm text-muted-foreground">{children}</div>;
}
