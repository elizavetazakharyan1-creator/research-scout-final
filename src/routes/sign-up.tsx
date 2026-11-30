import { createFileRoute } from '@tanstack/react-router';
import { AuthForm } from '@/components/workspace/auth-form';
export const Route = createFileRoute('/sign-up')({
  head: () => ({ meta: [
    { title: 'Sign up — Research Scout' }, { name: 'description', content: 'Create a private Research Scout account for your academic research.' },
    { property: 'og:title', content: 'Sign up — Research Scout' }, { property: 'og:description', content: 'Start your personal academic research workspace.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: () => <AuthForm signup />,
});
