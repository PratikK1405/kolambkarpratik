import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, ArrowUpRight, ExternalLink } from 'lucide-react';
import { GithubIcon } from '../components/icons';
import { fetchApi } from '../lib/api';

interface Project {
  id: string;
  slug: string;
  title: string;
  summary: string;
  metrics?: string;
  tags?: { id: string; name: string; slug: string }[];
  featured?: boolean;
  liveUrl?: string;
  githubUrl?: string;
  viewCount?: number;
}

export function Projects() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [search, setSearch] = useState('');
  const [activeTag, setActiveTag] = useState<string>('all');

  useEffect(() => {
    fetchApi<Project[]>('/projects')
      .then((data) => {
        if (data && data.length > 0) {
          setProjects(data);
        } else {
          setProjects([
            {
              id: '1',
              slug: 'deskwise',
              title: 'Deskwise',
              summary: 'Privacy-first ticketing platform; multi-role RBAC; quantized 3 DistilBERT models to INT8 ONNX (−75% size, −30% latency); deterministic routing & SLA monitoring.',
              metrics: '⚡ -75% model size, -30% latency',
              tags: [{ id: '1', name: 'FastAPI', slug: 'fastapi' }, { id: '2', name: 'Python', slug: 'python' }, { id: '3', name: 'ONNX', slug: 'onnx' }, { id: '4', name: 'PostgreSQL', slug: 'postgres' }],
              featured: true,
              githubUrl: 'https://github.com/PratikK1405',
            },
            {
              id: '2',
              slug: 'iot-safety-device',
              title: 'IoT Personal Safety Device',
              summary: 'Real-time GPS tracking with emergency SMS alerts powered by SIM800L and NEO-6M, featuring highly optimized embedded firmware.',
              metrics: '📍 < 2.5s Emergency dispatch',
              tags: [{ id: '5', name: 'Arduino', slug: 'arduino' }, { id: '6', name: 'C/C++', slug: 'cpp' }, { id: '7', name: 'SIM800L', slug: 'sim800l' }],
              featured: true,
              githubUrl: 'https://github.com/PratikK1405',
            },
            {
              id: '3',
              slug: 'rideeasy',
              title: 'RideEasy',
              summary: 'Vehicle-booking platform with inventory workflows, dynamic role-based access control, session authentication, and automated reservation management.',
              metrics: '🚗 Multi-role fleet workflow',
              tags: [{ id: '8', name: 'PHP', slug: 'php' }, { id: '9', name: 'MySQL', slug: 'mysql' }, { id: '10', name: 'JavaScript', slug: 'js' }],
              featured: true,
              githubUrl: 'https://github.com/PratikK1405',
            },
          ]);
        }
      })
      .catch(() => {
        setProjects([
          {
            id: '1',
            slug: 'deskwise',
            title: 'Deskwise',
            summary: 'Privacy-first ticketing platform; multi-role RBAC; quantized 3 DistilBERT models to INT8 ONNX (−75% size, −30% latency); deterministic routing & SLA monitoring.',
            metrics: '⚡ -75% model size, -30% latency',
            tags: [{ id: '1', name: 'FastAPI', slug: 'fastapi' }, { id: '2', name: 'Python', slug: 'python' }],
            featured: true,
            githubUrl: 'https://github.com/PratikK1405',
          },
        ]);
      });
  }, []);

  const allTags = Array.from(
    new Set(projects.flatMap((p) => p.tags?.map((t) => t.name) || []))
  );

  const filteredProjects = projects.filter((p) => {
    const matchesSearch =
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.summary.toLowerCase().includes(search.toLowerCase());
    const matchesTag =
      activeTag === 'all' || p.tags?.some((t) => t.name.toLowerCase() === activeTag.toLowerCase());
    return matchesSearch && matchesTag;
  });

  return (
    <div className="pt-32 pb-24 max-w-6xl mx-auto px-6">
      {/* Header */}
      <div className="mb-12">
        <span className="text-xs font-mono text-[#A3FF4D] uppercase tracking-widest">.../ catalog /...</span>
        <h1 className="text-4xl sm:text-6xl font-black text-[#FAFAFA] font-['Space_Grotesk'] tracking-tight mt-1 mb-4">
          All Projects
        </h1>
        <p className="text-base text-[#A1A1AA] max-w-xl">
          Detailed case studies and engineering solutions spanning backend microservices, embedded firmware, and machine learning pipelines.
        </p>
      </div>

      {/* Filter and Search Bar (Design.md §11.3) */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between p-4 rounded-2xl glass-panel mb-10 border-[#2A2A2E]">
        {/* Search Input */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="grep project..."
            className="w-full bg-[#060607] border border-[#2A2A2E] rounded-xl pl-10 pr-4 py-2 text-xs font-mono text-[#FAFAFA] placeholder:text-[#A1A1AA]/60 focus:outline-none focus:border-[#A3FF4D]/60 focus:ring-1 focus:ring-[#A3FF4D]/30"
          />
        </div>

        {/* Tag Filters */}
        <div className="flex flex-wrap gap-1.5 w-full md:w-auto">
          <button
            type="button"
            onClick={() => setActiveTag('all')}
            className={`px-3 py-1.5 text-xs font-mono rounded-lg transition-all ${
              activeTag === 'all'
                ? 'bg-[#A3FF4D] text-[#0A0A0B] font-bold shadow-sm'
                : 'bg-[#151517] text-[#A1A1AA] border border-[#2A2A2E] hover:text-[#FAFAFA]'
            }`}
          >
            All
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setActiveTag(tag)}
              className={`px-3 py-1.5 text-xs font-mono rounded-lg transition-all ${
                activeTag === tag
                  ? 'bg-[#A3FF4D] text-[#0A0A0B] font-bold shadow-sm'
                  : 'bg-[#151517] text-[#A1A1AA] border border-[#2A2A2E] hover:text-[#FAFAFA]'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {/* Projects Grid */}
      {filteredProjects.length === 0 ? (
        <div className="text-center py-20 rounded-2xl border border-dashed border-[#2A2A2E] p-8">
          <p className="text-sm font-mono text-[#A1A1AA]">No matching projects found for "{search}".</p>
          <button
            onClick={() => {
              setSearch('');
              setActiveTag('all');
            }}
            className="mt-4 px-4 py-2 text-xs font-mono text-[#A3FF4D] border border-[#A3FF4D]/30 rounded-lg hover:bg-[#A3FF4D]/10"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filteredProjects.map((project, idx) => (
            <div
              key={project.id || idx}
              className="rounded-2xl bg-[#151517] border border-[#2A2A2E] p-6 card-3d flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-mono text-[#A1A1AA]">0{idx + 1}</span>
                  {project.featured && (
                    <span className="text-[10px] font-mono uppercase bg-[#A3FF4D]/15 text-[#A3FF4D] px-2 py-0.5 rounded-full border border-[#A3FF4D]/30">
                      Featured
                    </span>
                  )}
                </div>

                <h3 className="text-xl font-bold text-[#FAFAFA] font-['Space_Grotesk'] group-hover:text-[#A3FF4D] transition-colors mb-2">
                  {project.title}
                </h3>

                <p className="text-sm text-[#A1A1AA] leading-relaxed mb-4">
                  {project.summary}
                </p>

                {project.metrics && (
                  <div className="mb-4 text-xs font-mono text-[#A3FF4D] bg-[#A3FF4D]/10 px-3 py-1.5 rounded-lg border border-[#A3FF4D]/20">
                    {project.metrics}
                  </div>
                )}
              </div>

              <div>
                <div className="flex flex-wrap gap-1.5 mb-6">
                  {project.tags?.map((t) => (
                    <span
                      key={t.id}
                      className="text-[10px] font-mono text-[#A1A1AA] bg-[#060607] px-2 py-1 rounded-md border border-[#2A2A2E]"
                    >
                      {t.name}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-[#2A2A2E]/60">
                  <Link
                    to={`/projects/${project.slug}`}
                    className="text-xs font-mono text-[#FAFAFA] hover:text-[#A3FF4D] flex items-center gap-1 font-semibold"
                  >
                    <span>View Case Study</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>

                  <div className="flex items-center gap-2">
                    {project.liveUrl && (
                      <a
                        href={project.liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#A1A1AA] hover:text-[#A3FF4D] transition-colors"
                        title="Live Site"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                    {project.githubUrl && (
                      <a
                        href={project.githubUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors"
                        title="Source Code"
                      >
                        <GithubIcon className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
