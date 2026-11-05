import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { SiteLayout } from "@/components/site/SiteChrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ReaderFavorites } from "@/components/books/ReaderFavorites";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "Your account — GROW WITHIN" },
      { name: "description", content: "Manage your GROW WITHIN reader profile." },
      { property: "og:title", content: "Your account — GROW WITHIN" },
      { property: "og:description", content: "Manage your GROW WITHIN reader profile." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const { user } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const profile = useQuery({
    queryKey: ["profile", user.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (profile.data) setName(profile.data.display_name);
  }, [profile.data]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = name.trim();
    if (!v || v.length > 60) return void toast.error("Display name must be 1–60 characters.");
    setBusy(true);
    const { error } = await supabase.from("profiles").update({ display_name: v }).eq("id", user.id);
    setBusy(false);
    if (error) return void toast.error("Couldn't save. Please try again.");
    toast.success("Display name saved");
    queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
  };

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    const { error } = await supabase.auth.signOut();
    if (error) toast.error("Sign-out failed. Please try again.");
    navigate({ to: "/login", replace: true });
  };

  return (
    <SiteLayout>
      <div className="mx-auto max-w-6xl px-5 py-14">
        <div className="max-w-md">
        <h1 className="text-4xl text-foreground">Your account</h1>
        <p className="mt-1 text-sm text-muted-foreground">Signed in as {user.email}</p>
        <form onSubmit={save} className="mt-8 space-y-4 rounded-xl border border-border bg-card p-6">
          <div className="space-y-1.5">
            <Label htmlFor="display-name">Display name</Label>
            <Input id="display-name" maxLength={60} required disabled={profile.isLoading} value={name} onChange={(e) => setName(e.target.value)} />
            <p className="text-xs text-muted-foreground">This is the only profile detail others may see in future features.</p>
          </div>
          {profile.isError && <p className="text-sm text-destructive">Couldn't load your profile.</p>}
          <Button type="submit" disabled={busy || profile.isLoading}>{busy ? "Saving…" : "Save"}</Button>
        </form>
        <Button variant="outline" className="mt-6 w-full" onClick={signOut}>Log out</Button>
        </div>
        <ReaderFavorites key={user.id} userId={user.id} />
      </div>
    </SiteLayout>
  );
}
