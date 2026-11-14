import { useQuery } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { fetchRatingSummary } from "@/lib/book-reviews";

export function RatingSummary({ bookId }: { bookId: string }) {
  const summary = useQuery({ queryKey: ["rating-summary", bookId], queryFn: () => fetchRatingSummary(bookId), staleTime: 30000 });
  return <p className="mt-3 flex min-h-5 flex-wrap items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite"><Star className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />{summary.isError ? "Ratings unavailable" : !summary.data ? "Loading ratings…" : summary.data.rating_count ? `${Number(summary.data.average_rating).toFixed(1)} / 5 · ${summary.data.rating_count} ${summary.data.rating_count === 1 ? "rating" : "ratings"}` : "No ratings yet"}</p>;
}