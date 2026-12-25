import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, Moon, Sun, X } from 'lucide-react';
import type { SiteSettingsDTO } from '@shared/types';
import { useTheme } from '../../hooks/useTheme';
import { cn } from '../../lib/utils';

interface NavLinkItem {
  label: string;
  href: string;
}

const FALLBACK_LINKS: NavLinkItem[] = [
  { label: 'Home', href: '/' },
  { label: 'Work', href: '/projects' },
  { label: 'About', href: '/about' },
  { label: 'Blog', href: '/blog' },
  { label: 'Contact', href: '/contact' },
];

export function resolveNavLinks(settings: SiteSettingsDTO | undefined): NavLinkItem[] {
  const blogVisible = settings?.sectionVisibility?.blog !== false;
  const configured = (settings?.navLinks ?? [])
    .filter((link) => link && typeof link.href === 'string')
    .sort((a, b) => a.order - b.order)
    .map((link) => ({ label: link.label, href: link.href }));
  const links = configured.length ? configured : FALLBACK_LINKS;
  return links.filter((link) => blogVisible || link.href !== '/blog');
}

function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Navbar({ links }: { links: NavLinkItem[] }) {
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false });

  const measure = useCallback(() => {
    const active = links.find((link) => isActive(location.pathname, link.href));
    const node = active ? itemRefs.current[active.href] : null;
    if (!node) {
      setIndicator((prev) => ({ ...prev, ready: false }));
      return;
    }
    setIndicator({ left: node.offsetLeft, width: node.offsetWidth, ready: true });
  }, [links, location.pathname]);

  useLayoutEffect(() => {
    measure();
  }, [measure]);

  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const ThemeIcon = theme === 'dark' ? Sun : Moon;

  return (
    <header className="pointer-events-none fixed inset-x-0 top-4 z-50 px-4 sm:top-6">
      <div className="pointer-events-auto mx-auto flex max-w-[1100px] items-center justify-between gap-3 rounded-full border border-border bg-raised/95 px-3 py-2 shadow-[0_10px_30px_-18px_rgba(0,0,0,0.7)] backdrop-blur sm:px-4">
        <Link to="/" className="flex items-center gap-2 rounded-full px-1 py-1" aria-label="Pratik Kolambkar — home">
          <span className="grid h-9 w-9 place-items-center rounded-full border border-primary/60 bg-primary text-sm font-semibold text-on-fill">
            PK
          </span>
          <span className="hidden text-sm font-semibold text-heading md:inline">Pratik Kolambkar</span>
        </Link>

        <nav aria-label="Primary" className="hidden sm:block">
          <div ref={listRef} className="relative flex items-center gap-1 rounded-full bg-sunken/70 p-1">
            {indicator.ready && (
              <span
                aria-hidden="true"
                className="absolute top-1 bottom-1 rounded-full bg-primary"
                style={{
                  left: indicator.left,
                  width: indicator.width,
                  transition:
                    'left 380ms cubic-bezier(0.22, 1, 0.36, 1), width 380ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
            )}
            {links.map((link) => {
              const active = isActive(location.pathname, link.href);
              return (
                <Link
                  key={link.href}
                  ref={(node) => {
                    itemRefs.current[link.href] = node;
                  }}
                  to={link.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative z-10 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors sm:px-4',
                    active ? 'text-on-fill' : 'text-foreground hover:text-heading',
                  )}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="grid h-10 w-10 place-items-center rounded-full border border-border-strong text-foreground transition-colors hover:bg-sunken hover:text-heading"
          >
            <ThemeIcon className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="grid h-10 w-10 place-items-center rounded-full border border-border-strong text-foreground transition-colors hover:bg-sunken hover:text-heading sm:hidden"
          >
            {open ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open && (
        <div
          id="mobile-menu"
          className="pointer-events-auto mx-auto mt-3 max-w-[1100px] rounded-[24px] border border-border bg-raised p-4 shadow-2xl sm:hidden"
        >
          <nav aria-label="Mobile">
            <ul className="flex flex-col gap-1">
              {links.map((link) => {
                const active = isActive(location.pathname, link.href);
                return (
                  <li key={link.href}>
                    <Link
                      to={link.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'block rounded-[12px] px-4 py-3 text-base font-medium',
                        active ? 'bg-primary text-on-fill' : 'text-foreground hover:bg-sunken hover:text-heading',
                      )}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      )}
    </header>
  );
}
