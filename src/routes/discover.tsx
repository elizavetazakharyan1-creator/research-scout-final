import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  RefreshCw,
  Database,
} from "lucide-react";
import { SearchBar } from "@/components/site/search-bar";
import { PaperCard } from "@/components/site/paper-card";
import { DemoBadge } from "@/components/site/chrome";
import { AiResearchAssistant } from "@/components/research/ai-research-assistant";
import { FIELDS } from "@/lib/research/demo-data";
import { demoProvider, research } from "@/lib/research/provider";
import type { SearchSort } from "@/lib/research/types";
import { useWorkspace } from "@/lib/research/store";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/discover")({
  validateSearch: (s: Record<string, unknown>) => {
    const rawPage = typeof s["page"] === "number" ? s["page"] : Number(s["page"]);
    return {
      q: typeof s["q"] === "string" ? s["q"] : "",
      ...(Number.isInteger(rawPage) && rawPage > 1 ? { page: rawPage } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Discover research — Research Scout" },
      { name: "description", content: "Search scientific papers from OpenAlex and filter by year, field and open access." },
      { property: "og:title", content: "Discover research — Research Scout" },
      { property: "og:description", content: "Search scientific papers from OpenAlex and filter by year, field and open access." },
    ],
  }),
  component: Discover,
});

const YEARS = [
  { l: "Any time", v: 0 },
  { l: "Since 2025", v: 2025 },
  { l: "Since 2023", v: 2023 },
  { l: "Since 2021", v: 2021 },
];

const PER_PAGE = 10;

function Discover() {
  const search = Route.useSearch();
  const q = search.q;
  const page = search.page ?? 1;
  const navigate = useNavigate();
  const { addSearch, user } = useWorkspace();

  const [yearFrom, setYearFrom] = useState(0);
  const [fields, setFields] = useState<string[]>([]);
  const [oa, setOa] = useState(false);
  const [sort, setSort] = useState<SearchSort>("relevance");
  const [useDemoMode, setUseDemoMode] = useState(false);

  useEffect(() => {
    if (q && user) {
      void addSearch(q).catch(() => toast.error("Could not save this research topic."));
    }
  }, [q, user?.id, addSearch]);

  function setPage(nextPage: number) {
    void navigate({
      to: "/discover",
      search: {
        q,
        ...(nextPage > 1 ? { page: nextPage } : {}),
      },
    });
  }

  const queryResult = useQuery({
    queryKey: ["discover-papers", q, yearFrom, fields, oa, sort, page, useDemoMode],
    queryFn: () => {
      const filters = {
        yearFrom,
        fields,
        openAccessOnly: oa,
        sort,
        page,
        perPage: PER_PAGE,
      };
      return useDemoMode ? demoProvider.search(q, filters) : research.search(q, filters);
    },
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    retry: 1,
  });

  const data = queryResult.data;
  const results = data?.results ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));

  return (
    <div className="mx-auto max-w-7xl px-5 py-10 lg:px-8">
      <SearchBar key={q} initial={q} size="md" />
      <AiResearchAssistant initialQuery={q} />

      <div className="mt-10 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            Results for
          </p>
          <h1 className="mt-1 text-3xl font-semibold md:text-4xl">
            {q ? `“${q}”` : "All research"}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span className="font-mono text-sm text-muted-foreground">
              {queryResult.isPending
                ? "Searching scholarly records…"
                : `${total.toLocaleString()} ${data?.source === "demo" ? "sample" : "OpenAlex"} results`}
            </span>
            {data?.source === "demo" || useDemoMode ? (
              <DemoBadge label="Demo fallback · sample dataset" />
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-lavender/70 px-2 py-0.5 font-mono text-[11px] uppercase tracking-wider text-violet">
                <Database className="h-3 w-3 text-primary" />
                Live index · OpenAlex
              </span>
            )}
          </div>
        </div>
        <div className="flex rounded-lg border border-border p-1 text-sm">
          {(["relevance", "citations", "recent"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setSort(s);
                if (page !== 1) setPage(1);
              }}
              className={`rounded-md px-3 py-1.5 capitalize transition-colors ${
                sort === s
                  ? "bg-lavender font-medium text-violet"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {s === "citations" ? "Most cited" : s}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-8 lg:sticky lg:top-24 lg:self-start">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <SlidersHorizontal className="h-4 w-4 text-primary" />
            Filters
          </div>
          <Group title="Publication year">
            {YEARS.map((y) => (
              <button
                key={y.v}
                type="button"
                onClick={() => {
                  setYearFrom(y.v);
                  if (page !== 1) setPage(1);
                }}
                className={`block w-full rounded-md px-2 py-1.5 text-left text-sm ${
                  yearFrom === y.v
                    ? "bg-lavender text-violet"
                    : "text-foreground/80 hover:bg-muted"
                }`}
              >
                {y.l}
              </button>
            ))}
          </Group>
          <Group title="Research field">
            {FIELDS.map((f) => (
              <label key={f} className="flex cursor-pointer items-center gap-2.5 py-1 text-sm">
                <Checkbox
                  checked={fields.includes(f)}
                  onCheckedChange={(c) => {
                    setFields(c ? [...fields, f] : fields.filter((x) => x !== f));
                    if (page !== 1) setPage(1);
                  }}
                />
                {f}
              </label>
            ))}
          </Group>
          <Group title="Access">
            <label className="flex cursor-pointer items-center justify-between text-sm">
              Open access only{" "}
              <Switch
                checked={oa}
                onCheckedChange={(checked) => {
                  setOa(checked);
                  if (page !== 1) setPage(1);
                }}
              />
            </label>
          </Group>
          <Group title="Data source">
            <label className="flex cursor-pointer items-center justify-between text-xs text-muted-foreground">
              <span>Use sample demo data</span>
              <Switch
                checked={useDemoMode}
                onCheckedChange={(checked) => {
                  setUseDemoMode(checked);
                  if (page !== 1) setPage(1);
                }}
              />
            </label>
          </Group>
        </aside>

        <div className="space-y-4">
          {queryResult.isPending && (
            <div className="space-y-4" aria-label="Loading search results">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-border bg-card p-6 space-y-3"
                >
                  <div className="h-3 w-40 animate-pulse rounded bg-muted" />
                  <div className="h-6 w-3/4 animate-pulse rounded bg-muted" />
                  <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
                  <div className="h-12 w-full animate-pulse rounded bg-muted" />
                </div>
              ))}
            </div>
          )}

          {queryResult.isError && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/40 bg-destructive/5 p-6"
            >
              <div className="flex items-start gap-3 text-destructive">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="font-medium">Could not load live results from OpenAlex</p>
                  <p className="mt-1 text-sm text-foreground/80">
                    {queryResult.error instanceof Error
                      ? queryResult.error.message
                      : "Network or API error occurred."}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void queryResult.refetch()}
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Retry OpenAlex
                </Button>
                {!useDemoMode && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setUseDemoMode(true)}
                  >
                    Switch to demo sample papers
                  </Button>
                )}
              </div>
            </div>
          )}

          {!queryResult.isPending && !queryResult.isError && (
            <>
              {results.map((p) => (
                <PaperCard key={p.id} paper={p} />
              ))}
              {!results.length && (
                <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">
                  <p>
                    No {useDemoMode ? "sample" : "OpenAlex"} papers matched your query and filters.
                  </p>
                  {(yearFrom > 0 || fields.length > 0 || oa) && (
                    <Button
                      type="button"
                      variant="link"
                      className="mt-2"
                      onClick={() => {
                        setYearFrom(0);
                        setFields([]);
                        setOa(false);
                        setPage(1);
                      }}
                    >
                      Clear active filters
                    </Button>
                  )}
                </div>
              )}

              {total > PER_PAGE && (
                <nav
                  aria-label="Search results pagination"
                  className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6"
                >
                  <span className="font-mono text-xs text-muted-foreground">
                    Page {page} of {totalPages.toLocaleString()}
                    {queryResult.isFetching ? " · Updating…" : ""}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={page <= 1 || queryResult.isFetching}
                      onClick={() => setPage(page - 1)}
                    >
                      <ChevronLeft className="h-4 w-4" /> Previous
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages || queryResult.isFetching}
                      onClick={() => setPage(page + 1)}
                    >
                      Next <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
        {title}
      </p>
      {children}
    </div>
  );
}
