import { GoogleGenAI, Type } from "@google/genai";
import type {
  AbstractAnalysisResult,
  GroundingSource,
  PaperQaMessage,
  PaperQaResponse,
  ResearchBriefResponse,
  ResearchDirectionResult,
} from "./types";

const MODEL = "gemini-4-hydrogen";

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env["GEMINI_API_KEY"]
    ?.trim()
    .replace(/^["']|["']$/g, "")
    .trim();
  if (!apiKey) {
    throw new Error(
      "Gemini API key is not configured on the server (GEMINI_API_KEY). Add it in Settings > Secrets to use the AI Research Assistant.",
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("API_KEY_INVALID") || msg.includes("API key not valid")) {
        throw new Error(
          "Gemini rejected the server GEMINI_API_KEY (API_KEY_INVALID). Open Settings > Secrets, verify you pasted a valid Gemini API key with Generative Language API enabled and no HTTP referrer restrictions, then restart the server.",
        );
      }
      if (msg.includes("PERMISSION_DENIED") || msg.includes("403")) {
        throw new Error(
          "Gemini API access was denied for the configured GEMINI_API_KEY (PERMISSION_DENIED). Check the key permissions in Google Cloud / Settings > Secrets.",
        );
      }
      const isTransient = msg.includes("429") || msg.includes("503") || msg.includes("UNAVAILABLE");
      if (!isTransient || attempt === retries) break;
      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

function extractGroundingSources(response: unknown): GroundingSource[] {
  const candidates = (response as { candidates?: Array<{ groundingMetadata?: { groundingChunks?: Array<{ web?: { uri?: string; title?: string } }> } }> })?.candidates;
  const chunks = candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];
  for (const chunk of chunks) {
    const uri = chunk?.web?.uri?.trim();
    if (!uri || seen.has(uri)) continue;
    seen.add(uri);
    sources.push({
      title: chunk.web?.title?.trim() || uri,
      uri,
    });
  }
  return sources;
}

function parseJsonSafe<T>(raw: string | undefined, fallbackMsg: string): T {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) throw new Error(fallbackMsg);
  const cleaned = trimmed
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  return JSON.parse(cleaned) as T;
}

const ANTI_FABRICATION_RULE = [
  "STRICT ACADEMIC INTEGRITY RULES:",
  "- Never fabricate or invent academic papers, authors, DOIs, URLs, journal names, citation counts, sample sizes, p-values, or empirical findings.",
  "- Clearly treat your output as methodological guidance or analytical assistance, never as a verified primary citation.",
  "- If information is absent from user-provided text, explicitly state that it is not specified.",
].join("\n");

export async function runResearchBriefServer(input: {
  query: string;
  focusContext?: string | undefined;
  useSearchGrounding?: boolean | undefined;
}): Promise<ResearchBriefResponse> {
  const ai = getGeminiClient();
  const query = input.query.trim();
  const contextLine = input.focusContext?.trim()
    ? `\nAdditional researcher context/discipline: ${input.focusContext.trim()}`
    : "";

  const structuredPromise = withRetry(() =>
    ai.models.generateContent({
      model: MODEL,
      contents: `Analyze this academic research topic or question and build a complete research strategy:\n"${query}"${contextLine}`,
      config: {
        systemInstruction: `${ANTI_FABRICATION_RULE}\nYou are an academic research methodologist helping students and scholars frame questions, design Boolean database queries (for Google Scholar, OpenAlex, Scopus/Web of Science, and PubMed), and plan rigorous literature reviews or studies.`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questionAnalysis: {
              type: Type.OBJECT,
              properties: {
                refinedQuestion: { type: Type.STRING },
                mainConcepts: { type: Type.ARRAY, items: { type: Type.STRING } },
                scope: { type: Type.STRING },
                keyVariables: {
                  type: Type.OBJECT,
                  properties: {
                    independent: { type: Type.ARRAY, items: { type: Type.STRING } },
                    dependent: { type: Type.ARRAY, items: { type: Type.STRING } },
                    moderatingOrControl: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ["independent", "dependent", "moderatingOrControl"],
                },
                possibleImprovements: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                "refinedQuestion",
                "mainConcepts",
                "scope",
                "keyVariables",
                "possibleImprovements",
              ],
            },
            keywords: {
              type: Type.OBJECT,
              properties: {
                primaryKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
                synonymsAndRelated: { type: Type.ARRAY, items: { type: Type.STRING } },
                conceptualGroups: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      concept: { type: Type.STRING },
                      terms: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                    required: ["concept", "terms"],
                  },
                },
              },
              required: ["primaryKeywords", "synonymsAndRelated", "conceptualGroups"],
            },
            booleanQueries: {
              type: Type.OBJECT,
              properties: {
                googleScholar: { type: Type.STRING },
                openAlex: { type: Type.STRING },
                scopusOrWebOfScience: { type: Type.STRING },
                pubmed: { type: Type.STRING },
                notes: { type: Type.STRING },
              },
              required: [
                "googleScholar",
                "openAlex",
                "scopusOrWebOfScience",
                "pubmed",
                "notes",
              ],
            },
            researchPlan: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  step: { type: Type.INTEGER },
                  phase: { type: Type.STRING },
                  objective: { type: Type.STRING },
                  actions: { type: Type.ARRAY, items: { type: Type.STRING } },
                  deliverable: { type: Type.STRING },
                },
                required: ["step", "phase", "objective", "actions", "deliverable"],
              },
            },
          },
          required: ["questionAnalysis", "keywords", "booleanQueries", "researchPlan"],
        },
      },
    }),
  );

  const directionsPromise: Promise<ResearchDirectionResult> = (async () => {
    if (input.useSearchGrounding) {
      const groundedResp = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL,
          contents: [
            `Research topic/question: "${query}"${contextLine}`,
            `Use Google Search to ground current academic terminology and active sub-areas. Identify 3-5 relevant research subtopics and 3-4 potential research gaps or open methodological questions.`,
            `Return ONLY valid JSON matching this exact shape (no markdown fences, no fabricated URLs or paper titles):`,
            `{"subtopics":[{"title":"...","rationale":"..."}],"researchGaps":[{"gap":"...","whyItMatters":"..."}]}`,
          ].join("\n\n"),
          config: {
            systemInstruction: `${ANTI_FABRICATION_RULE}\nGround subtopics and open research gaps using search results without inventing paper citations or URLs in the text.`,
            tools: [{ googleSearch: {} }],
          },
        }),
      );
      const parsed = parseJsonSafe<{
        subtopics: Array<{ title: string; rationale: string }>;
        researchGaps: Array<{ gap: string; whyItMatters: string }>;
      }>(groundedResp.text, "Failed to parse grounded research directions.");
      return {
        subtopics: parsed.subtopics ?? [],
        researchGaps: parsed.researchGaps ?? [],
        groundingSources: extractGroundingSources(groundedResp),
        usedGoogleSearch: true,
      };
    }

    const ungroundedResp = await withRetry(() =>
      ai.models.generateContent({
        model: MODEL,
        contents: `Identify 3-5 promising research subtopics and 3-4 potential research gaps for:\n"${query}"${contextLine}`,
        config: {
          systemInstruction: `${ANTI_FABRICATION_RULE}\nSuggest conceptual subtopics and methodological gaps clearly framed as AI-suggested exploration areas.`,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subtopics: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                  },
                  required: ["title", "rationale"],
                },
              },
              researchGaps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    gap: { type: Type.STRING },
                    whyItMatters: { type: Type.STRING },
                  },
                  required: ["gap", "whyItMatters"],
                },
              },
            },
            required: ["subtopics", "researchGaps"],
          },
        },
      }),
    );

    const parsed = parseJsonSafe<{
      subtopics: Array<{ title: string; rationale: string }>;
      researchGaps: Array<{ gap: string; whyItMatters: string }>;
    }>(ungroundedResp.text, "Failed to parse research directions.");

    return {
      subtopics: parsed.subtopics ?? [],
      researchGaps: parsed.researchGaps ?? [],
      groundingSources: [],
      usedGoogleSearch: false,
    };
  })();

  const [structuredResp, directions] = await Promise.all([structuredPromise, directionsPromise]);
  const structured = parseJsonSafe<
    Pick<
      ResearchBriefResponse,
      "questionAnalysis" | "keywords" | "booleanQueries" | "researchPlan"
    >
  >(structuredResp.text, "Gemini returned an empty research brief.");

  return {
    query,
    questionAnalysis: structured.questionAnalysis,
    keywords: structured.keywords,
    booleanQueries: structured.booleanQueries,
    directions,
    researchPlan: structured.researchPlan,
    generatedAt: new Date().toISOString(),
  };
}

export async function runAbstractAnalysisServer(input: {
  title?: string | undefined;
  authors?: string[] | undefined;
  year?: number | undefined;
  venue?: string | undefined;
  abstract: string;
}): Promise<AbstractAnalysisResult> {
  const ai = getGeminiClient();
  const authorSummary = input.authors?.length
    ? input.authors.length > 50
      ? `${input.authors.slice(0, 50).join(", ")} et al. (${input.authors.length} authors total)`
      : input.authors.join(", ")
    : null;
  const metadataBlock = [
    input.title ? `Title: ${input.title}` : null,
    authorSummary ? `Authors: ${authorSummary}` : null,
    input.year ? `Year: ${input.year}` : null,
    input.venue ? `Venue: ${input.venue}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const resp = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL,
      contents: `${metadataBlock ? `${metadataBlock}\n\n` : ""}Abstract / Text:\n${input.abstract.trim()}`,
      config: {
        systemInstruction: [
          ANTI_FABRICATION_RULE,
          "Analyze ONLY the provided paper metadata and abstract.",
          "Extract: summary (2-3 plain-language sentences), objectives, methodology, sample, findings, limitations, relevance, and 3 concise keyFindings.",
          "If methodology, sample, findings, or limitations are NOT stated in the provided text, explicitly write 'Not specified in the provided text.'—never guess or invent details.",
        ].join("\n"),
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
            methodology: { type: Type.STRING },
            sample: { type: Type.STRING },
            findings: { type: Type.ARRAY, items: { type: Type.STRING } },
            limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
            relevance: { type: Type.STRING },
            keyFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            "summary",
            "objectives",
            "methodology",
            "sample",
            "findings",
            "limitations",
            "relevance",
            "keyFindings",
          ],
        },
      },
    }),
  );

  const parsed = parseJsonSafe<
    Omit<AbstractAnalysisResult, "isDemo" | "isAiGenerated">
  >(resp.text, "Gemini returned an empty abstract analysis.");

  return {
    ...parsed,
    isDemo: false,
    isAiGenerated: true,
  };
}

export async function runPaperQaServer(input: {
  paper: {
    title: string;
    authors: string[];
    year: number;
    venue: string;
    field: string;
    abstract: string;
    doi?: string | undefined;
  };
  extraContent?: string | undefined;
  history: PaperQaMessage[];
  question: string;
  useSearchGrounding?: boolean | undefined;
}): Promise<PaperQaResponse> {
  const ai = getGeminiClient();

  const qaAuthors =
    input.paper.authors.length > 50
      ? `${input.paper.authors.slice(0, 50).join(", ")} et al. (${input.paper.authors.length} authors total)`
      : input.paper.authors.join(", ");
  const paperContext = [
    `Title: ${input.paper.title}`,
    `Authors: ${qaAuthors}`,
    `Venue & Year: ${input.paper.venue}, ${input.paper.year}`,
    `Field: ${input.paper.field}`,
    input.paper.doi ? `DOI: ${input.paper.doi}` : null,
    `Abstract:\n${input.paper.abstract}`,
    input.extraContent?.trim()
      ? `Additional Paper Excerpt Provided by User:\n${input.extraContent.trim()}`
      : null,
  ]
    .filter(Boolean)
    .join("\n\n");

  const conversationLines = input.history
    .slice(-8)
    .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
    .join("\n");

  const prompt = [
    "=== VERIFIED / PROVIDED PAPER CONTENT ===",
    paperContext,
    conversationLines ? `=== PREVIOUS CONVERSATION ===\n${conversationLines}` : null,
    `=== CURRENT QUESTION ===\n${input.question.trim()}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const resp = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL,
      contents: prompt,
      config: {
        systemInstruction: [
          ANTI_FABRICATION_RULE,
          "You are an academic reading assistant helping a researcher understand a specific paper.",
          "Answer the user's question strictly from the provided paper content above.",
          input.useSearchGrounding
            ? "Google Search grounding is enabled ONLY to clarify background definitions or external context when helpful—explicitly distinguish what comes from the paper text vs. general background."
            : "Do NOT extrapolate beyond the provided paper text. If the abstract/excerpt does not contain the requested detail (e.g. exact sample size, instrument, p-values, or full methods), explicitly state that it is not specified in the provided text and suggest checking the full paper.",
          "Return concise, well-structured Markdown.",
        ].join("\n"),
        ...(input.useSearchGrounding ? { tools: [{ googleSearch: {} }] } : {}),
      },
    }),
  );

  const answer = (resp.text ?? "").trim();
  if (!answer) {
    throw new Error("Gemini returned an empty answer.");
  }

  const lower = answer.toLowerCase();
  const notSpecifiedInText =
    lower.includes("not specified in the provided") ||
    lower.includes("does not mention") ||
    lower.includes("not stated in the abstract");

  const groundedIn = ["Title & Metadata", "Abstract"];
  if (input.extraContent?.trim()) groundedIn.push("Provided Excerpt");

  return {
    answer,
    groundedIn,
    notSpecifiedInText,
    groundingSources: input.useSearchGrounding ? extractGroundingSources(resp) : [],
  };
}
