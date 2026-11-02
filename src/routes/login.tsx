import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell, friendlyAuthError } from "@/components/site/AuthShell";
import { validateRedirectSearch } from "@/lib/reader-auth";

export const Route = createFileRoute("/login")({
  validateSearch: validateRedirectSearch,
  head: () => ({
    meta: [
      { title: "Reader log in — GROW WITHIN" },
      { name: "description", content: "Log in to your GROW WITHIN reader account." },
      { property: "og:title", content: "Reader log in — GROW WITHIN" },
      { property: "og:description", content: "Log in to your GROW WITHIN reader account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) return void toast.error(friendlyAuthError(error.message));
    toast.success("Welcome back");
    navigate({ to: redirect ?? "/library" });
  };

  return (
    <AuthShell
      title="Reader log in"
      subtitle="Reading is free without an account."
      footer={
        <>
          <p><Link to="/forgot-password" className="text-primary underline-offset-4 hover:underline">Forgot your password?</Link></p>
          <p>New here? <Link to="/register" search={redirect ? { redirect } : {}} className="text-primary underline-offset-4 hover:underline">Create a reader account</Link></p>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <Button type="submit" className="w-full" size="lg" disabled={busy}>{busy ? "Logging in…" : "Log in"}</Button>
      </form>
    </AuthShell>
  );
}
