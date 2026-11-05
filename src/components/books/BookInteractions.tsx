import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Heart, ThumbsUp, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SignInPrompt, useReaderSession } from "@/lib/reader-auth";
import { fetchOwnInteractions, interactionKey, reactionCountsOptions, setBookInteraction, type InteractionKind } from "@/lib/book-interactions";

export function BookInteractions({ bookId, slug }: { bookId: string; slug: string }) {
  const { user, ready } = useReaderSession();
  const client = useQueryClient();
  const counts = useQuery(reactionCountsOptions(bookId));
  const own = useQuery({
    queryKey: interactionKey(user?.id, bookId),
    queryFn: () => user ? fetchOwnInteractions(user.id, bookId) : Promise.resolve([]),
    enabled: ready && Boolean(user),
    staleTime: 0,
  });
  const [prompt, setPrompt] = useState(false);
  const [pending, setPending] = useState<InteractionKind | null>(null);
  const locked = useRef(false);
  const toggle = async (kind: InteractionKind) => {
    if (!ready || locked.current) return;
    if (!user) { setPrompt(true); return; }
    if (!own.data) return;
    locked.current = true;
    setPending(kind);
    try {
      await setBookInteraction(user.id, bookId, kind, !own.data.includes(kind));
      await Promise.all([
        client.invalidateQueries({ queryKey: interactionKey(user.id, bookId) }),
        client.invalidateQueries({ queryKey: ["book-reaction-counts", bookId] }),
        client.invalidateQueries({ queryKey: ["reader-favorites", user.id] }),
      ]);
    } catch { toast.error("Couldn't save your choice. Please try again."); }
    finally { locked.current = false; setPending(null); }
  };
  const active = (kind: InteractionKind) => Boolean(user && own.data?.includes(kind));
  const disabled = !ready || pending !== null || Boolean(user && !own.data);
  return (
    <section aria-label="Book reactions" className="mt-6 border-t border-border pt-5">
      <div className="flex flex-wrap gap-2">
        <Button variant={active("like") ? "default" : "outline"} className="h-11 min-w-28" aria-label="Like" aria-pressed={active("like")} disabled={disabled} onClick={() => void toggle("like")}>
          <ThumbsUp className={active("like") ? "fill-current" : ""} />Like <span className="min-w-4 tabular-nums" aria-live="polite">{counts.data?.likes ?? "—"}</span>
        </Button>
        <Button variant={active("love") ? "default" : "outline"} className="h-11 min-w-28" aria-label="Love" aria-pressed={active("love")} disabled={disabled} onClick={() => void toggle("love")}>
          <Heart className={`transition-transform motion-reduce:transition-none ${active("love") ? "fill-current scale-110" : ""}`} />Love <span className="min-w-4 tabular-nums" aria-live="polite">{counts.data?.loves ?? "—"}</span>
        </Button>
        <Button variant={active("favorite") ? "default" : "outline"} className="h-11" aria-pressed={active("favorite")} disabled={disabled} onClick={() => void toggle("favorite")}>
          <Bookmark className={active("favorite") ? "fill-current" : ""} />{active("favorite") ? "Saved to Favorites" : "Add to Favorites"}
        </Button>
      </div>
      {pending && <p role="status" className="mt-2 text-xs text-muted-foreground">Saving…</p>}
      {(counts.isError || (user && own.isError)) && <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground"><span>Reactions couldn't load.</span><Button variant="ghost" size="sm" onClick={() => { void counts.refetch(); if (user) void own.refetch(); }}><RotateCcw />Retry</Button></div>}
      <SignInPrompt open={prompt} onOpenChange={setPrompt} returnTo={`/books/${slug}`} title="Join the conversation">Log in or create a reader account to Like, Love or save this book.</SignInPrompt>
    </section>
  );
}