import { Link } from "@tanstack/react-router";
import { ExternalLink, Quote, Unlock } from "lucide-react";
import type { Paper } from "@/lib/research/types";
import { ProjectSaveButton } from "@/components/workspace/save-paper";

export function SaveButton({
  id,
  paper,
  compact,
}: {
  id: string;
  paper?: Paper | undefined;
  compact?: boolean | undefined;
}) {
  return (
    <ProjectSaveButton
      id={id}
      {...(paper !== undefined ? { paper } : {})}
      {...(compact !== undefined ? { compact } : {})}
    />
  );
}

export function PaperCard({ paper }: { paper: Paper }) {
  const authorsText =
    paper.authors.length > 0
      ? paper.authors.length > 5
        ? `${paper.authors.slice(0, 5).join(", ")} et al.`
        : paper.authors.join(", ")
      : "Authors not listed";

  return (
    <article className="group rounded-xl border border-border bg-card p-6 transition-all hover:-translate-y-0.5 hover:border-lilac/60 hover:shadow-lift">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted-foreground">
        <span className="text-violet">{paper.field}</span>
        <span>·</span>
        <span>{paper.year > 0 ? paper.year : "Year n/a"}</span>
        {paper.openAccess && (
          <span className="inline-flex items-center gap-1 text-primary">
            <Unlock className="h-3 w-3" />
            Open access
          </span>
        )}
        {paper.isDemo ? (
          <span className="ml-auto rounded border border-dashed border-lilac px-1.5 text-[10px] uppercase tracking-wider text-violet">
            Demo
          </span>
        ) : (
          <span className="ml-auto rounded border border-border px-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
            OpenAlex
          </span>
        )}
      </div>
      <h3 className="mt-3 text-xl font-semibold leading-snug">
        <Link
          to="/paper/$id"
          params={{ id: paper.id }}
          className="transition-colors group-hover:text-violet"
        >
          {paper.title}
        </Link>
      </h3>
      <p className="mt-1.5 text-sm text-muted-foreground">
        {authorsText} — <em>{paper.venue}</em>
      </p>
      {paper.abstract ? (
        <p className="mt-3 line-clamp-2 text-[15px] leading-relaxed text-foreground/80">
          {paper.abstract}
        </p>
      ) : (
        <p className="mt-3 text-sm italic text-muted-foreground">
          No abstract indexed in OpenAlex for this record.
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
            <Quote className="h-3.5 w-3.5 text-lilac" />
            {paper.citations.toLocaleString()} citations
          </span>
          {paper.doi && (
            <a
              href={paper.doi.startsWith("http") ? paper.doi : `https://doi.org/${paper.doi}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-primary"
            >
              DOI <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
        <div className="flex items-center gap-2">
          <SaveButton id={paper.id} paper={paper} />
          <Link
            to="/paper/$id"
            params={{ id: paper.id }}
            className="rounded-md px-3 py-1.5 text-sm font-medium text-primary hover:bg-lavender"
          >
            View Paper →
          </Link>
        </div>
      </div>
    </article>
  );
}
