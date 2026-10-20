import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { bookFileUrl, displayTitle, type Ebook } from "@/lib/ebooks";
import { cn } from "@/lib/utils";

export function BookCover({ book, className }: { book: Ebook; className?: string }) {
  const path = book.cover_image_path;
  const { data: url } = useQuery({
    queryKey: ["cover-url", book.id, path, book.is_published],
    queryFn: () => bookFileUrl(book, "cover"),
    enabled: !!path,
    staleTime: 50 * 60 * 1000,
    retry: false,
  });
  const title = displayTitle(book);
  return (
    <div className={cn("relative aspect-[2/3] overflow-hidden rounded-sm bg-muted shadow-book", className)}>
      {url ? (
        <img src={url} alt={`Cover of ${title}`} loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full flex-col justify-between bg-cover-gradient p-4 text-primary-foreground">
          <span className="eyebrow opacity-70">Grow Within</span>
          <span className="font-display text-lg leading-tight">{title}</span>
          <span className="text-xs opacity-70">{book.author ?? ""}</span>
        </div>
      )}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-ink/25 to-transparent" />
    </div>
  );
}

export function BookCard({ book }: { book: Ebook }) {
  return (
    <Link to="/books/$slug" params={{ slug: book.slug }} className="group block">
      <BookCover book={book} className="transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-book-hover" />
      <div className="mt-4 space-y-1">
        {book.category && <p className="eyebrow text-gold">{book.category}</p>}
        <h3 className="line-clamp-2 text-lg leading-snug text-foreground group-hover:text-primary">{displayTitle(book)}</h3>
        {book.author && <p className="text-sm text-muted-foreground">{book.author}</p>}
      </div>
    </Link>
  );
}

export function BookGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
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
