import { Briefcase, Calendar } from 'lucide-react'
import { experiences } from '../data/portfolioData'

export function Experience() {
  return (
    <section id="experience" className="py-20 border-t border-white/5">
      <div className="max-w-6xl mx-auto px-6">
        
        {/* Section Header */}
        <div className="mb-12">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-cyan-400 mb-2 font-semibold">
            <Briefcase className="w-3.5 h-3.5" />
            <span>Career History</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Work Experience
          </h2>
        </div>

        {/* Experience List */}
        <div className="flex flex-col gap-6">
          {experiences.map((exp) => (
            <div
              key={exp.id}
              className="group relative bg-slate-900/60 hover:bg-slate-900/90 border border-white/10 hover:border-indigo-500/50 rounded-2xl p-6 sm:p-8 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 shadow-lg shadow-black/20"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="text-xl font-bold text-white group-hover:text-indigo-300 transition-colors">
                    {exp.role}
                  </h3>
                  <span className="text-indigo-400 font-semibold text-base">
                    {exp.company}
                  </span>
                </div>

                <div className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-400 bg-white/5 border border-white/10 px-3.5 py-1.5 rounded-full w-fit">
                  <Calendar className="w-3.5 h-3.5 text-slate-500" />
                  <span>{exp.period}</span>
                </div>
              </div>

              <p className="text-slate-300 text-sm sm:text-base leading-relaxed mb-6">
                {exp.description}
              </p>

              {/* Badges */}
              <div className="flex flex-wrap gap-2">
                {exp.badges.map((badge, idx) => (
                  <span
                    key={idx}
                    className="text-xs font-mono font-medium px-2.5 py-1 rounded-md bg-indigo-500/10 text-indigo-300 border border-indigo-500/20"
                  >
                    {badge}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  )
}
