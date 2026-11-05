import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BookCard } from "@/components/books/BookCard";
import { favoritesOptions, interactionKey, setBookInteraction } from "@/lib/book-interactions";
import { displayTitle } from "@/lib/ebooks";

export function ReaderFavorites({ userId }: { userId: string }) {
  const favorites = useQuery(favoritesOptions(userId));
  const client = useQueryClient();
  const [removing, setRemoving] = useState<string | null>(null);
  const locked = useRef(false);
  const remove = async (bookId: string) => {
    if (locked.current) return;
    locked.current = true;
    setRemoving(bookId);
    try {
      await setBookInteraction(userId, bookId, "favorite", false);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["reader-favorites", userId] }),
        client.invalidateQueries({ queryKey: interactionKey(userId, bookId) }),
      ]);
    } catch { toast.error("Couldn't remove this favorite. Please try again."); }
    finally { locked.current = false; setRemoving(null); }
  };
  return (
    <section className="mt-12 border-t border-border pt-8" aria-labelledby="favorites-heading">
      <h2 id="favorites-heading" className="flex items-center gap-3 text-3xl"><Bookmark className="h-6 w-6 text-primary" />Favorites</h2>
      {favorites.isPending && <p role="status" className="mt-6 text-sm text-muted-foreground">Loading Favorites…</p>}
      {favorites.isError && <div className="mt-6"><p className="text-sm text-destructive">Couldn't load your Favorites.</p><Button variant="outline" className="mt-3" onClick={() => void favorites.refetch()}><RotateCcw />Try again</Button></div>}
      {favorites.data?.length === 0 && <p className="mt-6 text-sm text-muted-foreground">No saved books yet.</p>}
      {favorites.data && favorites.data.length > 0 && <div className="editorial-library mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">{favorites.data.map((book) => <div key={book.id} className="min-w-0"><BookCard book={book} editorial /><Button variant="ghost" className="mt-2 h-11 w-full" aria-label={`Remove ${displayTitle(book)} from Favorites`} disabled={removing !== null} onClick={() => void remove(book.id)}><Trash2 />{removing === book.id ? "Removing…" : "Remove"}</Button></div>)}</div>}
    </section>
  );
}