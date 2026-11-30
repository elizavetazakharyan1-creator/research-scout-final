import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
export const Route = createFileRoute('/forgot-password')({
  head: () => ({ meta: [
    { title: 'Password recovery — Research Scout' }, { name: 'description', content: 'Recover access to your private Research Scout account.' },
    { property: 'og:title', content: 'Password recovery — Research Scout' }, { property: 'og:description', content: 'Request a secure password recovery email.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: ForgotPassword,
});
function ForgotPassword() {
  const [email, setEmail] = useState(''); const [sent, setSent] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  return <div className="mx-auto max-w-sm px-5 py-20"><Mail className="text-primary" /><h1 className="mt-5 text-4xl">Reset your password</h1>
    {sent ? <p role="status" className="mt-6 text-muted-foreground">If an account exists for this email, a recovery link is on its way. Check your inbox and spam folder.</p> : <form className="mt-6 space-y-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError(''); const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password?type=recovery` }); if (error) setError(error.message); else setSent(true); setBusy(false); }}><label className="block text-sm">Email<Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-2" /></label><Button disabled={busy} className="w-full">{busy ? 'Sending…' : 'Send recovery link'}</Button></form>}
    {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}<Link to="/sign-in" className="mt-6 inline-block text-sm text-primary">← Back to login</Link>
  </div>;
}
