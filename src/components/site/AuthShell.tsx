import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string | undefined; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5 py-10">
      <div className="w-full max-w-sm">
        <Link to="/" className="font-display text-2xl font-semibold text-primary">GROW WITHIN</Link>
        <h1 className="mt-6 text-3xl text-foreground">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
        <div className="mt-6">{children}</div>
        {footer && <div className="mt-6 space-y-2 text-sm text-muted-foreground">{footer}</div>}
        <Link to="/library" className="mt-8 inline-block text-sm text-muted-foreground hover:text-foreground">← Keep reading as a guest</Link>
      </div>
    </div>
  );
}

export function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "Email or password is incorrect.";
  if (m.includes("email not confirmed")) return "Please confirm your email first — check your inbox for the link.";
  if (m.includes("signups not allowed") || m.includes("signup is disabled")) return "New reader accounts aren't open yet. Please check back soon.";
  if (m.includes("pwned") || m.includes("weak") || m.includes("known to be")) return "That password has appeared in a data leak. Please choose a different one.";
  if (m.includes("rate limit")) return "Too many attempts. Please wait a few minutes and try again.";
  if (m.includes("same password") || m.includes("different from the old")) return "Please choose a password different from your current one.";
  return message;
}
