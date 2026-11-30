import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — Research Scout" },
      {
        name: "description",
        content:
          "How Research Scout combines live OpenAlex scholarly data, citation networks, and clearly labeled AI research assistance.",
      },
      { property: "og:title", content: "About — Research Scout" },
      {
        property: "og:description",
        content:
          "How Research Scout combines live OpenAlex scholarly data, citation networks, and clearly labeled AI research assistance.",
      },
    ],
  }),
  component: () => (
    <div className="mx-auto max-w-3xl px-5 py-20">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">About</p>
      <h1 className="mt-3 text-5xl font-semibold leading-tight">
        Research should feel like discovery, not drudgery.
      </h1>
      <div className="mt-8 space-y-5 text-lg leading-relaxed text-foreground/80">
        <p>
          Research Scout helps students and researchers find scholarly papers, understand them
          quickly, and trace how ideas connect through real citations.
        </p>
        <p>
          Live paper search, publication metadata, abstracts, and citation networks come directly
          from <strong>OpenAlex</strong>, an open scholarly index. Missing abstracts or citation
          links are reported honestly rather than invented.
        </p>
        <p>
          AI-generated research planning, abstract breakdowns, and paper Q&amp;A are clearly
          separated from verified OpenAlex metadata. An optional sample demo dataset remains
          available on Discover strictly as a clearly labeled testing option and is never presented
          as real published research.
        </p>
      </div>
      <div className="mt-12 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3">
        {[
          ["OpenAlex", "Live search, metadata & citations"],
          ["AI Assistant", "Clearly labeled guidance & Q&A"],
          ["Demo Option", "Labeled sample dataset for testing"],
        ].map(([a, b]) => (
          <div key={a} className="bg-card p-6">
            <p className="font-mono text-xs text-primary">{a}</p>
            <p className="mt-2 font-medium">{b}</p>
          </div>
        ))}
      </div>
    </div>
  ),
});
