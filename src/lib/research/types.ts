/** Shared paper model mapped cleanly from OpenAlex "Work" objects (or demo records). */
export interface Paper {
  id: string;
  title: string;
  authors: string[];
  year: number;
  venue: string;
  field: string;
  citations: number;
  openAccess: boolean;
  abstract: string;
  doi?: string;
  sourceUrl?: string;
  openAlexUrl?: string;
  referencesCount?: number;
  oaStatus?: string;
  topics?: string[];
  /** true = illustrative demo record, not a real publication */
  isDemo: boolean;
}

export interface PaperAnalysis {
  summary: string;
  keyFindings: string[];
  isDemo: boolean;
}

export interface AbstractAnalysisResult extends PaperAnalysis {
  objectives: string[];
  methodology: string;
  sample: string;
  findings: string[];
  limitations: string[];
  relevance: string;
  isAiGenerated: boolean;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ResearchQuestionAnalysis {
  refinedQuestion: string;
  mainConcepts: string[];
  scope: string;
  keyVariables: {
    independent: string[];
    dependent: string[];
    moderatingOrControl: string[];
  };
  possibleImprovements: string[];
}

export interface KeywordStrategy {
  primaryKeywords: string[];
  synonymsAndRelated: string[];
  conceptualGroups: Array<{
    concept: string;
    terms: string[];
  }>;
}

export interface BooleanQuerySet {
  googleScholar: string;
  openAlex: string;
  scopusOrWebOfScience: string;
  pubmed: string;
  notes: string;
}

export interface ResearchDirectionResult {
  subtopics: Array<{
    title: string;
    rationale: string;
  }>;
  researchGaps: Array<{
    gap: string;
    whyItMatters: string;
  }>;
  groundingSources: GroundingSource[];
  usedGoogleSearch: boolean;
}

export interface ResearchPlanStep {
  step: number;
  phase: string;
  objective: string;
  actions: string[];
  deliverable: string;
}

export interface ResearchBriefResponse {
  query: string;
  questionAnalysis: ResearchQuestionAnalysis;
  keywords: KeywordStrategy;
  booleanQueries: BooleanQuerySet;
  directions: ResearchDirectionResult;
  researchPlan: ResearchPlanStep[];
  generatedAt: string;
}

export interface PaperQaMessage {
  role: "user" | "assistant";
  content: string;
}

export interface PaperQaResponse {
  answer: string;
  groundedIn: string[];
  notSpecifiedInText: boolean;
  groundingSources: GroundingSource[];
}

export type SearchSort = "relevance" | "citations" | "recent";

export interface SearchFilters {
  yearFrom?: number | undefined;
  fields?: string[] | undefined;
  openAccessOnly?: boolean | undefined;
  sort?: SearchSort | undefined;
  page?: number | undefined;
  perPage?: number | undefined;
}

export interface SearchResult {
  total: number;
  page: number;
  perPage: number;
  results: Paper[];
  source: "openalex" | "demo";
}

/** Provider contract implemented by OpenAlex (live) and demoProvider (fallback/testing). */
export interface ResearchProvider {
  search(query: string, filters: SearchFilters): Promise<SearchResult>;
  getPaper(id: string): Promise<Paper | null>;
  getRelated(id: string): Promise<Paper[]>;
  getCitationNetwork?: (input?: {
    id?: string | undefined;
    query?: string | undefined;
  }) => Promise<CitationNetworkData | null>;
}

/** Analysis agent contract for summarizing papers via server-side AI. */
export interface AnalysisAgent {
  analyze(paper: Paper): Promise<AbstractAnalysisResult>;
}

export type CitationNodeKind = "central" | "cites" | "citedBy" | "related";

export interface CitationNetworkNode {
  paper: Paper;
  kind: CitationNodeKind;
}

export interface CitationNetworkData {
  central: Paper;
  nodes: CitationNetworkNode[];
  totalReferences: number;
  totalCitations: number;
  source: "openalex";
}

