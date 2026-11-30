import type { Paper } from './types';
export function requireOwnedProject(projects: { id: string; user_id: string }[], projectId: string, userId: string) {
  const project = projects.find((p) => p.id === projectId && p.user_id === userId);
  if (!project) throw new Error('This project is not available in your account.');
  return project;
}
export function paperSource(paper: Paper): string | null {
  if (paper.isDemo) return null;
  if (paper.sourceUrl) return paper.sourceUrl;
  return paper.doi ? `https://doi.org/${paper.doi.replace(/^https?:\/\/doi.org\//, '')}` : null;
}
