import type {
  CitationNetworkData,
  CitationNetworkNode,
  Paper,
  SearchFilters,
  SearchResult,
} from "./types";

const OPENALEX_BASE = "https://api.openalex.org";
const DEFAULT_NETWORK_SEED_ID = "W2094147479";

export interface OpenAlexWorkRaw {
  id?: string | null;
  doi?: string | null;
  title?: string | null;
  display_name?: string | null;
  publication_year?: number | null;
  cited_by_count?: number | null;
  referenced_works_count?: number | null;
  abstract_inverted_index?: Record<string, number[]> | null;
  open_access?: {
    is_oa?: boolean | null;
    oa_status?: string | null;
    oa_url?: string | null;
  } | null;
  primary_location?: {
    landing_page_url?: string | null;
    pdf_url?: string | null;
    source?: {
      display_name?: string | null;
    } | null;
  } | null;
  authorships?: Array<{
    author?: {
      display_name?: string | null;
    } | null;
  }> | null;
  primary_topic?: {
    display_name?: string | null;
    subfield?: { display_name?: string | null } | null;
    field?: { display_name?: string | null } | null;
  } | null;
  topics?: Array<{
    display_name?: string | null;
  }> | null;
  referenced_works?: string[] | null;
  related_works?: string[] | null;
}

/** Reconstruct plain-text abstract from OpenAlex inverted index without inventing text. */
export function reconstructAbstract(
  invertedIndex: Record<string, number[]> | null | undefined,
): string {
  if (!invertedIndex || typeof invertedIndex !== "object") return "";
  const words: string[] = [];
  for (const [token, positions] of Object.entries(invertedIndex)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      if (Number.isInteger(pos) && pos >= 0) {
        words[pos] = token;
      }
    }
  }
  return words.filter((w) => typeof w === "string" && w.length > 0).join(" ").trim();
}

export function normalizeOpenAlexId(idOrUrl: string): string {
  const trimmed = idOrUrl.trim();
  const match = /W\d+$/i.exec(trimmed);
  return match ? match[0].toUpperCase() : trimmed;
}

export function mapOpenAlexWork(work: OpenAlexWorkRaw): Paper {
  const openAlexUrl = work.id?.trim() || undefined;
  const id = openAlexUrl ? normalizeOpenAlexId(openAlexUrl) : "unknown";
  const title = (work.title ?? work.display_name ?? "").trim() || "Untitled work";
  const authors = (work.authorships ?? [])
    .map((a) => a.author?.display_name?.trim())
    .filter((name): name is string => Boolean(name));
  const year = typeof work.publication_year === "number" ? work.publication_year : 0;
  const venue = work.primary_location?.source?.display_name?.trim() || "Source not listed";
  const field =
    work.primary_topic?.field?.display_name?.trim() ||
    work.primary_topic?.subfield?.display_name?.trim() ||
    work.primary_topic?.display_name?.trim() ||
    "General";
  const citations = typeof work.cited_by_count === "number" ? work.cited_by_count : 0;
  const openAccess = Boolean(work.open_access?.is_oa);
  const abstract = reconstructAbstract(work.abstract_inverted_index);
  const doi = work.doi?.trim() || undefined;
  const sourceUrl =
    work.open_access?.oa_url?.trim() ||
    work.primary_location?.pdf_url?.trim() ||
    work.primary_location?.landing_page_url?.trim() ||
    doi ||
    openAlexUrl;

  const topics = (work.topics ?? [])
    .map((t) => t.display_name?.trim())
    .filter((t): t is string => Boolean(t))
    .slice(0, 5);

  const paper: Paper = {
    id,
    title,
    authors,
    year,
    venue,
    field,
    citations,
    openAccess,
    abstract,
    isDemo: false,
  };

  if (doi) paper.doi = doi;
  if (sourceUrl) paper.sourceUrl = sourceUrl;
  if (openAlexUrl) paper.openAlexUrl = openAlexUrl;
  if (typeof work.referenced_works_count === "number") {
    paper.referencesCount = work.referenced_works_count;
  }
  if (work.open_access?.oa_status) paper.oaStatus = work.open_access.oa_status;
  if (topics.length > 0) paper.topics = topics;

  return paper;
}

const FIELD_NAME_TO_OPENALEX_ID: Record<string, { type: "field" | "subfield"; id: string }> = {
  Education: { type: "subfield", id: "3304" },
  "Computer Science": { type: "field", id: "17" },
  Psychology: { type: "field", id: "32" },
  "Environmental Science": { type: "field", id: "23" },
  Neuroscience: { type: "field", id: "28" },
  Business: { type: "field", id: "14" },
};

function buildOpenAlexUrl(path: string, params: URLSearchParams): string {
  const apiKey = process.env["OPENALEX_API_KEY"]?.trim();
  const mailto = process.env["OPENALEX_MAILTO"]?.trim();
  if (apiKey) params.set("api_key", apiKey);
  if (mailto) params.set("mailto", mailto);
  return `${OPENALEX_BASE}${path}?${params.toString()}`;
}

async function fetchOpenAlexJson<T>(url: string): Promise<T> {
  const resp = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "ResearchScout/1.0 (https://openalex.org)",
    },
  });
  if (!resp.ok) {
    let detail = "";
    try {
      const errBody = (await resp.json()) as { message?: string; error?: string };
      detail = errBody.message || errBody.error || "";
    } catch {
      // ignore non-JSON body
    }
    if (resp.status === 429) {
      throw new Error(
        "OpenAlex rate limit reached for this network. Please wait a moment and retry, or switch to sample demo papers.",
      );
    }
    throw new Error(
      `OpenAlex request failed (${resp.status})${detail ? `: ${detail}` : ""}.`,
    );
  }
  return (await resp.json()) as T;
}

export async function searchOpenAlexWorksServer(
  query: string,
  filters: SearchFilters,
): Promise<SearchResult> {
  const page = Math.max(1, filters.page ?? 1);
  const perPage = Math.min(25, Math.max(1, filters.perPage ?? 10));
  const q = query.trim();

  const filterParts: string[] = ["type:article|preprint|book-chapter|review"];
  if (filters.yearFrom && filters.yearFrom > 0) {
    filterParts.push(`from_publication_date:${filters.yearFrom}-01-01`);
  }
  if (filters.openAccessOnly) {
    filterParts.push("open_access.is_oa:true");
  }

  const selectedFields = filters.fields ?? [];
  if (selectedFields.length > 0) {
    const fieldIds: string[] = [];
    const subfieldIds: string[] = [];
    for (const f of selectedFields) {
      const mapped = FIELD_NAME_TO_OPENALEX_ID[f];
      if (!mapped) continue;
      if (mapped.type === "field") fieldIds.push(mapped.id);
      else subfieldIds.push(mapped.id);
    }
    if (fieldIds.length > 0 && subfieldIds.length === 0) {
      filterParts.push(`primary_topic.field.id:${fieldIds.join("|")}`);
    } else if (subfieldIds.length > 0 && fieldIds.length === 0) {
      filterParts.push(`primary_topic.subfield.id:${subfieldIds.join("|")}`);
    } else if (fieldIds.length > 0 && subfieldIds.length > 0) {
      // Combine via parent Social Sciences field (33) when mixed with other top-level fields
      const merged = Array.from(new Set([...fieldIds, "33"]));
      filterParts.push(`primary_topic.field.id:${merged.join("|")}`);
    }
  }

  const params = new URLSearchParams();
  if (q) params.set("search", q);
  if (filterParts.length > 0) params.set("filter", filterParts.join(","));
  params.set("page", String(page));
  params.set("per-page", String(perPage));

  const sort = filters.sort ?? "relevance";
  if (sort === "citations") {
    params.set("sort", "cited_by_count:desc");
  } else if (sort === "recent") {
    params.set("sort", "publication_year:desc");
  } else if (!q) {
    // When browsing with an empty query, show well-cited recent/notable works rather than arbitrary ID order
    params.set("sort", "cited_by_count:desc");
  }

  const url = buildOpenAlexUrl("/works", params);
  const data = await fetchOpenAlexJson<{
    meta?: { count?: number; page?: number; per_page?: number };
    results?: OpenAlexWorkRaw[];
  }>(url);

  return {
    total: data.meta?.count ?? 0,
    page: data.meta?.page ?? page,
    perPage: data.meta?.per_page ?? perPage,
    results: (data.results ?? []).map(mapOpenAlexWork),
    source: "openalex",
  };
}

export async function getOpenAlexWorkServer(id: string): Promise<Paper | null> {
  const normalized = normalizeOpenAlexId(id);
  if (!/^W\d+$/i.test(normalized)) return null;

  const url = buildOpenAlexUrl(`/works/${normalized}`, new URLSearchParams());
  const resp = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "ResearchScout/1.0 (https://openalex.org)",
    },
  });
  if (resp.status === 404) return null;
  if (!resp.ok) {
    throw new Error(`Could not load paper ${normalized} from OpenAlex (${resp.status}).`);
  }
  const work = (await resp.json()) as OpenAlexWorkRaw;
  return mapOpenAlexWork(work);
}

export async function getRelatedOpenAlexWorksServer(id: string): Promise<Paper[]> {
  const normalized = normalizeOpenAlexId(id);
  if (!/^W\d+$/i.test(normalized)) return [];

  const workUrl = buildOpenAlexUrl(`/works/${normalized}`, new URLSearchParams());
  const work = await fetchOpenAlexJson<OpenAlexWorkRaw>(workUrl);
  const relatedIds = (work.related_works ?? [])
    .map(normalizeOpenAlexId)
    .filter((rid) => /^W\d+$/i.test(rid))
    .slice(0, 4);

  if (relatedIds.length === 0) return [];

  const params = new URLSearchParams({
    filter: `ids.openalex:${relatedIds.join("|")}`,
    "per-page": "4",
  });
  const batchUrl = buildOpenAlexUrl("/works", params);
  const batch = await fetchOpenAlexJson<{ results?: OpenAlexWorkRaw[] }>(batchUrl);
  return (batch.results ?? []).map(mapOpenAlexWork);
}

/**
 * Pure mapper assembling a verified citation network from real OpenAlex responses.
 * Deduplicates nodes across relationship categories and never invents edges or nodes.
 */
export function buildCitationNetworkData(
  centralWork: OpenAlexWorkRaw,
  referencedWorks: OpenAlexWorkRaw[],
  citingWorks: OpenAlexWorkRaw[],
  relatedWorks: OpenAlexWorkRaw[],
): CitationNetworkData {
  const central = mapOpenAlexWork(centralWork);
  const seen = new Set<string>([central.id]);
  const nodes: CitationNetworkNode[] = [];

  const pushUnique = (works: OpenAlexWorkRaw[], kind: "cites" | "citedBy" | "related", limit: number) => {
    let added = 0;
    for (const raw of works) {
      if (added >= limit) break;
      const paper = mapOpenAlexWork(raw);
      if (!paper.id || paper.id === "unknown" || seen.has(paper.id)) continue;
      seen.add(paper.id);
      nodes.push({ paper, kind });
      added += 1;
    }
  };

  pushUnique(referencedWorks, "cites", 6);
  pushUnique(citingWorks, "citedBy", 6);
  pushUnique(relatedWorks, "related", 4);

  const totalReferences =
    typeof centralWork.referenced_works_count === "number"
      ? centralWork.referenced_works_count
      : (centralWork.referenced_works?.length ?? 0);

  return {
    central,
    nodes,
    totalReferences,
    totalCitations: central.citations,
    source: "openalex",
  };
}

async function fetchOpenAlexWorkRaw(id: string): Promise<OpenAlexWorkRaw | null> {
  const normalized = normalizeOpenAlexId(id);
  if (!/^W\d+$/i.test(normalized)) return null;

  const url = buildOpenAlexUrl(`/works/${normalized}`, new URLSearchParams());
  const resp = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "ResearchScout/1.0 (https://openalex.org)",
    },
  });
  if (resp.status === 404) return null;
  if (!resp.ok) {
    if (resp.status === 429) {
      throw new Error(
        "OpenAlex rate limit reached for this network. Please wait a moment and retry.",
      );
    }
    throw new Error(`Could not load paper ${normalized} from OpenAlex (${resp.status}).`);
  }
  return (await resp.json()) as OpenAlexWorkRaw;
}

async function fetchOpenAlexWorksBatch(ids: string[], perPage: number): Promise<OpenAlexWorkRaw[]> {
  if (ids.length === 0) return [];
  const params = new URLSearchParams({
    filter: `ids.openalex:${ids.join("|")}`,
    "per-page": String(perPage),
  });
  const url = buildOpenAlexUrl("/works", params);
  const data = await fetchOpenAlexJson<{ results?: OpenAlexWorkRaw[] }>(url);
  return data.results ?? [];
}

export async function getOpenAlexCitationNetworkServer(input?: {
  id?: string | undefined;
  query?: string | undefined;
}): Promise<CitationNetworkData | null> {
  let targetId = input?.id?.trim() ? normalizeOpenAlexId(input.id) : "";

  if (!targetId && input?.query?.trim()) {
    const searchParams = new URLSearchParams({
      search: input.query.trim(),
      filter: "type:article|preprint|book-chapter|review",
      sort: "cited_by_count:desc",
      "per-page": "1",
    });
    const searchUrl = buildOpenAlexUrl("/works", searchParams);
    const searchData = await fetchOpenAlexJson<{ results?: OpenAlexWorkRaw[] }>(searchUrl);
    const first = searchData.results?.[0];
    if (!first?.id) return null;
    targetId = normalizeOpenAlexId(first.id);
  }

  if (!targetId) {
    targetId = DEFAULT_NETWORK_SEED_ID;
  }

  const centralWork = await fetchOpenAlexWorkRaw(targetId);
  if (!centralWork) return null;

  const centralId = normalizeOpenAlexId(centralWork.id ?? targetId);

  const referencedIds = (centralWork.referenced_works ?? [])
    .map(normalizeOpenAlexId)
    .filter((rid) => /^W\d+$/i.test(rid) && rid !== centralId)
    .slice(0, 8);

  const refSet = new Set(referencedIds);
  const relatedIds = (centralWork.related_works ?? [])
    .map(normalizeOpenAlexId)
    .filter((rid) => /^W\d+$/i.test(rid) && rid !== centralId && !refSet.has(rid))
    .slice(0, 8);

  const citingParams = new URLSearchParams({
    filter: `cites:${centralId}`,
    sort: "cited_by_count:desc",
    "per-page": "8",
  });
  const citingUrl = buildOpenAlexUrl("/works", citingParams);

  const [referencedWorks, citingResp, relatedWorks] = await Promise.all([
    fetchOpenAlexWorksBatch(referencedIds, 8),
    fetchOpenAlexJson<{ results?: OpenAlexWorkRaw[] }>(citingUrl),
    fetchOpenAlexWorksBatch(relatedIds, 8),
  ]);

  return buildCitationNetworkData(
    centralWork,
    referencedWorks,
    citingResp.results ?? [],
    relatedWorks,
  );
}

