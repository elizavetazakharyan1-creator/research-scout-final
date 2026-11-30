import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Search, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function SearchBar({ initial = "", size = "lg", className }: { initial?: string; size?: "lg" | "md"; className?: string }) {
  const [q, setQ] = useState(initial);
  const navigate = useNavigate();
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); navigate({ to: "/discover", search: { q: q.trim() } }); }}
      className={cn("group flex items-center gap-2 rounded-xl border border-input bg-card p-2 shadow-soft transition-all focus-within:border-lilac focus-within:shadow-lift", className)}
    >
      <Search className="ml-3 h-5 w-5 shrink-0 text-lilac" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="What would you like to research today?" aria-label="Search research"
        className={cn("min-w-0 flex-1 bg-transparent px-2 outline-none placeholder:text-muted-foreground", size === "lg" ? "py-3 text-base md:text-lg" : "py-2 text-base")} />
      <button type="submit" className={cn("inline-flex shrink-0 items-center gap-2 rounded-lg bg-primary font-medium text-primary-foreground transition-colors hover:bg-violet", size === "lg" ? "px-5 py-3" : "px-4 py-2 text-sm")}>
        <span className="hidden sm:inline">Explore Research</span><ArrowRight className="h-4 w-4" />
      </button>
    </form>
  );
}
