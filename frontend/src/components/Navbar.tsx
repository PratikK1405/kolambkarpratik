import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, ArrowUpRight, Shield } from 'lucide-react';

export function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { label: 'Home', href: '/' },
    { label: 'Projects', href: '/projects' },
    { label: 'About', href: '/about' },
    { label: 'Contact', href: '/contact' },
  ];

  const isAdmin = location.pathname.startsWith('/admin');

  return (
    <header className="fixed top-0 left-0 w-full z-50 transition-all duration-300 px-4 sm:px-6 pt-4 pb-2 pointer-events-none">
      <div
        className={`max-w-6xl mx-auto rounded-full transition-all duration-300 pointer-events-auto px-5 py-3 flex items-center justify-between ${
          isScrolled
            ? 'glass-pill shadow-[0_12px_32px_rgba(0,0,0,0.6)] border-[#2A2A2E]'
            : 'bg-[#151517]/85 backdrop-blur-md border border-[#2A2A2E]/80 shadow-lg'
        }`}
      >
        {/* Monogram / Brand */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-full border border-[#A3FF4D]/40 bg-[#A3FF4D]/10 flex items-center justify-center font-bold font-mono text-xs text-[#A3FF4D] transition-transform group-hover:scale-105 shadow-[0_0_12px_rgba(163,255,77,0.25)]">
            PK
          </div>
          <div className="flex flex-col text-left">
            <span className="font-['Space_Grotesk'] font-bold text-sm tracking-tight text-[#FAFAFA] leading-tight">
              Pratik Kolambkar
            </span>
            <span className="font-mono text-[10px] text-[#A1A1AA] tracking-wider uppercase">
              Backend &amp; Full-Stack
            </span>
          </div>
        </Link>

        {/* Desktop Nav Items */}
        <nav className="hidden md:flex items-center gap-1 bg-[#060607]/60 p-1.5 rounded-full border border-[#2A2A2E]/50">
          {navLinks.map((link) => {
            const isActive = location.pathname === link.href;
            return (
              <Link
                key={link.href}
                to={link.href}
                className={`px-4 py-1.5 text-xs font-mono rounded-full transition-all duration-200 ${
                  isActive
                    ? 'bg-[#A3FF4D]/15 text-[#A3FF4D] border border-[#A3FF4D]/30 shadow-[0_0_12px_rgba(163,255,77,0.15)]'
                    : 'text-[#A1A1AA] hover:text-[#FAFAFA] hover:bg-white/5'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Action Button & Admin Link */}
        <div className="hidden md:flex items-center gap-3">
          <Link
            to="/admin"
            className={`p-2 rounded-full border transition-all text-xs font-mono flex items-center gap-1.5 ${
              isAdmin
                ? 'bg-[#A3FF4D] text-[#0A0A0B] border-[#A3FF4D] font-bold shadow-[0_0_16px_rgba(163,255,77,0.3)]'
                : 'border-[#2A2A2E] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#424248] bg-[#151517]'
            }`}
            title="Admin Dashboard"
          >
            <Shield className="w-3.5 h-3.5" />
            <span className="text-[11px] font-mono">Admin</span>
          </Link>

          <Link
            to="/contact"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full bg-[#A3FF4D] text-[#0A0A0B] hover:bg-[#b2ff66] transition-all shadow-[0_0_20px_rgba(163,255,77,0.25)] hover:scale-105 active:scale-95"
          >
            <span>Let's Talk</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden text-[#A1A1AA] hover:text-white p-1.5 focus:outline-none"
          aria-label="Toggle navigation"
        >
          {mobileMenuOpen ? <X className="w-5 h-5 text-[#A3FF4D]" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden mt-3 max-w-6xl mx-auto rounded-2xl glass-panel p-5 pointer-events-auto border-[#2A2A2E] shadow-2xl animate-in fade-in slide-in-from-top-2 duration-200">
          <ul className="flex flex-col gap-2 mb-4 font-mono text-sm">
            {navLinks.map((link) => {
              const isActive = location.pathname === link.href;
              return (
                <li key={link.href}>
                  <Link
                    to={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`block px-4 py-2.5 rounded-xl transition-colors ${
                      isActive
                        ? 'bg-[#A3FF4D]/15 text-[#A3FF4D] border border-[#A3FF4D]/30'
                        : 'text-[#A1A1AA] hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
            <li>
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-slate-300 hover:text-white hover:bg-white/5"
              >
                <Shield className="w-4 h-4 text-[#A3FF4D]" />
                <span>Admin Dashboard</span>
              </Link>
            </li>
          </ul>

          <Link
            to="/contact"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center justify-center gap-2 w-full py-3 px-4 text-xs font-bold rounded-xl bg-[#A3FF4D] text-[#0A0A0B]"
          >
            <span>Let's Talk</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      )}
    </header>
  );
}
