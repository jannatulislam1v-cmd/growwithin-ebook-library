import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import heroImg from "@/assets/hero-books.jpg";
import { SiteLayout, EmptyState } from "@/components/site/SiteChrome";
import { BookCard, BookCover, BookGridSkeleton } from "@/components/books/BookCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { displayTitle, fetchCategories, fetchPublishedBooks } from "@/lib/ebooks";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GROW WITHIN — Read Thoughtful E-Books Online" },
      { name: "description", content: "A curated library of GROW WITHIN e-books by Tanvir Rahman Evan. Read online, free." },
      { property: "og:title", content: "GROW WITHIN — Read Thoughtful E-Books Online" },
      { property: "og:description", content: "A curated library of GROW WITHIN e-books by Tanvir Rahman Evan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const recent = useQuery({ queryKey: ["books", "recent"], queryFn: () => fetchPublishedBooks({ sort: "newest" }) });
  const featured = useQuery({ queryKey: ["books", "featured"], queryFn: () => fetchPublishedBooks({ sort: "featured" }) });
  const cats = useQuery({ queryKey: ["categories"], queryFn: fetchCategories });
  const spotlight = featured.data?.books.find((b) => b.is_featured);

  return (
    <SiteLayout>
      <section className="relative overflow-hidden border-b border-border">
        <img src={heroImg} alt="" width={1600} height={1104} className="absolute inset-0 h-full w-full object-cover object-right opacity-90" />
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/85 to-background/10" />
        <div className="relative mx-auto max-w-6xl px-5 py-20 sm:py-32">
          <p className="eyebrow text-gold">A digital library by Tanvir Rahman Evan</p>
          <h1 className="mt-4 max-w-xl text-5xl leading-[1.05] text-foreground sm:text-7xl">
            Grow <em className="text-primary">within.</em>
          </h1>
          <p className="mt-5 max-w-md text-base text-muted-foreground sm:text-lg">
            Books for quiet growth — read them online, anywhere, on any screen.
          </p>
          <form
            className="mt-8 flex max-w-md gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              navigate({ to: "/library", search: { q: q || undefined } });
            }}
          >
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search titles or authors" className="h-11 bg-card pl-9" aria-label="Search books" />
            </div>
            <Button type="submit" size="lg" className="h-11">Search</Button>
          </form>
        </div>
      </section>

      {spotlight && (
        <section className="mx-auto max-w-6xl px-5 pt-20">
          <div className="grid items-center gap-10 rounded-2xl bg-secondary/60 p-8 sm:grid-cols-[200px_1fr] sm:p-12">
            <BookCover book={spotlight} className="mx-auto w-40 sm:w-full" />
            <div>
              <p className="eyebrow text-gold">Featured</p>
              <h2 className="mt-2 text-3xl text-foreground sm:text-4xl">{displayTitle(spotlight)}</h2>
              {spotlight.author && <p className="mt-1 text-muted-foreground">by {spotlight.author}</p>}
              {spotlight.description && <p className="mt-4 line-clamp-3 max-w-xl text-foreground/80">{spotlight.description}</p>}
              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild>
                  <Link to="/read/$slug" params={{ slug: spotlight.slug }}>Start reading</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/books/$slug" params={{ slug: spotlight.slug }}>Details</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-5 pt-20">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <p className="eyebrow text-gold">New on the shelf</p>
            <h2 className="mt-2 text-3xl text-foreground">Recently added</h2>
          </div>
          <Link to="/library" className="flex items-center gap-1 text-sm font-medium text-primary hover:underline">
            Full library <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {recent.isLoading ? (
          <BookGridSkeleton count={4} />
        ) : recent.isError ? (
          <p className="text-sm text-destructive">Couldn't load books. Please refresh.</p>
        ) : recent.data!.books.length === 0 ? (
          <EmptyState title="The shelf is being prepared" body="New books are on their way. Check back soon." />
        ) : (
          <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
            {recent.data!.books.slice(0, 8).map((b) => <BookCard key={b.id} book={b} />)}
          </div>
        )}
      </section>

      {cats.data && cats.data.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 pt-20">
          <p className="eyebrow text-gold">Explore</p>
          <h2 className="mt-2 text-3xl text-foreground">Browse by category</h2>
          <div className="mt-6 flex flex-wrap gap-3">
            {cats.data.map((c) => (
              <Link key={c.name} to="/library" search={{ category: c.name }} className="rounded-full border border-border bg-card px-5 py-2.5 text-sm text-foreground transition-colors hover:border-primary hover:text-primary">
                {c.name} <span className="ml-1 text-muted-foreground">{c.count}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </SiteLayout>
  );
}
