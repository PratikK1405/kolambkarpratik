import { Link } from 'react-router-dom';
import { Mail, Shield } from 'lucide-react';
import { GithubIcon, LinkedinIcon } from './icons';

export function Footer() {
  return (
    <footer className="border-t border-[#2A2A2E] bg-[#060607] py-12">
      <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-full border border-[#A3FF4D]/40 bg-[#A3FF4D]/10 flex items-center justify-center font-bold font-mono text-[11px] text-[#A3FF4D]">
            PK
          </div>
          <span className="text-xs font-mono text-[#A1A1AA]">
            © {new Date().getFullYear()} Pratik Kolambkar. Built with React &amp; Express.
          </span>
        </div>

        {/* Links & Social */}
        <div className="flex items-center gap-6 text-xs font-mono">
          <Link to="/" className="text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors">
            Home
          </Link>
          <Link to="/projects" className="text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors">
            Projects
          </Link>
          <Link to="/about" className="text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors">
            About
          </Link>
          <Link to="/contact" className="text-[#A1A1AA] hover:text-[#FAFAFA] transition-colors">
            Contact
          </Link>
          <Link
            to="/admin"
            className="flex items-center gap-1 text-[#A1A1AA] hover:text-[#A3FF4D] transition-colors"
          >
            <Shield className="w-3 h-3" />
            <span>Admin</span>
          </Link>
        </div>

        <div className="flex items-center gap-3 text-[#A1A1AA]">
          <a
            href="https://github.com/PratikK1405"
            target="_blank"
            rel="noreferrer"
            className="p-2 rounded-lg hover:text-[#A3FF4D] transition-colors"
            title="GitHub"
          >
            <GithubIcon className="w-4 h-4" />
          </a>
          <a
            href="https://linkedin.com/in/pratikkolambkar"
            target="_blank"
            rel="noreferrer"
            className="p-2 rounded-lg hover:text-[#A3FF4D] transition-colors"
            title="LinkedIn"
          >
            <LinkedinIcon className="w-4 h-4" />
          </a>
          <a
            href="mailto:kolambkarpratik05@gmail.com"
            className="p-2 rounded-lg hover:text-[#A3FF4D] transition-colors"
            title="Email"
          >
            <Mail className="w-4 h-4" />
          </a>
        </div>
      </div>
    </footer>
  );
}
