import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Database,
  ExternalLink,
  GitBranch,
  Loader2,
  Maximize2,
  Minus,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import { z } from "zod";
import { DemoBadge } from "@/components/site/chrome";
import { research } from "@/lib/research/provider";
import type { CitationNetworkNode, CitationNodeKind, Paper } from "@/lib/research/types";

const searchSchema = z.object({
  id: z.string().optional(),
  q: z.string().optional(),
});

export const Route = createFileRoute("/network")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Citation network — Research Scout" },
      {
        name: "description",
        content: "Visualize real OpenAlex citation relationships and references between academic papers.",
      },
      { property: "og:title", content: "Citation network — Research Scout" },
      {
        property: "og:description",
        content: "Visualize real OpenAlex citation relationships and references between academic papers.",
      },
    ],
  }),
  component: NetworkPage,
});

const W = 900;
const H = 600;
const CX = W / 2;
const CY = H / 2;

const kinds: Record<CitationNodeKind, { label: string; badge: string; cls: string }> = {
  central: {
    label: "Central paper",
    badge: "Central paper",
    cls: "fill-violet",
  },
  cites: {
    label: "References (cited by central)",
    badge: "Referenced by central paper",
    cls: "fill-primary",
  },
  citedBy: {
    label: "Citing papers",
    badge: "Cites central paper",
    cls: "fill-lilac",
  },
  related: {
    label: "Related by topic",
    badge: "Related work (OpenAlex)",
    cls: "fill-lavender stroke-lilac",
  },
};

interface PositionedNode {
  paper: Paper;
  kind: CitationNodeKind;
  x: number;
  y: number;
  r: number;
}

function nodeRadius(citations: number, isCentral = false): number {
  if (isCentral) return 28;
  return Math.round(10 + Math.min(14, Math.log10(Math.max(0, citations) + 1) * 3.5));
}

function layoutNodes(central: Paper, connected: CitationNetworkNode[]): PositionedNode[] {
  const result: PositionedNode[] = [
    { paper: central, kind: "central", x: CX, y: CY, r: nodeRadius(central.citations, true) },
  ];

  const groups: Array<{ kind: Exclude<CitationNodeKind, "central">; radius: number; offset: number }> = [
    { kind: "cites", radius: 155, offset: -Math.PI / 2 },
    { kind: "citedBy", radius: 215, offset: -Math.PI / 2 + 0.35 },
    { kind: "related", radius: 255, offset: -Math.PI / 2 + 0.72 },
  ];

  for (const g of groups) {
    const items = connected.filter((n) => n.kind === g.kind);
    if (items.length === 0) continue;
    items.forEach((item, idx) => {
      const angle = (idx / items.length) * Math.PI * 2 + g.offset;
      result.push({
        paper: item.paper,
        kind: item.kind,
        x: CX + Math.cos(angle) * g.radius * 1.32,
        y: CY + Math.sin(angle) * g.radius * 0.94,
        r: nodeRadius(item.paper.citations, false),
      });
    });
  }

  return result;
}

function shortNodeLabel(paper: Paper): string {
  const lastAuthor = paper.authors[0]?.trim().split(/\s+/).pop();
  const base = lastAuthor || paper.title.split(/\s+/).slice(0, 2).join(" ") || paper.id;
  const trimmed = base.length > 14 ? `${base.slice(0, 13)}…` : base;
  return paper.year > 0 ? `${trimmed} ${paper.year}` : trimmed;
}

function NetworkPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  const isDemoId = Boolean(search.id?.startsWith("demo-"));
  const [z, setZ] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState(search.q ?? "");
  const [candidatePapers, setCandidatePapers] = useState<Paper[]>([]);
  const [candidateError, setCandidateError] = useState<string | null>(null);
  const [searchingCandidates, setSearchingCandidates] = useState(false);

  useEffect(() => {
    setSearchInput(search.q ?? "");
  }, [search.q]);

  const networkQuery = useQuery({
    queryKey: ["openalex-citation-network", search.id ?? "", search.q ?? ""],
    enabled: !isDemoId,
    retry: 1,
    queryFn: async () => {
      if (!research.getCitationNetwork) {
        throw new Error("Citation network lookup is not configured on the research provider.");
      }
      return research.getCitationNetwork({
        id: search.id,
        query: search.q,
      });
    },
  });

  const network = networkQuery.data ?? null;

  const positioned = useMemo(() => {
    if (!network) return [];
    return layoutNodes(network.central, network.nodes);
  }, [network]);

  useEffect(() => {
    if (network) {
      setSelectedId(network.central.id);
      setZ(1);
    } else {
      setSelectedId(null);
    }
  }, [network]);

  const selectedNode = useMemo(() => {
    if (positioned.length === 0) return null;
    return positioned.find((n) => n.paper.id === selectedId) ?? positioned[0] ?? null;
  }, [positioned, selectedId]);

  const countsByKind = useMemo(() => {
    const counts: Record<CitationNodeKind, number> = {
      central: network ? 1 : 0,
      cites: 0,
      citedBy: 0,
      related: 0,
    };
    if (network) {
      for (const n of network.nodes) {
        counts[n.kind] += 1;
      }
    }
    return counts;
  }, [network]);

  const zoom = (k: number) => setZ((v) => Math.min(2.5, Math.max(0.6, v * k)));
  const vw = W / z;
  const vh = H / z;

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    setCandidateError(null);
    if (!trimmed) {
      setCandidatePapers([]);
      void navigate({ search: {} });
      return;
    }
    if (/^(https?:\/\/openalex\.org\/)?W\d+$/i.test(trimmed)) {
      const match = /W\d+$/i.exec(trimmed);
      setCandidatePapers([]);
      void navigate({ search: { id: match ? match[0].toUpperCase() : trimmed } });
      return;
    }

    setSearchingCandidates(true);
    try {
      const res = await research.search(trimmed, { perPage: 5, page: 1, sort: "citations" });
      setCandidatePapers(res.results);
      if (res.results[0]) {
        void navigate({ search: { id: res.results[0].id, q: trimmed } });
      } else {
        setCandidateError(`No OpenAlex works matched “${trimmed}”.`);
      }
    } catch (err) {
      setCandidateError(
        err instanceof Error ? err.message : "Failed to search OpenAlex works.",
      );
    } finally {
      setSearchingCandidates(false);
    }
  };

  const centerOnPaper = (id: string) => {
    void navigate({ search: { id } });
  };

  const resetToDefault = () => {
    setCandidatePapers([]);
    setCandidateError(null);
    setSearchInput("");
    void navigate({ search: {} });
  };

  const directCitationCount = countsByKind.cites + countsByKind.citedBy;

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
            Citation network
          </p>
          <h1 className="mt-2 text-4xl font-semibold md:text-5xl">Mapping the conversation</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Explore real references, citing papers, and topic-related works indexed by OpenAlex.
            Select any node to inspect its metadata or re-center the graph.
          </p>
        </div>
        {isDemoId ? (
          <DemoBadge label="Demo paper · no live citations" />
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-lilac/60 bg-lavender/70 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-violet">
            <Database className="h-3.5 w-3.5 text-primary" /> Live citations · OpenAlex
          </span>
        )}
      </div>

      <form onSubmit={handleSearchSubmit} className="mt-6 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[260px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search an academic paper by title, topic, or OpenAlex ID (e.g. W2094147479)..."
            className="w-full rounded-lg border border-border bg-card py-2.5 pl-10 pr-4 text-sm outline-none transition-colors focus:border-primary"
          />
        </div>
        <button
          type="submit"
          disabled={searchingCandidates}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-violet disabled:opacity-60"
        >
          {searchingCandidates && <Loader2 className="h-4 w-4 animate-spin" />}
          Load paper network
        </button>
        {(search.id || search.q) && (
          <button
            type="button"
            onClick={resetToDefault}
            className="rounded-lg border border-border px-3.5 py-2.5 text-sm text-muted-foreground hover:border-lilac hover:text-violet"
          >
            Default seed
          </button>
        )}
      </form>

      {candidateError && (
        <p className="mt-3 text-sm text-destructive">{candidateError}</p>
      )}

      {candidatePapers.length > 1 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            Top OpenAlex matches:
          </span>
          {candidatePapers.map((p) => {
            const active = network?.central.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => centerOnPaper(p.id)}
                className={`max-w-[260px] truncate rounded-md border px-2.5 py-1 text-xs transition-colors ${
                  active
                    ? "border-primary bg-lavender font-medium text-violet"
                    : "border-border bg-card text-muted-foreground hover:border-lilac hover:text-foreground"
                }`}
                title={`${p.title} (${p.year || "n.d."}, ${p.citations} citations)`}
              >
                {p.title}
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
          <div className="grid-paper absolute inset-0 opacity-30" />

          {isDemoId ? (
            <div className="relative flex min-h-[520px] flex-col items-center justify-center px-6 py-16 text-center md:min-h-[600px]">
              <AlertCircle className="h-10 w-10 text-lilac" />
              <h2 className="mt-4 text-2xl font-semibold">
                Real citation data is unavailable for demo records
              </h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                You opened the network view from an illustrative demo paper ({search.id}). Demo
                entries do not have verified OpenAlex references or citing works, and this view never
                fabricates citation links.
              </p>
              <button
                type="button"
                onClick={resetToDefault}
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-violet"
              >
                Explore a live OpenAlex network
              </button>
            </div>
          ) : networkQuery.isLoading ? (
            <div className="relative flex min-h-[520px] flex-col items-center justify-center px-6 py-16 text-center md:min-h-[600px]">
              <Loader2 className="h-9 w-9 animate-spin text-primary" />
              <p className="mt-4 font-medium">Loading live citation network from OpenAlex…</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Fetching referenced works, citing papers, and related OpenAlex records.
              </p>
            </div>
          ) : networkQuery.isError ? (
            <div className="relative flex min-h-[520px] flex-col items-center justify-center px-6 py-16 text-center md:min-h-[600px]">
              <AlertCircle className="h-10 w-10 text-destructive" />
              <h2 className="mt-4 text-2xl font-semibold">Could not load citation network</h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                {networkQuery.error instanceof Error
                  ? networkQuery.error.message
                  : "OpenAlex did not return a valid citation response."}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => void networkQuery.refetch()}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-violet"
                >
                  <RefreshCw className="h-4 w-4" />
                  Retry
                </button>
                <button
                  type="button"
                  onClick={resetToDefault}
                  className="rounded-lg border border-border px-4 py-2.5 text-sm hover:border-lilac hover:text-violet"
                >
                  Load default seed paper
                </button>
              </div>
            </div>
          ) : !network ? (
            <div className="relative flex min-h-[520px] flex-col items-center justify-center px-6 py-16 text-center md:min-h-[600px]">
              <GitBranch className="h-10 w-10 text-lilac" />
              <h2 className="mt-4 text-2xl font-semibold">Paper not found in OpenAlex</h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                No OpenAlex work matched your request. Try searching by title or returning to the
                default OpenAlex paper.
              </p>
              <button
                type="button"
                onClick={resetToDefault}
                className="mt-6 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-violet"
              >
                Load default OpenAlex paper
              </button>
            </div>
          ) : network.nodes.length === 0 ? (
            <div className="relative flex min-h-[520px] flex-col items-center justify-center px-6 py-16 text-center md:min-h-[600px]">
              <GitBranch className="h-10 w-10 text-lilac" />
              <h2 className="mt-4 text-2xl font-semibold">
                No citation relationships indexed in OpenAlex
              </h2>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">
                OpenAlex lists <strong>0</strong> indexed references,{" "}
                <strong>{network.totalCitations}</strong> citing works, and{" "}
                <strong>0</strong> related works with retrievable metadata for{" "}
                <em>“{network.central.title}”</em>. Rather than showing placeholder links, this graph
                stays empty when real citation relationships are unavailable.
              </p>
              <button
                type="button"
                onClick={resetToDefault}
                className="mt-6 rounded-lg border border-border px-4 py-2.5 text-sm font-medium hover:border-lilac hover:text-violet"
              >
                Explore another paper
              </button>
            </div>
          ) : (
            <>
              {directCitationCount === 0 && (
                <div className="relative z-10 mx-4 mt-4 rounded-lg border border-border bg-card/95 px-3.5 py-2 text-xs text-muted-foreground backdrop-blur">
                  OpenAlex lists no direct reference or citing-paper links for this work; displaying
                  verified topic-related works only.
                </div>
              )}
              <svg
                viewBox={`${CX - vw / 2} ${CY - vh / 2} ${vw} ${vh}`}
                className="relative h-[520px] w-full transition-all duration-300 md:h-[600px]"
                role="img"
                aria-label={`Citation network centered on ${network.central.title}`}
              >
                {positioned.slice(1).map((n) => {
                  const isSelected = selectedNode?.paper.id === n.paper.id;
                  return (
                    <line
                      key={`edge-${n.paper.id}`}
                      x1={CX}
                      y1={CY}
                      x2={n.x}
                      y2={n.y}
                      strokeWidth={isSelected ? 2.25 : 1.15}
                      className={
                        isSelected
                          ? "stroke-primary"
                          : n.kind === "cites"
                            ? "stroke-primary/45"
                            : n.kind === "citedBy"
                              ? "stroke-lilac/75"
                              : "stroke-border"
                      }
                      strokeDasharray={n.kind === "related" ? "4 4" : undefined}
                    />
                  );
                })}
                {positioned.map((n) => {
                  const isSelected = selectedNode?.paper.id === n.paper.id;
                  return (
                    <g
                      key={n.paper.id}
                      onClick={() => setSelectedId(n.paper.id)}
                      className="cursor-pointer"
                    >
                      <title>
                        {`${n.paper.title} (${n.paper.year > 0 ? n.paper.year : "n.d."}) — ${n.paper.citations.toLocaleString()} citations`}
                      </title>
                      {isSelected && (
                        <circle
                          cx={n.x}
                          cy={n.y}
                          r={n.r + 8}
                          className="fill-primary/10 stroke-primary/40"
                        />
                      )}
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={n.r}
                        className={`${kinds[n.kind].cls} transition-all hover:opacity-80`}
                        strokeWidth={n.kind === "related" ? 1.5 : 0}
                      />
                      <text
                        x={n.x}
                        y={n.y + n.r + 16}
                        textAnchor="middle"
                        className="fill-muted-foreground font-mono"
                        fontSize="11"
                      >
                        {shortNodeLabel(n.paper)}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="absolute right-4 top-4 flex flex-col overflow-hidden rounded-lg border border-border bg-card shadow-soft">
                <button
                  type="button"
                  onClick={() => zoom(1.25)}
                  className="p-2.5 hover:bg-lavender"
                  aria-label="Zoom in"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => zoom(0.8)}
                  className="border-y border-border p-2.5 hover:bg-lavender"
                  aria-label="Zoom out"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZ(1)}
                  className="p-2.5 hover:bg-lavender"
                  aria-label="Reset view"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
              </div>

              <div className="absolute bottom-4 left-4 rounded-lg border border-border bg-card/95 p-4 backdrop-blur">
                <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                  Legend
                </p>
                {(Object.keys(kinds) as CitationNodeKind[]).map((k) => (
                  <div key={k} className="flex items-center gap-2 py-0.5 text-xs">
                    <svg width="12" height="12" aria-hidden="true">
                      <circle cx="6" cy="6" r="5" className={kinds[k].cls} />
                    </svg>
                    <span>
                      {kinds[k].label}{" "}
                      <span className="font-mono text-[11px] text-muted-foreground">
                        ({countsByKind[k]})
                      </span>
                    </span>
                  </div>
                ))}
                <p className="mt-2 font-mono text-[10px] text-muted-foreground">
                  Zoom {Math.round(z * 100)}% · {network.totalCitations.toLocaleString()} total citing ·{" "}
                  {network.totalReferences.toLocaleString()} total refs
                </p>
              </div>
            </>
          )}
        </div>

        <aside className="rounded-2xl border border-border p-6 shadow-soft lg:self-start">
          {networkQuery.isLoading && !isDemoId ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-3 w-28 rounded bg-muted" />
              <div className="h-7 w-full rounded bg-muted" />
              <div className="h-4 w-2/3 rounded bg-muted" />
              <div className="h-24 w-full rounded bg-muted" />
            </div>
          ) : selectedNode ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[10px] uppercase tracking-widest text-primary">
                  {kinds[selectedNode.kind].badge}
                </p>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {selectedNode.paper.id}
                </span>
              </div>
              <h2 className="mt-3 text-2xl font-semibold leading-snug">
                {selectedNode.paper.title}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {selectedNode.paper.authors.length > 0
                  ? selectedNode.paper.authors.slice(0, 6).join(", ") +
                    (selectedNode.paper.authors.length > 6 ? " et al." : "")
                  : "Authors not listed"}
              </p>
              <p className="mt-1 text-xs italic text-muted-foreground">
                {selectedNode.paper.venue}
              </p>

              <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-border pt-5 font-mono text-sm">
                <div>
                  <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Year
                  </dt>
                  <dd className="mt-1 text-violet">
                    {selectedNode.paper.year > 0 ? selectedNode.paper.year : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Citations
                  </dt>
                  <dd className="mt-1 text-violet">
                    {selectedNode.paper.citations.toLocaleString()}
                  </dd>
                </div>
              </dl>

              {selectedNode.paper.abstract ? (
                <p className="mt-5 line-clamp-5 text-sm leading-relaxed text-foreground/80">
                  {selectedNode.paper.abstract}
                </p>
              ) : (
                <p className="mt-5 rounded-lg border border-dashed border-border p-3 text-xs italic text-muted-foreground">
                  No abstract is indexed in OpenAlex for this publication.
                </p>
              )}

              <div className="mt-6 flex flex-col gap-2">
                <Link
                  to="/paper/$id"
                  params={{ id: selectedNode.paper.id }}
                  className="inline-flex w-full justify-center rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-violet"
                >
                  Open paper analysis
                </Link>
                {network && selectedNode.paper.id !== network.central.id && (
                  <button
                    type="button"
                    onClick={() => centerOnPaper(selectedNode.paper.id)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-border px-4 py-2 text-sm text-foreground hover:border-lilac hover:bg-lavender/50"
                  >
                    <GitBranch className="h-3.5 w-3.5 text-primary" />
                    Center network on this paper
                  </button>
                )}
                {selectedNode.paper.openAlexUrl && (
                  <a
                    href={selectedNode.paper.openAlexUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center justify-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-primary"
                  >
                    View on OpenAlex <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </>
          ) : (
            <div className="text-sm text-muted-foreground">
              <p className="font-mono text-[10px] uppercase tracking-widest text-primary">
                Inspector
              </p>
              <p className="mt-3 leading-relaxed">
                Select any OpenAlex paper node in the graph to inspect its metadata, citations, and
                abstract, or search above to choose a central paper.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
