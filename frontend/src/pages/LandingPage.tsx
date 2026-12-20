import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import {
  ArrowRight,
  FileSearch,
  Smartphone,
  ShieldCheck,
  Clock,
  GitCompare,
  Mic,
} from 'lucide-react';
import { ForeqyLogo } from '../components/ForeqyLogo';

gsap.registerPlugin(ScrollTrigger);

const ACCORDION_MODULES = [
  {
    title: 'Evidence-Grounded RAG',
    summary:
      'Hybrid semantic + exact-identifier retrieval across PDF, TXT, and DOCX files, strictly isolated per case with clickable page citations.',
    icon: FileSearch,
    image: 'https://picsum.photos/seed/forensic-files/900/600',
  },
  {
    title: 'ForeQY Field Mode',
    summary:
      'Mobile-first investigation interface with Web Speech voice querying, editable transcripts, and instant citation verification on the move.',
    icon: Smartphone,
    image: 'https://picsum.photos/seed/mobile-field/900/600',
  },
  {
    title: 'Timeline & Contradictions',
    summary:
      'Chronological event reconstruction linked to source evidence, paired with automated cross-document statement comparison.',
    icon: GitCompare,
    image: 'https://picsum.photos/seed/timeline-data/900/600',
  },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [activeSlice, setActiveSlice] = useState(0);

  useGSAP(
    () => {
      gsap.from('.hero-stagger', {
        y: 28,
        opacity: 0,
        duration: 0.8,
        stagger: 0.12,
        ease: 'power3.out',
      });

      gsap.from('.scrub-word', {
        opacity: 0.15,
        stagger: 0.08,
        scrollTrigger: {
          trigger: '.scrub-section',
          start: 'top 75%',
          end: 'bottom 55%',
          scrub: true,
        },
      });

      gsap.from('.bento-card', {
        scale: 0.94,
        opacity: 0,
        duration: 0.7,
        stagger: 0.1,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: '.bento-grid',
          start: 'top 80%',
        },
      });
    },
    { scope: containerRef }
  );

  const scrubStatement =
    'Every factual claim is traced to an exact case document, page number, and verifiable excerpt—never fabricated.';

  return (
    <main
      ref={containerRef}
      className="overflow-x-hidden w-full max-w-full min-h-[100dvh] bg-[#080D18] text-[#F1F5F9]"
    >
      {/* Floating Glass Pill Nav */}
      <header className="sticky top-4 z-40 px-4">
        <div className="max-w-5xl mx-auto bg-[#111B2E]/85 backdrop-blur-md border border-slate-800 rounded-full px-5 py-3 flex items-center justify-between gap-4 shadow-2xl">
          <ForeqyLogo size={30} />
          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-300">
            <a href="#capabilities" className="hover:text-white transition-colors">
              Capabilities
            </a>
            <a href="#modules" className="hover:text-white transition-colors">
              Architecture
            </a>
          </nav>
          <button
            onClick={() => navigate('/login')}
            className="px-4 py-2 rounded-full bg-[#168BFF] hover:bg-[#168BFF]/90 active:scale-[0.98] text-xs font-semibold text-white transition-all cursor-pointer whitespace-nowrap"
          >
            Sign In
          </button>
        </div>
      </header>

      {/* Attention: Cinematic Centered Hero */}
      <section className="relative py-24 md:py-36 px-4">
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            background:
              'radial-gradient(circle at 50% 30%, rgba(22, 139, 255, 0.28), transparent 60%)',
          }}
        />
        <div className="relative max-w-6xl mx-auto text-center space-y-8">
          <h1
            className="hero-stagger font-bold tracking-tight text-white leading-[1.08] max-w-5xl mx-auto"
            style={{ fontSize: 'clamp(2.6rem, 5vw, 4.75rem)' }}
          >
            Ask{' '}
            <span
              className="inline-block w-20 sm:w-28 h-9 sm:h-12 rounded-full align-middle bg-cover bg-center mx-1.5 border border-[#35D5E8]/40 grayscale contrast-125"
              style={{
                backgroundImage:
                  "url('https://picsum.photos/seed/forensic-evidence/400/200')",
              }}
            />{' '}
            Evidence.
            <br />
            Discover Facts. <span className="text-[#35D5E8]">Anywhere.</span>
          </h1>

          <p className="hero-stagger text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Forensic Query AI connects case documents, witness statements, and activity logs into a
            mobile-first intelligence workstation with verified source citations.
          </p>

          <div className="hero-stagger flex flex-wrap items-center justify-center gap-4">
            <button
              onClick={() => navigate('/login')}
              className="px-6 py-3.5 rounded-full bg-[#168BFF] hover:bg-[#168BFF]/90 active:scale-[0.98] text-sm font-semibold text-white inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap"
            >
              <span>Launch Workstation</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href="#capabilities"
              className="px-6 py-3.5 rounded-full bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700 text-sm font-semibold text-white transition-colors whitespace-nowrap"
            >
              Explore Capabilities
            </a>
          </div>
        </div>
      </section>

      {/* Interest: Gapless 4x2 Bento Grid */}
      <section id="capabilities" className="py-24 md:py-32 px-4 max-w-6xl mx-auto space-y-10">
        <h2 className="text-3xl md:text-5xl font-bold tracking-tight text-white max-w-3xl">
          Built for Field Accuracy and Traceability
        </h2>

        <div className="bento-grid grid grid-cols-1 md:grid-cols-4 grid-flow-dense auto-rows-[210px] gap-4">
          {/* Cell 1: 2x2 */}
          <div className="bento-card group md:col-span-2 md:row-span-2 bg-[#111B2E] border border-slate-800 rounded-2xl p-6 flex flex-col justify-between overflow-hidden relative">
            <img
              src="https://picsum.photos/seed/cyber-forensics/900/700"
              alt="Forensic retrieval"
              className="absolute inset-0 w-full h-full object-cover opacity-20 grayscale contrast-125 group-hover:scale-105 transition-transform duration-700 ease-out"
            />
            <div className="relative z-10 w-10 h-10 rounded-xl bg-[#168BFF]/20 border border-[#168BFF]/40 flex items-center justify-center">
              <FileSearch className="w-5 h-5 text-[#35D5E8]" />
            </div>
            <div className="relative z-10 space-y-2">
              <h3 className="text-xl font-bold text-white">Case-Isolated Hybrid RAG</h3>
              <p className="text-sm text-slate-300 max-w-md">
                ChromaDB vector search paired with exact-identifier matching, strictly scoped to
                the active case so evidence never leaks across investigations.
              </p>
            </div>
          </div>

          {/* Cell 2: 2x1 */}
          <div className="bento-card group md:col-span-2 md:row-span-1 bg-[#17243B] border border-slate-800 rounded-2xl p-6 flex flex-col justify-between overflow-hidden">
            <div className="flex items-center justify-between">
              <Mic className="w-5 h-5 text-[#35D5E8]" />
              <Smartphone className="w-5 h-5 text-slate-400" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">ForeQY Field Mode</h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                Voice-to-text questioning with mandatory transcript review and instant mobile
                citation sheets.
              </p>
            </div>
          </div>

          {/* Cell 3: 1x1 */}
          <div className="bento-card md:col-span-1 md:row-span-1 bg-[#111B2E] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
            <Clock className="w-5 h-5 text-[#168BFF]" />
            <div>
              <h3 className="text-base font-bold text-white">Timelines</h3>
              <p className="text-xs text-slate-400 mt-1">
                Chronological events linked directly to source records.
              </p>
            </div>
          </div>

          {/* Cell 4: 1x1 */}
          <div className="bento-card md:col-span-1 md:row-span-1 bg-[#111B2E] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
            <ShieldCheck className="w-5 h-5 text-[#35D5E8]" />
            <div>
              <h3 className="text-base font-bold text-white">RBAC Guardrails</h3>
              <p className="text-xs text-slate-400 mt-1">
                Backend-enforced Administrator, Investigator &amp; Analyst roles.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Desire: Scrubbing Text Reveal + Horizontal Accordion */}
      <section className="scrub-section py-24 md:py-36 px-4 max-w-5xl mx-auto">
        <p className="text-2xl sm:text-4xl md:text-5xl font-semibold tracking-tight leading-snug text-white">
          {scrubStatement.split(' ').map((word, idx) => (
            <span key={idx} className="scrub-word inline-block mr-2.5">
              {word}
            </span>
          ))}
        </p>
      </section>

      <section id="modules" className="py-20 md:py-32 px-4 max-w-6xl mx-auto space-y-8">
        <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-white">
          Investigation Modules
        </h2>
        <div className="flex flex-col md:flex-row gap-3 h-auto md:h-[360px]">
          {ACCORDION_MODULES.map((mod, idx) => {
            const Icon = mod.icon;
            const isOpen = activeSlice === idx;
            return (
              <div
                key={mod.title}
                onMouseEnter={() => setActiveSlice(idx)}
                onClick={() => setActiveSlice(idx)}
                className={`relative rounded-2xl border border-slate-800 overflow-hidden cursor-pointer transition-all duration-500 p-6 flex flex-col justify-between ${
                  isOpen ? 'md:flex-[3] bg-[#17243B]' : 'md:flex-1 bg-[#111B2E]'
                }`}
              >
                <img
                  src={mod.image}
                  alt={mod.title}
                  className="absolute inset-0 w-full h-full object-cover opacity-15 grayscale contrast-125"
                />
                <div className="relative z-10 w-10 h-10 rounded-xl bg-[#080D18]/80 border border-slate-700 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-[#35D5E8]" />
                </div>
                <div className="relative z-10 space-y-2 mt-6">
                  <h3 className="text-lg font-bold text-white">{mod.title}</h3>
                  {isOpen && <p className="text-sm text-slate-300 max-w-md">{mod.summary}</p>}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Action: High-Contrast Footer CTA */}
      <footer className="py-24 md:py-32 px-4 border-t border-slate-800/80 bg-[#0B1221]">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="space-y-2">
            <h2 className="text-3xl md:text-4xl font-bold text-white">
              Ready to Query Case Evidence?
            </h2>
            <p className="text-sm text-slate-400">
              Sign in with one-click fictional investigator accounts to explore CASE-001 through
              CASE-003.
            </p>
          </div>
          <button
            onClick={() => navigate('/login')}
            className="px-7 py-4 rounded-full bg-[#35D5E8] hover:bg-[#35D5E8]/90 active:scale-[0.98] text-sm font-bold text-[#080D18] inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap"
          >
            <span>Open ForeQY AI</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </main>
  );
};
