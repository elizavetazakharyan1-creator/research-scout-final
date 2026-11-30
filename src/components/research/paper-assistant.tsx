import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Sparkles,
  Loader2,
  Send,
  MessageSquareText,
  FilePlus2,
  Globe,
  ExternalLink,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { analysis } from "@/lib/research/provider";
import { askPaperQuestionFn } from "@/lib/research/assistant.functions";
import type { GroundingSource, Paper, PaperQaMessage } from "@/lib/research/types";

export function PaperAiAnalysis({ paper }: { paper: Paper }) {
  const hasAbstract = paper.abstract.trim().length >= 20;
  const query = useQuery({
    queryKey: ["paper-ai-analysis", paper.id],
    queryFn: () => analysis.analyze(paper),
    enabled: hasAbstract,
    staleTime: 1000 * 60 * 15,
    retry: false,
  });

  return (
    <section className="mt-12 rounded-2xl border border-lilac/50 bg-lavender/60 p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Sparkles className="h-4 w-4 text-primary" />
          <h2 className="font-sans text-sm font-semibold uppercase tracking-widest text-violet">
            AI Paper &amp; Abstract Analysis
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-md border border-lilac bg-background px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-violet">
            AI-generated from record above
          </span>
        </div>
        {hasAbstract && query.isError && (
          <Button type="button" size="sm" variant="outline" onClick={() => void query.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </Button>
        )}
      </div>

      {!hasAbstract && (
        <p className="mt-4 rounded-lg border border-dashed border-lilac bg-background/80 p-4 text-sm text-muted-foreground">
          No abstract is indexed in OpenAlex for this record, so automated abstract breakdown cannot run. You can paste an abstract or full-text excerpt in the{" "}
          <strong className="text-foreground">Ask About This Paper</strong> panel below.
        </p>
      )}

      {hasAbstract && query.isPending && (
        <div className="mt-5 space-y-3">
          <div className="flex items-center gap-2 font-mono text-xs text-primary">
            <Loader2 className="h-4 w-4 animate-spin" />
            Analyzing abstract with Gemini…
          </div>
          <div className="h-4 w-5/6 animate-pulse rounded bg-background/70" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-background/70" />
          <div className="grid gap-3 pt-2 sm:grid-cols-2">
            <div className="h-20 animate-pulse rounded-lg bg-background/70" />
            <div className="h-20 animate-pulse rounded-lg bg-background/70" />
          </div>
        </div>
      )}

      {query.isError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-destructive/40 bg-background/90 p-4 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {query.error instanceof Error
              ? query.error.message
              : "Could not analyze this paper right now."}
          </span>
        </div>
      )}

      {query.data && (
        <>
          <p className="mt-4 leading-relaxed text-foreground">{query.data.summary}</p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <AnalysisCard label="Objectives" items={query.data.objectives} />
            <AnalysisCard label="Methodology" text={query.data.methodology} />
            <AnalysisCard label="Sample" text={query.data.sample} />
            <AnalysisCard label="Relevance" text={query.data.relevance} />
            <AnalysisCard label="Findings" items={query.data.findings} />
            <AnalysisCard label="Limitations" items={query.data.limitations} />
          </div>

          <h3 className="mt-7 font-sans text-sm font-semibold">Key takeaways</h3>
          <ol className="mt-3 space-y-2.5">
            {query.data.keyFindings.map((f, i) => (
              <li key={i} className="flex gap-4 text-sm">
                <span className="font-mono text-primary">0{i + 1}</span>
                <span className="text-foreground/85">{f}</span>
              </li>
            ))}
          </ol>
        </>
      )}

      <p className="mt-6 font-mono text-[11px] text-muted-foreground">
        AI-generated analysis is grounded strictly in the abstract and metadata above and kept separate from the verified source record.
      </p>
    </section>
  );
}

function AnalysisCard({
  label,
  text,
  items,
}: {
  label: string;
  text?: string;
  items?: string[];
}) {
  return (
    <div className="rounded-xl border border-border/70 bg-background/90 p-4">
      <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      {text && <p className="mt-1.5 text-sm leading-relaxed text-foreground/90">{text}</p>}
      {items && (
        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm leading-relaxed text-foreground/90">
          {items.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface ChatEntry extends PaperQaMessage {
  groundingSources?: GroundingSource[];
  notSpecifiedInText?: boolean;
}

const STARTER_QUESTIONS = [
  "What are the main objectives and methodology?",
  "What sample or evidence does the abstract mention?",
  "What limitations or gaps are stated in this text?",
];

export function PaperQaPanel({ paper }: { paper: Paper }) {
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [question, setQuestion] = useState("");
  const [extraContent, setExtraContent] = useState("");
  const [showExtra, setShowExtra] = useState(false);
  const [useSearchGrounding, setUseSearchGrounding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function ask(qText: string) {
    const trimmed = qText.trim();
    if (trimmed.length < 2 || busy) return;
    setError("");
    setBusy(true);

    const historyPayload: PaperQaMessage[] = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));
    const userMsg: ChatEntry = { role: "user", content: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setQuestion("");

    try {
      const res = await askPaperQuestionFn({
        data: {
          paper: {
            title: paper.title,
            authors: paper.authors.slice(0, 50),
            year: paper.year,
            venue: paper.venue,
            field: paper.field,
            abstract: paper.abstract,
            ...(paper.doi ? { doi: paper.doi } : {}),
          },
          ...(extraContent.trim() ? { extraContent: extraContent.trim() } : {}),
          history: historyPayload,
          question: trimmed,
          useSearchGrounding,
        },
      });
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.answer,
          groundingSources: res.groundingSources,
          notSpecifiedInText: res.notSpecifiedInText,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not answer this question.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-10 rounded-2xl border border-border bg-card p-6 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <MessageSquareText className="h-4 w-4 text-primary" />
          <h2 className="font-sans text-sm font-semibold uppercase tracking-widest text-violet">
            Ask About This Paper
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowExtra((v) => !v)}
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            {showExtra ? "Hide extra excerpt" : "Add excerpt / full text"}
          </Button>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
            <Switch
              checked={useSearchGrounding}
              onCheckedChange={setUseSearchGrounding}
            />
            <span>Google Search context</span>
          </label>
        </div>
      </div>

      <p className="mt-2 text-xs text-muted-foreground">
        Answers are grounded in this paper&apos;s title, metadata, abstract{extraContent.trim() ? ", and your pasted excerpt" : ""}. Missing details are reported as unspecified rather than guessed.
      </p>

      {showExtra && (
        <div className="mt-4">
          <Textarea
            value={extraContent}
            onChange={(e) => setExtraContent(e.target.value)}
            placeholder="Paste methods, results, or discussion excerpts from the full paper to ground Q&A in more than the abstract…"
            rows={4}
            aria-label="Additional paper excerpt"
          />
        </div>
      )}

      {messages.length === 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {STARTER_QUESTIONS.map((sq) => (
            <button
              key={sq}
              type="button"
              disabled={busy}
              onClick={() => void ask(sq)}
              className="rounded-md border border-border bg-lavender/40 px-3 py-1.5 text-left text-xs text-violet transition-colors hover:border-lilac hover:bg-lavender"
            >
              {sq}
            </button>
          ))}
        </div>
      )}

      {messages.length > 0 && (
        <div className="mt-5 space-y-3">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-xl p-4 text-sm leading-relaxed ${
                m.role === "user"
                  ? "ml-auto max-w-xl border border-lilac/40 bg-lavender/60 text-foreground"
                  : "border border-border bg-muted/30 text-foreground"
              }`}
            >
              <p className="mb-1 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                {m.role === "user" ? "Your question" : "AI Paper Assistant · Grounded answer"}
              </p>
              <div className="whitespace-pre-wrap">{m.content}</div>
              {m.groundingSources && m.groundingSources.length > 0 && (
                <div className="mt-3 border-t border-border/60 pt-2">
                  <p className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-violet">
                    <Globe className="h-3 w-3" /> External Google Search sources
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {m.groundingSources.map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-border bg-background px-2 py-0.5 text-xs text-primary hover:border-lilac"
                      >
                        <span className="max-w-[220px] truncate">{src.title}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(question);
        }}
      >
        <Input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question grounded in this paper's content…"
          aria-label="Question about this paper"
          disabled={busy}
        />
        <Button type="submit" disabled={busy || question.trim().length < 2}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          Ask
        </Button>
      </form>
    </section>
  );
}
