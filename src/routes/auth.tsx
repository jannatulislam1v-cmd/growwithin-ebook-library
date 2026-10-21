import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { bootstrapAdmin } from "@/lib/admin-bootstrap.functions";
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
  const queryClient = useQueryClient();
  const adminExists = useQuery({
    queryKey: ["admin-exists"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_exists");
      if (error) throw error;
      return data;
    },
  });

  if (adminExists.isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-5 text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5">
      <div className="w-full max-w-sm">
        <Link to="/" className="font-display text-2xl font-semibold text-primary">GROW WITHIN</Link>
        {adminExists.data === false ? (
          <FirstTimeSetup
            onDone={() => queryClient.invalidateQueries({ queryKey: ["admin-exists"] })}
          />
        ) : (
          <SignInForm />
        )}
      </div>
    </div>
  );
}

function FirstTimeSetup({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (password !== confirm) {
      toast.error("Passwords don't match.");
      return;
    }
    setBusy(true);
    try {
      await bootstrapAdmin({ data: { email: email.trim(), password } });
    } catch (err) {
      setBusy(false);
      toast.error(err instanceof Error ? err.message : "Setup failed. Please try again.");
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      toast.error("Account created, but sign-in failed. Please sign in manually.");
      onDone();
      return;
    }
    toast.success("Administrator account created");
    navigate({ to: "/admin" });
  };

  return (
    <>
      <h1 className="mt-6 text-3xl text-foreground">First-time setup</h1>
      <p className="mt-1 text-sm text-muted-foreground">Create the administrator account for this library.</p>
      <div className="mt-5 rounded-lg border border-gold/50 bg-secondary/50 p-4 text-sm text-foreground">
        <p className="font-semibold">One-time only</p>
        <p className="mt-1 text-muted-foreground">This creates the single administrator account. Once it exists, this setup screen disappears and only sign-in remains. Public registration stays turned off.</p>
      </div>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="setup-email">Your email</Label>
          <Input id="setup-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="setup-password">New password</Label>
          <Input id="setup-password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
          <p className="text-xs text-muted-foreground">At least 8 characters.</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="setup-confirm">Confirm password</Label>
          <Input id="setup-confirm" type="password" autoComplete="new-password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        <Button type="submit" className="w-full" size="lg" disabled={busy}>{busy ? "Creating account…" : "Create admin account"}</Button>
      </form>
    </>
  );
}

function SignInForm() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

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
    <>
      <h1 className="mt-6 text-3xl text-foreground">Admin sign in</h1>
      <p className="mt-1 text-sm text-muted-foreground">Manage the e-book library.</p>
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
      <p className="mt-6 text-xs text-muted-foreground">
        Forgot your password? Open More → Users in the backend, select your account, and use "Send password recovery" to receive a reset link.
      </p>
    </>
  );
}
