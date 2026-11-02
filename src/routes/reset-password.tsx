import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell, friendlyAuthError } from "@/components/site/AuthShell";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password — GROW WITHIN" },
      { name: "description", content: "Set a new password for your GROW WITHIN account." },
      { property: "og:title", content: "Choose a new password — GROW WITHIN" },
      { property: "og:description", content: "Set a new password for your GROW WITHIN account." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPage,
});

function ResetPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<"checking" | "ok" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const isRecovery = window.location.hash.includes("type=recovery") || window.location.search.includes("code=");
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady("ok");
    });
    const t = setTimeout(async () => {
      const { data: s } = await supabase.auth.getSession();
      setReady((r) => (r === "ok" ? r : s.session && isRecovery ? "ok" : "invalid"));
    }, 1200);
    return () => {
      clearTimeout(t);
      data.subscription.unsubscribe();
    };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (password.length < 8) return void toast.error("Password must be at least 8 characters.");
    if (password !== confirm) return void toast.error("Passwords don't match.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return void toast.error(friendlyAuthError(error.message));
    toast.success("Password updated");
    navigate({ to: "/account" });
  };

  if (ready === "checking") return <AuthShell title="Checking your link…"><p className="text-sm text-muted-foreground">One moment.</p></AuthShell>;
  if (ready === "invalid") {
    return (
      <AuthShell title="Link expired or invalid" subtitle="Reset links work once and expire after a while.">
        <Button asChild className="w-full"><Link to="/forgot-password">Request a new link</Link></Button>
      </AuthShell>
    );
  }
  return (
    <AuthShell title="Choose a new password">
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="password">New password</Label>
          <Input id="password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm">Confirm new password</Label>
          <Input id="confirm" type="password" autoComplete="new-password" required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        <Button type="submit" className="w-full" size="lg" disabled={busy}>{busy ? "Saving…" : "Save new password"}</Button>
      </form>
    </AuthShell>
  );
}
