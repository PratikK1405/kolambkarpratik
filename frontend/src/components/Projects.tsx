import { useState } from 'react'
import { FolderGit2, ExternalLink, Zap } from 'lucide-react'
import { GithubIcon } from './icons'
import { projects } from '../data/portfolioData'

export function Projects() {
  const [activeCategory, setActiveCategory] = useState<'all' | 'ml' | 'iot' | 'web'>('all')

  const filterTabs = [
    { label: 'All Projects', value: 'all' },
    { label: 'AI / Machine Learning', value: 'ml' },
    { label: 'IoT & Embedded', value: 'iot' },
    { label: 'Full-Stack Web', value: 'web' },
  ] as const

  const filteredProjects =
    activeCategory === 'all'
      ? projects
      : projects.filter((p) => p.category === activeCategory)

  return (
    <section id="projects" className="py-20 border-t border-white/5">
      <div className="max-w-6xl mx-auto px-6">
        
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-8">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-cyan-400 mb-2 font-semibold">
              <FolderGit2 className="w-3.5 h-3.5" />
              <span>Portfolio Work</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Featured Projects
            </h2>
          </div>

          {/* Filter Tabs */}
          <div className="flex flex-wrap gap-2">
            {filterTabs.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setActiveCategory(tab.value)}
                className={`text-xs font-semibold px-4 py-2 rounded-full transition-all duration-200 cursor-pointer ${
                  activeCategory === tab.value
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 border border-white/5'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Projects Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map((project) => (
            <div
              key={project.id}
              className="group flex flex-col justify-between bg-slate-900/60 hover:bg-slate-900/90 border border-white/10 hover:border-indigo-500/50 rounded-2xl p-6 sm:p-7 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1.5 shadow-xl shadow-black/30"
            >
              <div>
                {/* Category tag */}
                <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-400 font-semibold mb-2">
                  {project.tag}
                </div>

                {/* Title */}
                <h3 className="text-xl font-bold text-white group-hover:text-indigo-300 transition-colors mb-3">
                  {project.name}
                </h3>

                {/* Description */}
                <p className="text-slate-300/90 text-sm leading-relaxed mb-4">
                  {project.description}
                </p>

                {/* Key metric badge */}
                <div className="flex items-center gap-2 bg-cyan-950/40 border-l-2 border-cyan-400 px-3 py-2 rounded-r-lg text-xs font-mono text-cyan-200 mb-6">
                  <Zap className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>{project.metric}</span>
                </div>
              </div>

              {/* Bottom section: Badges & Links */}
              <div>
                <div className="flex flex-wrap gap-1.5 mb-5">
                  {project.badges.map((badge, idx) => (
                    <span
                      key={idx}
                      className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/5 text-slate-300 border border-white/10"
                    >
                      {badge}
                    </span>
                  ))}
                </div>

                <div className="pt-4 border-t border-white/10 flex items-center justify-between">
                  {project.githubUrl && (
                    <a
                      href={project.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
                    >
                      <GithubIcon className="w-4 h-4" />
                      <span>Source Code</span>
                    </a>
                  )}

                  {project.liveUrl && (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-400 hover:text-indigo-300 transition-colors"
                    >
                      <span>Live Demo</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

            </div>
          ))}
        </div>

      </div>
    </section>
  )
}
