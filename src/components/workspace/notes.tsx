import { Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { Plus, StickyNote, Trash2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useWorkspace, type Note } from '@/lib/research/store';
import { createNoteAutosaver } from '@/lib/research/note-autosave';
import type { Paper } from '@/lib/research/types';

export function NotesSection({ projectId, paper }: { projectId?: string; paper?: Paper }) {
  const w = useWorkspace(); const [chosen, setChosen] = useState(projectId ?? ''); const [busy, setBusy] = useState(false);
  const target = projectId ?? chosen;
  const notes = w.notes.filter((n) => (!projectId || n.project_id === projectId) && (!paper || n.paper_id === paper.id));
  async function create() {
    if (!target) return; setBusy(true);
    try { if (paper) await w.savePaper(target, paper); await w.createNote(target, paper?.id ?? null); toast.success('Note created'); }
    catch (err) { toast.error(err instanceof Error ? err.message : 'Could not create note.'); } finally { setBusy(false); }
  }
  return <section className="mt-10 border-t border-border pt-7">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-2xl"><StickyNote className="h-5 w-5 text-primary" />{paper ? 'Your paper notes' : 'Project notes'}</h2>
      {w.user && <div className="flex flex-wrap items-center gap-2">{!projectId && <select aria-label="Note project" value={chosen} onChange={(e) => setChosen(e.target.value)} className="h-9 max-w-full rounded-md border border-input bg-background px-2 text-sm"><option value="">Choose a project</option>{w.projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>}<Button size="sm" onClick={() => void create()} disabled={!target || busy || w.loading}><Plus />{busy ? 'Creating…' : 'New note'}</Button></div>}
    </div>
    {!w.user ? <Button asChild variant="outline" className="mt-4"><Link to="/sign-in">Log in to take notes</Link></Button> : w.error ? <p role="alert" className="mt-4 text-destructive">Could not load notes. <Button variant="link" onClick={() => void w.refresh()}>Retry</Button></p> : <>
      {!projectId && !w.loading && !w.projects.length && <p className="mt-4 text-sm text-muted-foreground"><Link to="/my-research" className="text-primary">Create a research project</Link> to keep your notes together.</p>}
      <div className="mt-5 grid gap-4 sm:grid-cols-2">{notes.map((n) => <StickyNoteCard key={n.id} note={n} />)}</div>
      {!w.loading && !notes.length && <p className="mt-4 text-sm text-muted-foreground">No notes yet.</p>}
    </>}
  </section>;
}
export function StickyNoteCard({ note }: { note: Note }) {
  const w = useWorkspace();
  const [draft, setDraft] = useState({ title: note.title, content: note.content, color: note.color });
  const [status, setStatus] = useState('Saved'); const [deleting, setDeleting] = useState(false);
  const update = useRef(w.updateNote); update.current = w.updateNote;
  const mounted = useRef(true);
  const [autosaver] = useState(() => createNoteAutosaver<typeof draft>(async (value) => {
    if (mounted.current) setStatus('Saving…');
    try { await update.current(note.id, value); if (mounted.current) setStatus('Saved'); }
    catch (error) { if (mounted.current) setStatus('Not saved'); throw error; }
  }));
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; void autosaver.flush().catch(() => toast.error('A note could not be saved. Please reopen it and retry.')); }; }, [autosaver]);
  function change(changes: Partial<typeof draft>) { const value = { ...draft, ...changes }; setDraft(value); setStatus('Unsaved'); autosaver.schedule(value); }
  const colorClass = draft.color === 'mint' ? 'bg-note-mint' : draft.color === 'lemon' ? 'bg-note-lemon' : 'bg-lavender';
  return <article className={`rounded-lg border border-border p-4 shadow-soft ${colorClass}`}>
    <div className="flex items-center gap-2"><input aria-label="Note title" value={draft.title} placeholder="Untitled note" onChange={(e) => change({ title: e.target.value })} onBlur={() => void autosaver.flush().catch(() => {})} className="min-w-0 flex-1 bg-transparent font-medium outline-none" /><Button variant="ghost" size="icon" aria-label="Delete note" title="Delete note" disabled={deleting} onClick={async () => { if (!window.confirm('Delete this note?')) return; setDeleting(true); try { await autosaver.flush(); autosaver.cancel(); await w.deleteNote(note.id); toast.success('Note deleted'); } catch { toast.error('Could not delete note.'); setDeleting(false); } }}><Trash2 className="text-muted-foreground" /></Button></div>
    <textarea aria-label="Note content" value={draft.content} placeholder="Capture a thought…" onChange={(e) => change({ content: e.target.value })} onBlur={() => void autosaver.flush().catch(() => {})} className="mt-3 min-h-32 w-full resize-y bg-transparent text-sm leading-relaxed outline-none" />
    <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3"><div className="flex gap-1">{['lavender','mint','lemon'].map((color) => <Button key={color} size="icon" variant="ghost" aria-label={`${color} note`} title={`${color} note`} aria-pressed={draft.color === color} onClick={() => change({ color })} className="h-6 w-6"><span className={`h-3 w-3 rounded-full border border-foreground/30 ${color === 'mint' ? 'bg-note-mint' : color === 'lemon' ? 'bg-note-lemon' : 'bg-lilac'}`} /></Button>)}</div><span aria-live="polite" className={`font-mono text-[10px] ${status === 'Not saved' ? 'text-destructive' : 'text-muted-foreground'}`}>{status}</span>{status === 'Not saved' && <Button size="icon" variant="ghost" aria-label="Retry saving note" onClick={() => void autosaver.flush().catch(() => {})}><RefreshCw /></Button>}</div>
    {note.paper_id && <Link to="/paper/$id" params={{ id: note.paper_id }} className="mt-3 block text-xs text-primary">Open associated paper →</Link>}
  </article>;
}
