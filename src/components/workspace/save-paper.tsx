import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Bookmark, BookmarkCheck, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useWorkspace } from '@/lib/research/store';
import { research } from '@/lib/research/provider';
import type { Paper } from '@/lib/research/types';
import { ProjectForm } from './project-form';

export function ProjectSaveButton({
  id,
  paper: providedPaper,
  compact,
}: {
  id: string;
  paper?: Paper | undefined;
  compact?: boolean | undefined;
}) {
  const w = useWorkspace();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState('');
  const [create, setCreate] = useState(false);
  const saved = w.isSaved(id);

  async function save(projectId: string) {
    setBusy(projectId);
    try {
      const paper = providedPaper ?? (await research.getPaper(id));
      if (!paper) throw new Error('Paper is unavailable.');
      await w.savePaper(projectId, paper);
      toast.success('Paper saved to project');
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save paper.');
    } finally {
      setBusy('');
    }
  }

  return (
    <>
      <Button
        variant={saved ? 'secondary' : 'outline'}
        size="sm"
        aria-label={compact ? 'Save paper to project' : undefined}
        onClick={() => setOpen(true)}
      >
        {saved ? <BookmarkCheck /> : <Bookmark />}
        {!compact && (saved ? 'Saved' : 'Save')}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-md">
          <DialogTitle>Save to a project</DialogTitle>
          <DialogDescription>Keep this paper in your private research workspace.</DialogDescription>
          {!w.user ? (
            <Button asChild>
              <Link to="/sign-in">Log in to save papers</Link>
            </Button>
          ) : w.loading ? (
            <p>Loading projects…</p>
          ) : w.error ? (
            <p role="alert" className="text-destructive">
              Could not load your projects.{' '}
              <Button variant="link" onClick={() => void w.refresh()}>
                Retry
              </Button>
            </p>
          ) : (
            <>
              <div className="max-h-72 space-y-2 overflow-y-auto">
                {w.projects.map((p) => {
                  const hasPaper = w.papers.some(
                    (r) => r.project_id === p.id && r.paper_id === id,
                  );
                  return (
                    <Button
                      key={p.id}
                      variant="outline"
                      className="h-auto min-h-10 w-full justify-between whitespace-normal py-3 text-left"
                      disabled={!!busy || hasPaper}
                      onClick={() => void save(p.id)}
                    >
                      <span className="min-w-0 break-words">{p.title}</span>
                      {hasPaper ? (
                        <BookmarkCheck />
                      ) : busy === p.id ? (
                        'Saving…'
                      ) : (
                        <Plus />
                      )}
                    </Button>
                  );
                })}
              </div>
              {!w.projects.length && (
                <p className="text-sm text-muted-foreground">You haven’t created a project yet.</p>
              )}
              <Button
                variant="secondary"
                onClick={() => {
                  setOpen(false);
                  setCreate(true);
                }}
              >
                <Plus />
                New project
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
      {create && (
        <ProjectForm
          onClose={() => {
            setCreate(false);
            setOpen(true);
          }}
        />
      )}
    </>
  );
}
