import { useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ExternalLink, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../../components/ui/Button';
import { ErrorState, Spinner } from '../../components/ui/Feedback';
import { cn } from '../../lib/utils';

const NAV_GROUPS: { heading: string; items: { to: string; label: string; end?: boolean }[] }[] = [
  {
    heading: 'Content',
    items: [
      { to: '/admin', label: 'Overview', end: true },
      { to: '/admin/projects', label: 'Projects' },
      { to: '/admin/blog', label: 'Blog posts' },
      { to: '/admin/experience', label: 'Experience' },
      { to: '/admin/education', label: 'Education' },
      { to: '/admin/certifications', label: 'Certifications' },
      { to: '/admin/skills', label: 'Skills' },
      { to: '/admin/testimonials', label: 'Testimonials' },
    ],
  },
  {
    heading: 'Site',
    items: [
      { to: '/admin/profile', label: 'Profile & account' },
      { to: '/admin/social-links', label: 'Social links' },
      { to: '/admin/settings', label: 'Settings & backup' },
    ],
  },
  {
    heading: 'Inbox & system',
    items: [
      { to: '/admin/messages', label: 'Contact inbox' },
      { to: '/admin/audit', label: 'Audit log' },
    ],
  },
];

function AdminLightScreen({ children }: { children: React.ReactNode }) {
  return (
    <div className="theme-light grid min-h-screen place-items-center bg-background px-6 text-foreground">{children}</div>
  );
}

export function AdminLayout() {
  const { status, user, bootstrap, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (status === 'idle' || status === 'booting') {
    return (
      <AdminLightScreen>
        <div className="flex flex-col items-center gap-3 text-center">
          <Spinner label="Restoring session…" />
          <p className="max-w-xs text-xs text-meta">
            The first request can take up to a minute if the API server is waking up.
          </p>
        </div>
      </AdminLightScreen>
    );
  }

  if (status === 'error') {
    return (
      <AdminLightScreen>
        <div className="w-full max-w-md space-y-4">
          <ErrorState
            title="Admin could not start"
            description="The API server did not respond. Check the connection and try again."
            onRetry={() => void bootstrap()}
          />
          <Button variant="outline" onClick={() => navigate('/admin/login')}>
            Go to login
          </Button>
        </div>
      </AdminLightScreen>
    );
  }

  if (status !== 'authenticated' || !user) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  const handleLogout = async () => {
    await logout().catch(() => undefined);
    navigate('/admin/login', { replace: true });
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 py-5">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-primary text-xs font-semibold text-on-fill">
            PK
          </span>
          <span className="text-sm font-semibold text-heading">Admin</span>
        </div>
        <button
          type="button"
          className="rounded-lg p-1.5 text-meta hover:bg-sunken lg:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <nav aria-label="Admin" className="admin-scroll flex-1 overflow-y-auto px-3 pb-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.heading} className="mb-5">
            <p className="px-2 pb-1.5 text-meta-style uppercase text-meta">{group.heading}</p>
            <ul className="space-y-0.5">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={() => setDrawerOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'block rounded-[8px] px-3 py-2 text-sm transition-colors',
                        isActive
                          ? 'bg-primary text-on-fill'
                          : 'text-foreground hover:bg-sunken hover:text-heading',
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-border px-4 py-4">
        <p className="truncate text-xs text-meta" title={user.email}>
          {user.email}
        </p>
      </div>
    </div>
  );

  return (
    <div className="theme-light min-h-screen bg-background text-foreground">
      <div className="flex min-h-screen">
        <aside className="hidden w-64 shrink-0 border-r border-border bg-raised lg:block">
          <div className="sticky top-0 h-screen">{sidebar}</div>
        </aside>

        {drawerOpen && (
          <div className="fixed inset-0 z-[90] flex lg:hidden">
            <div className="w-72 max-w-[85vw] bg-raised shadow-2xl">{sidebar}</div>
            <button
              type="button"
              aria-label="Close navigation overlay"
              className="flex-1 bg-black/50"
              onClick={() => setDrawerOpen(false)}
            />
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-border bg-background/95 px-4 py-3 backdrop-blur sm:px-6">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded-[8px] border border-border-strong p-2 text-foreground hover:bg-sunken lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="flex-1" />
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-link underline-offset-4 hover:underline"
            >
              View site
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
            <Button variant="outline" size="sm" onClick={() => void handleLogout()}>
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Log out
            </Button>
          </header>
          <main id="main" className="flex-1 px-4 py-6 sm:px-8 sm:py-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
