import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Admin sign in — GROW WITHIN" },
      { name: "description", content: "Administrator sign in for the GROW WITHIN library." },
      { property: "og:title", content: "Admin sign in — GROW WITHIN" },
      { property: "og:description", content: "Administrator sign in for the GROW WITHIN library." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const adminExists = useQuery({
    queryKey: ["admin-exists"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_exists");
      if (error) throw error;
      return data;
    },
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setBusy(false);
      toast.error(error.message === "Invalid login credentials" ? "Email or password is incorrect." : error.message);
      return;
    }
    const { data: isAdmin, error: claimErr } = await supabase.rpc("claim_first_admin");
    setBusy(false);
    if (claimErr || !isAdmin) {
      await supabase.auth.signOut();
      toast.error("This account doesn't have administrator access.");
      return;
    }
    toast.success("Welcome back");
    navigate({ to: "/admin" });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5">
      <div className="w-full max-w-sm">
        <Link to="/" className="font-display text-2xl font-semibold text-primary">GROW WITHIN</Link>
        <h1 className="mt-6 text-3xl text-foreground">Admin sign in</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage the e-book library.</p>
        {adminExists.data === false && (
          <div className="mt-5 rounded-lg border border-gold/50 bg-secondary/50 p-4 text-sm text-foreground">
            <p className="font-semibold">First-time setup</p>
            <p className="mt-1 text-muted-foreground">No administrator exists yet. The first account that signs in here becomes the administrator. Accounts are created by the site owner — public sign-up is turned off.</p>
          </div>
        )}
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <Button type="submit" className="w-full" size="lg" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
        </form>
      </div>
    </div>
  );
}
