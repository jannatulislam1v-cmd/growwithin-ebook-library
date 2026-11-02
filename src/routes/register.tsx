import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell, friendlyAuthError } from "@/components/site/AuthShell";
import { validateRedirectSearch } from "@/lib/reader-auth";

export const Route = createFileRoute("/register")({
  validateSearch: validateRedirectSearch,
  head: () => ({
    meta: [
      { title: "Create a reader account — GROW WITHIN" },
      { name: "description", content: "Create a free GROW WITHIN reader account." },
      { property: "og:title", content: "Create a reader account — GROW WITHIN" },
      { property: "og:description", content: "Create a free GROW WITHIN reader account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const { redirect } = Route.useSearch();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const displayName = name.trim();
    if (!displayName || displayName.length > 60) return void toast.error("Display name must be 1–60 characters.");
    if (password.length < 8) return void toast.error("Password must be at least 8 characters.");
    if (password !== confirm) return void toast.error("Passwords don't match.");
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: `${window.location.origin}${redirect ?? "/account"}`,
        data: { display_name: displayName },
      },
    });
    setBusy(false);
    if (error) return void toast.error(friendlyAuthError(error.message));
    // An existing email returns no identities; show the same neutral message to avoid revealing accounts.
    void data;
    setSentTo(email.trim());
  };

  if (sentTo) {
    return (
      <AuthShell title="Check your email" subtitle={`If ${sentTo} can be registered, we've sent a confirmation link.`}>
        <p className="text-sm text-muted-foreground">Open the link to activate your account, then log in. It may take a minute — check spam too.</p>
        <Button asChild className="mt-6 w-full"><Link to="/login" search={redirect ? { redirect } : {}}>Go to log in</Link></Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create a reader account"
      subtitle="Free. Only a display name is shown on your profile."
      footer={<p>Already have an account? <Link to="/login" search={redirect ? { redirect } : {}} className="text-primary underline-offset-4 hover:underline">Log in</Link></p>}
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="name">Display name</Label>
          <Input id="name" autoComplete="nickname" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input id="password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
          <p className="text-xs text-muted-foreground">At least 8 characters; avoid common passwords.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm">Confirm password</Label>
          <Input id="confirm" type="password" autoComplete="new-password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        <Button type="submit" className="w-full" size="lg" disabled={busy}>{busy ? "Creating…" : "Create account"}</Button>
      </form>
    </AuthShell>
  );
}
