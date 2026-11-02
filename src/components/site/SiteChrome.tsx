import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useReaderSession } from "@/lib/reader-auth";

function AccountLink() {
  const { user, ready } = useReaderSession();
  if (!ready) return <span className="w-14" aria-hidden />;
  return user ? (
    <Link to="/account" className="rounded-full border border-border px-3 py-1 text-foreground hover:bg-secondary" activeProps={{ className: "font-semibold" }}>
      Account
    </Link>
  ) : (
    <Link to="/login" className="rounded-full border border-border px-3 py-1 text-foreground hover:bg-secondary">
      Log in
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link to="/" className="flex items-baseline gap-2">
          <span className="font-display text-xl font-semibold tracking-tight text-primary">GROW WITHIN</span>
          <span className="hidden eyebrow text-muted-foreground sm:inline">E-Books</span>
        </Link>
        <nav className="flex items-center gap-5 text-sm">
          <Link to="/" className="text-muted-foreground hover:text-foreground" activeOptions={{ exact: true }} activeProps={{ className: "text-foreground font-semibold" }}>
            Home
          </Link>
          <Link to="/library" className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-foreground font-semibold" }}>
            Library
          </Link>
          <AccountLink />
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-10 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-display text-base text-foreground">GROW WITHIN</span> · by Tanvir Rahman Evan
        </p>
        <div className="flex gap-5">
          <Link to="/library" className="hover:text-foreground">Library</Link>
          <Link to="/auth" className="hover:text-foreground">Admin</Link>
        </div>
      </div>
    </footer>
  );
}

export function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="mx-auto max-w-md rounded-xl border border-dashed border-border bg-card/60 px-6 py-14 text-center">
      <div className="mx-auto mb-5 h-14 w-10 rounded-sm bg-cover-gradient shadow-book" />
      <h3 className="text-2xl text-foreground">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
