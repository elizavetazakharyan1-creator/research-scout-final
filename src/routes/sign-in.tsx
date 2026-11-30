import { createFileRoute } from '@tanstack/react-router';
import { AuthForm } from '@/components/workspace/auth-form';
export const Route = createFileRoute('/sign-in')({
  head: () => ({ meta: [
    { title: 'Log in — Research Scout' }, { name: 'description', content: 'Log in to your private research projects, saved papers and notes.' },
    { property: 'og:title', content: 'Log in — Research Scout' }, { property: 'og:description', content: 'Continue your personal academic research workspace.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: AuthForm,
});
