import { DEMO_PAPERS } from "./demo-data";
import { analyzeAbstractFn } from "./assistant.functions";
import {
  getOpenAlexCitationNetworkFn,
  getOpenAlexWorkFn,
  getRelatedOpenAlexWorksFn,
  searchOpenAlexWorksFn,
} from "./openalex.functions";
import type {
  AbstractAnalysisResult,
  AnalysisAgent,
  CitationNetworkData,
  Paper,
  ResearchProvider,
  SearchFilters,
  SearchResult,
} from "./types";

/** Demo fallback/testing provider using static illustrative records. */
export const demoProvider: ResearchProvider = {
  async search(query: string, filters: SearchFilters): Promise<SearchResult> {
    let r = filterPapers(DEMO_PAPERS, filters);
    const q = query.trim().toLowerCase();
    if (q) r = [...r].sort((a, b) => score(b, q) - score(a, q));
    if (filters.sort === "citations") {
      r = [...r].sort((a, b) => b.citations - a.citations);
    } else if (filters.sort === "recent") {
      r = [...r].sort((a, b) => b.year - a.year);
    }
    const perPage = filters.perPage ?? 10;
    const page = Math.max(1, filters.page ?? 1);
    const start = (page - 1) * perPage;
    return {
      total: r.length,
      page,
      perPage,
      results: r.slice(start, start + perPage),
      source: "demo",
    };
  },
  async getPaper(id) {
    return DEMO_PAPERS.find((p) => p.id === id) ?? null;
  },
  async getRelated(id) {
    return DEMO_PAPERS.filter((p) => p.id !== id).slice(0, 4);
  },
};

/** Primary live OpenAlex provider (delegating demo-* IDs to demoProvider for compatibility). */
export const openAlexProvider: ResearchProvider = {
  async search(query: string, filters: SearchFilters): Promise<SearchResult> {
    return searchOpenAlexWorksFn({
      data: {
        query,
        yearFrom: filters.yearFrom,
        fields: filters.fields,
        openAccessOnly: filters.openAccessOnly,
        sort: filters.sort,
        page: filters.page,
        perPage: filters.perPage,
      },
    });
  },
  async getPaper(id: string): Promise<Paper | null> {
    if (id.startsWith("demo-")) {
      return demoProvider.getPaper(id);
    }
    return getOpenAlexWorkFn({ data: { id } });
  },
  async getRelated(id: string): Promise<Paper[]> {
    if (id.startsWith("demo-")) {
      return demoProvider.getRelated(id);
    }
    return getRelatedOpenAlexWorksFn({ data: { id } });
  },
  async getCitationNetwork(input?: {
    id?: string | undefined;
    query?: string | undefined;
  }): Promise<CitationNetworkData | null> {
    if (input?.id?.startsWith("demo-")) {
      return null;
    }
    return getOpenAlexCitationNetworkFn({
      data: {
        id: input?.id,
        query: input?.query,
      },
    });
  },
};

export function filterPapers(papers: Paper[], f: SearchFilters) {
  return papers.filter(
    (p) =>
      (!f.yearFrom || p.year >= f.yearFrom) &&
      (!f.fields?.length || f.fields.includes(p.field)) &&
      (!f.openAccessOnly || p.openAccess),
  );
}

function score(p: Paper, q: string) {
  const hay = `${p.title} ${p.abstract} ${p.field}`.toLowerCase();
  return q.split(/\s+/).filter((w) => w.length > 2 && hay.includes(w)).length;
}

/** Demo analysis kept for reference/testing. */
export const demoAgent: AnalysisAgent = {
  async analyze(paper): Promise<AbstractAnalysisResult> {
    return {
      isDemo: true,
      isAiGenerated: false,
      summary: `This placeholder summary illustrates where an AI-generated overview of “${paper.title}” will appear. It will explain the research question, method and contribution in plain language once the analysis agent is connected.`,
      objectives: ["Illustrative objective placeholder."],
      methodology: "Not specified (demo placeholder).",
      sample: "Not specified (demo placeholder).",
      findings: ["Illustrative finding: the main result would be summarised here."],
      limitations: ["Illustrative limitation placeholder."],
      relevance: "Illustrative relevance placeholder.",
      keyFindings: [
        "Illustrative finding: the study design would be described here in one sentence.",
        "Illustrative finding: the main result and its effect size would be summarised.",
        "Illustrative finding: limitations and open questions would be highlighted.",
      ],
    };
  },
};

/** Live Gemini-powered analysis agent calling server-side createServerFn. */
export const geminiAgent: AnalysisAgent = {
  async analyze(paper): Promise<AbstractAnalysisResult> {
    return analyzeAbstractFn({
      data: {
        title: paper.title,
        authors: paper.authors.slice(0, 50),
        year: paper.year,
        venue: paper.venue,
        abstract: paper.abstract,
      },
    });
  },
};

export const research = openAlexProvider;
export const analysis = geminiAgent;
