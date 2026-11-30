import { describe, expect, it } from "vitest";
import {
  buildCitationNetworkData,
  mapOpenAlexWork,
  normalizeOpenAlexId,
  reconstructAbstract,
} from "@/lib/research/openalex.server";
import { demoProvider, openAlexProvider } from "@/lib/research/provider";

describe("OpenAlex mapper & provider", () => {
  it("reconstructs an abstract from OpenAlex inverted index accurately", () => {
    const abstract = reconstructAbstract({
      Adaptive: [0],
      tutoring: [1],
      improves: [2],
      learning: [3],
      "outcomes.": [4],
    });
    expect(abstract).toBe("Adaptive tutoring improves learning outcomes.");
    expect(reconstructAbstract(null)).toBe("");
    expect(reconstructAbstract(undefined)).toBe("");
  });

  it("maps an OpenAlex work without fabricating missing fields", () => {
    const full = mapOpenAlexWork({
      id: "https://openalex.org/W2094147479",
      doi: "https://doi.org/10.1007/s40593-014-0023-y",
      title: "A Multimedia Adaptive Tutoring System",
      publication_year: 2014,
      cited_by_count: 364,
      referenced_works_count: 76,
      open_access: {
        is_oa: true,
        oa_status: "hybrid",
        oa_url: "https://link.springer.com/content/pdf/10.1007/s40593-014-0023-y.pdf",
      },
      primary_location: {
        source: { display_name: "International Journal of Artificial Intelligence in Education" },
      },
      authorships: [{ author: { display_name: "Ivon Arroyo" } }],
      primary_topic: {
        display_name: "Intelligent Tutoring Systems",
        field: { display_name: "Computer Science" },
      },
      abstract_inverted_index: { Study: [0], summary: [1] },
    });

    expect(full.id).toBe("W2094147479");
    expect(full.isDemo).toBe(false);
    expect(full.authors).toEqual(["Ivon Arroyo"]);
    expect(full.abstract).toBe("Study summary");
    expect(full.referencesCount).toBe(76);
    expect(full.oaStatus).toBe("hybrid");

    const minimal = mapOpenAlexWork({
      id: "https://openalex.org/W999999999",
      title: "Record Without Abstract",
      publication_year: 2021,
      cited_by_count: 0,
    });
    expect(minimal.abstract).toBe("");
    expect(minimal.doi).toBeUndefined();
    expect(minimal.referencesCount).toBeUndefined();
    expect(minimal.authors).toEqual([]);
    expect(minimal.venue).toBe("Source not listed");
  });

  it("normalizes OpenAlex IDs and preserves demo-* fallback lookup", async () => {
    expect(normalizeOpenAlexId("https://openalex.org/w12345")).toBe("W12345");
    const demoPaper = await openAlexProvider.getPaper("demo-001");
    expect(demoPaper?.isDemo).toBe(true);
    expect(demoPaper?.id).toBe("demo-001");

    const demoSearch = await demoProvider.search("adaptive", {
      page: 1,
      perPage: 3,
      sort: "citations",
    });
    expect(demoSearch.source).toBe("demo");
    expect(demoSearch.results.length).toBeLessThanOrEqual(3);
  });

  it("builds citation network without duplicates or fabricated nodes", async () => {
    const central = {
      id: "https://openalex.org/W100",
      title: "Central Paper",
      publication_year: 2020,
      cited_by_count: 15,
      referenced_works_count: 2,
    };
    const refA = { id: "https://openalex.org/W101", title: "Ref A", publication_year: 2018, cited_by_count: 50 };
    const citingB = { id: "https://openalex.org/W102", title: "Citing B", publication_year: 2022, cited_by_count: 8 };
    const dupInRelated = { id: "https://openalex.org/W101", title: "Ref A Dup", publication_year: 2018, cited_by_count: 50 };
    const relatedC = { id: "https://openalex.org/W103", title: "Related C", publication_year: 2021, cited_by_count: 12 };

    const network = buildCitationNetworkData(central, [refA], [citingB], [dupInRelated, relatedC]);
    expect(network.source).toBe("openalex");
    expect(network.central.id).toBe("W100");
    expect(network.totalReferences).toBe(2);
    expect(network.totalCitations).toBe(15);
    expect(network.nodes.map((n) => `${n.kind}:${n.paper.id}`)).toEqual([
      "cites:W101",
      "citedBy:W102",
      "related:W103",
    ]);

    const emptyNetwork = buildCitationNetworkData(
      { id: "https://openalex.org/W200", title: "Isolated Paper", cited_by_count: 0 },
      [],
      [],
      [],
    );
    expect(emptyNetwork.nodes).toEqual([]);
    expect(emptyNetwork.totalReferences).toBe(0);

    const demoNetwork = await openAlexProvider.getCitationNetwork?.({ id: "demo-001" });
    expect(demoNetwork).toBeNull();
  });
});

