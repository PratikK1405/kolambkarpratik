import { useState } from 'react'
import { Mail, Phone, Send, CheckCircle2 } from 'lucide-react'
import { GithubIcon, LinkedinIcon } from './icons'
import { personalInfo } from '../data/portfolioData'

export function Contact() {
  const [formData, setFormData] = useState({ name: '', email: '', message: '' })
  const [isSubmitted, setIsSubmitted] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.name || !formData.email || !formData.message) return
    setIsSubmitted(true)
    setTimeout(() => {
      setIsSubmitted(false)
      setFormData({ name: '', email: '', message: '' })
    }, 4000)
  }

  return (
    <section id="contact" className="py-20 border-t border-white/5">
      <div className="max-w-4xl mx-auto px-6">
        
        <div className="relative bg-gradient-to-br from-slate-900/90 via-slate-900/60 to-indigo-950/40 border border-white/10 rounded-3xl p-8 sm:p-12 text-center overflow-hidden shadow-2xl shadow-indigo-950/40">
          {/* Top glow */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-32 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10">
            <span className="text-xs font-mono uppercase tracking-widest text-cyan-400 font-semibold mb-3 inline-block">
              Let's Connect
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white mb-4">
              Interested in working together?
            </h2>
            <p className="text-slate-300 text-sm sm:text-base max-w-xl mx-auto mb-10 leading-relaxed">
              I'm actively seeking backend and full-stack software engineering opportunities. Whether you have a project, an internship opening, or a question, my inbox is always open.
            </p>

            {/* Direct Contact Links */}
            <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 mb-10">
              <a
                href={`mailto:${personalInfo.email}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-indigo-600 border border-white/10 hover:border-indigo-600 text-slate-200 hover:text-white text-xs sm:text-sm font-medium transition-all duration-200 shadow-sm"
              >
                <Mail className="w-4 h-4 text-indigo-400 group-hover:text-white" />
                <span>{personalInfo.email}</span>
              </a>

              <a
                href={`tel:${personalInfo.phone.replace(/\s+/g, '')}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-indigo-600 border border-white/10 hover:border-indigo-600 text-slate-200 hover:text-white text-xs sm:text-sm font-medium transition-all duration-200 shadow-sm"
              >
                <Phone className="w-4 h-4 text-emerald-400" />
                <span>{personalInfo.phone}</span>
              </a>

              <a
                href={personalInfo.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-indigo-600 border border-white/10 hover:border-indigo-600 text-slate-200 hover:text-white text-xs sm:text-sm font-medium transition-all duration-200 shadow-sm"
              >
                <LinkedinIcon className="w-4 h-4 text-sky-400" />
                <span>LinkedIn</span>
              </a>

              <a
                href={personalInfo.github}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-indigo-600 border border-white/10 hover:border-indigo-600 text-slate-200 hover:text-white text-xs sm:text-sm font-medium transition-all duration-200 shadow-sm"
              >
                <GithubIcon className="w-4 h-4" />
                <span>GitHub</span>
              </a>
            </div>

            {/* Quick message form */}
            <form onSubmit={handleSubmit} className="max-w-md mx-auto text-left space-y-4">
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">Your Name</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Alex Smith"
                  className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 focus:border-indigo-500 focus:outline-none text-white text-sm placeholder:text-slate-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">Your Email</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="alex@company.com"
                  className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 focus:border-indigo-500 focus:outline-none text-white text-sm placeholder:text-slate-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">Message</label>
                <textarea
                  required
                  rows={3}
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  placeholder="Hi Pratik, I'd like to discuss an opportunity..."
                  className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 focus:border-indigo-500 focus:outline-none text-white text-sm placeholder:text-slate-500 transition-colors resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitted}
                className="w-full py-3 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-emerald-600 text-white font-semibold text-sm transition-all duration-200 shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitted ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Message Sent!</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Send Message</span>
                  </>
                )}
              </button>
            </form>

            <p className="mt-8 text-xs text-slate-500 font-mono">
              📍 Based in {personalInfo.location}
            </p>
          </div>
        </div>

      </div>
    </section>
  )
}
