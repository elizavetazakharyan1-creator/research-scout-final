import { createFileRoute, Link } from "@tanstack/react-router";
import { Search, BookOpenText, Network, Sparkles, LineChart, ScanSearch, ArrowUpRight } from "lucide-react";
import { SearchBar } from "@/components/site/search-bar";
import { NetworkArt } from "@/components/site/network-art";
import { SUGGESTED_TOPICS } from "@/lib/research/demo-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Research Scout — Discover the research behind every idea" },
      { name: "description", content: "Explore scientific literature, uncover connections and turn complex research into clear insights." },
      { property: "og:title", content: "Research Scout — Discover the research behind every idea" },
      { property: "og:description", content: "Explore scientific literature, uncover connections and turn complex research into clear insights." },
    ],
  }),
  component: Index,
});

const steps = [
  { n: "01", t: "Discover", d: "Find relevant scientific papers from trusted academic sources.", I: Search },
  { n: "02", t: "Understand", d: "Explore clear summaries and compare research findings.", I: BookOpenText },
  { n: "03", t: "Connect", d: "Visualize relationships between scientific papers and their citations.", I: Network },
];
const features = [
  { t: "Smart Research Search", d: "Query millions of scholarly works by concept, not just keyword, with filters for year, field and access.", I: ScanSearch },
  { t: "AI Paper Summaries", d: "Plain-language overviews and key findings, clearly separated from the original abstract.", I: Sparkles },
  { t: "Citation Network", d: "See how a paper sits in its field — what it builds on and what builds on it.", I: Network },
  { t: "Research Insights", d: "Spot trends across publication years, venues and emerging sub-topics.", I: LineChart },
];

function Index() {
  return (
    <>
      <section className="bg-hero relative overflow-hidden border-b border-border/60">
        <div className="grid-paper pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_70%_40%,black,transparent_70%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 py-20 lg:grid-cols-[1.15fr_1fr] lg:px-8 lg:py-28">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Academic discovery · Est. 2026</p>
            <h1 className="mt-5 text-5xl font-semibold leading-[1.05] md:text-6xl lg:text-7xl">
              Discover the research behind <em className="font-medium text-primary">every idea.</em>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">Explore scientific literature, uncover connections and turn complex research into clear insights.</p>
            <SearchBar className="mt-9 max-w-2xl" />
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="mr-1 font-mono text-xs text-muted-foreground">Try:</span>
              {SUGGESTED_TOPICS.map((t) => (
                <Link key={t} to="/discover" search={{ q: t }} className="rounded-md border border-border bg-card px-3 py-1.5 text-sm text-foreground/80 transition-colors hover:border-lilac hover:bg-lavender hover:text-violet">{t}</Link>
              ))}
            </div>
          </div>
          <div className="relative hidden aspect-[520/460] lg:block"><NetworkArt /></div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-24 lg:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <h2 className="max-w-lg text-4xl font-semibold md:text-5xl">How it works</h2>
          <p className="max-w-md text-muted-foreground">Three steps from a question to a well-understood body of literature.</p>
        </div>
        <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-border bg-border md:grid-cols-3">
          {steps.map(({ n, t, d, I }) => (
            <div key={n} className="bg-card p-8 lg:p-10">
              <div className="flex items-center justify-between"><span className="font-mono text-sm text-primary">{n}</span><I className="h-5 w-5 text-lilac" strokeWidth={1.5} /></div>
              <h3 className="mt-10 text-3xl font-semibold">{t}</h3>
              <p className="mt-3 leading-relaxed text-muted-foreground">{d}</p>
              <div className="mt-8 h-px w-12 bg-primary" />
            </div>
          ))}
        </div>
      </section>

      <section className="bg-lavender/60 py-24">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">Capabilities</p>
          <h2 className="mt-3 max-w-2xl text-4xl font-semibold md:text-5xl">A research toolkit built for clarity.</h2>
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(({ t, d, I }) => (
              <div key={t} className="group rounded-xl border border-border bg-card p-7 transition-all duration-300 hover:-translate-y-1 hover:border-lilac hover:shadow-lift">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-lavender text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><I className="h-5 w-5" strokeWidth={1.6} /></div>
                <h3 className="mt-6 font-sans text-lg font-semibold tracking-normal">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pt-24 lg:px-8">
        <div className="relative overflow-hidden rounded-2xl bg-violet px-8 py-14 text-primary-foreground md:px-14">
          <div className="max-w-xl">
            <h2 className="text-4xl font-semibold">Begin with a question.</h2>
            <p className="mt-3 text-primary-foreground/75">Search, save and map the literature that matters to your work.</p>
            <Link to="/discover" search={{ q: "" }} className="mt-8 inline-flex items-center gap-2 rounded-lg bg-background px-5 py-3 font-medium text-violet transition-colors hover:bg-lavender">Start Exploring <ArrowUpRight className="h-4 w-4" /></Link>
          </div>
          <div className="pointer-events-none absolute -right-20 -top-10 hidden h-[360px] w-[400px] opacity-40 md:block"><NetworkArt /></div>
        </div>
      </section>
    </>
  );
}
