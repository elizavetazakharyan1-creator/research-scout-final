import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const searchInputSchema = z.object({
  query: z.string().max(500).default(""),
  yearFrom: z.number().int().min(0).max(2100).optional(),
  fields: z.array(z.string()).max(20).optional(),
  openAccessOnly: z.boolean().optional(),
  sort: z.enum(["relevance", "citations", "recent"]).optional(),
  page: z.number().int().min(1).max(1000).optional(),
  perPage: z.number().int().min(1).max(25).optional(),
});

const workIdSchema = z.object({
  id: z.string().trim().min(1).max(200),
});

const citationNetworkSchema = z.object({
  id: z.string().trim().max(200).optional(),
  query: z.string().trim().max(500).optional(),
});

export const searchOpenAlexWorksFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => searchInputSchema.parse(input))
  .handler(async ({ data }) => {
    const { searchOpenAlexWorksServer } = await import("./openalex.server");
    return searchOpenAlexWorksServer(data.query, {
      yearFrom: data.yearFrom,
      fields: data.fields,
      openAccessOnly: data.openAccessOnly,
      sort: data.sort,
      page: data.page,
      perPage: data.perPage,
    });
  });

export const getOpenAlexWorkFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => workIdSchema.parse(input))
  .handler(async ({ data }) => {
    const { getOpenAlexWorkServer } = await import("./openalex.server");
    return getOpenAlexWorkServer(data.id);
  });

export const getRelatedOpenAlexWorksFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => workIdSchema.parse(input))
  .handler(async ({ data }) => {
    const { getRelatedOpenAlexWorksServer } = await import("./openalex.server");
    return getRelatedOpenAlexWorksServer(data.id);
  });

export const getOpenAlexCitationNetworkFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => citationNetworkSchema.parse(input))
  .handler(async ({ data }) => {
    const { getOpenAlexCitationNetworkServer } = await import("./openalex.server");
    return getOpenAlexCitationNetworkServer({
      id: data.id,
      query: data.query,
    });
  });

