import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { bookFileUrl, displayTitle, type Ebook } from "@/lib/ebooks";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { RatingSummary } from "./RatingSummary";

export function BookCover({ book, className, editorial = false, priority = false }: { book: Ebook; className?: string; editorial?: boolean; priority?: boolean }) {
  const path = book.cover_image_path;
  const { data: coverData, isPending } = useQuery({
    queryKey: ["cover-url", book.id, path, book.is_published],
    queryFn: async () => {
      const fileUrl = await bookFileUrl(book, "cover");
      if (book.is_published) return fileUrl;
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      const response = await fetch(fileUrl, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!response.ok) throw new Error("Cover unavailable");
      return response.blob();
    },
    enabled: !!path,
    staleTime: 50 * 60 * 1000,
    retry: false,
  });
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!(coverData instanceof Blob)) {
      setBlobUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(coverData);
    setBlobUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [coverData]);
  const url = typeof coverData === "string" ? coverData : blobUrl;
  const title = displayTitle(book);
  return (
    <div className={cn("relative aspect-[2/3] overflow-hidden rounded-sm bg-muted shadow-book", className)}>
      {url && url !== failedUrl ? (
        <img src={url} alt={`Cover of ${title}`} loading={priority ? "eager" : "lazy"} decoding="async" width={600} height={900} onError={() => setFailedUrl(url)} className={cn("h-full w-full", editorial ? "object-contain" : "object-cover")} />
      ) : (
        <div className={cn("flex h-full w-full flex-col justify-between p-4", editorial ? "bg-secondary text-secondary-foreground" : "bg-cover-gradient text-primary-foreground", path && isPending && "animate-pulse motion-reduce:animate-none")}>
          <span className="eyebrow opacity-70">Grow Within</span>
          <span className="font-display text-lg leading-tight">{title}</span>
          <span className="text-xs opacity-70">{book.author ?? ""}</span>
        </div>
      )}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-ink/25 to-transparent" />
    </div>
  );
}

export function BookCard({ book, editorial = false }: { book: Ebook; editorial?: boolean }) {
  if (editorial) return (
    <Link to="/books/$slug" params={{ slug: book.slug }} aria-label={`View ${displayTitle(book)}`} className="group flex min-w-0 flex-col rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/40 sm:p-4">
      <div className="relative rounded-md bg-muted px-3 pb-5 pt-6 sm:px-5 sm:pt-7">
        <BookCover book={book} editorial className="mx-auto w-full max-w-48 transition-transform duration-300 motion-safe:group-hover:-translate-y-1" />
        {book.is_featured && <span className="absolute left-2 top-2 rounded-sm bg-primary px-2 py-1 text-[10px] font-semibold text-primary-foreground">Featured</span>}
      </div>
      <div className="flex flex-1 flex-col pt-4">
        {book.category && <p className="mb-2 truncate text-xs font-medium text-primary">{book.category}</p>}
        <h3 className="break-words text-base leading-snug text-foreground sm:text-xl">{displayTitle(book)}</h3>
        {book.author && <p className="mt-2 break-words text-xs leading-relaxed text-muted-foreground sm:text-sm">{book.author}</p>}
        {book.is_published && <RatingSummary bookId={book.id} />}
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
          <span className="mt-4 flex min-w-0 items-center gap-1.5"><BookOpen className="h-3.5 w-3.5 shrink-0" />{book.page_count ? `${book.page_count} pages` : "E-book"}</span>
          <ArrowUpRight className="mt-4 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        </div>
      </div>
    </Link>
  );
  return (
    <Link to="/books/$slug" params={{ slug: book.slug }} className="group block">
      <BookCover book={book} className="transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-book-hover" />
      <div className="mt-4 space-y-1">
        {book.category && <p className="eyebrow text-gold">{book.category}</p>}
        <h3 className="line-clamp-2 text-lg leading-snug text-foreground group-hover:text-primary">{displayTitle(book)}</h3>
        {book.author && <p className="text-sm text-muted-foreground">{book.author}</p>}
        {book.is_published && <RatingSummary bookId={book.id} />}
      </div>
    </Link>
  );
}

export function BookGridSkeleton({ count = 8, editorial = false }: { count?: number; editorial?: boolean }) {
  return (
    <div aria-label="Loading books" role="status" className={cn("grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4", editorial ? "gap-4 sm:gap-6" : "gap-x-5 gap-y-10")}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i}>
          <div className="aspect-[2/3] animate-pulse rounded-sm bg-muted" />
          <div className="mt-4 h-4 w-3/4 animate-pulse rounded bg-muted" />
          <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}
