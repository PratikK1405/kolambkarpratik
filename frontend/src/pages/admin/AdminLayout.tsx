import { useEffect, useState } from 'react';
import { Outlet, useNavigate, Link, useLocation } from 'react-router-dom';
import { Shield, LayoutDashboard, FolderGit2, Inbox, LogOut } from 'lucide-react';
import { fetchApi } from '../../lib/api';

export function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    // Check if token was provided in URL query (e.g. from Google OAuth redirect)
    const params = new URLSearchParams(window.location.search);
    const queryToken = params.get('token');
    if (queryToken) {
      localStorage.setItem('adminToken', queryToken);
      // Clean query parameter from URL without page reload
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    const token = queryToken || localStorage.getItem('adminToken');
    if (!token) {
      navigate('/admin/login');
      return;
    }

    // Verify session
    fetchApi('/auth/me')
      .then(() => setChecking(false))
      .catch(() => {
        // Try refresh or redirect
        fetchApi('/auth/refresh', { method: 'POST' })
          .then((res: any) => {
            if (res?.accessToken) {
              localStorage.setItem('adminToken', res.accessToken);
              setChecking(false);
            } else {
              throw new Error('Refresh failed');
            }
          })
          .catch(() => {
            localStorage.removeItem('adminToken');
            navigate('/admin/login');
          });
      });
  }, [navigate]);

  const handleLogout = async () => {
    try {
      await fetchApi('/auth/logout', { method: 'POST' });
    } catch {}
    localStorage.removeItem('adminToken');
    navigate('/admin/login');
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center pt-24 pb-12">
        <div className="w-8 h-8 rounded-full border-2 border-[#A3FF4D] border-t-transparent animate-spin mb-4" />
      </div>
    );
  }

  const tabs = [
    { label: 'Overview', href: '/admin', icon: LayoutDashboard },
    { label: 'Projects', href: '/admin/projects', icon: FolderGit2 },
    { label: 'Inquiries', href: '/admin/messages', icon: Inbox },
  ];

  return (
    <div className="min-h-screen pt-24 pb-20 max-w-6xl mx-auto px-6">
      {/* Admin Top Navigation */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl glass-panel border-[#2A2A2E] mb-8">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#A3FF4D]/15 border border-[#A3FF4D]/30 flex items-center justify-center text-[#A3FF4D]">
            <Shield className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-['Space_Grotesk'] font-bold text-sm text-[#FAFAFA]">Admin Dashboard</h2>
            <p className="text-[10px] font-mono text-[#A1A1AA]">kolambkarpratik05@gmail.com</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <nav className="flex items-center gap-1 bg-[#060607] p-1 rounded-xl border border-[#2A2A2E]">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = location.pathname === tab.href;
              return (
                <Link
                  key={tab.href}
                  to={tab.href}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
                    isActive
                      ? 'bg-[#A3FF4D] text-[#0A0A0B] font-bold shadow-sm'
                      : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleLogout}
            className="p-2 rounded-xl border border-[#2A2A2E] hover:border-red-500/50 hover:bg-red-500/10 text-[#A1A1AA] hover:text-red-400 transition-colors text-xs font-mono flex items-center gap-1"
            title="Log out"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>

      <Outlet />
    </div>
  );
}
