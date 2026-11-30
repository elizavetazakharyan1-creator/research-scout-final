import { Link, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { Loader2, ArrowRight, Mail } from 'lucide-react';
import { LovableMark } from '@lovable.dev/cloud-auth-js/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Logo } from '@/components/site/chrome';
import { supabase } from '@/integrations/supabase/client';
import { lovable } from '@/integrations/lovable';
import { useSession } from '@/lib/auth/session';

export function AuthForm({ signup = false }: { signup?: boolean }) {
  const { user } = useSession();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  useEffect(() => { if (user) void navigate({ to: '/my-research', replace: true }); }, [user, navigate]);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      if (signup) {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { display_name: displayName.trim() }, emailRedirectTo: window.location.origin } });
        if (error) throw error;
        if (!data.session) setSent(true);
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        await navigate({ to: '/my-research' });
      }
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to continue. Please try again.'); }
    finally { setBusy(false); }
  }
  async function social(provider: 'google' | 'lovable') {
    setBusy(true); setError('');
    try {
      const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: `${window.location.origin}/auth` });
      if (result.error) throw result.error;
      if (!result.redirected) await navigate({ to: '/my-research' });
    } catch (err) { setError(err instanceof Error ? err.message : 'Sign-in failed.'); }
    finally { setBusy(false); }
  }
  return <div className="bg-hero flex min-h-[75vh] items-center justify-center px-5 py-12">
    <div className="w-full max-w-sm">
      <Logo />
      <p className="mt-8 font-mono text-xs uppercase tracking-widest text-primary">Your personal research workspace</p>
      <h1 className="mt-3 text-4xl font-semibold">{signup ? 'Create your account' : 'Welcome back'}</h1>
      <p className="mt-3 text-sm text-muted-foreground">{signup ? 'A private home for your papers, projects and ideas.' : 'Continue where your curiosity left off.'}</p>
      {sent ? <div role="status" className="mt-8 border-t border-border pt-6"><Mail className="mb-3 text-primary" /><h2 className="text-2xl">Check your email</h2><p className="mt-3 text-sm text-muted-foreground">Confirm your account using the link we sent before logging in.</p><Button variant="outline" className="mt-5" asChild><Link to="/sign-in">Back to login</Link></Button></div> : <>
        <form onSubmit={submit} className="mt-7 space-y-4">
          {signup && <label className="block text-sm font-medium">Display name<Input autoComplete="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} required className="mt-2" /></label>}
          <label className="block text-sm font-medium">Email<Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="mt-2" /></label>
          <label className="block text-sm font-medium">Password<Input type="password" autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 6 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} required className="mt-2" /></label>
          {!signup && <Link to="/forgot-password" className="block text-right text-xs text-primary">Forgot password?</Link>}
          <Button className="w-full" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <ArrowRight />}{signup ? 'Sign Up' : 'Log In'}</Button>
        </form>
        <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><div className="h-px flex-1 bg-border" />or<div className="h-px flex-1 bg-border" /></div>
        <div className="space-y-2">
          <Button variant="outline" className="google-sign-in w-full" disabled={busy} onClick={() => void social('google')}><GoogleMark />Continue with Google</Button>
          <Button variant="outline" className="w-full" disabled={busy} onClick={() => void social('lovable')}><LovableMark />Continue with Lovable</Button>
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">{signup ? 'Already have an account? ' : 'New to Research Scout? '}<Link to={signup ? '/sign-in' : '/sign-up'} className="font-medium text-primary">{signup ? 'Log In' : 'Sign Up'}</Link></p>
      </>}
      {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
    </div>
  </div>;
}
function GoogleMark() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>;
}
