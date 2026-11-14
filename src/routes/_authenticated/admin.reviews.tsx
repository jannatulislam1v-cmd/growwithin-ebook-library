import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllBooks, } from "@/lib/admin-ebooks";
import { displayTitle } from "@/lib/ebooks";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/admin/reviews")({
  head: () => ({ meta: [{ title: "Review moderation — GROW WITHIN" }, { name: "description", content: "Manage reader reviews in the GROW WITHIN library." }, { property: "og:title", content: "Review moderation — GROW WITHIN" }, { property: "og:description", content: "Manage reader reviews in the GROW WITHIN library." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: ReviewModeration,
});
function ReviewModeration() {
  const { user } = Route.useRouteContext();
  const client = useQueryClient();
  const [book, setBook] = useState("all");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(0);
  const [pending, setPending] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const books = useQuery({ queryKey: ["admin-books"], queryFn: fetchAllBooks });
  const reviews = useQuery({ queryKey: ["admin-reviews", user.id, book, status, page], queryFn: async () => {
    const { data, error } = await supabase.rpc("admin_book_reviews", { ...(book !== "all" ? { _book_id: book } : {}), _status: status, _offset: page * 20 });
    if (error) throw error; return data;
  } });
  const moderate = async (id: string, action: "hide" | "restore" | "delete") => {
    if (pending) return; setPending(true);
    try {
      const { error } = await supabase.rpc("moderate_book_review", { _review_id: id, _action: action });
      if (error) throw error;
      await Promise.all([client.invalidateQueries({ queryKey: ["admin-reviews"] }), client.invalidateQueries({ queryKey: ["book-reviews"] }), client.invalidateQueries({ queryKey: ["own-feedback"] })]);
      setDeleting(null); toast.success(action === "hide" ? "Review hidden" : action === "restore" ? "Review restored" : "Review deleted");
    } catch { toast.error("Couldn’t moderate this review. Please try again."); }
    finally { setPending(false); }
  };
  return <div><h1 className="text-3xl">Review moderation</h1><div className="mt-6 flex flex-col gap-3 sm:flex-row"><Select value={book} onValueChange={(value) => { setBook(value); setPage(0); }}><SelectTrigger className="sm:w-72" aria-label="Filter reviews by book"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All books</SelectItem>{books.data?.map((item) => <SelectItem key={item.id} value={item.id}>{displayTitle(item)}</SelectItem>)}</SelectContent></Select><Select value={status} onValueChange={(value) => { setStatus(value); setPage(0); }}><SelectTrigger className="sm:w-48" aria-label="Review visibility"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All reviews</SelectItem><SelectItem value="visible">Visible</SelectItem><SelectItem value="hidden">Hidden</SelectItem></SelectContent></Select></div>
    {reviews.isPending && <p className="mt-8" role="status">Loading reviews…</p>}{reviews.isError && <div className="mt-8"><p>Reviews couldn’t load.</p><Button variant="outline" onClick={() => void reviews.refetch()}>Retry</Button></div>}{reviews.data?.length === 0 && <p className="mt-8 text-muted-foreground">No reviews found.</p>}
    <div className="mt-8 divide-y divide-border">{reviews.data?.map((review) => <article key={review.review_id} className="py-6"><h2 className="break-words text-xl">{review.title || "Untitled book"}</h2><p className="mt-2 break-words text-sm text-muted-foreground">{review.display_name} · {review.score} / 5 · {new Date(review.created_at).toLocaleDateString()} · {review.is_hidden ? "Hidden" : "Visible"}{review.updated_at !== review.created_at ? ` · Edited ${new Date(review.updated_at).toLocaleDateString()}` : ""}</p><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7">{review.body}</p><div className="mt-4 flex flex-wrap gap-2"><Button variant="outline" disabled={pending} onClick={() => void moderate(review.review_id, review.is_hidden ? "restore" : "hide")}>{review.is_hidden ? <Eye /> : <EyeOff />}{review.is_hidden ? "Restore" : "Hide"}</Button><Button variant="ghost" disabled={pending} onClick={() => setDeleting(review.review_id)}><Trash2 />Delete review</Button></div></article>)}</div>
    {(page > 0 || reviews.data?.length === 20) && <div className="mt-6 flex items-center gap-3"><Button variant="outline" disabled={!page || reviews.isFetching} onClick={() => setPage(page-1)}>Previous</Button><span>Page {page+1}</span><Button variant="outline" disabled={reviews.data?.length !== 20 || reviews.isFetching} onClick={() => setPage(page+1)}>Next</Button></div>}
    <AlertDialog open={Boolean(deleting)} onOpenChange={(open) => { if (!open && !pending) setDeleting(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Permanently delete this review?</AlertDialogTitle><AlertDialogDescription>The written review cannot be restored. The reader’s rating remains unchanged.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel><AlertDialogAction disabled={pending} onClick={(event) => { event.preventDefault(); if (deleting) void moderate(deleting, "delete"); }}>Delete review</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </div>;
}