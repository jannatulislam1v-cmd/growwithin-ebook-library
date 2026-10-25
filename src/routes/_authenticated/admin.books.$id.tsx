import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Eye } from "lucide-react";
import { toast } from "sonner";
import { BookForm } from "@/components/admin/BookForm";
import { Button } from "@/components/ui/button";
import { updateBook } from "@/lib/admin-ebooks";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin/books/$id")({
  head: () => ({ meta: [
    { title: "Edit a book — GROW WITHIN" },
    { name: "description", content: "Edit an existing GROW WITHIN library book." },
    { property: "og:title", content: "Edit a book — GROW WITHIN" },
    { property: "og:description", content: "Edit an existing GROW WITHIN library book." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: EditBook,
});

function EditBook() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const book = useQuery({
    queryKey: ["admin-book", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("ebooks").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  return (
    <div>
      <Link to="/admin" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Dashboard</Link>
      {book.isLoading ? (
        <p className="mt-6 text-sm text-muted-foreground">Loading…</p>
      ) : !book.data ? (
        <p className="mt-6 text-sm text-destructive">This book no longer exists.</p>
      ) : (
        <>
          <div className="mt-3 mb-8 flex items-center justify-between gap-3">
            <h1 className="text-3xl text-foreground">Edit book</h1>
            <Button asChild variant="outline" size="sm"><Link to="/books/$slug" params={{ slug: book.data.slug }}><Eye className="h-4 w-4" /> Preview</Link></Button>
          </div>
          <BookForm
            key={book.data.updated_at}
            book={book.data}
            onSubmit={async (s) => {
              await updateBook({ book: book.data!, ...s });
              qc.invalidateQueries();
              toast.success("Changes saved");
              navigate({ to: "/admin" });
            }}
          />
        </>
      )}
    </div>
  );
}
