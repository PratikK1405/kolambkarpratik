import { useSiteSettings, useTestimonials } from '../../hooks/useContent';
import { Card } from '../ui/Card';
import { Reveal } from '../ui/Reveal';
import { Section, SectionHeading } from '../ui/Section';
import { SafeImage } from '../ui/SafeImage';

export function TestimonialsSection() {
  const settingsQuery = useSiteSettings();
  const visible = settingsQuery.data?.sectionVisibility.testimonials === true;
  const { data } = useTestimonials();
  if (!visible || !data?.length) return null;

  return (
    <Section id="testimonials" labelledBy="testimonials-heading">
      <SectionHeading id="testimonials-heading" eyebrow="Testimonials" title="Words from collaborators." />
      <Reveal>
        <ul className="grid gap-5 sm:grid-cols-2">
          {data.map((item) => (
            <li key={item.id}>
              <Card className="h-full">
                <blockquote className="text-base text-foreground">“{item.quote}”</blockquote>
                <div className="mt-5 flex items-center gap-3">
                  <div className="h-10 w-10 overflow-hidden rounded-full border border-border">
                    <SafeImage
                      src={item.avatarUrl}
                      alt={item.authorName}
                      fallback={
                        <span className="grid h-full w-full place-items-center bg-primary/25 font-mono text-xs text-heading">
                          {item.authorName.slice(0, 1)}
                        </span>
                      }
                    />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-heading">{item.authorName}</p>
                    {item.authorRole && <p className="text-xs text-meta">{item.authorRole}</p>}
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </Reveal>
    </Section>
  );
}
