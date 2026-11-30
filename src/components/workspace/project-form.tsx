import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useWorkspace, type Project } from '@/lib/research/store';
export function ProjectForm({ project, onClose, onCreated }: { project?: Project; onClose: () => void; onCreated?: (id: string) => void }) {
  const w = useWorkspace(); const [title, setTitle] = useState(project?.title ?? ''); const [description, setDescription] = useState(project?.description ?? ''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  return <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}><DialogContent className="max-w-[calc(100%-2rem)] sm:max-w-lg"><DialogTitle>{project ? 'Edit research project' : 'New research project'}</DialogTitle><DialogDescription>{project ? 'Update your project title and description.' : 'Give your research a place to grow.'}</DialogDescription>
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError(''); try { if (project) await w.updateProject(project.id, title, description); else { const created = await w.createProject(title, description); onCreated?.(created.id); } toast.success(project ? 'Project updated' : 'Project created'); onClose(); } catch (err) { setError(err instanceof Error ? err.message : 'Could not save project.'); setBusy(false); } }}><label className="block text-sm font-medium">Project title<Input className="mt-2" required value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} /></label><label className="block text-sm font-medium">Description<Textarea className="mt-2" value={description} onChange={(e) => setDescription(e.target.value)} /></label>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}<div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button disabled={busy || !title.trim()}>{busy ? 'Saving…' : project ? 'Save changes' : 'Create project'}</Button></div></form>
  </DialogContent></Dialog>;
}
