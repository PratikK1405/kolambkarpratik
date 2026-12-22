import { useState, useEffect } from 'react';
import { Plus, Trash2, Edit3, X } from 'lucide-react';
import { fetchApi } from '../../lib/api';

interface AdminProject {
  id: string;
  title: string;
  slug: string;
  summary: string;
  problem?: string;
  approach?: string;
  challenges?: string;
  outcome?: string;
  metrics?: string;
  status: 'DRAFT' | 'PUBLISHED';
  featured: boolean;
  liveUrl?: string;
  githubUrl?: string;
  viewCount: number;
  updatedAt: string;
}

export function ProjectsManager() {
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingProject, setEditingProject] = useState<AdminProject | null>(null);

  const [form, setForm] = useState({
    title: '',
    slug: '',
    summary: '',
    metrics: '',
    problem: '',
    approach: '',
    challenges: '',
    outcome: '',
    status: 'PUBLISHED',
    featured: false,
    liveUrl: '',
    githubUrl: '',
  });

  const loadProjects = () => {
    setLoading(true);
    fetchApi<AdminProject[]>('/admin/projects')
      .then((data) => setProjects(data))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const openCreateModal = () => {
    setEditingProject(null);
    setForm({
      title: '',
      slug: '',
      summary: '',
      metrics: '',
      problem: '',
      approach: '',
      challenges: '',
      outcome: '',
      status: 'PUBLISHED',
      featured: false,
      liveUrl: '',
      githubUrl: '',
    });
    setShowModal(true);
  };

  const openEditModal = (p: AdminProject) => {
    setEditingProject(p);
    setForm({
      title: p.title,
      slug: p.slug,
      summary: p.summary,
      metrics: p.metrics || '',
      problem: p.problem || '',
      approach: p.approach || '',
      challenges: p.challenges || '',
      outcome: p.outcome || '',
      status: p.status,
      featured: p.featured,
      liveUrl: p.liveUrl || '',
      githubUrl: p.githubUrl || '',
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingProject) {
        await fetchApi(`/admin/projects/${editingProject.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            ...form,
            updatedAt: editingProject.updatedAt,
          }),
        });
      } else {
        await fetchApi('/admin/projects', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setShowModal(false);
      loadProjects();
    } catch (err: any) {
      alert(`Save failed: ${err.message}`);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Are you sure you want to delete "${title}"?`)) return;
    try {
      await fetchApi(`/admin/projects/${id}`, { method: 'DELETE' });
      loadProjects();
    } catch (err: any) {
      alert(`Delete failed: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold font-['Space_Grotesk'] text-[#FAFAFA]">Project Repository</h2>
          <p className="text-xs font-mono text-[#A1A1AA]">Manage case studies, live links, and publishing status</p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#A3FF4D] text-[#0A0A0B] text-xs font-bold font-mono hover:bg-[#b2ff66] transition-all shadow-[0_0_16px_rgba(163,255,77,0.2)]"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Project</span>
        </button>
      </div>

      {loading ? (
        <div className="py-16 text-center font-mono text-xs text-[#A1A1AA]">Loading projects...</div>
      ) : (
        <div className="rounded-2xl border border-[#2A2A2E] overflow-hidden bg-[#151517]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#060607] border-b border-[#2A2A2E] text-slate-400 font-mono uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Title &amp; Slug</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Featured</th>
                <th className="py-3 px-4">Views</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A2A2E]/50 font-mono">
              {projects.map((p) => (
                <tr key={p.id} className="hover:bg-white/[0.02] transition-colors">
                  <td className="py-3.5 px-4">
                    <span className="font-bold text-[#FAFAFA] font-['Space_Grotesk'] text-sm block">{p.title}</span>
                    <span className="text-[10px] text-[#A1A1AA]">/{p.slug}</span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        p.status === 'PUBLISHED'
                          ? 'bg-green-500/15 text-green-400 border border-green-500/30'
                          : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                      }`}
                    >
                      {p.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    {p.featured ? (
                      <span className="text-[#A3FF4D] text-xs">Yes</span>
                    ) : (
                      <span className="text-[#A1A1AA] text-xs">No</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-[#A1A1AA]">{p.viewCount}</td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        className="p-1.5 rounded-lg border border-[#2A2A2E] hover:border-[#A3FF4D] text-[#A1A1AA] hover:text-[#A3FF4D] transition-colors"
                        title="Edit project"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p.id, p.title)}
                        className="p-1.5 rounded-lg border border-[#2A2A2E] hover:border-red-500 text-[#A1A1AA] hover:text-red-400 transition-colors"
                        title="Delete project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-[#151517] border border-[#2A2A2E] shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#2A2A2E] mb-6">
              <h3 className="font-['Space_Grotesk'] font-bold text-lg text-[#FAFAFA]">
                {editingProject ? 'Edit Project' : 'Create New Project'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-[#A1A1AA] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs font-mono">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Title *</label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full bg-[#060607] border border-[#2A2A2E] rounded-xl px-3.5 py-2.5 text-[#FAFAFA] focus:outline-none focus:border-[#A3FF4D]"
                  />
                </div>
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Slug *</label>
                  <input
                    type="text"
                    required
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    className="w-full bg-[#060607] border border-[#2A2A2E] rounded-xl px-3.5 py-2.5 text-[#FAFAFA] focus:outline-none focus:border-[#A3FF4D]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#A1A1AA] mb-1">Short Summary *</label>
                <textarea
                  rows={2}
                  required
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  className="w-full bg-[#060607] border border-[#2A2A2E] rounded-xl px-3.5 py-2.5 text-[#FAFAFA] focus:outline-none focus:border-[#A3FF4D]"
                />
              </div>

              <div>
                <label className="block text-[#A1A1AA] mb-1">Highlight Metric Badge</label>
                <input
                  type="text"
                  placeholder="⚡ -75% model size, -30% latency"
                  value={form.metrics}
                  onChange={(e) => setForm({ ...form, metrics: e.target.value })}
                  className="w-full bg-[#060607] border border-[#2A2A2E] rounded-xl px-3.5 py-2.5 text-[#FAFAFA] focus:outline-none focus:border-[#A3FF4D]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Live URL</label>
                  <input
                    type="url"
                    value={form.liveUrl}
                    onChange={(e) => setForm({ ...form, liveUrl: e.target.value })}
                    className="w-full bg-[#060607] border border-[#2A2A2E] rounded-xl px-3.5 py-2.5 text-[#FAFAFA] focus:outline-none focus:border-[#A3FF4D]"
                  />
                </div>
                <div>
                  <label className="block text-[#A1A1AA] mb-1">GitHub URL</label>
                  <input
                    type="url"
                    value={form.githubUrl}
                    onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
                    className="w-full bg-[#060607] border border-[#2A2A2E] rounded-xl px-3.5 py-2.5 text-[#FAFAFA] focus:outline-none focus:border-[#A3FF4D]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-[#A1A1AA] mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                    className="w-full bg-[#060607] border border-[#2A2A2E] rounded-xl px-3.5 py-2.5 text-[#FAFAFA] focus:outline-none focus:border-[#A3FF4D]"
                  >
                    <option value="PUBLISHED">PUBLISHED</option>
                    <option value="DRAFT">DRAFT</option>
                  </select>
                </div>
                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="featured"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                    className="rounded border-[#2A2A2E] bg-[#060607] text-[#A3FF4D] focus:ring-[#A3FF4D]"
                  />
                  <label htmlFor="featured" className="text-[#FAFAFA] select-none cursor-pointer">
                    Feature on Homepage
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-6 border-t border-[#2A2A2E]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#2A2A2E] text-[#A1A1AA] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#A3FF4D] text-[#0A0A0B] font-bold hover:bg-[#b2ff66]"
                >
                  Save Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
