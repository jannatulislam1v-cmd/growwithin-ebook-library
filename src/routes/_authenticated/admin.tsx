import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { LogOut, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Admin — GROW WITHIN" },
      { name: "description", content: "Manage the GROW WITHIN e-book library." },
      { property: "og:title", content: "Admin — GROW WITHIN" },
      { property: "og:description", content: "Manage the GROW WITHIN e-book library." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminLayout,
});

function AdminLayout() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const role = useQuery({
    queryKey: ["is-admin", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" });
      if (error) throw error;
      return data;
    },
  });
  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  };

  if (role.isLoading) return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Checking access…</div>;
  if (!role.data) {
    return (
      <div className="flex min-h-screen items-center justify-center px-5 text-center">
        <div>
          <h1 className="text-3xl text-foreground">Not authorized</h1>
          <p className="mt-2 text-sm text-muted-foreground">This account doesn't have administrator access.</p>
          <Button className="mt-6" variant="outline" onClick={signOut}>Sign out</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5">
          <div className="flex items-center gap-5">
            <Link to="/admin" className="font-display text-lg font-semibold text-primary">GROW WITHIN <span className="eyebrow ml-1 text-muted-foreground">Admin</span></Link>
            <Link to="/" className="hidden text-sm text-muted-foreground hover:text-foreground sm:inline">View site</Link>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild size="sm"><Link to="/admin/books/new"><Plus className="h-4 w-4" /> Add book</Link></Button>
            <Button size="icon" variant="ghost" onClick={signOut} aria-label="Sign out"><LogOut className="h-4 w-4" /></Button>
          </div>
        </div>
      </header>
      <nav className="mx-auto flex max-w-6xl gap-2 px-5 pt-5" aria-label="Administration"><Button asChild variant="outline" size="sm"><Link to="/admin">Books</Link></Button><Button asChild variant="outline" size="sm"><Link to="/admin/reviews">Reviews</Link></Button></nav>
      <main className="mx-auto max-w-6xl px-5 py-10">
        <Outlet />
      </main>
    </div>
  );
}
