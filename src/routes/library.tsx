import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Search, X, RotateCcw, ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { SiteLayout, EmptyState } from "@/components/site/SiteChrome";
import { BookCard, BookGridSkeleton } from "@/components/books/BookCard";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fetchCategories, fetchPublishedBooks, PAGE_SIZE, type SortOption } from "@/lib/ebooks";

interface LibrarySearch {
  q?: string | undefined;
  category?: string | undefined;
  sort?: SortOption | undefined;
  page?: number | undefined;
}

export const Route = createFileRoute("/library")({
  validateSearch: (s: Record<string, unknown>): LibrarySearch => ({
    q: typeof s["q"] === "string" && s["q"] ? s["q"] : undefined,
    category: typeof s["category"] === "string" && s["category"] ? s["category"] : undefined,
    sort: s["sort"] === "title" || s["sort"] === "featured" ? s["sort"] : undefined,
    page: Number(s["page"]) > 1 ? Math.floor(Number(s["page"])) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Library — GROW WITHIN E-Books" },
      { name: "description", content: "Browse, search and filter every published GROW WITHIN e-book." },
      { property: "og:title", content: "Library — GROW WITHIN E-Books" },
      { property: "og:description", content: "Browse, search and filter every published GROW WITHIN e-book." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Library,
});

function Library() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/library" });
  const [q, setQ] = useState(search.q ?? "");
  useEffect(() => setQ(search.q ?? ""), [search.q]);

  const page = search.page ?? 1;
  const books = useQuery({
    queryKey: ["books", "library", search],
    queryFn: () => fetchPublishedBooks({ ...search, page }),
    placeholderData: keepPreviousData,
  });
  const cats = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  const totalPages = Math.max(1, Math.ceil((books.data?.total ?? 0) / PAGE_SIZE));
  const update = (patch: Partial<LibrarySearch>) =>
    navigate({ search: (prev) => ({ ...prev, ...patch, page: patch.page }) });

  return (
    <SiteLayout>
      <div className="editorial-library min-h-screen pb-16">
      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-5 py-10 sm:py-14">
          <p className="eyebrow text-primary">Grow Within / The collection</p>
          <h1 className="mt-4 text-4xl leading-tight text-foreground sm:text-6xl">The Library</h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">Stories, ideas, and perspectives for a little growth within.</p>
        </div>
      </section>
      <div className="mx-auto max-w-6xl px-5 pt-7 sm:pt-9">

        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <form className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-2" role="search" onSubmit={(e) => { e.preventDefault(); update({ q: q.trim() || undefined }); }}>
            <div className="relative min-w-0">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search books or authors" className="h-12 bg-card pl-10 pr-10" aria-label="Search books" />
              {q && <Button type="button" variant="ghost" size="icon" aria-label="Clear search" className="absolute right-1 top-1.5" onClick={() => { setQ(""); update({ q: undefined }); }}><X /></Button>}
            </div>
            <Button type="submit" className="h-12 px-4 sm:px-6">Search</Button>
          </form>
          <Select value={search.sort ?? "newest"} onValueChange={(v) => update({ sort: v === "newest" ? undefined : (v as SortOption) })}>
            <SelectTrigger className="h-12 bg-card sm:w-48" aria-label="Sort books"><SlidersHorizontal className="h-4 w-4 shrink-0 text-muted-foreground" /><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest</SelectItem>
              <SelectItem value="title">Title A–Z</SelectItem>
              <SelectItem value="featured">Featured first</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {cats.data && cats.data.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2" aria-label="Book categories">
            <Chip active={!search.category} onClick={() => update({ category: undefined })}>All</Chip>
            {cats.data.map((c) => (
              <Chip key={c.name} active={search.category === c.name} onClick={() => update({ category: c.name })}>{c.name}</Chip>
            ))}
          </div>
        )}

        <div className="mt-8" aria-busy={books.isFetching}>
          {books.isLoading ? (
            <BookGridSkeleton editorial />
          ) : books.isError ? (
            <div role="alert" className="py-14 text-center"><h2 className="text-2xl">The library couldn’t load</h2><p className="mt-2 text-sm text-muted-foreground">Please try again in a moment.</p><Button variant="outline" className="mt-5" onClick={() => void books.refetch()}><RotateCcw />Try again</Button></div>
          ) : !books.data || books.data.books.length === 0 ? (
            search.q || search.category ? (
              <EmptyState title="No matches" body="Try a different search or category." action={<Button asChild variant="outline"><Link to="/library">Clear filters</Link></Button>} />
            ) : (
              <EmptyState title="No books published yet" body="The library is being prepared. Please check back soon." />
            )
          ) : (
            <>
              <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border pb-4">
                <p role="status" className="min-w-0 text-sm text-muted-foreground">{books.data.total} {books.data.total === 1 ? "book" : "books"}{search.q ? ` matching “${search.q}”` : " in the collection"}{books.isFetching ? " · Updating…" : ""}</p>
                {(search.q || search.category) && <Button asChild variant="ghost" size="sm"><Link to="/library">Clear filters<X /></Link></Button>}
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
                {books.data.books.map((b) => <BookCard key={b.id} book={b} editorial />)}
              </div>
              {totalPages > 1 && (
                <div className="mt-14 flex items-center justify-center gap-3">
                  <Button variant="outline" disabled={page <= 1 || books.isFetching} onClick={() => update({ page: page - 1 > 1 ? page - 1 : undefined })}><ChevronLeft />Previous</Button>
                  <span className="text-sm text-muted-foreground">Page {page} of {totalPages}</span>
                  <Button variant="outline" disabled={page >= totalPages || books.isFetching} onClick={() => update({ page: page + 1 })}>Next<ChevronRight /></Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      </div>
    </SiteLayout>
  );
}

function Chip({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <Button
      variant={active ? "default" : "outline"}
      aria-pressed={active}
      onClick={onClick}
      className="h-auto min-h-10 whitespace-normal px-3 py-2 text-xs shadow-none sm:text-sm"
    >
      {children}
    </Button>
  );
}
