import { Link } from 'react-router-dom';
import type { SiteSettingsDTO, SocialLinkDTO } from '@shared/types';
import { Container } from '../ui/Section';
import { SocialLinks } from '../ui/SocialLinks';
import { resolveNavLinks } from './Navbar';

export function Footer({
  settings,
  socialLinks,
}: {
  settings?: SiteSettingsDTO;
  socialLinks: SocialLinkDTO[];
}) {
  const links = resolveNavLinks(settings);
  const year = new Date().getFullYear();
  return (
    <footer className="on-fill mt-8 bg-primary text-on-fill">
      <Container wide className="pb-10 pt-16 sm:pt-20">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
          <div>
            <p className="text-meta-style uppercase text-on-fill/80">Let&apos;s work together</p>
            <Link
              to="/contact"
              className="mt-2 inline-block text-[clamp(4rem,14vw,10rem)] font-medium leading-[0.9] tracking-[-0.04em] text-on-fill transition-opacity hover:opacity-85"
            >
              Pratik
            </Link>
          </div>
          <div className="space-y-6">
            <div>
              <p className="text-sm font-medium text-on-fill">Sitemap</p>
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link to={link.href} className="text-sm text-on-fill/85 underline-offset-4 hover:text-on-fill hover:underline">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <SocialLinks links={socialLinks} tone="on-fill" />
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-on-fill/25 pt-6 text-sm text-on-fill/80 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} Pratik Kolambkar. {settings?.footerText || 'Built with React, Express and PostgreSQL.'}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="https://github.com/DavidHDev/rbp-portfolio"
              target="_blank"
              rel="noopener noreferrer"
              className="underline-offset-4 hover:text-on-fill hover:underline"
            >
              Design inspired by rbp-portfolio
            </a>
            <Link to="/admin" className="underline-offset-4 hover:text-on-fill hover:underline">
              Admin
            </Link>
          </div>
        </div>
      </Container>
    </footer>
  );
}
