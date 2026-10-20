import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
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
      <div className="mx-auto max-w-6xl px-5 pt-12">
        <p className="eyebrow text-gold">The collection</p>
        <h1 className="mt-2 text-4xl text-foreground sm:text-5xl">Library</h1>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <form className="relative flex-1" onSubmit={(e) => { e.preventDefault(); update({ q: q || undefined }); }}>
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title, author or description" className="h-11 bg-card pl-9" aria-label="Search" />
          </form>
          <Select value={search.sort ?? "newest"} onValueChange={(v) => update({ sort: v === "newest" ? undefined : (v as SortOption) })}>
            <SelectTrigger className="h-11 bg-card sm:w-44" aria-label="Sort"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest</SelectItem>
              <SelectItem value="title">Title A–Z</SelectItem>
              <SelectItem value="featured">Featured first</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {cats.data && cats.data.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2">
            <Chip active={!search.category} onClick={() => update({ category: undefined })}>All</Chip>
            {cats.data.map((c) => (
              <Chip key={c.name} active={search.category === c.name} onClick={() => update({ category: c.name })}>{c.name}</Chip>
            ))}
          </div>
        )}

        <div className="mt-10">
          {books.isLoading ? (
            <BookGridSkeleton />
          ) : books.isError ? (
            <p className="text-sm text-destructive">Couldn't load the library. Please refresh.</p>
          ) : books.data!.books.length === 0 ? (
            search.q || search.category ? (
              <EmptyState title="No matches" body="Try a different search or category." action={<Button asChild variant="outline"><Link to="/library">Clear filters</Link></Button>} />
            ) : (
              <EmptyState title="No books published yet" body="The library is being prepared. Please check back soon." />
            )
          ) : (
            <>
              <p className="mb-6 text-sm text-muted-foreground">{books.data!.total} {books.data!.total === 1 ? "book" : "books"}</p>
              <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
                {books.data!.books.map((b) => <BookCard key={b.id} book={b} />)}
              </div>
              {totalPages > 1 && (
                <div className="mt-14 flex items-center justify-center gap-3">
                  <Button variant="outline" disabled={page <= 1} onClick={() => update({ page: page - 1 > 1 ? page - 1 : undefined })}>Previous</Button>
                  <span className="text-sm text-muted-foreground">Page {page} of {totalPages}</span>
                  <Button variant="outline" disabled={page >= totalPages} onClick={() => update({ page: page + 1 })}>Next</Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </SiteLayout>
  );
}

function Chip({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={active
        ? "rounded-full bg-primary px-4 py-1.5 text-sm text-primary-foreground"
        : "rounded-full border border-border bg-card px-4 py-1.5 text-sm text-foreground hover:border-primary"}
    >
      {children}
    </button>
  );
}
