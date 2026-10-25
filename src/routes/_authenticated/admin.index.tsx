import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Eye, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { BookCover } from "@/components/books/BookCard";
import { EmptyState } from "@/components/site/SiteChrome";
import { deleteBook, fetchAllBooks, setPublished } from "@/lib/admin-ebooks";
import { displayTitle, formatBytes, type Ebook } from "@/lib/ebooks";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({ meta: [
    { title: "Library dashboard — GROW WITHIN" },
    { name: "description", content: "Manage books in the GROW WITHIN library." },
    { property: "og:title", content: "Library dashboard — GROW WITHIN" },
    { property: "og:description", content: "Manage books in the GROW WITHIN library." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: Dashboard,
});

function Dashboard() {
  const qc = useQueryClient();
  const books = useQuery({ queryKey: ["admin-books"], queryFn: fetchAllBooks });
  const [filter, setFilter] = useState("");
  const [toDelete, setToDelete] = useState<Ebook | null>(null);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-books"] });
    qc.invalidateQueries({ queryKey: ["books"] });
    qc.invalidateQueries({ queryKey: ["categories"] });
  };
  const publish = useMutation({
    mutationFn: ({ book, value }: { book: Ebook; value: boolean }) => setPublished(book, value),
    onSuccess: (_d, v) => { toast.success(v.value ? "Published" : "Unpublished"); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: deleteBook,
    onSuccess: () => { toast.success("Book deleted"); setToDelete(null); refresh(); },
    onError: (e: Error) => toast.error(`Delete failed: ${e.message}`),
  });

  const list = books.data ?? [];
  const stats = useMemo(() => ({
    total: list.length,
    published: list.filter((b) => b.is_published).length,
    drafts: list.filter((b) => !b.is_published).length,
    views: list.reduce((s, b) => s + b.view_count, 0),
  }), [list]);
  const shown = list.filter((b) => {
    const t = filter.toLowerCase();
    return !t || displayTitle(b).toLowerCase().includes(t) || (b.author ?? "").toLowerCase().includes(t);
  });

  return (
    <div>
      <h1 className="text-3xl text-foreground">Library dashboard</h1>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Total books" value={stats.total} />
        <Stat label="Published" value={stats.published} />
        <Stat label="Drafts" value={stats.drafts} />
        <Stat label="Reader opens" value={stats.views} />
      </div>

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl text-foreground">All books</h2>
        <Input placeholder="Filter by title or author" value={filter} onChange={(e) => setFilter(e.target.value)} className="bg-card sm:w-72" />
      </div>

      <div className="mt-4">
        {books.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : books.isError ? (
          <p className="text-sm text-destructive">Couldn't load books: {(books.error as Error).message}</p>
        ) : list.length === 0 ? (
          <EmptyState title="No books yet" body="Upload your first PDF to start the library." action={<Button asChild><Link to="/admin/books/new">Add a book</Link></Button>} />
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-card">
            {shown.map((b) => (
              <li key={b.id} className="flex items-center gap-4 p-3 sm:p-4">
                <BookCover book={b} className="w-12 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-medium text-foreground">{displayTitle(b)}</p>
                    {b.is_featured && <Badge variant="secondary">Featured</Badge>}
                    {!b.is_published && <Badge variant="outline">Draft</Badge>}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {[b.author, b.category, formatBytes(b.file_size), `${b.view_count} opens`].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
                  Live
                  <Switch checked={b.is_published} disabled={publish.isPending} onCheckedChange={(v) => publish.mutate({ book: b, value: v })} aria-label="Published" />
                </div>
                <div className="flex shrink-0 items-center">
                  <Button asChild size="icon" variant="ghost" aria-label="Preview"><Link to="/books/$slug" params={{ slug: b.slug }}><Eye className="h-4 w-4" /></Link></Button>
                  <Button asChild size="icon" variant="ghost" aria-label="Edit"><Link to="/admin/books/$id" params={{ id: b.id }}><Pencil className="h-4 w-4" /></Link></Button>
                  <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => setToDelete(b)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </div>
              </li>
            ))}
            {shown.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">No books match.</li>}
          </ul>
        )}
      </div>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{toDelete ? displayTitle(toDelete) : ""}”?</AlertDialogTitle>
            <AlertDialogDescription>The book, its PDF and cover will be permanently removed. This can't be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={remove.isPending}
              onClick={(e) => { e.preventDefault(); if (toDelete) remove.mutate(toDelete); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {remove.isPending ? "Deleting…" : "Delete permanently"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="eyebrow text-muted-foreground">{label}</p>
      <p className="mt-2 font-display text-3xl text-foreground">{value}</p>
    </div>
  );
}
