import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { BookForm } from "@/components/admin/BookForm";
import { createBook } from "@/lib/admin-ebooks";

export const Route = createFileRoute("/_authenticated/admin/books/new")({
  head: () => ({ meta: [
    { title: "Add a book — GROW WITHIN" },
    { name: "description", content: "Add a book to the GROW WITHIN library." },
    { property: "og:title", content: "Add a book — GROW WITHIN" },
    { property: "og:description", content: "Add a book to the GROW WITHIN library." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: NewBook,
});

function NewBook() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  return (
    <div>
      <Link to="/admin" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Dashboard</Link>
      <h1 className="mt-3 mb-8 text-3xl text-foreground">Add a book</h1>
      <BookForm
        onSubmit={async ({ values, pdf, cover, pageCount, onProgress }) => {
          await createBook({ values, pdf: pdf!, cover, pageCount, onProgress });
          qc.invalidateQueries();
          toast.success(values.is_published ? "Book uploaded and published" : "Book saved as draft");
          navigate({ to: "/admin" });
        }}
      />
    </div>
  );
}
