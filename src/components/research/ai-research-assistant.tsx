import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Sparkles,
  Loader2,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Globe,
  Compass,
  FileText,
  ListChecks,
  SearchCode,
  BookmarkPlus,
  ExternalLink,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { analyzeAbstractFn, analyzeResearchBriefFn } from "@/lib/research/assistant.functions";
import type { AbstractAnalysisResult, ResearchBriefResponse } from "@/lib/research/types";
import { useWorkspace } from "@/lib/research/store";

export function AiResearchAssistant({ initialQuery = "" }: { initialQuery?: string }) {
  const navigate = useNavigate();
  const workspace = useWorkspace();

  const [open, setOpen] = useState(true);
  const [activeTab, setActiveTab] = useState("question");

  // Strategy & Planning (Capabilities 1-5)
  const [question, setQuestion] = useState(initialQuery);
  const [focusContext, setFocusContext] = useState("");
  const [useSearchGrounding, setUseSearchGrounding] = useState(true);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState("");
  const [brief, setBrief] = useState<ResearchBriefResponse | null>(null);

  // Abstract Analyzer (Capability 6)
  const [abstractTitle, setAbstractTitle] = useState("");
  const [abstractText, setAbstractText] = useState("");
  const [abstractLoading, setAbstractLoading] = useState(false);
  const [abstractError, setAbstractError] = useState("");
  const [abstractResult, setAbstractResult] = useState<AbstractAnalysisResult | null>(null);

  // Clipboard & workspace save state
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savingNote, setSavingNote] = useState(false);

  useEffect(() => {
    if (initialQuery) {
      setQuestion(initialQuery);
    }
  }, [initialQuery]);

  async function runBrief(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const q = question.trim();
    if (q.length < 2) {
      setBriefError("Enter a research question or topic (at least 2 characters).");
      return;
    }
    setBriefLoading(true);
    setBriefError("");
    try {
      const res = await analyzeResearchBriefFn({
        data: {
          query: q,
          ...(focusContext.trim() ? { focusContext: focusContext.trim() } : {}),
          useSearchGrounding,
        },
      });
      setBrief(res);
      if (activeTab === "abstract") setActiveTab("question");
    } catch (err) {
      setBriefError(err instanceof Error ? err.message : "Could not generate research analysis.");
    } finally {
      setBriefLoading(false);
    }
  }

  async function runAbstractAnalysis(e: React.FormEvent) {
    e.preventDefault();
    if (abstractText.trim().length < 20) {
      setAbstractError("Please paste an abstract or excerpt of at least 20 characters.");
      return;
    }
    setAbstractLoading(true);
    setAbstractError("");
    try {
      const res = await analyzeAbstractFn({
        data: {
          ...(abstractTitle.trim() ? { title: abstractTitle.trim() } : {}),
          abstract: abstractText.trim(),
        },
      });
      setAbstractResult(res);
    } catch (err) {
      setAbstractError(err instanceof Error ? err.message : "Could not analyze abstract.");
    } finally {
      setAbstractLoading(false);
    }
  }

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success("Copied to clipboard");
      setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1800);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  }

  async function savePlanToWorkspace() {
    if (!brief || !workspace.user) return;
    setSavingNote(true);
    try {
      let projectId = workspace.projects[0]?.id;
      if (!projectId) {
        const created = await workspace.createProject(
          brief.questionAnalysis.refinedQuestion.slice(0, 120) || "Research Strategy",
          "Created from AI Research Assistant",
        );
        projectId = created.id;
      }
      const note = await workspace.createNote(projectId, null);
      const planMarkdown = [
        `Refined Question: ${brief.questionAnalysis.refinedQuestion}`,
        `Scope: ${brief.questionAnalysis.scope}`,
        "",
        "Boolean Queries:",
        `- Google Scholar: ${brief.booleanQueries.googleScholar}`,
        `- OpenAlex: ${brief.booleanQueries.openAlex}`,
        "",
        "Step-by-Step Plan:",
        ...brief.researchPlan.map(
          (s) => `${s.step}. ${s.phase} — ${s.objective}\n   Deliverable: ${s.deliverable}`,
        ),
        "",
        "[AI-generated suggestion — verify sources before citing]",
      ].join("\n");

      await workspace.updateNote(note.id, {
        title: `Plan: ${brief.query.slice(0, 80)}`,
        content: planMarkdown,
        color: "lavender",
      });
      toast.success("Research plan saved to My Research notes");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save research plan.");
    } finally {
      setSavingNote(false);
    }
  }

  return (
    <section className="mt-8 rounded-2xl border border-lilac/60 bg-lavender/40 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-semibold">AI Research Assistant</h2>
              <span className="inline-flex items-center rounded-md border border-lilac/70 bg-background px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-violet">
                AI-generated guidance · Not verified citations
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Analyze research questions, generate academic keywords &amp; Boolean queries, explore gaps, build plans, or dissect abstracts.
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          {open ? (
            <>
              Hide assistant <ChevronUp className="h-4 w-4" />
            </>
          ) : (
            <>
              Open assistant <ChevronDown className="h-4 w-4" />
            </>
          )}
        </Button>
      </div>

      {open && (
        <div className="border-t border-border/80 bg-card/85 px-6 py-6 rounded-b-2xl">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <TabsList className="h-auto flex-wrap justify-start gap-1 bg-lavender/70 p-1">
                <TabsTrigger value="question" className="gap-1.5 text-xs sm:text-sm">
                  <Compass className="h-3.5 w-3.5" />
                  Question Analysis
                </TabsTrigger>
                <TabsTrigger value="keywords" className="gap-1.5 text-xs sm:text-sm">
                  <SearchCode className="h-3.5 w-3.5" />
                  Keywords &amp; Boolean
                </TabsTrigger>
                <TabsTrigger value="directions" className="gap-1.5 text-xs sm:text-sm">
                  <Globe className="h-3.5 w-3.5" />
                  Directions &amp; Gaps
                </TabsTrigger>
                <TabsTrigger value="plan" className="gap-1.5 text-xs sm:text-sm">
                  <ListChecks className="h-3.5 w-3.5" />
                  Research Plan
                </TabsTrigger>
                <TabsTrigger value="abstract" className="gap-1.5 text-xs sm:text-sm">
                  <FileText className="h-3.5 w-3.5" />
                  Abstract Analyzer
                </TabsTrigger>
              </TabsList>

              {brief && activeTab !== "abstract" && (
                <div className="flex items-center gap-2">
                  {workspace.user ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={savingNote}
                      onClick={() => void savePlanToWorkspace()}
                    >
                      {savingNote ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <BookmarkPlus className="h-3.5 w-3.5" />
                      )}
                      Save strategy to My Research
                    </Button>
                  ) : (
                    <Button asChild size="sm" variant="outline">
                      <Link to="/sign-in">Sign in to save plan</Link>
                    </Button>
                  )}
                </div>
              )}
            </div>

            {activeTab !== "abstract" && (
              <form onSubmit={(e) => void runBrief(e)} className="mt-5 space-y-3">
                <div className="flex flex-col gap-3 md:flex-row">
                  <Input
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Enter a research question or topic (e.g., How does adaptive feedback affect learner agency in undergraduate STEM?)"
                    aria-label="Research question or topic for AI assistant"
                    className="flex-1 bg-background"
                  />
                  <Button type="submit" disabled={briefLoading} className="shrink-0">
                    {briefLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Analyzing…
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" />
                        Analyze Topic
                      </>
                    )}
                  </Button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">
                  <input
                    value={focusContext}
                    onChange={(e) => setFocusContext(e.target.value)}
                    placeholder="Optional discipline, study population, or timeframe (e.g., Higher education, 2020–2026)"
                    aria-label="Optional context"
                    className="min-w-[260px] flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:border-lilac"
                  />
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground/85">
                    <Switch
                      checked={useSearchGrounding}
                      onCheckedChange={setUseSearchGrounding}
                    />
                    <span>Google Search grounding for directions &amp; terminology</span>
                  </label>
                </div>
                {briefError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{briefError}</span>
                  </div>
                )}
              </form>
            )}

            {/* Empty prompt state for tabs 1-4 */}
            {activeTab !== "abstract" && !brief && !briefLoading && (
              <div className="mt-5 rounded-xl border border-dashed border-border bg-lavender/25 p-6 text-sm text-muted-foreground">
                Enter your research question or topic above and click <strong className="text-foreground">Analyze Topic</strong> to generate a question critique, academic keywords, ready-to-copy Boolean queries (Google Scholar, OpenAlex, Scopus, PubMed), subtopics &amp; research gaps, and a step-by-step plan.
              </div>
            )}

            {activeTab !== "abstract" && briefLoading && (
              <div className="mt-5 space-y-3 rounded-xl border border-border bg-background p-6">
                <div className="flex items-center gap-2 font-mono text-xs text-primary">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating structured research analysis with Gemini…
                </div>
                <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
                <div className="h-20 w-full animate-pulse rounded bg-muted" />
              </div>
            )}

            {/* TAB 1: Question Analysis */}
            <TabsContent value="question" className="mt-5">
              {brief && !briefLoading && (
                <div className="space-y-5">
                  <div className="rounded-xl border border-border bg-background p-5">
                    <p className="font-mono text-[11px] uppercase tracking-widest text-primary">
                      Refined Research Question
                    </p>
                    <p className="mt-2 font-display text-xl leading-snug">
                      {brief.questionAnalysis.refinedQuestion}
                    </p>
                    <p className="mt-3 text-sm text-muted-foreground">
                      <strong className="text-foreground">Scope:</strong>{" "}
                      {brief.questionAnalysis.scope}
                    </p>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-border bg-background p-5">
                      <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                        Main Concepts
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {brief.questionAnalysis.mainConcepts.map((c) => (
                          <span
                            key={c}
                            className="rounded-md border border-lilac/60 bg-lavender px-2.5 py-1 text-xs font-medium text-violet"
                          >
                            {c}
                          </span>
                        ))}
                      </div>

                      <p className="mt-5 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                        Key Variables
                      </p>
                      <dl className="mt-2 space-y-2 text-sm">
                        <div>
                          <dt className="font-medium text-foreground">Independent / Exposure</dt>
                          <dd className="text-muted-foreground">
                            {brief.questionAnalysis.keyVariables.independent.join(", ") || "None specified"}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-medium text-foreground">Dependent / Outcome</dt>
                          <dd className="text-muted-foreground">
                            {brief.questionAnalysis.keyVariables.dependent.join(", ") || "None specified"}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-medium text-foreground">Moderating / Control</dt>
                          <dd className="text-muted-foreground">
                            {brief.questionAnalysis.keyVariables.moderatingOrControl.join(", ") || "None specified"}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="rounded-xl border border-border bg-background p-5">
                      <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                        Possible Improvements
                      </p>
                      <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-foreground/85">
                        {brief.questionAnalysis.possibleImprovements.map((imp, idx) => (
                          <li key={idx} className="flex gap-3">
                            <span className="font-mono text-xs text-primary">0{idx + 1}</span>
                            <span>{imp}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </TabsContent>

            {/* TAB 2: Keywords & Boolean Search Strategies */}
            <TabsContent value="keywords" className="mt-5">
              {brief && !briefLoading && (
                <div className="space-y-5">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-border bg-background p-5">
                      <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                        Primary Academic Keywords (click to search Discover)
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {brief.keywords.primaryKeywords.map((kw) => (
                          <button
                            key={kw}
                            type="button"
                            onClick={() => void navigate({ to: "/discover", search: { q: kw } })}
                            className="rounded-md border border-border bg-lavender/60 px-2.5 py-1 text-xs font-medium text-violet transition-colors hover:border-primary"
                          >
                            {kw}
                          </button>
                        ))}
                      </div>

                      <p className="mt-5 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                        Synonyms &amp; Related Terms
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {brief.keywords.synonymsAndRelated.map((syn) => (
                          <span
                            key={syn}
                            className="rounded border border-border px-2 py-0.5 text-xs text-muted-foreground"
                          >
                            {syn}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-border bg-background p-5">
                      <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                        Conceptual Term Groups
                      </p>
                      <div className="mt-3 space-y-3">
                        {brief.keywords.conceptualGroups.map((g) => (
                          <div key={g.concept} className="text-sm">
                            <p className="font-medium text-foreground">{g.concept}</p>
                            <p className="text-xs text-muted-foreground">{g.terms.join(" · ")}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-background p-5">
                    <p className="font-mono text-[11px] uppercase tracking-widest text-primary">
                      Ready-to-Copy Boolean Search Queries
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">{brief.booleanQueries.notes}</p>
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      {(
                        [
                          ["scholar", "Google Scholar", brief.booleanQueries.googleScholar],
                          ["openalex", "OpenAlex", brief.booleanQueries.openAlex],
                          ["scopus", "Scopus / Web of Science", brief.booleanQueries.scopusOrWebOfScience],
                          ["pubmed", "PubMed", brief.booleanQueries.pubmed],
                        ] as const
                      ).map(([key, label, queryText]) => (
                        <div key={key} className="rounded-lg border border-border bg-muted/40 p-3.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-medium text-violet">{label}</span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs"
                              onClick={() => void copyText(key, queryText)}
                            >
                              {copiedKey === key ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-primary" /> Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" /> Copy
                                </>
                              )}
                            </Button>
                          </div>
                          <pre className="mt-2 whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-foreground/85">
                            {queryText}
                          </pre>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </TabsContent>

            {/* TAB 3: Research Directions & Gaps */}
            <TabsContent value="directions" className="mt-5">
              {brief && !briefLoading && (
                <div className="space-y-5">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-border bg-background p-5">
                      <p className="font-mono text-[11px] uppercase tracking-widest text-primary">
                        Suggested Subtopics
                      </p>
                      <div className="mt-3 space-y-4">
                        {brief.directions.subtopics.map((s, idx) => (
                          <div key={idx} className="border-b border-border/60 pb-3 last:border-b-0 last:pb-0">
                            <p className="font-medium text-foreground">{s.title}</p>
                            <p className="mt-1 text-sm text-muted-foreground">{s.rationale}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-border bg-background p-5">
                      <p className="font-mono text-[11px] uppercase tracking-widest text-primary">
                        Potential Research Gaps
                      </p>
                      <div className="mt-3 space-y-4">
                        {brief.directions.researchGaps.map((g, idx) => (
                          <div key={idx} className="border-b border-border/60 pb-3 last:border-b-0 last:pb-0">
                            <p className="font-medium text-foreground">{g.gap}</p>
                            <p className="mt-1 text-sm text-muted-foreground">{g.whyItMatters}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {brief.directions.usedGoogleSearch && (
                    <div className="rounded-xl border border-border bg-background p-5">
                      <div className="flex items-center gap-2">
                        <Globe className="h-4 w-4 text-primary" />
                        <p className="font-mono text-[11px] uppercase tracking-widest text-violet">
                          Google Search Grounding Sources
                        </p>
                      </div>
                      {brief.directions.groundingSources.length > 0 ? (
                        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                          {brief.directions.groundingSources.map((src) => (
                            <li key={src.uri}>
                              <a
                                href={src.uri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-xs text-foreground transition-colors hover:border-lilac hover:bg-lavender/50"
                              >
                                <span className="truncate">{src.title}</span>
                                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-primary" />
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-xs text-muted-foreground">
                          Search grounding ran, and no external web source links were returned for this query.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </TabsContent>

            {/* TAB 4: Step-by-Step Research Plan */}
            <TabsContent value="plan" className="mt-5">
              {brief && !briefLoading && (
                <div className="space-y-3">
                  {brief.researchPlan.map((step) => (
                    <div key={step.step} className="rounded-xl border border-border bg-background p-5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-3">
                          <span className="font-mono text-sm font-medium text-primary">
                            0{step.step}
                          </span>
                          <h3 className="font-display text-lg font-semibold">{step.phase}</h3>
                        </div>
                        <span className="rounded border border-border bg-lavender/60 px-2 py-0.5 font-mono text-[11px] text-violet">
                          Deliverable: {step.deliverable}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-foreground/85">{step.objective}</p>
                      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                        {step.actions.map((a, i) => (
                          <li key={i}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* TAB 5: Abstract Analyzer */}
            <TabsContent value="abstract" className="mt-5">
              <form onSubmit={(e) => void runAbstractAnalysis(e)} className="space-y-3">
                <Input
                  value={abstractTitle}
                  onChange={(e) => setAbstractTitle(e.target.value)}
                  placeholder="Optional paper title"
                  aria-label="Optional paper title"
                  className="bg-background"
                />
                <Textarea
                  value={abstractText}
                  onChange={(e) => setAbstractText(e.target.value)}
                  placeholder="Paste any academic abstract or excerpt here to extract objectives, methodology, sample, findings, limitations, and relevance…"
                  aria-label="Abstract text to analyze"
                  rows={5}
                  className="bg-background"
                />
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] text-muted-foreground">
                    Extraction stays strictly grounded in the text you paste.
                  </span>
                  <Button type="submit" disabled={abstractLoading}>
                    {abstractLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Analyzing Abstract…
                      </>
                    ) : (
                      <>
                        <FileText className="h-4 w-4" />
                        Analyze Abstract
                      </>
                    )}
                  </Button>
                </div>
                {abstractError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{abstractError}</span>
                  </div>
                )}
              </form>

              {abstractResult && !abstractLoading && (
                <div className="mt-5 space-y-4 rounded-xl border border-border bg-background p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                    <span className="font-mono text-xs uppercase tracking-widest text-primary">
                      Structured Abstract Breakdown
                    </span>
                    <span className="rounded border border-lilac bg-lavender px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-violet">
                      AI-extracted from pasted text
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-foreground">{abstractResult.summary}</p>
                  <div className="grid gap-4 md:grid-cols-2">
                    <FieldList label="Objectives" items={abstractResult.objectives} />
                    <FieldBlock label="Methodology" text={abstractResult.methodology} />
                    <FieldBlock label="Sample / Population" text={abstractResult.sample} />
                    <FieldBlock label="Relevance" text={abstractResult.relevance} />
                    <FieldList label="Findings" items={abstractResult.findings} />
                    <FieldList label="Limitations" items={abstractResult.limitations} />
                  </div>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      )}
    </section>
  );
}

function FieldBlock({ label, text }: { label: string; text: string }) {
  return (
    <div className="rounded-lg border border-border/80 bg-muted/25 p-3.5">
      <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1.5 text-sm leading-relaxed text-foreground/90">{text}</p>
    </div>
  );
}

function FieldList({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="rounded-lg border border-border/80 bg-muted/25 p-3.5">
      <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm leading-relaxed text-foreground/90">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
