import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/** Only same-origin relative paths are allowed as post-login destinations. */
export function safeRedirect(path: unknown): string {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) return "/library";
  return path;
}

export function validateRedirectSearch(search: Record<string, unknown>): { redirect?: string } {
  return typeof search["redirect"] === "string" ? { redirect: safeRedirect(search["redirect"]) } : {};
}

/** Client-side session state; hydrates after mount to avoid SSR mismatch. */
export function useReaderSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return { session, user: session?.user ?? null, ready };
}

/**
 * Reusable gate for future reader actions (like, favorite, review, comment).
 * Returns true when signed in; otherwise opens the sign-in prompt. Never auto-submits.
 */
export function useRequireReader() {
  const { user } = useReaderSession();
  const [open, setOpen] = useState(false);
  const require = () => {
    if (user) return true;
    setOpen(true);
    return false;
  };
  return { user, require, promptOpen: open, setPromptOpen: setOpen };
}

export function SignInPrompt({
  open,
  onOpenChange,
  returnTo,
  title = "Sign in to continue",
  children,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  returnTo: string;
  title?: string;
  children?: ReactNode;
}) {
  const redirect = safeRedirect(returnTo);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {children ?? "Reading stays free for everyone. A reader account lets you take part."}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button asChild className="flex-1"><Link to="/login" search={{ redirect }}>Log in</Link></Button>
          <Button asChild variant="outline" className="flex-1"><Link to="/register" search={{ redirect }}>Create account</Link></Button>
        </div>
        <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
      </DialogContent>
    </Dialog>
  );
}
