import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { routeTree } from "@/routeTree.gen";
import { filterPapers } from "@/lib/research/provider";
import { DEMO_PAPERS } from "@/lib/research/demo-data";
import { abstractInputSchema } from "@/lib/research/assistant.functions";
import type { Paper } from "@/lib/research/types";

describe("Research Scout routes & core helpers", () => {
  it("resolves all public and workspace routes", () => {
    const router = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
    });

    for (const path of [
      "/",
      "/discover",
      "/network",
      "/paper/demo-001",
      "/about",
      "/auth",
      "/sign-in",
      "/sign-up",
      "/forgot-password",
      "/reset-password",
      "/my-research",
      "/settings",
    ]) {
      const matches = router.matchRoutes(path);
      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    }
  });

  it("filters demo papers accurately without fabricating records", () => {
    const oaOnly = filterPapers(DEMO_PAPERS, { openAccessOnly: true });
    expect(oaOnly.length).toBeGreaterThan(0);
    expect(oaOnly.every((p) => p.openAccess && p.isDemo)).toBe(true);
  });

  it("validates AI Paper & Abstract Analysis payloads with more than 50 authors", () => {
    const manyAuthors = Array.from({ length: 85 }, (_, i) => `Researcher ${i + 1}`);
    const consortiumPaper: Paper = {
      id: "W987654321",
      title: "Large-Scale Multi-Center Consortium Study",
      authors: manyAuthors,
      year: 2024,
      venue: "Nature",
      field: "Medicine",
      citations: 142,
      openAccess: true,
      abstract:
        "This multi-center consortium study evaluates cross-institutional outcomes across eighty-five participating clinical sites.",
      isDemo: false,
    };

    const parsedFull = abstractInputSchema.parse({
      title: consortiumPaper.title,
      authors: consortiumPaper.authors,
      year: consortiumPaper.year,
      venue: consortiumPaper.venue,
      abstract: consortiumPaper.abstract,
    });
    expect(parsedFull.authors).toHaveLength(85);

    const parsedCapped = abstractInputSchema.parse({
      title: consortiumPaper.title,
      authors: consortiumPaper.authors.slice(0, 50),
      year: consortiumPaper.year,
      venue: consortiumPaper.venue,
      abstract: consortiumPaper.abstract,
    });
    expect(parsedCapped.authors).toHaveLength(50);
    expect(consortiumPaper.authors).toHaveLength(85);
  });

  it("fails explicitly when GEMINI_API_KEY is missing instead of returning fake AI data", async () => {
    const prev = process.env["GEMINI_API_KEY"];
    delete process.env["GEMINI_API_KEY"];
    try {
      const { runResearchBriefServer } = await import("@/lib/research/assistant.server");
      await expect(
        runResearchBriefServer({ query: "Adaptive tutoring systems" }),
      ).rejects.toThrow(/GEMINI_API_KEY/);
    } finally {
      if (prev !== undefined) process.env["GEMINI_API_KEY"] = prev;
    }
  });
});

