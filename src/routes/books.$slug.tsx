import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { BookOpen, Download } from "lucide-react";
import { toast } from "sonner";
import { SiteLayout, EmptyState } from "@/components/site/SiteChrome";
import { BookCover } from "@/components/books/BookCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { displayTitle, fetchBookBySlug, formatBytes, PDF_BUCKET, safeFileName } from "@/lib/ebooks";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/books/$slug")({
  head: () => ({
    meta: [
      { title: "Book details — GROW WITHIN" },
      { name: "description", content: "Read this GROW WITHIN e-book online." },
      { property: "og:title", content: "Book details — GROW WITHIN" },
      { property: "og:description", content: "Read this GROW WITHIN e-book online." },
    ],
  }),
  component: BookDetails,
});

function BookDetails() {
  const { slug } = Route.useParams();
  const { data: book, isLoading, isError } = useQuery({ queryKey: ["book", slug], queryFn: () => fetchBookBySlug(slug) });
  const [downloading, setDownloading] = useState(false);

  if (isLoading) {
    return (
      <SiteLayout>
        <div className="mx-auto grid max-w-5xl gap-10 px-5 py-14 sm:grid-cols-[260px_1fr]">
          <div className="aspect-[2/3] animate-pulse rounded-sm bg-muted" />
          <div className="space-y-4"><div className="h-10 w-2/3 animate-pulse rounded bg-muted" /><div className="h-4 w-1/3 animate-pulse rounded bg-muted" /></div>
        </div>
      </SiteLayout>
    );
  }
  if (isError || !book) {
    return (
      <SiteLayout>
        <div className="px-5 py-24">
          <EmptyState title="Book not available" body="This book may have been removed or is not published." action={<Button asChild><Link to="/library">Back to library</Link></Button>} />
        </div>
      </SiteLayout>
    );
  }

  const title = displayTitle(book);
  const download = async () => {
    if (!book.pdf_file_path) return;
    setDownloading(true);
    const { data, error } = await supabase.storage.from(PDF_BUCKET).createSignedUrl(book.pdf_file_path, 120, {
      download: safeFileName(book.original_filename || `${book.slug}.pdf`),
    });
    setDownloading(false);
    if (error || !data) return toast.error("Download is unavailable right now.");
    window.location.href = data.signedUrl;
  };

  return (
    <SiteLayout>
      <article className="mx-auto grid max-w-5xl gap-10 px-5 py-14 sm:grid-cols-[260px_1fr] sm:gap-14">
        <BookCover book={book} className="mx-auto w-52 sm:w-full" />
        <div>
          {!book.is_published && <Badge variant="secondary" className="mb-3">Draft preview — only admins can see this</Badge>}
          {book.category && <p className="eyebrow text-gold">{book.category}</p>}
          <h1 className="mt-2 text-4xl leading-tight text-foreground sm:text-5xl">{title}</h1>
          {book.author && <p className="mt-2 text-lg text-muted-foreground">by {book.author}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" disabled={!book.pdf_file_path}>
              <Link to="/read/$slug" params={{ slug: book.slug }}><BookOpen className="mr-1 h-4 w-4" /> Open reader</Link>
            </Button>
            {book.allow_download && book.pdf_file_path && (
              <Button size="lg" variant="outline" onClick={download} disabled={downloading}>
                <Download className="mr-1 h-4 w-4" /> {downloading ? "Preparing…" : "Download PDF"}
              </Button>
            )}
          </div>
          {book.description && <p className="mt-8 whitespace-pre-line leading-relaxed text-foreground/85">{book.description}</p>}
          <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-border pt-6 text-sm sm:grid-cols-3">
            <Meta label="Language" value={book.language} />
            <Meta label="Published" value={book.published_at ? new Date(book.published_at).toLocaleDateString() : null} />
            <Meta label="Pages" value={book.page_count?.toString()} />
            <Meta label="File size" value={formatBytes(book.file_size)} />
            <Meta label="Access" value={book.access_type === "free" ? "Free" : book.access_type} />
          </dl>
          {book.tags.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {book.tags.map((t) => <Badge key={t} variant="outline">{t}</Badge>)}
            </div>
          )}
        </div>
      </article>
    </SiteLayout>
  );
}

function Meta({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div>
      <dt className="eyebrow text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-foreground">{value}</dd>
    </div>
  );
}
