import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

export const ratingSchema = z.number().int().min(1).max(5);
export const reviewSchema = z.string().trim().refine((text) => Array.from(text).length >= 10 && Array.from(text).length <= 2000, "Use 10–2,000 characters.");
export const bookIdSchema = z.string().uuid();
export function ratingAverage(scores: number[]) {
  return scores.length ? scores.reduce((sum, value) => sum + ratingSchema.parse(value), 0) / scores.length : null;
}
export type RatingSummary = { book_id: string; average_rating: number | null; rating_count: number };
// All cards mounted together share one bounded request, not one RPC per card.
let waiting: { id: string; resolve: (value: RatingSummary) => void; reject: (error: unknown) => void }[] = [];
let scheduled = false;
export function fetchRatingSummary(id: string): Promise<RatingSummary> {
  bookIdSchema.parse(id);
  return new Promise((resolve, reject) => {
    waiting.push({ id, resolve, reject });
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => {
      const batch = waiting; waiting = []; scheduled = false;
      void (async () => {
        for (let start = 0; start < batch.length; start += 100) {
          const group = batch.slice(start, start + 100);
          try {
            const { data, error } = await supabase.rpc("get_book_rating_summaries", { _book_ids: [...new Set(group.map((item) => item.id))] });
            if (error) throw error;
            group.forEach((item) => {
              const row = data?.find((value) => value.book_id === item.id);
              if (row) item.resolve(row); else item.reject(new Error("Rating unavailable"));
            });
          } catch (error) { group.forEach((item) => item.reject(error)); }
        }
      })();
    }, 15);
  });
}

export async function ownBookFeedback(userId: string, bookId: string) {
  bookIdSchema.parse(bookId);
  const [rating, review] = await Promise.all([
    supabase.from("book_ratings").select("score").eq("user_id", userId).eq("book_id", bookId).maybeSingle(),
    supabase.from("book_reviews").select("body,is_hidden").eq("user_id", userId).eq("book_id", bookId).maybeSingle(),
  ]);
  if (rating.error) throw rating.error;
  if (review.error) throw review.error;
  return { rating: rating.data?.score ?? null, review: review.data };
}

export async function saveRating(bookId: string, score: number, exists: boolean) {
  bookIdSchema.parse(bookId); ratingSchema.parse(score);
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("Please log in again.");
  const result = exists
    ? await supabase.from("book_ratings").update({ score }).eq("user_id", data.user.id).eq("book_id", bookId)
    : await supabase.from("book_ratings").insert({ book_id: bookId, score });
  if (result.error) throw result.error;
}
export async function removeFeedback(bookId: string, kind: "rating" | "review") {
  bookIdSchema.parse(bookId);
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("Please log in again.");
  const result = await supabase.from(kind === "rating" ? "book_ratings" : "book_reviews").delete().eq("user_id", data.user.id).eq("book_id", bookId);
  if (result.error) throw result.error;
}
export async function saveReview(bookId: string, body: string, exists: boolean) {
  bookIdSchema.parse(bookId); body = reviewSchema.parse(body);
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("Please log in again.");
  const result = exists
    ? await supabase.from("book_reviews").update({ body }).eq("user_id", data.user.id).eq("book_id", bookId)
    : await supabase.from("book_reviews").insert({ book_id: bookId, body });
  if (result.error) throw result.error;
}