import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Mail, Database, Server, Cpu, Layers } from 'lucide-react';
import { GithubIcon, LinkedinIcon } from '../components/icons';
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

export function Home() {
  const [projects, setProjects] = useState<Project[]>([]);

  useEffect(() => {
    fetchApi<Project[]>('/projects?pageSize=3')
      .then((data) => {
        if (data && data.length > 0) {
          setProjects(data);
        } else {
          // Fallback initial data per PRD §4.4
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
            tags: [{ id: '1', name: 'FastAPI', slug: 'fastapi' }, { id: '2', name: 'Python', slug: 'python' }, { id: '3', name: 'ONNX', slug: 'onnx' }, { id: '4', name: 'PostgreSQL', slug: 'postgres' }],
            featured: true,
            githubUrl: 'https://github.com/PratikK1405',
          },
        ]);
      });
  }, []);

  return (
    <div className="relative overflow-hidden pt-28 pb-20">
      {/* 3D Ambient Orbit Rings (docs/Design.md §8 & §9) */}
      <div className="absolute top-12 right-0 -mr-40 pointer-events-none opacity-30 select-none z-0">
        <div className="w-[580px] h-[580px] rounded-full border border-[#2A2A2E] animate-spin-slow flex items-center justify-center">
          <div className="w-[420px] h-[420px] rounded-full border border-dashed border-[#A3FF4D]/30 animate-spin-reverse-slow flex items-center justify-center">
            <div className="w-[260px] h-[260px] rounded-full border border-[#2A2A2E]" />
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 relative z-10">
        {/* HERO SECTION */}
        <section className="min-h-[75vh] flex flex-col justify-center">
          {/* Eyebrow */}
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#151517] border border-[#2A2A2E] text-xs font-mono text-[#A3FF4D] w-fit mb-6 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-[#A3FF4D] animate-ping" />
            <span>.../ hello-world /...</span>
          </div>

          {/* Oversized 3D Display Headline */}
          <div className="space-y-1 mb-8">
            <h1 className="text-4xl sm:text-6xl md:text-8xl font-black text-[#FAFAFA] tracking-tighter leading-[0.95] font-['Space_Grotesk']">
              Backend-Leaning
            </h1>
            <h1 className="text-4xl sm:text-6xl md:text-8xl font-black text-transparent bg-clip-text bg-gradient-to-r from-[#A3FF4D] via-[#b2ff66] to-[#FAFAFA] tracking-tighter leading-[0.95] font-['Space_Grotesk'] sm:text-right">
              Full-Stack Engineer
            </h1>
          </div>

          {/* Lead Bio */}
          <p className="max-w-2xl text-base sm:text-xl text-[#A1A1AA] leading-relaxed mb-10">
            Computer Engineering undergrad building multi-tenant APIs, CASL access control systems, and ML-powered services using <span className="text-[#FAFAFA] font-medium">NestJS</span>, <span className="text-[#FAFAFA] font-medium">FastAPI</span>, and <span className="text-[#FAFAFA] font-medium">PostgreSQL</span>.
          </p>

          {/* Action Row */}
          <div className="flex flex-wrap items-center gap-4 mb-14">
            <Link
              to="/projects"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#A3FF4D] text-[#0A0A0B] font-bold text-sm hover:bg-[#b2ff66] transition-all shadow-[0_0_28px_rgba(163,255,77,0.3)] hover:scale-105 active:scale-95"
            >
              <span>View Projects</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>

            <Link
              to="/about"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#151517] border border-[#2A2A2E] text-[#FAFAFA] font-medium text-sm hover:border-[#424248] hover:bg-[#202024] transition-all"
            >
              <span>About &amp; Resume</span>
            </Link>

            {/* Social Links Pills */}
            <div className="flex items-center gap-2.5 ml-auto sm:ml-0">
              <a
                href="https://github.com/PratikK1405"
                target="_blank"
                rel="noreferrer"
                className="w-11 h-11 rounded-full bg-[#151517] border border-[#2A2A2E] flex items-center justify-center text-[#A1A1AA] hover:text-[#A3FF4D] hover:border-[#A3FF4D]/40 transition-all hover:scale-105"
                title="GitHub"
              >
                <GithubIcon className="w-4 h-4" />
              </a>
              <a
                href="https://linkedin.com/in/pratikkolambkar"
                target="_blank"
                rel="noreferrer"
                className="w-11 h-11 rounded-full bg-[#151517] border border-[#2A2A2E] flex items-center justify-center text-[#A1A1AA] hover:text-[#A3FF4D] hover:border-[#A3FF4D]/40 transition-all hover:scale-105"
                title="LinkedIn"
              >
                <LinkedinIcon className="w-4 h-4" />
              </a>
              <a
                href="mailto:kolambkarpratik05@gmail.com"
                className="w-11 h-11 rounded-full bg-[#151517] border border-[#2A2A2E] flex items-center justify-center text-[#A1A1AA] hover:text-[#A3FF4D] hover:border-[#A3FF4D]/40 transition-all hover:scale-105"
                title="Email"
              >
                <Mail className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* STATS BAR (docs/Design.md §11.1) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 rounded-2xl glass-panel border-[#2A2A2E]">
            <div className="text-center p-3 border-r border-[#2A2A2E]/50 last:border-none">
              <div className="text-2xl sm:text-3xl font-black text-[#A3FF4D] font-['Space_Grotesk']">2+</div>
              <div className="text-[11px] font-mono text-[#A1A1AA] uppercase tracking-wider mt-1">Internships</div>
            </div>
            <div className="text-center p-3 sm:border-r border-[#2A2A2E]/50">
              <div className="text-2xl sm:text-3xl font-black text-[#FAFAFA] font-['Space_Grotesk']">3+</div>
              <div className="text-[11px] font-mono text-[#A1A1AA] uppercase tracking-wider mt-1">Shipped Projects</div>
            </div>
            <div className="text-center p-3 border-r border-[#2A2A2E]/50">
              <div className="text-2xl sm:text-3xl font-black text-[#A3FF4D] font-['Space_Grotesk']">8.52</div>
              <div className="text-[11px] font-mono text-[#A1A1AA] uppercase tracking-wider mt-1">CGPA / 10</div>
            </div>
            <div className="text-center p-3">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A3FF4D] bg-[#A3FF4D]/10 px-2.5 py-1 rounded-full border border-[#A3FF4D]/30">
                <span className="w-2 h-2 rounded-full bg-[#A3FF4D] animate-pulse" />
                Active
              </div>
              <div className="text-[11px] font-mono text-[#A1A1AA] uppercase tracking-wider mt-1">Open to Roles</div>
            </div>
          </div>
        </section>

        {/* FEATURED PROJECTS (3D Perspective Cards) */}
        <section className="py-24">
          <div className="flex items-end justify-between mb-12">
            <div>
              <span className="text-xs font-mono text-[#A3FF4D] uppercase tracking-widest">.../ work /...</span>
              <h2 className="text-3xl sm:text-5xl font-black text-[#FAFAFA] font-['Space_Grotesk'] tracking-tight mt-1">
                Featured Projects
              </h2>
            </div>
            <Link
              to="/projects"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono text-[#A3FF4D] hover:underline"
            >
              <span>View all projects</span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {projects.map((project, idx) => (
              <div
                key={project.id || idx}
                className="group relative rounded-2xl bg-[#151517] border border-[#2A2A2E] p-6 card-3d flex flex-col justify-between"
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

                  <p className="text-sm text-[#A1A1AA] leading-relaxed mb-4 line-clamp-3">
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
                    {project.tags?.slice(0, 4).map((t) => (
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
                      className="text-xs font-mono text-[#FAFAFA] group-hover:text-[#A3FF4D] flex items-center gap-1 font-semibold"
                    >
                      <span>Case Study</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>

                    {project.githubUrl && (
                      <a
                        href={project.githubUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors"
                        title="GitHub Repo"
                      >
                        <GithubIcon className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* SKILLS PREVIEW */}
        <section className="py-16">
          <div className="mb-12">
            <span className="text-xs font-mono text-[#A3FF4D] uppercase tracking-widest">.../ stack /...</span>
            <h2 className="text-3xl sm:text-5xl font-black text-[#FAFAFA] font-['Space_Grotesk'] tracking-tight mt-1">
              Technical Arsenal
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="rounded-2xl bg-[#151517] border border-[#2A2A2E] p-6 card-3d-subtle">
              <div className="w-10 h-10 rounded-xl bg-[#A3FF4D]/10 border border-[#A3FF4D]/30 flex items-center justify-center text-[#A3FF4D] mb-4">
                <Server className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#FAFAFA] font-['Space_Grotesk'] mb-3">Backend</h3>
              <p className="text-xs font-mono text-[#A1A1AA] leading-relaxed">
                Node.js · NestJS · Express.js · FastAPI · PHP · REST APIs · Microservices · CASL RBAC
              </p>
            </div>

            <div className="rounded-2xl bg-[#151517] border border-[#2A2A2E] p-6 card-3d-subtle">
              <div className="w-10 h-10 rounded-xl bg-[#A3FF4D]/10 border border-[#A3FF4D]/30 flex items-center justify-center text-[#A3FF4D] mb-4">
                <Database className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#FAFAFA] font-['Space_Grotesk'] mb-3">Databases &amp; Cloud</h3>
              <p className="text-xs font-mono text-[#A1A1AA] leading-relaxed">
                PostgreSQL · MySQL · Supabase · Neon · Prisma ORM · Docker · Redis
              </p>
            </div>

            <div className="rounded-2xl bg-[#151517] border border-[#2A2A2E] p-6 card-3d-subtle">
              <div className="w-10 h-10 rounded-xl bg-[#A3FF4D]/10 border border-[#A3FF4D]/30 flex items-center justify-center text-[#A3FF4D] mb-4">
                <Cpu className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#FAFAFA] font-['Space_Grotesk'] mb-3">AI / ML &amp; Edge</h3>
              <p className="text-xs font-mono text-[#A1A1AA] leading-relaxed">
                DistilBERT · ONNX Runtime · INT8 Quantization · Arduino C++ · SIM800L IoT
              </p>
            </div>

            <div className="rounded-2xl bg-[#151517] border border-[#2A2A2E] p-6 card-3d-subtle">
              <div className="w-10 h-10 rounded-xl bg-[#A3FF4D]/10 border border-[#A3FF4D]/30 flex items-center justify-center text-[#A3FF4D] mb-4">
                <Layers className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-[#FAFAFA] font-['Space_Grotesk'] mb-3">Frontend</h3>
              <p className="text-xs font-mono text-[#A1A1AA] leading-relaxed">
                React.js · TypeScript · Tailwind CSS · React Native · TanStack Query
              </p>
            </div>
          </div>
        </section>

        {/* EXPERIENCE TIMELINE */}
        <section className="py-16">
          <div className="mb-10">
            <span className="text-xs font-mono text-[#A3FF4D] uppercase tracking-widest">.../ experience /...</span>
            <h2 className="text-3xl sm:text-5xl font-black text-[#FAFAFA] font-['Space_Grotesk'] tracking-tight mt-1">
              Work History
            </h2>
          </div>

          <div className="space-y-4">
            <div className="p-6 rounded-2xl bg-[#151517] border border-[#2A2A2E] card-3d-subtle flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="md:w-1/4">
                <span className="text-xs font-mono text-[#A3FF4D]">Feb 2026 – Present</span>
                <h4 className="text-xl font-bold text-[#FAFAFA] font-['Space_Grotesk'] mt-1">S3C Labs</h4>
                <span className="text-xs text-[#A1A1AA]">Software Engineering Intern</span>
              </div>
              <div className="md:w-3/4">
                <p className="text-sm text-[#A1A1AA] leading-relaxed mb-3">
                  Engineered multi-tenant ERP backend (NestJS, Prisma, PostgreSQL) with tenant isolation, CASL RBAC, dual-token auth, and idempotent grading engine. Built offline-first React Native fuel tracking application.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {['NestJS', 'Prisma', 'PostgreSQL', 'CASL', 'React Native'].map((b) => (
                    <span key={b} className="text-[10px] font-mono text-slate-300 bg-[#060607] px-2 py-0.5 rounded border border-[#2A2A2E]">
                      {b}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-[#151517] border border-[#2A2A2E] card-3d-subtle flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="md:w-1/4">
                <span className="text-xs font-mono text-[#A3FF4D]">Aug 2026 – Oct 2026</span>
                <h4 className="text-xl font-bold text-[#FAFAFA] font-['Space_Grotesk'] mt-1">Persistent Systems</h4>
                <span className="text-xs text-[#A1A1AA]">Software Engineering Intern</span>
              </div>
              <div className="md:w-3/4">
                <p className="text-sm text-[#A1A1AA] leading-relaxed mb-3">
                  Designed backend microservices and RBAC; automated SLA workflows; built responsive React frontend; optimized AI models for CPU inference with INT8 quantization.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {['React', 'FastAPI', 'ONNX', 'DistilBERT', 'RBAC'].map((b) => (
                    <span key={b} className="text-[10px] font-mono text-slate-300 bg-[#060607] px-2 py-0.5 rounded border border-[#2A2A2E]">
                      {b}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CTA BAND */}
        <section className="py-20">
          <div className="rounded-3xl p-8 sm:p-14 bg-gradient-to-br from-[#151517] to-[#0A0A0B] border border-[#2A2A2E] relative overflow-hidden text-center shadow-2xl">
            <div className="absolute top-0 right-0 w-80 h-80 bg-[#A3FF4D]/5 rounded-full blur-3xl pointer-events-none" />
            <span className="text-xs font-mono text-[#A3FF4D] uppercase tracking-widest">.../ connect /...</span>
            <h2 className="text-3xl sm:text-5xl font-black text-[#FAFAFA] font-['Space_Grotesk'] tracking-tight mt-2 mb-4">
              Let's build something exceptional together.
            </h2>
            <p className="max-w-xl mx-auto text-sm sm:text-base text-[#A1A1AA] mb-8">
              Open to SDE internships, full-time engineering roles, and challenging systems problems.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Link
                to="/contact"
                className="px-8 py-3.5 rounded-full bg-[#A3FF4D] text-[#0A0A0B] font-bold text-sm hover:bg-[#b2ff66] transition-all shadow-[0_0_24px_rgba(163,255,77,0.3)] hover:scale-105"
              >
                Send Message
              </Link>
              <a
                href="mailto:kolambkarpratik05@gmail.com"
                className="px-6 py-3.5 rounded-full bg-[#060607] border border-[#2A2A2E] text-sm text-[#FAFAFA] font-mono hover:border-[#424248]"
              >
                kolambkarpratik05@gmail.com
              </a>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
