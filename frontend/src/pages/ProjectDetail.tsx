import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, ExternalLink, Eye, ShieldCheck, CheckCircle2, AlertTriangle, Compass } from 'lucide-react';
import { GithubIcon } from '../components/icons';
import { fetchApi } from '../lib/api';

interface ProjectDetailData {
  id: string;
  slug: string;
  title: string;
  summary: string;
  problem?: string;
  approach?: string;
  challenges?: string;
  outcome?: string;
  metrics?: string;
  liveUrl?: string;
  githubUrl?: string;
  viewCount?: number;
  tags?: { id: string; name: string }[];
}

export function ProjectDetail() {
  const { slug } = useParams<{ slug: string }>();
  const [project, setProject] = useState<ProjectDetailData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;

    // Fire-and-forget view count increment per Architecture.md §12
    fetchApi(`/projects/${slug}/view`, { method: 'POST' }).catch(() => {});

    fetchApi<ProjectDetailData>(`/projects/${slug}`)
      .then((data) => setProject(data))
      .catch(() => {
        if (slug === 'deskwise') {
          setProject({
            id: '1',
            slug: 'deskwise',
            title: 'Deskwise — Privacy-First Ticketing Platform',
            summary: 'Privacy-first ticketing platform with FastAPI, React and multi-role RBAC with INT8 ONNX quantized models.',
            metrics: '⚡ INT8 Quantization: -75% model size, -30% inference latency',
            problem: 'Modern enterprise support desks often forward raw, un-redacted PII to cloud ML providers, exposing customer communications to regulatory non-compliance and vendor lock-in. Existing on-premise NLP classifiers required heavy GPU infrastructure that drove up hosting costs.',
            approach: 'Designed an asynchronous FastAPI backend integrated with local INT8 ONNX Runtime models for DistilBERT ticket classification. Implemented hierarchical CASL role-based access control, isolating sensitive ticket payloads while routing issues based on SLA rules.',
            challenges: 'Balancing token classification accuracy while running strictly on CPU instances with minimal memory footprint. Handled by quantizing dynamic PyTorch tensors to INT8 and profiling latency across concurrent requests.',
            outcome: 'Achieved 75% reduction in model weight storage and reduced inference latency by 30% compared to baseline float32, serving classification in under 45ms per request on lightweight CPU containers.',
            githubUrl: 'https://github.com/PratikK1405',
            viewCount: 215,
            tags: [{ id: '1', name: 'FastAPI' }, { id: '2', name: 'Python' }, { id: '3', name: 'ONNX' }, { id: '4', name: 'DistilBERT' }, { id: '5', name: 'PostgreSQL' }],
          });
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="pt-36 pb-24 text-center max-w-4xl mx-auto px-6">
        <div className="inline-block w-8 h-8 rounded-full border-2 border-[#A3FF4D] border-t-transparent animate-spin mb-4" />
        <p className="font-mono text-xs text-[#A1A1AA]">Loading case study...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="pt-36 pb-24 text-center max-w-4xl mx-auto px-6">
        <h2 className="text-2xl font-bold font-['Space_Grotesk'] text-white mb-2">Project Not Found</h2>
        <p className="text-sm font-mono text-[#A1A1AA] mb-6">The requested case study could not be loaded.</p>
        <Link to="/projects" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#151517] text-xs font-mono text-[#A3FF4D] border border-[#2A2A2E]">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to all projects</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="pt-32 pb-24 max-w-4xl mx-auto px-6">
      {/* Back link */}
      <Link
        to="/projects"
        className="inline-flex items-center gap-2 text-xs font-mono text-[#A1A1AA] hover:text-[#A3FF4D] transition-colors mb-8"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>.../ back to catalog</span>
      </Link>

      {/* Case Study Header (Design.md §11.4) */}
      <div className="mb-10">
        <div className="flex items-center gap-3 mb-3">
          <span className="text-xs font-mono text-[#A3FF4D] uppercase tracking-wider">Case Study</span>
          {project.viewCount !== undefined && (
            <span className="flex items-center gap-1 text-[11px] font-mono text-[#A1A1AA] bg-[#151517] px-2.5 py-0.5 rounded-full border border-[#2A2A2E]">
              <Eye className="w-3 h-3 text-[#A3FF4D]" />
              {project.viewCount} views
            </span>
          )}
        </div>

        <h1 className="text-3xl sm:text-5xl font-black text-[#FAFAFA] font-['Space_Grotesk'] tracking-tight mb-4">
          {project.title}
        </h1>

        <p className="text-lg text-[#A1A1AA] leading-relaxed mb-6">
          {project.summary}
        </p>

        {project.metrics && (
          <div className="p-4 rounded-xl bg-[#A3FF4D]/10 border border-[#A3FF4D]/25 font-mono text-sm text-[#A3FF4D] flex items-center gap-2 mb-6">
            <span>{project.metrics}</span>
          </div>
        )}

        {/* Tags and Links */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#2A2A2E]">
          <div className="flex flex-wrap gap-2">
            {project.tags?.map((t, idx) => (
              <span key={idx} className="text-xs font-mono text-slate-300 bg-[#151517] px-3 py-1 rounded-full border border-[#2A2A2E]">
                {t.name}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-3">
            {project.githubUrl && (
              <a
                href={project.githubUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#151517] border border-[#2A2A2E] text-xs font-mono text-[#FAFAFA] hover:border-[#A3FF4D]/50 transition-all hover:scale-105"
              >
                <GithubIcon className="w-4 h-4" />
                <span>Source</span>
              </a>
            )}
            {project.liveUrl && (
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#A3FF4D] text-[#0A0A0B] font-bold text-xs font-mono hover:bg-[#b2ff66] transition-all hover:scale-105"
              >
                <span>Live Demo</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Structured Case Study Sections */}
      <div className="space-y-8 mt-12">
        {project.problem && (
          <div className="p-8 rounded-2xl bg-[#151517] border border-[#2A2A2E] card-3d-subtle">
            <div className="flex items-center gap-2 text-xs font-mono text-[#A3FF4D] uppercase tracking-wider mb-2">
              <AlertTriangle className="w-4 h-4" />
              <span>01 / The Problem</span>
            </div>
            <h3 className="text-xl font-bold text-[#FAFAFA] font-['Space_Grotesk'] mb-3">Context &amp; Constraints</h3>
            <p className="text-sm text-[#A1A1AA] leading-relaxed whitespace-pre-line">{project.problem}</p>
          </div>
        )}

        {project.approach && (
          <div className="p-8 rounded-2xl bg-[#151517] border border-[#2A2A2E] card-3d-subtle">
            <div className="flex items-center gap-2 text-xs font-mono text-[#A3FF4D] uppercase tracking-wider mb-2">
              <Compass className="w-4 h-4" />
              <span>02 / The Approach</span>
            </div>
            <h3 className="text-xl font-bold text-[#FAFAFA] font-['Space_Grotesk'] mb-3">Architecture &amp; Strategy</h3>
            <p className="text-sm text-[#A1A1AA] leading-relaxed whitespace-pre-line">{project.approach}</p>
          </div>
        )}

        {project.challenges && (
          <div className="p-8 rounded-2xl bg-[#151517] border border-[#2A2A2E] card-3d-subtle">
            <div className="flex items-center gap-2 text-xs font-mono text-[#A3FF4D] uppercase tracking-wider mb-2">
              <ShieldCheck className="w-4 h-4" />
              <span>03 / Technical Challenges</span>
            </div>
            <h3 className="text-xl font-bold text-[#FAFAFA] font-['Space_Grotesk'] mb-3">Hard Trade-offs &amp; Edge Cases</h3>
            <p className="text-sm text-[#A1A1AA] leading-relaxed whitespace-pre-line">{project.challenges}</p>
          </div>
        )}

        {project.outcome && (
          <div className="p-8 rounded-2xl bg-[#151517] border border-[#2A2A2E] card-3d-subtle">
            <div className="flex items-center gap-2 text-xs font-mono text-[#A3FF4D] uppercase tracking-wider mb-2">
              <CheckCircle2 className="w-4 h-4 text-[#A3FF4D]" />
              <span>04 / Measured Outcome</span>
            </div>
            <h3 className="text-xl font-bold text-[#FAFAFA] font-['Space_Grotesk'] mb-3">Quantifiable Impact</h3>
            <p className="text-sm text-[#A1A1AA] leading-relaxed whitespace-pre-line">{project.outcome}</p>
          </div>
        )}
      </div>

      {/* Footer Navigation */}
      <div className="mt-14 pt-8 border-t border-[#2A2A2E] flex justify-between items-center">
        <Link to="/projects" className="text-xs font-mono text-[#A1A1AA] hover:text-[#A3FF4D] flex items-center gap-1.5">
          <ArrowLeft className="w-4 h-4" />
          <span>All Projects</span>
        </Link>
        <Link to="/contact" className="text-xs font-mono text-[#A3FF4D] hover:underline flex items-center gap-1.5">
          <span>Discuss this project</span>
          <ArrowUpRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
