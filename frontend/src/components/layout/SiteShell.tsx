import { useEffect, useMemo } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar, resolveNavLinks } from './Navbar';
import { Footer } from './Footer';
import { useProfile, useSiteSettings } from '../../hooks/useContent';

export function SiteShell() {
  const { pathname } = useLocation();
  const settingsQuery = useSiteSettings();
  const profileQuery = useProfile();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

  // Keep the document theme in sync on the public site.
  useEffect(() => {
    try {
      const stored = localStorage.getItem('pk-theme');
      const dark = stored !== 'light';
      document.documentElement.classList.toggle('dark', dark);
    } catch {
      /* ignore */
    }
  }, []);

  const links = useMemo(() => resolveNavLinks(settingsQuery.data), [settingsQuery.data]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <a
        href="#main"
        className="sr-only z-[100] rounded-[12px] bg-primary px-4 py-2.5 text-sm font-medium text-on-fill focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <Navbar links={links} />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <Outlet />
      </main>
      <Footer settings={settingsQuery.data} socialLinks={profileQuery.data?.socialLinks ?? []} />
    </div>
  );
}
