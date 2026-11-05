import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const interactionKinds = ["like", "love", "favorite"] as const;
export type InteractionKind = typeof interactionKinds[number];

export function interactionKey(userId: string | undefined, bookId: string) {
  return ["book-interactions", userId ?? "guest", bookId] as const;
}

export function reactionCountsOptions(bookId: string) {
  return queryOptions({
    queryKey: ["book-reaction-counts", bookId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_book_reaction_counts", { _book_id: bookId });
      if (error) throw error;
      const counts = data?.[0];
      if (!counts) throw new Error("Reactions unavailable");
      return counts;
    },
    staleTime: 0,
  });
}

export async function fetchOwnInteractions(userId: string, bookId: string): Promise<InteractionKind[]> {
  const { data, error } = await supabase.from("book_interactions").select("kind").eq("user_id", userId).eq("book_id", bookId);
  if (error) throw error;
  return interactionKinds.filter((kind) => data.some((row) => row.kind === kind));
}

/** RLS revalidates ownership and book availability; client session is not authorization. */
export async function setBookInteraction(userId: string, bookId: string, kind: InteractionKind, active: boolean) {
  const { data, error: authError } = await supabase.auth.getUser();
  if (authError || data.user?.id !== userId) throw new Error("Please log in again.");
  if (!interactionKinds.includes(kind)) throw new Error("Invalid interaction");
  const result = active
    ? await supabase.from("book_interactions").insert({ user_id: userId, book_id: bookId, kind })
    : await supabase.from("book_interactions").delete().eq("user_id", userId).eq("book_id", bookId).eq("kind", kind);
  // Concurrent identical adds are idempotent; the database still enforces uniqueness.
  if (result.error && !(active && result.error.code === "23505")) throw result.error;
}

export function favoritesOptions(userId: string) {
  return queryOptions({
    queryKey: ["reader-favorites", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("book_interactions")
        .select("book:ebooks!inner(*)").eq("user_id", userId).eq("kind", "favorite")
        .eq("ebooks.is_published", true).not("ebooks.pdf_file_path", "is", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data.map((row) => row.book);
    },
    staleTime: 0,
  });
}