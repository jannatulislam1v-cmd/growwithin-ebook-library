import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { BookOpen, Download, ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { SiteLayout, EmptyState } from "@/components/site/SiteChrome";
import { BookCover, BookCard } from "@/components/books/BookCard";
import { BookInteractions } from "@/components/books/BookInteractions";
import { BookReviews } from "@/components/books/BookReviews";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { bookFileUrl, displayTitle, fetchBookBySlug, fetchPublishedBooks, formatBytes, safeFileName } from "@/lib/ebooks";
import { canShowDownload, relatedBooks } from "@/lib/book-presentation";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/books/$slug")({
  head: () => ({
    meta: [
      { title: "Book details — GROW WITHIN" },
      { name: "description", content: "Read this GROW WITHIN e-book online." },
      { property: "og:title", content: "Book details — GROW WITHIN" },
      { property: "og:description", content: "Read this GROW WITHIN e-book online." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BookDetails,
});

function BookDetails() {
  const { slug } = Route.useParams();
  const { data: book, isLoading, isError, refetch } = useQuery({ queryKey: ["book", slug], queryFn: () => fetchBookBySlug(slug) });
  const related = useQuery({ queryKey: ["books", "related", book?.category], queryFn: () => fetchPublishedBooks({ category: book?.category ?? undefined }), enabled: Boolean(book?.is_published && book.category) });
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
          <EmptyState title={isError ? "This book couldn’t load" : "Book not available"} body={isError ? "Please try again in a moment." : "This book may have been removed or is not published."} action={<div className="flex flex-wrap justify-center gap-3">{isError && <Button variant="outline" onClick={() => void refetch()}><RotateCcw />Try again</Button>}<Button asChild><Link to="/library">Back to library</Link></Button></div>} />
        </div>
      </SiteLayout>
    );
  }

  const title = displayTitle(book);
  const download = async () => {
    if (!book.pdf_file_path) return;
    setDownloading(true);
    try {
      const fileUrl = await bookFileUrl(book, "download");
      if (book.is_published) {
        window.location.href = fileUrl;
      } else {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) throw new Error("Administrator sign-in is required.");
        const response = await fetch(fileUrl, { headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) throw new Error("Download unavailable.");
        const objectUrl = URL.createObjectURL(await response.blob());
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = safeFileName(book.original_filename || `${book.slug}.pdf`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      }
    } catch {
      toast.error("Download is unavailable right now.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <SiteLayout>
      <div className="editorial-library pb-16">
      <div className="mx-auto max-w-6xl px-5 pt-7 sm:pt-9"><Button asChild variant="link" className="h-auto p-0 text-muted-foreground"><Link to="/library"><ArrowLeft />Back to Library</Link></Button></div>
      <article className="mx-auto grid max-w-6xl gap-8 px-5 py-8 md:grid-cols-[minmax(240px,340px)_minmax(0,1fr)] md:gap-14 md:py-12">
        <div className="flex items-center justify-center rounded-lg bg-muted px-8 py-8 md:self-start md:px-10 md:py-12">
          <BookCover book={book} editorial priority className="w-full max-w-56 md:max-w-none" />
        </div>
        <div className="min-w-0">
          {!book.is_published && <Badge variant="secondary" className="mb-3">Draft preview — only admins can see this</Badge>}
          <div className="flex flex-wrap items-center gap-3">{book.category && <p className="text-sm font-medium text-primary">{book.category}</p>}{book.is_featured && <Badge className="rounded-sm">Featured</Badge>}</div>
          <h1 className="mt-4 break-words text-3xl leading-tight text-foreground sm:text-5xl">{title}</h1>
          {book.author && <p className="mt-4 text-base text-muted-foreground">by <span className="text-foreground">{book.author}</span></p>}
          <div className="mt-7 grid gap-3 sm:flex sm:flex-wrap">
            {book.pdf_file_path ? <Button asChild size="lg" className="h-12">
              <Link to="/read/$slug" params={{ slug: book.slug }}><BookOpen />Read Now<ArrowRight /></Link>
            </Button> : <Button size="lg" disabled>Reader unavailable</Button>}
            {canShowDownload(book) && (
              <Button size="lg" className="h-12" variant="outline" onClick={download} disabled={downloading}>
                <Download /> {downloading ? "Preparing…" : "Download PDF"}
              </Button>
            )}
          </div>
          {book.is_published && book.pdf_file_path && <BookInteractions key={book.id} bookId={book.id} slug={book.slug} />}
          {book.description && <section className="mt-9 border-t border-border pt-7"><h2 className="text-2xl">About this book</h2><p className="mt-4 whitespace-pre-line break-words text-sm leading-7 text-muted-foreground sm:text-base">{book.description}</p></section>}
          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-border pt-6 text-sm sm:grid-cols-3">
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
      {book.is_published && book.pdf_file_path && <BookReviews key={book.id} bookId={book.id} slug={book.slug} />}
      {book.is_published && related.data && relatedBooks(book, related.data.books).length > 0 && <section className="mx-auto max-w-6xl border-t border-border px-5 pt-10"><p className="text-xs font-medium text-primary">More in {book.category}</p><h2 className="mt-2 text-3xl">Continue exploring</h2><div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">{relatedBooks(book, related.data.books).map((candidate) => <BookCard key={candidate.id} book={candidate} editorial />)}</div></section>}
      </div>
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
