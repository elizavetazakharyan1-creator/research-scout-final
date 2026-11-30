import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { useSession } from '@/lib/auth/session';
export const Route = createFileRoute('/reset-password')({
  head: () => ({ meta: [
    { title: 'Set a new password — Research Scout' }, { name: 'description', content: 'Choose a new password after recovering your Research Scout account.' },
    { property: 'og:title', content: 'Set a new password — Research Scout' }, { property: 'og:description', content: 'Securely reset your account password.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: ResetPassword,
});
function ResetPassword() {
  const { user, loading } = useSession();
  const [recovery, setRecovery] = useState(false); const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false); const [error, setError] = useState('');
  useEffect(() => { const hash = new URLSearchParams(window.location.hash.slice(1)); const search = new URLSearchParams(window.location.search); setRecovery(hash.get('type') === 'recovery' || search.get('type') === 'recovery'); }, []);
  return <div className="mx-auto max-w-sm px-5 py-20"><h1 className="text-4xl">A fresh start</h1>
    {loading ? <p className="mt-6">Checking your recovery link…</p> : done ? <div role="status" className="mt-6"><p>Your password has been updated.</p><Button asChild className="mt-5"><Link to="/my-research">Go to My Research</Link></Button></div> : !user || !recovery ? <div className="mt-6"><p className="text-muted-foreground">This recovery link is missing or has expired.</p><Button asChild variant="outline" className="mt-5"><Link to="/forgot-password">Request a new link</Link></Button></div> : <form className="mt-6 space-y-4" onSubmit={async (e) => { e.preventDefault(); setError(''); if (password !== confirm) { setError('Passwords do not match.'); return; } setBusy(true); const { error } = await supabase.auth.updateUser({ password }); if (error) setError(error.message); else setDone(true); setBusy(false); }}><label className="block text-sm">New password<Input type="password" autoComplete="new-password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-2" /></label><label className="block text-sm">Confirm password<Input type="password" autoComplete="new-password" minLength={6} required value={confirm} onChange={(e) => setConfirm(e.target.value)} className="mt-2" /></label><Button disabled={busy} className="w-full">{busy ? 'Updating…' : 'Set new password'}</Button></form>}
    {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
  </div>;
}
