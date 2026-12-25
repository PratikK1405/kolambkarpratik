import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import type { ProfileDTO } from '@shared/types';
import { changePasswordSchema } from '@shared/schemas';
import { ApiRequestError, api } from '../../lib/api';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../../components/ui/Button';
import { ErrorState, SectionSkeleton } from '../../components/ui/Feedback';
import { InlineAlert, SelectField, TextAreaField, TextField } from '../../components/ui/Field';
import { ConfirmDialog } from '../../components/ui/Modal';

type AdminProfile = ProfileDTO & { phone?: string | null };

interface ProfileForm {
  fullName: string;
  headline: string;
  shortBio: string;
  longBio: string;
  location: string;
  email: string;
  phone: string;
  status: 'OPEN_TO_WORK' | 'NOT_LOOKING' | 'EMPLOYED';
  avatarUrl: string;
  resumeUrl: string;
}

export function ProfileAdminPage() {
  const profileQuery = useQuery({
    queryKey: ['admin', 'profile'],
    queryFn: () => api.get<AdminProfile>('/admin/profile'),
  });

  if (profileQuery.isLoading) return <SectionSkeleton rows={2} />;
  if (profileQuery.isError || !profileQuery.data) {
    return <ErrorState title="Profile could not load" onRetry={() => void profileQuery.refetch()} />;
  }
  return <ProfileEditor initial={profileQuery.data} />;
}

function ProfileEditor({ initial }: { initial: AdminProfile }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { changePassword, logoutAll, user } = useAuth();

  const [form, setForm] = useState<ProfileForm>(() => ({
    fullName: initial.fullName ?? '',
    headline: initial.headline ?? '',
    shortBio: initial.shortBio ?? '',
    longBio: initial.longBio ?? '',
    location: initial.location ?? '',
    email: initial.email ?? '',
    phone: initial.phone ?? '',
    status: initial.status ?? 'OPEN_TO_WORK',
    avatarUrl: initial.avatarUrl ?? '',
    resumeUrl: initial.resumeUrl ?? '',
  }));
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!form) throw new Error('Form not ready');
      return api.put('/admin/profile', {
        fullName: form.fullName.trim(),
        headline: form.headline.trim(),
        shortBio: form.shortBio.trim(),
        longBio: form.longBio,
        location: form.location.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() ? form.phone.trim() : null,
        availability: form.status,
        avatarUrl: form.avatarUrl.trim(),
        resumeUrl: form.resumeUrl.trim(),
      });
    },
    onSuccess: async () => {
      setNotice({ tone: 'success', text: 'Profile saved. Public pages now show the new details.' });
      await queryClient.invalidateQueries();
    },
    onError: (error: unknown) => {
      if (error instanceof ApiRequestError && error.details?.length) {
        setNotice({ tone: 'error', text: error.details.map((d) => `${d.path}: ${d.message}`).join(' · ') });
      } else {
        setNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Save failed' });
      }
    },
  });

  /* Account: password change */
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwErrors, setPwErrors] = useState<{ current?: string; next?: string; confirm?: string }>({});
  const [pwNotice, setPwNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [pwBusy, setPwBusy] = useState(false);
  const [logoutAllOpen, setLogoutAllOpen] = useState(false);
  const [logoutBusy, setLogoutBusy] = useState(false);

  const submitPassword = async () => {
    setPwNotice(null);
    const errors: { current?: string; next?: string; confirm?: string } = {};
    if (!pw.current) errors.current = 'Enter your current password';
    const parsed = changePasswordSchema.safeParse({ currentPassword: pw.current, newPassword: pw.next });
    if (!parsed.success) {
      const issue = parsed.error.issues.find((item) => item.path[0] === 'newPassword');
      if (issue) errors.next = issue.message;
    }
    if (pw.next !== pw.confirm) errors.confirm = 'Passwords do not match';
    setPwErrors(errors);
    if (Object.keys(errors).length) return;

    setPwBusy(true);
    try {
      await changePassword(pw.current, pw.next);
      setPw({ current: '', next: '', confirm: '' });
      setPwNotice({
        tone: 'success',
        text: 'Password changed. All other sessions were signed out.',
      });
    } catch (error) {
      if (error instanceof ApiRequestError) {
        if (error.code === 'INVALID_CREDENTIALS' || error.status === 401) {
          setPwErrors({ current: 'Current password is incorrect' });
        } else {
          setPwNotice({ tone: 'error', text: error.message });
        }
      } else {
        setPwNotice({ tone: 'error', text: 'Password change failed' });
      }
    } finally {
      setPwBusy(false);
    }
  };

  const confirmLogoutAll = async () => {
    setLogoutBusy(true);
    try {
      await logoutAll();
      navigate('/admin/login', { replace: true });
    } catch {
      setLogoutBusy(false);
      setLogoutAllOpen(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-heading">Profile & account</h1>
        <p className="mt-1 text-sm text-foreground">Public profile details and owner account security.</p>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          setNotice(null);
          saveMutation.mutate();
        }}
        className="space-y-5 rounded-[16px] border border-border bg-raised p-5 sm:p-6"
      >
        <h2 className="text-lg font-semibold text-heading">Public profile</h2>
        {notice && (
          <InlineAlert tone={notice.tone}>
            <span>{notice.text}</span>
          </InlineAlert>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Full name"
            value={form.fullName}
            required
            onChange={(event) => setForm({ ...form, fullName: event.target.value })}
          />
          <TextField
            label="Headline"
            value={form.headline}
            required
            onChange={(event) => setForm({ ...form, headline: event.target.value })}
          />
          <TextField
            label="Email"
            type="email"
            value={form.email}
            required
            onChange={(event) => setForm({ ...form, email: event.target.value })}
          />
          <TextField
            label="Phone (private)"
            value={form.phone}
            hint="Stored only. Never returned by public endpoints."
            onChange={(event) => setForm({ ...form, phone: event.target.value })}
          />
          <TextField
            label="Location"
            value={form.location}
            required
            onChange={(event) => setForm({ ...form, location: event.target.value })}
          />
          <SelectField
            label="Availability"
            value={form.status}
            onChange={(event) => setForm({ ...form, status: event.target.value as ProfileForm['status'] })}
          >
            <option value="OPEN_TO_WORK">Open to work</option>
            <option value="EMPLOYED">Employed</option>
            <option value="NOT_LOOKING">Not looking</option>
          </SelectField>
          <TextField
            label="Avatar image URL"
            type="url"
            value={form.avatarUrl}
            placeholder="https://… or /pratik.png"
            onChange={(event) => setForm({ ...form, avatarUrl: event.target.value })}
          />
          <TextField
            label="Resume URL"
            type="url"
            value={form.resumeUrl}
            placeholder="https://…"
            onChange={(event) => setForm({ ...form, resumeUrl: event.target.value })}
          />
        </div>
        <TextAreaField
          label="Short bio"
          value={form.shortBio}
          rows={3}
          required
          hint="10–600 characters. Shown in the hero and meta description."
          onChange={(event) => setForm({ ...form, shortBio: event.target.value })}
        />
        <TextAreaField
          label="Long bio"
          value={form.longBio}
          rows={9}
          hint="Plain text. Use ## for headings and - for lists."
          onChange={(event) => setForm({ ...form, longBio: event.target.value })}
        />
        <Button type="submit" variant="primary" disabled={saveMutation.isPending}>
          {saveMutation.isPending ? 'Saving…' : 'Save profile'}
        </Button>
      </form>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submitPassword();
        }}
        noValidate
        className="space-y-5 rounded-[16px] border border-border bg-raised p-5 sm:p-6"
      >
        <div>
          <h2 className="text-lg font-semibold text-heading">Change password</h2>
          <p className="mt-1 text-sm text-foreground">
            Signed in as <span className="font-medium text-heading">{user?.email}</span>. Changing the password signs
            out every other session.
          </p>
        </div>
        {pwNotice && (
          <InlineAlert tone={pwNotice.tone}>
            <span>{pwNotice.text}</span>
          </InlineAlert>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Current password"
            type="password"
            autoComplete="current-password"
            value={pw.current}
            error={pwErrors.current}
            onChange={(event) => setPw({ ...pw, current: event.target.value })}
          />
          <div className="hidden sm:block" />
          <TextField
            label="New password"
            type="password"
            autoComplete="new-password"
            value={pw.next}
            error={pwErrors.next}
            hint="At least 12 characters."
            onChange={(event) => setPw({ ...pw, next: event.target.value })}
          />
          <TextField
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            value={pw.confirm}
            error={pwErrors.confirm}
            onChange={(event) => setPw({ ...pw, confirm: event.target.value })}
          />
        </div>
        <Button type="submit" variant="primary" disabled={pwBusy}>
          {pwBusy ? 'Updating…' : 'Change password'}
        </Button>
      </form>

      <section className="rounded-[16px] border border-accent/40 bg-raised p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-heading">Sessions</h2>
        <p className="mt-1 max-w-xl text-sm text-foreground">
          Sign out every device, including this one. Use this if you think a refresh cookie was copied.
        </p>
        <Button variant="outline" className="mt-4" onClick={() => setLogoutAllOpen(true)}>
          Sign out everywhere
        </Button>
      </section>

      <ConfirmDialog
        open={logoutAllOpen}
        title="Sign out everywhere?"
        description="All refresh tokens for this account are revoked and you must sign in again."
        confirmLabel="Sign out everywhere"
        busy={logoutBusy}
        onClose={() => setLogoutAllOpen(false)}
        onConfirm={() => void confirmLogoutAll()}
      />
    </div>
  );
}
