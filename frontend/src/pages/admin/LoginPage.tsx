import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { ApiRequestError } from '../../lib/api';
import { useAuth } from '../../hooks/useAuth';
import { usePageMeta } from '../../hooks/usePageMeta';
import { Button } from '../../components/ui/Button';
import { InlineAlert, TextField } from '../../components/ui/Field';
import { Spinner } from '../../components/ui/Feedback';

function safeNext(value: unknown): string {
  if (typeof value !== 'string') return '/admin';
  if (!value.startsWith('/admin') || value.startsWith('//') || value.startsWith('/admin/login')) return '/admin';
  return value;
}

export function AdminLoginPage() {
  const { status, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [slow, setSlow] = useState(false);
  const timerRef = useRef<number | null>(null);

  usePageMeta('Admin login | Pratik Kolambkar');

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (status === 'authenticated') {
    return <Navigate to={safeNext((location.state as { from?: string } | null)?.from)} replace />;
  }

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const nextErrors: { email?: string; password?: string } = {};
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address';
    }
    if (!password) nextErrors.password = 'Enter your password';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    setSlow(false);
    timerRef.current = window.setTimeout(() => setSlow(true), 2500);
    try {
      await login(email.trim().toLowerCase(), password);
      navigate(safeNext((location.state as { from?: string } | null)?.from), { replace: true });
    } catch (error) {
      if (error instanceof ApiRequestError) {
        if (error.code === 'INVALID_CREDENTIALS' || error.status === 401) {
          setFormError('Invalid email or password.');
        } else if (error.status === 429) {
          setFormError('Too many attempts. Wait a few minutes, then try again.');
        } else if (error.status === 0) {
          setFormError('Server unavailable. Check the connection and try again shortly.');
        } else {
          setFormError(error.message || 'Sign in failed. Try again.');
        }
      } else {
        setFormError('Sign in failed. Try again.');
      }
      setPassword('');
    } finally {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      setSubmitting(false);
      setSlow(false);
    }
  };

  return (
    <div className="theme-light grid min-h-screen place-items-center bg-background px-6 py-12 text-foreground">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-8 inline-flex items-center gap-2 text-sm text-meta hover:text-heading">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to portfolio
        </Link>

        <div className="rounded-[24px] border border-border bg-raised p-7 sm:p-8">
          <span className="mb-5 grid h-11 w-11 place-items-center rounded-[12px] bg-primary text-on-fill">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-heading">Admin sign in</h1>
          <p className="mt-2 text-sm text-foreground">One owner account. No public sign-up.</p>

          <form onSubmit={onSubmit} noValidate className="mt-7 space-y-5">
            {formError && (
              <InlineAlert tone="error">
                <span>{formError}</span>
              </InlineAlert>
            )}
            {slow && submitting && (
              <InlineAlert tone="info">
                <Spinner className="text-foreground" label="Waking up the server… this can take up to a minute on first load." />
              </InlineAlert>
            )}

            <TextField
              label="Email"
              name="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              error={errors.email}
            />
            <TextField
              label="Password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={errors.password}
            />

            <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </div>
        <p className="mt-5 text-center text-xs text-meta">
          Access is rate limited and every admin write is audited.
        </p>
      </div>
    </div>
  );
}
