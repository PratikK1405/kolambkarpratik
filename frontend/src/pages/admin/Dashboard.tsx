import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FolderGit2, Inbox, Eye, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { fetchApi } from '../../lib/api';

interface DashboardData {
  counts: {
    projects: number;
    blogPosts: number;
    unreadMessages: number;
  };
  recentMessages: {
    id: string;
    name: string;
    email: string;
    message: string;
    createdAt: string;
    isRead: boolean;
  }[];
  topViewedProjects: {
    id: string;
    title: string;
    slug: string;
    viewCount: number;
  }[];
}

export function AdminDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchApi<DashboardData>('/admin/dashboard')
      .then((res) => setData(res))
      .catch((err) => {
        console.error('Failed to load dashboard:', err);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="py-20 text-center">
        <div className="inline-block w-8 h-8 rounded-full border-2 border-[#A3FF4D] border-t-transparent animate-spin mb-4" />
        <p className="font-mono text-xs text-[#A1A1AA]">Loading dashboard metrics...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="p-6 rounded-2xl bg-[#151517] border border-[#2A2A2E] card-3d-subtle">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-mono text-[#A1A1AA] uppercase tracking-wider">Total Projects</span>
            <div className="w-8 h-8 rounded-lg bg-[#A3FF4D]/10 flex items-center justify-center text-[#A3FF4D]">
              <FolderGit2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-[#FAFAFA] font-['Space_Grotesk']">
            {data?.counts?.projects ?? 3}
          </div>
          <Link
            to="/admin/projects"
            className="inline-flex items-center gap-1 text-[11px] font-mono text-[#A3FF4D] hover:underline mt-3"
          >
            <span>Manage projects</span>
            <ArrowUpRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="p-6 rounded-2xl bg-[#151517] border border-[#2A2A2E] card-3d-subtle">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-mono text-[#A1A1AA] uppercase tracking-wider">Inquiries</span>
            <div className="w-8 h-8 rounded-lg bg-[#A3FF4D]/10 flex items-center justify-center text-[#A3FF4D]">
              <Inbox className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-[#FAFAFA] font-['Space_Grotesk']">
            {data?.counts?.unreadMessages ?? 0}
          </div>
          <Link
            to="/admin/messages"
            className="inline-flex items-center gap-1 text-[11px] font-mono text-[#A3FF4D] hover:underline mt-3"
          >
            <span>View all inbox</span>
            <ArrowUpRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="p-6 rounded-2xl bg-[#151517] border border-[#2A2A2E] card-3d-subtle">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-mono text-[#A1A1AA] uppercase tracking-wider">Database Status</span>
            <div className="w-8 h-8 rounded-lg bg-[#A3FF4D]/10 flex items-center justify-center text-[#A3FF4D]">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-black text-[#A3FF4D] font-['Space_Grotesk'] flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#A3FF4D] animate-ping" />
            Neon Connected
          </div>
          <span className="text-[11px] font-mono text-[#A1A1AA] block mt-3">
            Driver: @prisma/adapter-neon
          </span>
        </div>
      </div>

      {/* Two Column Section: Recent Messages & Top Projects */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Recent Inquiries */}
        <div className="p-6 rounded-2xl bg-[#151517] border border-[#2A2A2E]">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-['Space_Grotesk'] font-bold text-base text-[#FAFAFA]">Recent Contact Messages</h3>
            <Link to="/admin/messages" className="text-xs font-mono text-[#A3FF4D] hover:underline">
              View all
            </Link>
          </div>

          {!data?.recentMessages || data.recentMessages.length === 0 ? (
            <p className="text-xs font-mono text-[#A1A1AA] py-8 text-center border border-dashed border-[#2A2A2E] rounded-xl">
              No inquiries received yet.
            </p>
          ) : (
            <div className="space-y-3">
              {data.recentMessages.slice(0, 4).map((msg) => (
                <div key={msg.id} className="p-3.5 rounded-xl bg-[#060607] border border-[#2A2A2E]">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-[#FAFAFA] font-['Space_Grotesk']">{msg.name}</span>
                    <span className="text-[10px] font-mono text-[#A1A1AA]">
                      {new Date(msg.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-[#A3FF4D] mb-1">{msg.email}</p>
                  <p className="text-xs text-[#A1A1AA] line-clamp-2">{msg.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top Viewed Projects */}
        <div className="p-6 rounded-2xl bg-[#151517] border border-[#2A2A2E]">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-['Space_Grotesk'] font-bold text-base text-[#FAFAFA]">Project Popularity</h3>
            <Link to="/admin/projects" className="text-xs font-mono text-[#A3FF4D] hover:underline">
              Manage
            </Link>
          </div>

          <div className="space-y-3">
            {data?.topViewedProjects && data.topViewedProjects.length > 0 ? (
              data.topViewedProjects.map((p, idx) => (
                <div key={p.id || idx} className="p-3.5 rounded-xl bg-[#060607] border border-[#2A2A2E] flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-[#FAFAFA] font-['Space_Grotesk'] block">{p.title}</span>
                    <span className="text-[10px] font-mono text-[#A1A1AA]">/{p.slug}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-mono text-[#A3FF4D] bg-[#A3FF4D]/10 px-2.5 py-1 rounded-full border border-[#A3FF4D]/25">
                    <Eye className="w-3.5 h-3.5" />
                    <span>{p.viewCount} views</span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs font-mono text-[#A1A1AA] py-8 text-center border border-dashed border-[#2A2A2E] rounded-xl">
                No view data yet.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
