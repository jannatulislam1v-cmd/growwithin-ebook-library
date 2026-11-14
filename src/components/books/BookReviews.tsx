import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Star, Trash2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ownBookFeedback, removeFeedback, reviewSchema, saveRating, saveReview } from "@/lib/book-reviews";
import { SignInPrompt, useReaderSession } from "@/lib/reader-auth";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RatingSummary } from "./RatingSummary";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";

export function BookReviews({ bookId, slug }: { bookId: string; slug: string }) {
  const { user, ready } = useReaderSession();
  const client = useQueryClient();
  const [prompt, setPrompt] = useState(false);
  const [pending, setPending] = useState(false);
  const [draftScore, setDraftScore] = useState<number | null>(null);
  const [draftText, setDraftText] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"rating" | "review" | null>(null);
  const [page, setPage] = useState(0);
  const own = useQuery({ queryKey: ["own-feedback", user?.id ?? "guest", bookId], queryFn: () => user ? ownBookFeedback(user.id, bookId) : Promise.resolve(null), enabled: ready && Boolean(user) });
  const reviews = useQuery({ queryKey: ["book-reviews", bookId, user?.id ?? "guest", page], queryFn: async () => {
    const { data, error } = await supabase.rpc("get_book_reviews", { _book_id: bookId, _offset: page * 10, _limit: 11 });
    if (error) throw error; return data;
  } });
  const score = draftScore ?? own.data?.rating ?? 0;
  const body = draftText ?? own.data?.review?.body ?? "";
  const gate = () => { if (!ready) return false; if (!user) { setPrompt(true); return false; } return true; };
  const act = async (operation: () => Promise<void>) => {
    if (!gate() || pending) return;
    setPending(true);
    try {
      await operation();
      await Promise.all([client.invalidateQueries({ queryKey: ["own-feedback"] }), client.invalidateQueries({ queryKey: ["rating-summary", bookId] }), client.invalidateQueries({ queryKey: ["book-reviews", bookId] }), client.invalidateQueries({ queryKey: ["admin-reviews"] })]);
      setDraftScore(null); setDraftText(null); setConfirm(null); toast.success("Saved");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Couldn't save. Please try again."); }
    finally { setPending(false); }
  };
  return <section className="mx-auto max-w-6xl border-t border-border px-5 py-10" aria-labelledby="reviews-heading">
    <h2 id="reviews-heading" className="text-3xl">Ratings & reviews</h2><RatingSummary bookId={bookId} />
    <div className="mt-7 max-w-xl">
      <h3 className="text-lg">Your rating</h3>
      <div className="mt-3 flex gap-1" role="group" aria-label="Choose your rating">{[1,2,3,4,5].map((value) => <Button key={value} variant="ghost" size="icon" className="h-11 w-11" aria-label={`${value} ${value === 1 ? "star" : "stars"}`} aria-pressed={score === value} disabled={!ready || pending || Boolean(user && !own.data)} onClick={() => { if (gate()) setDraftScore(value); }}><Star className={value <= score ? "fill-current text-primary" : "text-muted-foreground"} /></Button>)}</div>
      {user && <div className="mt-3 flex flex-wrap gap-2"><Button disabled={pending || !score || !own.data || score === own.data.rating} onClick={() => void act(() => saveRating(bookId, score, Boolean(own.data?.rating)))}>{own.data?.rating ? "Update rating" : "Save rating"}</Button>{own.data?.rating && <Button variant="ghost" disabled={pending} onClick={() => setConfirm("rating")}><Trash2 />Remove rating</Button>}</div>}
      {own.isError && <Button className="mt-3" variant="outline" onClick={() => void own.refetch()}><RotateCcw />Retry your rating</Button>}
      <h3 className="mt-7 text-lg">{own.data?.review ? "Your review" : "Write a review"}</h3>
      {own.data?.review?.is_hidden && <p className="mt-2 text-sm text-muted-foreground">Hidden by an administrator. Editing will not make this review public.</p>}
      {user ? <form className="mt-3 space-y-3" onSubmit={(event) => { event.preventDefault(); const parsed = reviewSchema.safeParse(body); if (!parsed.success) { toast.error("Use 10–2,000 characters."); return; } void act(() => saveReview(bookId, parsed.data, Boolean(own.data?.review))); }}>
        <Textarea aria-label="Your review" value={body} onChange={(event) => setDraftText(event.target.value)} maxLength={4000} rows={5} disabled={pending || !own.data} />
        <p className="text-xs text-muted-foreground">{Array.from(body.trim()).length} / 2,000 characters · Your display name and review will be public.</p>
        {!own.data?.rating && <p className="text-sm text-muted-foreground">Save a star rating before submitting your review.</p>}
        <div className="flex flex-wrap gap-2"><Button type="submit" disabled={pending || !own.data?.rating}>{pending ? "Saving…" : own.data?.review ? "Update review" : "Submit review"}</Button>{own.data?.review && <Button type="button" variant="ghost" disabled={pending} onClick={() => setConfirm("review")}><Trash2 />Delete review</Button>}</div>
      </form> : <Button variant="outline" className="mt-3" disabled={!ready} onClick={gate}>Write a review</Button>}
    </div>
    <div className="mt-10 divide-y divide-border">
      {reviews.isPending && <p role="status" className="py-5 text-sm text-muted-foreground">Loading reviews…</p>}
      {reviews.isError && <div className="py-5"><p className="text-sm text-muted-foreground">Reviews couldn’t load.</p><Button variant="outline" onClick={() => void reviews.refetch()}><RotateCcw />Retry</Button></div>}
      {reviews.data?.length === 0 && <p className="py-5 text-sm text-muted-foreground">No reviews yet.</p>}
      {reviews.data?.slice(0,10).map((review) => <article key={review.review_id} className="max-w-3xl py-6"><div className="flex flex-wrap items-center gap-x-4 gap-y-2"><h3 className="break-words font-medium">{review.display_name}{review.is_own ? " · You" : ""}</h3><span className="flex items-center gap-1 text-sm text-primary"><Star className="h-4 w-4 fill-current" />{review.score} / 5</span><time className="text-xs text-muted-foreground" dateTime={review.created_at}>{new Date(review.created_at).toLocaleDateString()}{review.updated_at !== review.created_at ? ` · Edited ${new Date(review.updated_at).toLocaleDateString()}` : ""}</time></div><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-muted-foreground">{review.body}</p></article>)}
    </div>
    {(page > 0 || (reviews.data?.length ?? 0) > 10) && <div className="mt-5 flex items-center gap-3"><Button variant="outline" disabled={!page || reviews.isFetching} onClick={() => setPage(page-1)}>Previous</Button><span className="text-sm">Page {page+1}</span><Button variant="outline" disabled={(reviews.data?.length ?? 0) <= 10 || reviews.isFetching} onClick={() => setPage(page+1)}>Next</Button></div>}
    <SignInPrompt open={prompt} onOpenChange={setPrompt} returnTo={`/books/${slug}`}>Log in or create a reader account to rate or review this book.</SignInPrompt>
    <AlertDialog open={Boolean(confirm)} onOpenChange={(open) => { if (!open && !pending) setConfirm(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{confirm === "rating" ? "Remove your rating?" : "Delete your review?"}</AlertDialogTitle><AlertDialogDescription>{confirm === "rating" && own.data?.review ? "This also permanently removes your written review." : confirm === "review" ? "Your star rating will remain. The review cannot be restored." : "Your rating will be removed from the book average."}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel><AlertDialogAction disabled={pending} onClick={(event) => { event.preventDefault(); if (confirm) void act(() => removeFeedback(bookId, confirm)); }}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}