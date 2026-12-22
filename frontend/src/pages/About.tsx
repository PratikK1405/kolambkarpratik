import { Download, GraduationCap, Award, MapPin, Mail } from 'lucide-react';

export function About() {
  const education = [
    {
      institution: 'Shree Rayeshwar Institute of Engineering and IT, Shiroda, Goa',
      degree: 'B.E. in Computer Engineering',
      period: '2023 – 2027',
      score: 'CGPA: 8.52 / 10.0',
      detail: 'Core focus in Distributed Systems, Data Structures & Algorithms, Object-Oriented Programming, and Database Management Systems.',
    },
    {
      institution: 'Rosary Higher Secondary School, Navelim, Goa',
      degree: 'Higher Secondary School Certificate (HSSC)',
      period: '2023',
      score: '70%',
      detail: 'Science stream with Mathematics, Physics, and Chemistry.',
    },
    {
      institution: 'Our Lady Mother of the Poor High School, Tilamol, Goa',
      degree: 'Secondary School Certificate (SSC)',
      period: '2021',
      score: '78%',
      detail: 'Foundational education and STEM coursework.',
    },
  ];

  const certifications = [
    {
      name: 'Software Engineering Virtual Experience',
      issuer: 'JPMorgan Chase & Co. (Forage)',
      year: '2026',
      detail: 'Completed real-world software engineering modules simulating Apache Kafka pipelines, H2 database querying, and REST API development.',
    },
    {
      name: 'AI & Workflow Automation Certification',
      issuer: 'Simplilearn SkillUp',
      year: '2026',
      detail: 'Applied AI agents, automated webhook workflows, and integration pipelines using n8n and modern LLM APIs.',
    },
  ];

  return (
    <div className="pt-32 pb-24 max-w-4xl mx-auto px-6">
      {/* Header */}
      <div className="mb-12">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#A3FF4D]/10 text-[#A3FF4D] text-xs font-mono border border-[#A3FF4D]/30 mb-4">
          <span className="w-2 h-2 rounded-full bg-[#A3FF4D] animate-ping" />
          <span>.../ about-me /...</span>
        </div>
        <h1 className="text-4xl sm:text-6xl font-black text-[#FAFAFA] font-['Space_Grotesk'] tracking-tight mb-4">
          Pratik Kolambkar
        </h1>
        <p className="text-lg text-[#A1A1AA] leading-relaxed max-w-2xl">
          Computer Engineering undergraduate and backend-leaning software engineer based in Quepem, Goa, India.
        </p>
      </div>

      {/* Main Narrative & Profile Grid (Design.md §11.2) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16 items-start">
        <div className="md:col-span-2 space-y-5 text-sm sm:text-base text-[#A1A1AA] leading-relaxed">
          <p>
            I specialize in engineering multi-tenant architectures, access-control layers, and machine learning acceleration pipelines. Over my internships at <strong className="text-[#FAFAFA]">S3C Labs</strong> and <strong className="text-[#FAFAFA]">Persistent Systems</strong>, I've engineered production ERP backends using NestJS and Prisma, integrated CASL-based dynamic RBAC, and quantized transformer models down to INT8 for sub-50ms CPU inference.
          </p>
          <p>
            My engineering philosophy centers on architectural simplicity, clean domain boundaries, and ruthless runtime efficiency. I believe in writing minimal, well-tested code that works seamlessly across distributed systems.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-3">
            <a
              href="mailto:kolambkarpratik05@gmail.com"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#A3FF4D] text-[#0A0A0B] font-bold text-xs font-mono hover:bg-[#b2ff66] transition-all shadow-[0_0_16px_rgba(163,255,77,0.25)] hover:scale-105"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>kolambkarpratik05@gmail.com</span>
            </a>
            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#A1A1AA]">
              <MapPin className="w-3.5 h-3.5 text-[#A3FF4D]" />
              Quepem, Goa, India
            </span>
          </div>
        </div>

        {/* 3D Profile Stat Card */}
        <div className="rounded-2xl bg-[#151517] border border-[#2A2A2E] p-6 card-3d text-center">
          <div className="w-20 h-20 mx-auto rounded-full border-2 border-[#A3FF4D]/40 bg-[#060607] flex items-center justify-center font-bold text-2xl font-mono text-[#A3FF4D] shadow-[0_0_24px_rgba(163,255,77,0.2)] mb-4">
            PK
          </div>
          <h3 className="font-['Space_Grotesk'] font-bold text-base text-[#FAFAFA]">Pratik Kolambkar</h3>
          <p className="text-xs font-mono text-[#A1A1AA] mt-1 mb-4">Backend &amp; Full-Stack SDE</p>

          <div className="p-3 rounded-xl bg-[#060607] border border-[#2A2A2E] mb-4 text-left">
            <span className="text-[10px] font-mono uppercase text-[#A1A1AA] block mb-1">Availability</span>
            <div className="flex items-center gap-2 text-xs font-bold text-[#A3FF4D]">
              <span className="w-2 h-2 rounded-full bg-[#A3FF4D] animate-pulse" />
              <span>Open to SDE Roles</span>
            </div>
          </div>

          <a
            href="mailto:kolambkarpratik05@gmail.com?subject=Resume%20Request"
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#202024] hover:bg-[#2A2A2E] border border-[#2A2A2E] text-xs font-mono text-[#FAFAFA] transition-all"
          >
            <Download className="w-3.5 h-3.5 text-[#A3FF4D]" />
            <span>Request Full Resume</span>
          </a>
        </div>
      </div>

      {/* EDUCATION SECTION */}
      <section className="mb-16">
        <div className="flex items-center gap-2 mb-6">
          <GraduationCap className="w-5 h-5 text-[#A3FF4D]" />
          <h2 className="text-2xl font-black text-[#FAFAFA] font-['Space_Grotesk']">Education</h2>
        </div>

        <div className="space-y-4">
          {education.map((edu, idx) => (
            <div key={idx} className="p-6 rounded-2xl bg-[#151517] border border-[#2A2A2E] card-3d-subtle">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
                <h4 className="font-bold text-base text-[#FAFAFA] font-['Space_Grotesk']">{edu.degree}</h4>
                <span className="text-xs font-mono text-[#A3FF4D]">{edu.period}</span>
              </div>
              <p className="text-xs font-mono text-[#A1A1AA] mb-2">{edu.institution}</p>
              <div className="inline-block text-xs font-mono font-bold text-[#A3FF4D] bg-[#A3FF4D]/10 px-2.5 py-0.5 rounded border border-[#A3FF4D]/25 mb-2">
                {edu.score}
              </div>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">{edu.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CERTIFICATIONS SECTION */}
      <section>
        <div className="flex items-center gap-2 mb-6">
          <Award className="w-5 h-5 text-[#A3FF4D]" />
          <h2 className="text-2xl font-black text-[#FAFAFA] font-['Space_Grotesk']">Certifications</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {certifications.map((cert, idx) => (
            <div key={idx} className="p-6 rounded-2xl bg-[#151517] border border-[#2A2A2E] card-3d-subtle flex flex-col justify-between">
              <div>
                <span className="text-xs font-mono text-[#A3FF4D] mb-1 block">{cert.year}</span>
                <h4 className="font-bold text-base text-[#FAFAFA] font-['Space_Grotesk'] mb-1">{cert.name}</h4>
                <p className="text-xs font-mono text-[#A1A1AA] mb-3">{cert.issuer}</p>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">{cert.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
