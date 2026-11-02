import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthShell, friendlyAuthError } from "@/components/site/AuthShell";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Reset your password — GROW WITHIN" },
      { name: "description", content: "Get a password reset link for your GROW WITHIN account." },
      { property: "og:title", content: "Reset your password — GROW WITHIN" },
      { property: "og:description", content: "Get a password reset link for your GROW WITHIN account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ForgotPage,
});

function ForgotPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) return void toast.error(friendlyAuthError(error.message));
    setSent(true);
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle={sent ? undefined : "We'll email you a secure reset link."}
      footer={<p><Link to="/login" className="text-primary underline-offset-4 hover:underline">Back to log in</Link></p>}
    >
      {sent ? (
        <p className="text-sm text-muted-foreground">If an account exists for that email, a reset link is on its way. Check spam too.</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <Button type="submit" className="w-full" size="lg" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</Button>
        </form>
      )}
    </AuthShell>
  );
}
