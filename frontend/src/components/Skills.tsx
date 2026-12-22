import { Cpu } from 'lucide-react'
import { skillCategories } from '../data/portfolioData'

export function Skills() {
  return (
    <section id="skills" className="py-20 border-t border-white/5">
      <div className="max-w-6xl mx-auto px-6">
        
        {/* Section Header */}
        <div className="mb-12">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-cyan-400 mb-2 font-semibold">
            <Cpu className="w-3.5 h-3.5" />
            <span>Technical Competencies</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Skills &amp; Technologies
          </h2>
        </div>

        {/* Skills Category Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {skillCategories.map((cat, i) => (
            <div
              key={i}
              className="bg-slate-900/60 hover:bg-slate-900/80 border border-white/10 hover:border-indigo-500/40 rounded-2xl p-6 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 shadow-md shadow-black/20"
            >
              <div className="flex items-center gap-2.5 text-base font-bold text-white mb-5">
                <span className="text-xl" role="img" aria-hidden="true">
                  {cat.icon}
                </span>
                <span>{cat.title}</span>
              </div>

              <div className="flex flex-wrap gap-2">
                {cat.skills.map((skill, sIdx) => (
                  <span
                    key={sIdx}
                    className="text-xs font-medium px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/5 hover:border-white/20 transition-all cursor-default"
                  >
                    {skill}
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
