import { Terminal } from 'lucide-react'
import { GithubIcon, LinkedinIcon } from './icons'
import { personalInfo } from '../data/portfolioData'

export function Hero() {
  return (
    <section id="about" className="pt-36 pb-20 md:pt-44 md:pb-28">
      <div className="max-w-6xl mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          
          {/* Hero text content */}
          <div className="lg:col-span-7 flex flex-col items-start">
            {/* Status badge */}
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold mb-6 shadow-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span>Seeking Backend / Full-Stack SDE Roles</span>
            </div>

            {/* Main title */}
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-tight mb-5">
              Hi, I'm{' '}
              <span className="bg-gradient-to-r from-indigo-400 via-sky-400 to-cyan-300 bg-clip-text text-transparent">
                {personalInfo.name}
              </span>
            </h1>

            {/* Subtitle / summary */}
            <p className="text-base sm:text-lg text-slate-300/90 leading-relaxed max-w-2xl mb-8">
              {personalInfo.shortBio}
            </p>

            {/* CTA Actions */}
            <div className="flex flex-wrap items-center gap-4 mb-12">
              <a
                href="#projects"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm transition-all duration-200 shadow-lg shadow-indigo-600/30 hover:-translate-y-0.5 active:translate-y-0"
              >
                <Terminal className="w-4 h-4" />
                <span>View Projects</span>
              </a>

              <a
                href={personalInfo.github}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-slate-200 font-medium text-sm transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0"
              >
                <GithubIcon className="w-4 h-4" />
                <span>GitHub</span>
              </a>

              <a
                href={personalInfo.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 text-slate-200 font-medium text-sm transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0"
              >
                <LinkedinIcon className="w-4 h-4 text-sky-400" />
                <span>LinkedIn</span>
              </a>
            </div>

            {/* Quick Metrics Cards */}
            <div className="w-full grid grid-cols-3 gap-4 pt-6 border-t border-white/10">
              {personalInfo.stats.map((stat, i) => (
                <div
                  key={i}
                  className="bg-slate-900/40 border border-white/5 hover:border-white/10 rounded-xl p-3.5 sm:p-4 transition-all"
                >
                  <div className="text-2xl sm:text-3xl font-extrabold font-mono text-white mb-0.5">
                    {stat.value}
                  </div>
                  <div className="text-xs uppercase tracking-wider font-semibold text-slate-400">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Hero Avatar Column */}
          <div className="lg:col-span-5 flex justify-center relative">
            {/* Glow backdrop */}
            <div className="absolute w-72 h-72 sm:w-80 sm:h-80 bg-indigo-500/25 rounded-full blur-3xl pointer-events-none" />
            
            {/* Morphing avatar frame */}
            <div className="relative z-10 w-64 h-64 sm:w-72 sm:h-72 p-1.5 rounded-[30%_70%_70%_30%/30%_30%_70%_70%] bg-gradient-to-tr from-indigo-500 via-cyan-400 to-emerald-400 animate-morph shadow-2xl shadow-indigo-950/60">
              <img
                src="/avatar.png"
                alt={personalInfo.name}
                className="w-full h-full object-cover rounded-[inherit] bg-slate-950"
                onError={(e) => {
                  // Fallback avatar if local image cannot load
                  e.currentTarget.src =
                    'https://images.unsplash.com/photo-1534972195531-a756b1126f24?w=500&auto=format&fit=crop&q=80'
                }}
              />
            </div>
          </div>

        </div>
      </div>
    </section>
  )
}
