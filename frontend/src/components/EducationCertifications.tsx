import { GraduationCap, Award } from 'lucide-react'
import { educations, certifications } from '../data/portfolioData'

export function EducationCertifications() {
  return (
    <section id="education" className="py-20 border-t border-white/5">
      <div className="max-w-6xl mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          
          {/* Education Column */}
          <div className="lg:col-span-7">
            <div className="mb-10">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-cyan-400 mb-2 font-semibold">
                <GraduationCap className="w-4 h-4" />
                <span>Academics</span>
              </div>
              <h2 className="text-3xl font-extrabold tracking-tight text-white">
                Education
              </h2>
            </div>

            <div className="relative pl-6 space-y-8 border-l-2 border-indigo-500/20">
              {educations.map((edu, idx) => (
                <div key={idx} className="relative group">
                  {/* Glowing dot */}
                  <span className="absolute -left-[31px] top-1.5 w-3 h-3 rounded-full bg-indigo-500 ring-4 ring-slate-950 group-hover:ring-indigo-500/30 transition-all" />

                  <h3 className="text-lg font-bold text-white group-hover:text-indigo-300 transition-colors">
                    {edu.degree}
                  </h3>
                  <p className="text-sm text-slate-400 mt-0.5 mb-2">
                    {edu.institution}
                  </p>
                  <div className="flex items-center gap-2 text-xs font-mono text-slate-500">
                    <span>{edu.period}</span>
                    <span>•</span>
                    <span className="text-emerald-400 font-semibold px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20">
                      {edu.score}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Certifications Column */}
          <div className="lg:col-span-5">
            <div className="mb-10">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-cyan-400 mb-2 font-semibold">
                <Award className="w-4 h-4" />
                <span>Continuous Learning</span>
              </div>
              <h2 className="text-3xl font-extrabold tracking-tight text-white">
                Certifications
              </h2>
            </div>

            <div className="flex flex-col gap-4">
              {certifications.map((cert, idx) => (
                <div
                  key={idx}
                  className="bg-slate-900/60 hover:bg-slate-900/80 border border-white/10 hover:border-indigo-500/40 rounded-xl p-5 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 shadow-md shadow-black/20"
                >
                  <h3 className="text-base font-bold text-white mb-1">
                    {cert.name}
                  </h3>
                  <div className="text-xs font-mono text-indigo-400 mb-2.5">
                    {cert.issuer} • {cert.year}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {cert.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>
    </section>
  )
}
