import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const briefInputSchema = z.object({
  query: z.string().trim().min(2, "Please enter a research question or topic.").max(1000),
  focusContext: z.string().max(1000).optional(),
  useSearchGrounding: z.boolean().optional(),
});

export const abstractInputSchema = z.object({
  title: z.string().max(500).optional(),
  authors: z.array(z.string()).max(200).optional(),
  year: z.number().int().optional(),
  venue: z.string().max(300).optional(),
  abstract: z
    .string()
    .trim()
    .min(20, "Please provide at least a short abstract or excerpt (20+ characters).")
    .max(15000),
});

const paperQaInputSchema = z.object({
  paper: z.object({
    title: z.string().min(1),
    authors: z.array(z.string()),
    year: z.number().int(),
    venue: z.string(),
    field: z.string(),
    abstract: z.string(),
    doi: z.string().optional(),
  }),
  extraContent: z.string().max(20000).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      }),
    )
    .max(20),
  question: z.string().trim().min(2, "Please enter a question about this paper.").max(2000),
  useSearchGrounding: z.boolean().optional(),
});

export const analyzeResearchBriefFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => briefInputSchema.parse(input))
  .handler(async ({ data }) => {
    const { runResearchBriefServer } = await import("./assistant.server");
    return runResearchBriefServer(data);
  });

export const analyzeAbstractFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => abstractInputSchema.parse(input))
  .handler(async ({ data }) => {
    const { runAbstractAnalysisServer } = await import("./assistant.server");
    return runAbstractAnalysisServer(data);
  });

export const askPaperQuestionFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => paperQaInputSchema.parse(input))
  .handler(async ({ data }) => {
    const { runPaperQaServer } = await import("./assistant.server");
    return runPaperQaServer(data);
  });
