import { useProfile } from '../hooks/useContent';
import { usePageMeta } from '../hooks/usePageMeta';
import { ErrorState, Skeleton } from '../components/ui/Feedback';
import { Container } from '../components/ui/Section';
import { SocialLinks } from '../components/ui/SocialLinks';
import { CopyEmailButton } from '../components/sections/ContactPanel';
import { ContactForm } from '../components/sections/ContactForm';
import { availabilityLabel } from '../lib/utils';
import { MapPin } from 'lucide-react';

export function ContactPage() {
  const profileQuery = useProfile();
  const profile = profileQuery.data;
  usePageMeta('Contact | Pratik Kolambkar', 'Send a message to Pratik Kolambkar.');

  return (
    <div className="pt-32 sm:pt-36">
      <Container>
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr]">
          <div>
            <p className="text-meta-style mb-3 uppercase text-link">/ Contact</p>
            <h1 className="rx-display text-heading">Let&apos;s talk.</h1>
            <p className="mt-5 max-w-[44ch] text-base text-foreground">
              Have a role, a project or a question? Send a message. I read every one.
            </p>

            {profileQuery.isLoading && (
              <div className="mt-8 space-y-3">
                <Skeleton className="h-10 w-56" />
                <Skeleton className="h-10 w-40" />
              </div>
            )}
            {profileQuery.isError && (
              <div className="mt-8">
                <ErrorState title="Contact details could not load" onRetry={() => void profileQuery.refetch()} />
              </div>
            )}
            {profile && (
              <div className="mt-8 space-y-6 rounded-[24px] border border-border bg-raised p-6">
                <div>
                  <p className="text-meta-style mb-2 uppercase text-meta">Email</p>
                  <CopyEmailButton email={profile.email} />
                </div>
                <div>
                  <p className="text-meta-style mb-2 uppercase text-meta">Location</p>
                  <p className="inline-flex items-center gap-2 text-sm text-foreground">
                    <MapPin className="h-4 w-4 text-meta" aria-hidden="true" />
                    {profile.location}
                  </p>
                </div>
                <div>
                  <p className="text-meta-style mb-2 uppercase text-meta">Status</p>
                  <p className="text-sm text-foreground">{availabilityLabel(profile.status)}</p>
                </div>
                <div>
                  <p className="text-meta-style mb-2 uppercase text-meta">Elsewhere</p>
                  <SocialLinks links={profile.socialLinks} />
                </div>
              </div>
            )}
          </div>

          <div>
            <ContactForm email={profile?.email ?? 'kolambkarpratik05@gmail.com'} />
          </div>
        </div>
      </Container>
    </div>
  );
}
