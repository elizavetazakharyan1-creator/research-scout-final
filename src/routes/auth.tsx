import { createFileRoute } from '@tanstack/react-router';
import { AuthForm } from '@/components/workspace/auth-form';
export const Route = createFileRoute('/auth')({
  head: () => ({ meta: [
    { title: 'Account access — Research Scout' }, { name: 'description', content: 'Securely access your Research Scout account.' },
    { property: 'og:title', content: 'Account access — Research Scout' }, { property: 'og:description', content: 'Secure access to your personal research workspace.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: AuthForm,
});
