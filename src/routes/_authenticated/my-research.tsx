import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  FolderPlus,
  FolderOpen,
  Trash2,
  Pencil,
  BookMarked,
  Tag,
  X,
  ArrowUpRight,
  Settings,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/lib/research/store";
import { ProjectForm } from "@/components/workspace/project-form";
import { NotesSection } from "@/components/workspace/notes";

export const Route = createFileRoute("/_authenticated/my-research")({
  head: () => ({
    meta: [
      { title: "My Research — Research Scout" },
      { name: "description", content: "Your private research projects, saved papers, notes, and topics." },
    ],
  }),
  component: MyResearchPage,
});

function MyResearchPage() {
  const w = useWorkspace();
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [creatingProject, setCreatingProject] = useState(false);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedProjectId && w.projects[0]) {
      setSelectedProjectId(w.projects[0].id);
    } else if (selectedProjectId && !w.projects.some((p) => p.id === selectedProjectId)) {
      setSelectedProjectId(w.projects[0]?.id ?? "");
    }
  }, [w.projects, selectedProjectId]);

  const activeProject = w.projects.find((p) => p.id === selectedProjectId) ?? w.projects[0];
  const editingProject = w.projects.find((p) => p.id === editingProjectId);
  const projectPapers = activeProject
    ? w.papers.filter((p) => p.project_id === activeProject.id)
    : [];

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
            Personal Research Workspace
          </p>
          <h1 className="mt-2 text-4xl font-semibold md:text-5xl">My Research</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Organize saved papers into projects, keep autosaved notes, and revisit research topics.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to="/settings">
              <Settings className="h-4 w-4" /> Settings
            </Link>
          </Button>
          <Button size="sm" onClick={() => setCreatingProject(true)}>
            <FolderPlus className="h-4 w-4" /> New project
          </Button>
        </div>
      </div>

      {w.loading ? (
        <p className="mt-8 text-sm text-muted-foreground">Loading your workspace…</p>
      ) : w.error ? (
        <div role="alert" className="mt-8 rounded-xl border border-destructive/40 p-5 text-sm text-destructive">
          Could not load your workspace.{" "}
          <Button variant="link" onClick={() => void w.refresh()}>
            Retry
          </Button>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[280px_1fr]">
          <aside className="space-y-8">
            <section>
              <p className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                Projects ({w.projects.length})
              </p>
              <div className="mt-3 space-y-2">
                {w.projects.map((p) => {
                  const active = activeProject?.id === p.id;
                  const count = w.papers.filter((sp) => sp.project_id === p.id).length;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedProjectId(p.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors ${
                        active
                          ? "border-primary bg-lavender text-violet font-medium"
                          : "border-border bg-card text-foreground hover:border-lilac"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <FolderOpen className="h-4 w-4 shrink-0 text-primary" />
                        <span className="truncate">{p.title}</span>
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">{count}</span>
                    </button>
                  );
                })}
                {!w.projects.length && (
                  <p className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
                    No projects yet. Create one to start saving papers and notes.
                  </p>
                )}
              </div>
            </section>

            <section>
              <p className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                <Tag className="h-3.5 w-3.5 text-primary" /> Recent Topics ({w.topics.length})
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {w.topics.map((t) => (
                  <span
                    key={t.id}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1 text-xs"
                  >
                    <Link
                      to="/discover"
                      search={{ q: t.topic }}
                      className="text-foreground hover:text-primary"
                    >
                      {t.topic}
                    </Link>
                    <button
                      type="button"
                      aria-label={`Remove topic ${t.topic}`}
                      onClick={async () => {
                        try {
                          await w.deleteTopic(t.id);
                        } catch {
                          toast.error("Could not remove topic.");
                        }
                      }}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
                {!w.topics.length && (
                  <p className="text-xs text-muted-foreground">
                    Searches on Discover appear here automatically.
                  </p>
                )}
              </div>
            </section>
          </aside>

          <div className="min-w-0">
            {activeProject ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-border bg-card p-6 shadow-soft">
                  <div>
                    <h2 className="text-2xl font-semibold">{activeProject.title}</h2>
                    {activeProject.description && (
                      <p className="mt-2 text-sm text-muted-foreground">
                        {activeProject.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingProjectId(activeProject.id)}
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={async () => {
                        if (!window.confirm("Delete this project and its saved papers/notes?")) return;
                        try {
                          await w.deleteProject(activeProject.id);
                          toast.success("Project deleted");
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : "Could not delete project.");
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>

                <section className="mt-8">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="flex items-center gap-2 text-xl font-semibold">
                      <BookMarked className="h-5 w-5 text-primary" /> Saved Papers ({projectPapers.length})
                    </h3>
                    <Link to="/discover" search={{ q: "" }} className="text-sm text-primary hover:underline">
                      Explore papers →
                    </Link>
                  </div>
                  <div className="mt-4 space-y-3">
                    {projectPapers.map((sp) => (
                      <article
                        key={sp.id}
                        className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border bg-card p-5"
                      >
                        <div className="min-w-0 flex-1">
                          <Link
                            to="/paper/$id"
                            params={{ id: sp.paper_id }}
                            className="font-display text-lg font-semibold hover:text-primary"
                          >
                            {sp.title}
                          </Link>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {sp.authors.join(", ")} · {sp.publication_year}
                          </p>
                          {sp.abstract && (
                            <p className="mt-2 line-clamp-2 text-sm text-foreground/80">
                              {sp.abstract}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Button variant="outline" size="sm" asChild>
                            <Link to="/paper/$id" params={{ id: sp.paper_id }}>
                              Open <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Remove saved paper"
                            onClick={async () => {
                              try {
                                await w.removePaper(sp.id);
                                toast.success("Paper removed from project");
                              } catch {
                                toast.error("Could not remove paper.");
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-muted-foreground" />
                          </Button>
                        </div>
                      </article>
                    ))}
                    {!projectPapers.length && (
                      <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                        No papers saved in this project yet. Browse{" "}
                        <Link to="/discover" search={{ q: "" }} className="text-primary underline">
                          Discover
                        </Link>{" "}
                        to save papers here.
                      </div>
                    )}
                  </div>
                </section>

                <NotesSection projectId={activeProject.id} />
              </>
            ) : (
              <div className="rounded-2xl border border-dashed border-border p-12 text-center">
                <h2 className="text-2xl font-semibold">Start your first research project</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Group saved papers, Boolean strategies, and autosaved reading notes together.
                </p>
                <Button className="mt-5" onClick={() => setCreatingProject(true)}>
                  <FolderPlus className="h-4 w-4" /> Create project
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {creatingProject && (
        <ProjectForm
          onClose={() => setCreatingProject(false)}
          onCreated={(id) => setSelectedProjectId(id)}
        />
      )}
      {editingProject && (
        <ProjectForm project={editingProject} onClose={() => setEditingProjectId(null)} />
      )}
    </div>
  );
}
