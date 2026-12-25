import { useState, type FormEvent } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { contactSchema } from '@shared/schemas';
import { ApiRequestError, api } from '../../lib/api';
import { Button } from '../ui/Button';
import { InlineAlert, TextAreaField, TextField } from '../ui/Field';

interface FormValues {
  name: string;
  email: string;
  message: string;
  website: string;
}

const EMPTY: FormValues = { name: '', email: '', message: '', website: '' };

export function ContactForm({ email }: { email: string }) {
  const [values, setValues] = useState<FormValues>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const update = (field: keyof FormValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const parsed = contactSchema.safeParse(values);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0]?.toString() || 'form';
        if (nextErrors[key]) continue;
        if (key === 'name') nextErrors[key] = 'Enter your name';
        else if (key === 'email') nextErrors[key] = 'Enter a valid email address';
        else if (key === 'message') nextErrors[key] = 'Message needs at least 10 characters';
        else nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setSending(true);
    try {
      await api.post('/contact', parsed.data, { skipAuth: true, timeoutMs: 30_000 });
      setSent(true);
      setValues(EMPTY);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setFormError(
          error.status === 429
            ? 'Too many messages from this connection. Please try again later or email me directly.'
            : error.message,
        );
      } else {
        setFormError('Message could not be sent. Please try again or email me directly.');
      }
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <div className="rounded-[24px] border border-border bg-raised p-8 text-center" role="status">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full border border-primary/50 bg-primary/15 text-heading">
          <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
        </div>
        <h2 className="rx-h3 text-heading">Message sent</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm text-foreground">
          Thank you for reaching out. I will reply to the email address you provided.
        </p>
        <div className="mt-6">
          <Button variant="outline" onClick={() => setSent(false)}>
            Send another message
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="rounded-[24px] border border-border bg-raised p-6 sm:p-8"
      aria-label="Contact form"
    >
      {formError && (
        <div className="mb-5">
          <InlineAlert tone="error">
            <span>
              {formError}{' '}
              <a href={`mailto:${email}`} className="underline underline-offset-4">
                Email me directly
              </a>
            </span>
          </InlineAlert>
        </div>
      )}

      <div className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label="Your name"
            name="name"
            autoComplete="name"
            required
            value={values.name}
            onChange={(event) => update('name', event.target.value)}
            error={errors.name}
            placeholder="Jane Recruiter"
          />
          <TextField
            label="Your email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={values.email}
            onChange={(event) => update('email', event.target.value)}
            error={errors.email}
            placeholder="jane@company.com"
          />
        </div>

        <TextAreaField
          label="Message"
          name="message"
          required
          rows={6}
          value={values.message}
          onChange={(event) => update('message', event.target.value)}
          error={errors.message}
          hint="At least 10 characters. Plain text only."
          placeholder="Tell me about the role, team or problem."
        />

        <div className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden" aria-hidden="true">
          <label htmlFor="contact-website">Website</label>
          <input
            id="contact-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={values.website}
            onChange={(event) => update('website', event.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" variant="accent" disabled={sending}>
            <Send className="h-4 w-4" aria-hidden="true" />
            {sending ? 'Sending…' : 'Send message'}
          </Button>
          <p className="text-xs text-meta">Messages are stored securely and never shared.</p>
        </div>
      </div>
    </form>
  );
}
