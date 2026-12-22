import { useState } from 'react';
import { Send, CheckCircle2, AlertCircle, ArrowUpRight } from 'lucide-react';
import { GithubIcon, LinkedinIcon } from '../components/icons';
import { fetchApi } from '../lib/api';

export function Contact() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    message: '',
    website: '', // Honeypot
  });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      await fetchApi('/contact', {
        method: 'POST',
        body: JSON.stringify(formData),
      });
      setSuccess(true);
      setFormData({ name: '', email: '', message: '', website: '' });
    } catch (err: any) {
      setError(err.message || 'Failed to send message. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pt-32 pb-24 max-w-4xl mx-auto px-6">
      <div className="mb-12 text-center">
        <span className="text-xs font-mono text-[#A3FF4D] uppercase tracking-widest">.../ get-in-touch /...</span>
        <h1 className="text-4xl sm:text-6xl font-black text-[#FAFAFA] font-['Space_Grotesk'] tracking-tight mt-1 mb-4">
          Let's Start a Conversation
        </h1>
        <p className="text-base text-[#A1A1AA] max-w-lg mx-auto">
          Have an engineering opportunity, a systems question, or want to collaborate? Send a message directly to my inbox.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
        {/* Contact Info Pills */}
        <div className="space-y-4">
          <div className="p-6 rounded-2xl bg-[#151517] border border-[#2A2A2E] card-3d-subtle">
            <span className="text-[10px] font-mono text-[#A1A1AA] uppercase tracking-wider block mb-1">Direct Email</span>
            <a
              href="mailto:kolambkarpratik05@gmail.com"
              className="text-xs font-mono font-bold text-[#A3FF4D] hover:underline flex items-center gap-1"
            >
              <span>kolambkarpratik05@gmail.com</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="p-6 rounded-2xl bg-[#151517] border border-[#2A2A2E] card-3d-subtle">
            <span className="text-[10px] font-mono text-[#A1A1AA] uppercase tracking-wider block mb-1">Location</span>
            <p className="text-xs font-mono text-[#FAFAFA]">Quepem, Goa, India (UTC+5:30)</p>
          </div>

          <div className="p-6 rounded-2xl bg-[#151517] border border-[#2A2A2E] card-3d-subtle">
            <span className="text-[10px] font-mono text-[#A1A1AA] uppercase tracking-wider block mb-3">Profiles</span>
            <div className="flex gap-2.5">
              <a
                href="https://github.com/PratikK1405"
                target="_blank"
                rel="noreferrer"
                className="w-10 h-10 rounded-xl bg-[#060607] border border-[#2A2A2E] flex items-center justify-center text-[#A1A1AA] hover:text-[#A3FF4D] hover:border-[#A3FF4D]/40 transition-all"
                title="GitHub"
              >
                <GithubIcon className="w-4 h-4" />
              </a>
              <a
                href="https://linkedin.com/in/pratikkolambkar"
                target="_blank"
                rel="noreferrer"
                className="w-10 h-10 rounded-xl bg-[#060607] border border-[#2A2A2E] flex items-center justify-center text-[#A1A1AA] hover:text-[#A3FF4D] hover:border-[#A3FF4D]/40 transition-all"
                title="LinkedIn"
              >
                <LinkedinIcon className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>

        {/* 3D Glass Form (Design.md §10.7) */}
        <div className="md:col-span-2 p-8 rounded-3xl glass-panel border-[#2A2A2E] shadow-2xl relative">
          {success ? (
            <div className="text-center py-12">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#A3FF4D]/15 border border-[#A3FF4D]/40 flex items-center justify-center text-[#A3FF4D] mb-4">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold font-['Space_Grotesk'] text-[#FAFAFA] mb-2">Message Delivered</h3>
              <p className="text-xs font-mono text-[#A1A1AA] max-w-sm mx-auto mb-6">
                Thank you for reaching out! Your message was saved directly to the database and I will get back to you shortly.
              </p>
              <button
                type="button"
                onClick={() => setSuccess(false)}
                className="px-5 py-2.5 rounded-full bg-[#151517] border border-[#2A2A2E] text-xs font-mono text-[#A3FF4D] hover:bg-[#202024]"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs font-mono text-red-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Honeypot field */}
              <input
                type="text"
                name="website"
                value={formData.website}
                onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                tabIndex={-1}
                autoComplete="off"
                className="hidden"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-mono text-[#A1A1AA] mb-2">
                    Your Name <span className="text-[#A3FF4D]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Jane Doe"
                    className="w-full bg-[#060607] border border-[#2A2A2E] rounded-xl px-4 py-3 text-xs font-mono text-[#FAFAFA] placeholder:text-[#A1A1AA]/40 focus:outline-none focus:border-[#A3FF4D] focus:ring-1 focus:ring-[#A3FF4D]/30 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-mono text-[#A1A1AA] mb-2">
                    Your Email <span className="text-[#A3FF4D]">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="jane@company.com"
                    className="w-full bg-[#060607] border border-[#2A2A2E] rounded-xl px-4 py-3 text-xs font-mono text-[#FAFAFA] placeholder:text-[#A1A1AA]/40 focus:outline-none focus:border-[#A3FF4D] focus:ring-1 focus:ring-[#A3FF4D]/30 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-[#A1A1AA] mb-2">
                  Message <span className="text-[#A3FF4D]">*</span>
                </label>
                <textarea
                  rows={5}
                  required
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  placeholder="Tell me about your project, timeline, or opportunity..."
                  className="w-full bg-[#060607] border border-[#2A2A2E] rounded-xl px-4 py-3 text-xs font-mono text-[#FAFAFA] placeholder:text-[#A1A1AA]/40 focus:outline-none focus:border-[#A3FF4D] focus:ring-1 focus:ring-[#A3FF4D]/30 transition-all resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#A3FF4D] text-[#0A0A0B] font-bold text-xs font-mono hover:bg-[#b2ff66] transition-all shadow-[0_0_24px_rgba(163,255,77,0.25)] hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
              >
                {submitting ? (
                  <span>Sending message...</span>
                ) : (
                  <>
                    <span>Send Message</span>
                    <Send className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
