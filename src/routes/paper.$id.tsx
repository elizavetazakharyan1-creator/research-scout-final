import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ShieldCheck, Network, Quote, Unlock, ExternalLink, Database } from "lucide-react";
import { research } from "@/lib/research/provider";
import { DemoBadge } from "@/components/site/chrome";
import { SaveButton } from "@/components/site/paper-card";
import { PaperAiAnalysis, PaperQaPanel } from "@/components/research/paper-assistant";
import { NotesSection } from "@/components/workspace/notes";

export const Route = createFileRoute("/paper/$id")({
  loader: async ({ params }) => {
    const paper = await research.getPaper(params.id);
    if (!paper) throw notFound();
    const related = await research.getRelated(paper.id).catch(() => []);
    return { paper, related };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData ? `${loaderData.paper.title} — Research Scout` : "Paper — Research Scout" },
      {
        name: "description",
        content: loaderData?.paper.abstract
          ? loaderData.paper.abstract.slice(0, 155)
          : "Paper metadata and AI-assisted reading on Research Scout.",
      },
      { property: "og:title", content: loaderData?.paper.title ?? "Paper — Research Scout" },
      {
        property: "og:description",
        content: loaderData?.paper.abstract
          ? loaderData.paper.abstract.slice(0, 155)
          : "Paper metadata and AI-assisted reading on Research Scout.",
      },
      { property: "og:type", content: "article" },
    ],
  }),
  notFoundComponent: () => (
    <div className="mx-auto max-w-3xl px-5 py-24 text-center">
      <h1 className="text-3xl">Paper not found</h1>
      <Link to="/discover" search={{ q: "" }} className="mt-4 inline-block text-primary">
        Back to Discover
      </Link>
    </div>
  ),
  component: PaperPage,
});

function PaperPage() {
  const { paper, related } = Route.useLoaderData();
  const doiUrl = paper.doi
    ? paper.doi.startsWith("http")
      ? paper.doi
      : `https://doi.org/${paper.doi}`
    : null;

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
      <Link to="/discover" search={{ q: "" }} className="font-mono text-xs text-muted-foreground hover:text-primary">
        ← Back to results
      </Link>
      <div className="mt-6 grid gap-12 lg:grid-cols-[1fr_320px]">
        <div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-muted-foreground">
            <span className="text-violet">{paper.field}</span>
            <span>·</span>
            <span>{paper.year > 0 ? paper.year : "Year n/a"}</span>
            {paper.openAccess && (
              <span className="inline-flex items-center gap-1 text-primary">
                <Unlock className="h-3 w-3" />
                Open access{paper.oaStatus ? ` (${paper.oaStatus})` : ""}
              </span>
            )}
            {paper.isDemo ? (
              <DemoBadge label="Demo record" />
            ) : (
              <span className="inline-flex items-center gap-1 rounded border border-border bg-lavender/60 px-2 py-0.5 text-[11px] uppercase tracking-wider text-violet">
                <Database className="h-3 w-3 text-primary" /> OpenAlex record
              </span>
            )}
          </div>
          <h1 className="mt-4 text-4xl font-semibold leading-tight md:text-5xl">{paper.title}</h1>
          <p className="mt-4 text-lg text-foreground/80">
            {paper.authors.length > 0 ? paper.authors.join(", ") : "Authors not listed"}
          </p>
          <p className="mt-1 italic text-muted-foreground">
            {paper.venue}
            {paper.year > 0 ? `, ${paper.year}` : ""}
          </p>

          {paper.topics && paper.topics.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {paper.topics.map((t) => (
                <span
                  key={t}
                  className="rounded border border-border bg-muted/40 px-2 py-0.5 text-xs text-muted-foreground"
                >
                  {t}
                </span>
              ))}
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-2">
            <SaveButton id={paper.id} paper={paper} />
            <Link
              to="/network"
              search={{ id: paper.id }}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:border-lilac hover:text-violet"
            >
              <Network className="h-4 w-4" />
              Citation network
            </Link>
            {paper.sourceUrl && (
              <a
                href={paper.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm text-primary hover:border-lilac hover:bg-lavender/50"
              >
                Source / Full text <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          <section className="mt-12">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <h2 className="font-sans text-sm font-semibold uppercase tracking-widest">Abstract</h2>
              <span className="font-mono text-xs text-muted-foreground">· source record</span>
            </div>
            {paper.abstract ? (
              <p className="mt-4 font-display text-xl leading-relaxed text-foreground/90">
                {paper.abstract}
              </p>
            ) : (
              <p className="mt-4 rounded-xl border border-dashed border-border p-5 text-sm italic text-muted-foreground">
                No abstract is indexed in OpenAlex for this publication.
              </p>
            )}
          </section>

          <PaperAiAnalysis paper={paper} />
          <PaperQaPanel paper={paper} />
          <NotesSection paper={paper} />

          <section className="mt-12">
            <h2 className="text-2xl font-semibold">Related papers</h2>
            {related.length > 0 ? (
              <div className="mt-5 divide-y divide-border rounded-xl border border-border">
                {related.map((r) => (
                  <Link
                    key={r.id}
                    to="/paper/$id"
                    params={{ id: r.id }}
                    className="flex items-center justify-between gap-4 p-5 transition-colors hover:bg-lavender/50"
                  >
                    <div>
                      <p className="font-medium">{r.title}</p>
                      <p className="mt-1 font-mono text-xs text-muted-foreground">
                        {r.authors[0] ? `${r.authors[0]}${r.authors.length > 1 ? " et al." : ""}` : "Authors not listed"} ·{" "}
                        {r.year > 0 ? r.year : "Year n/a"} · {r.citations.toLocaleString()} citations
                      </p>
                    </div>
                    <span className="text-primary">→</span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                No related works listed for this record.
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-xl border border-border p-6 shadow-soft">
            <h2 className="font-sans text-sm font-semibold uppercase tracking-widest">
              Citation information
            </h2>
            <div className="mt-5 grid grid-cols-2 gap-4">
              <Stat label="Cited by" value={paper.citations.toLocaleString()} />
              <Stat
                label="References"
                value={
                  paper.referencesCount !== undefined
                    ? paper.referencesCount.toLocaleString()
                    : "—"
                }
              />
              <Stat label="Year" value={paper.year > 0 ? String(paper.year) : "—"} />
              <Stat
                label="Open access"
                value={paper.openAccess ? paper.oaStatus || "Yes" : "No"}
              />
            </div>

            {(doiUrl || paper.openAlexUrl) && (
              <div className="mt-5 space-y-2 border-t border-border pt-4 text-xs">
                {doiUrl && (
                  <a
                    href={doiUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 text-primary hover:underline"
                  >
                    <span className="truncate font-mono">{paper.doi}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                )}
                {paper.openAlexUrl && (
                  <a
                    href={paper.openAlexUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 text-muted-foreground hover:text-primary"
                  >
                    <span className="font-mono">OpenAlex Work ({paper.id})</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                )}
              </div>
            )}

            <div className="mt-5 rounded-lg bg-muted p-3 font-mono text-[11px] leading-relaxed text-muted-foreground">
              <Quote className="mb-1 h-3 w-3 text-lilac" />
              {paper.authors[0]
                ? `${paper.authors[0]}${paper.authors.length > 1 ? " et al." : ""}`
                : "Authors not listed"}{" "}
              ({paper.year > 0 ? paper.year : "n.d."}). {paper.title}. <em>{paper.venue}</em>.
            </div>
            <p className="mt-4 font-mono text-[10px] uppercase tracking-wider text-violet">
              {paper.isDemo ? "Demo metrics — illustrative only" : "Verified metadata · OpenAlex"}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 font-mono text-xl text-violet capitalize">{value}</p>
    </div>
  );
}
