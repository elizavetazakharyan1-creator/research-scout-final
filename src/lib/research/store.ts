import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Tables, Json } from '@/integrations/supabase/types';
import { useSession } from '@/lib/auth/session';
import type { Paper } from './types';
import { paperSource, requireOwnedProject } from './workspace-rules';

export type Project = Tables<'research_projects'>;
export type Note = Tables<'research_notes'>;
export type SavedPaper = Tables<'saved_papers'>;
const empty = { projects: [] as Project[], papers: [] as SavedPaper[], notes: [] as Note[], topics: [] as Tables<'research_topics'>[], profile: null as Tables<'profiles'> | null };
export function useWorkspace() {
  const { user, loading: sessionLoading } = useSession();
  const cache = useQueryClient();
  const key = ['workspace', user?.id];
  const query = useQuery({
    queryKey: key, enabled: !!user, staleTime: 15_000, retry: false,
    queryFn: async ({ signal }) => {
      if (!user) return empty;
      const results = await Promise.all([
        supabase.from('research_projects').select('*').eq('user_id', user.id).order('updated_at', { ascending: false }).abortSignal(signal),
        supabase.from('saved_papers').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).abortSignal(signal),
        supabase.from('research_notes').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).abortSignal(signal),
        supabase.from('research_topics').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).abortSignal(signal),
        supabase.from('profiles').select('*').eq('id', user.id).abortSignal(signal).maybeSingle(),
      ]);
      for (const result of results) if (result.error) throw result.error;
      return { projects: results[0].data ?? [], papers: results[1].data ?? [], notes: results[2].data ?? [], topics: results[3].data ?? [], profile: results[4].data };
    },
  });
  const data = user ? query.data ?? empty : empty;
  const refresh = () => cache.invalidateQueries({ queryKey: key });
  const owner = () => { if (!user) throw new Error('Please log in to save your research.'); return user.id; };
  const checkProject = (id: string) => requireOwnedProject(data.projects, id, owner());
  const addSearch = useCallback(async (topic: string) => {
    if (!user || !topic.trim()) return;
    const { error } = await supabase.from('research_topics').upsert({ user_id: user.id, topic: topic.trim() }, { onConflict: 'user_id,topic', ignoreDuplicates: true });
    if (error) throw error;
    await cache.invalidateQueries({ queryKey: ['workspace', user.id] });
  }, [user?.id, cache]);
  return {
    ...data, user, loading: sessionLoading || (!!user && query.isPending), error: query.error, refresh,
    isSaved: (id: string) => data.papers.some((p) => p.paper_id === id),
    addSearch,
    async createProject(title: string, description: string) {
      const { data: project, error } = await supabase.from('research_projects').insert({ user_id: owner(), title: title.trim(), description: description.trim() }).select().single();
      if (error) throw error; await refresh(); return project;
    },
    async updateProject(id: string, title: string, description: string) {
      checkProject(id);
      const { error } = await supabase.from('research_projects').update({ title: title.trim(), description: description.trim() }).eq('id', id).eq('user_id', owner());
      if (error) throw error; await refresh();
    },
    async deleteProject(id: string) {
      checkProject(id);
      const { error } = await supabase.from('research_projects').delete().eq('id', id).eq('user_id', owner());
      if (error) throw error; await refresh();
    },
    async savePaper(projectId: string, paper: Paper) {
      checkProject(projectId);
      const { error } = await supabase.from('saved_papers').upsert({ user_id: owner(), project_id: projectId, paper_id: paper.id, title: paper.title, authors: paper.authors, publication_year: paper.year, doi: paper.doi ?? null, source_url: paperSource(paper), abstract: paper.abstract, openalex_id: paper.isDemo ? null : paper.id, paper: JSON.parse(JSON.stringify(paper)) as Json }, { onConflict: 'project_id,paper_id,user_id', ignoreDuplicates: true });
      if (error) throw error; await refresh();
    },
    async removePaper(id: string) {
      const { error } = await supabase.from('saved_papers').delete().eq('id', id).eq('user_id', owner());
      if (error) throw error; await refresh();
    },
    async createNote(projectId: string, paperId: string | null = null) {
      checkProject(projectId);
      const { data: note, error } = await supabase.from('research_notes').insert({ user_id: owner(), project_id: projectId, paper_id: paperId }).select().single();
      if (error) throw error; await refresh(); return note;
    },
    async updateNote(id: string, changes: Pick<Note, 'title' | 'content' | 'color'>) {
      const { data: note, error } = await supabase.from('research_notes').update(changes).eq('id', id).eq('user_id', owner()).select().single();
      if (error) throw error;
      cache.setQueryData<typeof data>(key, (old) => old ? { ...old, notes: old.notes.map((n) => n.id === note.id ? note : n) } : old);
    },
    async deleteNote(id: string) {
      const { error } = await supabase.from('research_notes').delete().eq('id', id).eq('user_id', owner());
      if (error) throw error; await refresh();
    },
    async deleteTopic(id: string) {
      const { error } = await supabase.from('research_topics').delete().eq('id', id).eq('user_id', owner());
      if (error) throw error; await refresh();
    },
    async updateProfile(displayName: string) {
      const { error } = await supabase.from('profiles').update({ display_name: displayName.trim() }).eq('id', owner());
      if (error) throw error; await refresh();
    },
  };
}
