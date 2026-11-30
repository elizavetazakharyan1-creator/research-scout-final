import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/auth/session";

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
        <rect width="32" height="32" rx="8" className="fill-violet" />
        <g className="stroke-lilac" strokeWidth="1.2"><line x1="9" y1="11" x2="17" y2="16" /><line x1="17" y1="16" x2="23" y2="10" /><line x1="17" y1="16" x2="21" y2="23" /><line x1="9" y1="11" x2="11" y2="22" /></g>
        <circle cx="17" cy="16" r="3" className="fill-background" /><circle cx="9" cy="11" r="1.8" className="fill-lilac" /><circle cx="23" cy="10" r="1.8" className="fill-lilac" /><circle cx="21" cy="23" r="1.8" className="fill-lilac" /><circle cx="11" cy="22" r="1.4" className="fill-lilac" />
      </svg>
      <span className="font-display text-xl font-semibold tracking-tight">Research Scout</span>
    </Link>
  );
}

const NAV = [
  { to: "/discover", label: "Discover" },
  { to: "/network", label: "Citation Network" },
  { to: "/my-research", label: "My Research" },
  { to: "/about", label: "About" },
] as const;

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { user, signOut } = useSession();
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 lg:px-8">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground" activeProps={{ className: "text-violet font-medium" }}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <Button variant="ghost" onClick={() => void signOut()}>Sign Out</Button>
          ) : (
            <Button variant="ghost" asChild><Link to="/sign-in">Sign In</Link></Button>
          )}
          <Button asChild className="shadow-soft"><Link to="/discover" search={{ q: "" }}>Start Exploring</Link></Button>
        </div>
        <button className="md:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu">{open ? <X /> : <Menu />}</button>
      </div>
      {open && (
        <nav className="border-t border-border bg-background px-5 py-4 md:hidden">
          {NAV.map((n) => <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="block py-2 text-sm">{n.label}</Link>)}
          {user ? (
            <button type="button" onClick={() => { setOpen(false); void signOut(); }} className="block py-2 text-left text-sm">Sign Out</button>
          ) : (
            <Link to="/sign-in" onClick={() => setOpen(false)} className="block py-2 text-sm">Sign In</Link>
          )}
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border bg-lavender/50">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-10 md:flex-row md:items-center md:justify-between lg:px-8">
        <div><Logo /><p className="mt-2 max-w-sm text-sm text-muted-foreground">Research discovery for a new generation of students and researchers.</p></div>
        <p className="font-mono text-xs text-muted-foreground">© 2026 Research Scout · Live data from OpenAlex · Sample demo mode clearly labeled</p>
      </div>
    </footer>
  );
}

export function DemoBadge({ label = "Illustrative demo data" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-lilac bg-lavender px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider text-violet">
      <span className="h-1.5 w-1.5 rounded-full bg-primary" />{label}
    </span>
  );
}
