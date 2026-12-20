import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  AlertCircle,
  Shield,
  ArrowRight,
  FileSearch,
  Smartphone,
  GitCompare,
} from 'lucide-react';
import { ForeqyLogo } from '../components/ForeqyLogo';
import { useAuth } from '../hooks/useAuth';
import { ApiError } from '../services/api';

const DEMO_ACCOUNTS = [
  {
    label: 'Investigator',
    name: 'Det. Marcus Cole',
    identifier: 'investigator',
    password: 'Investigator@123',
  },
  {
    label: 'Administrator',
    name: 'Elena Vance',
    identifier: 'admin',
    password: 'Admin@123',
  },
  {
    label: 'Evidence Analyst',
    name: 'Dr. Priya Nair',
    identifier: 'analyst',
    password: 'Analyst@123',
  },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim() || !password) {
      setError('Please enter both your email/username and password.');
      return;
    }
    setSubmitting(true);
    try {
      await login(identifier.trim(), password);
      navigate('/');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to reach the ForeQY AI server. Please check your connection.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (demoId: string, demoPw: string) => {
    setIdentifier(demoId);
    setPassword(demoPw);
    setError(null);
    setSubmitting(true);
    try {
      await login(demoId, demoPw);
      navigate('/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Demo login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#080D18] text-[#F1F5F9] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Column: Forensic Workstation Brief (Desktop Split) */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between p-12 border-r border-slate-800/80 bg-[#0B1221]">
        <ForeqyLogo size={40} subtitle="Forensic Query AI" />

        <div className="max-w-xl space-y-6">
          <h1 className="text-4xl xl:text-5xl font-bold tracking-tight leading-[1.1] text-white">
            Ask Evidence.
            <br />
            <span className="text-[#35D5E8]">Discover Facts.</span> Anywhere.
          </h1>
          <p className="text-base text-slate-300 leading-relaxed max-w-[54ch]">
            Query isolated case files in natural language, verify every claim against direct
            document citations, and take investigations into the field from any device.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-800/80">
            <div className="space-y-1.5">
              <FileSearch className="w-5 h-5 text-[#168BFF]" />
              <div className="text-sm font-semibold text-white">Cited RAG</div>
              <p className="text-xs text-slate-400">
                Answers strictly grounded in retrieved case documents.
              </p>
            </div>
            <div className="space-y-1.5">
              <Smartphone className="w-5 h-5 text-[#35D5E8]" />
              <div className="text-sm font-semibold text-white">Field Mode</div>
              <p className="text-xs text-slate-400">
                Mobile-first voice &amp; text querying on the move.
              </p>
            </div>
            <div className="space-y-1.5">
              <GitCompare className="w-5 h-5 text-[#168BFF]" />
              <div className="text-sm font-semibold text-white">Cross-Check</div>
              <p className="text-xs text-slate-400">
                Timelines and potential statement inconsistencies.
              </p>
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-500">
          HACKDAY 2.0 • FOR06 ForensicQuery • Fictional Demonstration Environment
        </div>
      </div>

      {/* Right Column: Sign In Form */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center items-center p-5 sm:p-8">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex flex-col items-start gap-2">
            <ForeqyLogo size={40} subtitle="Ask Evidence. Discover Facts. Anywhere." />
          </div>

          <div className="bg-[#111B2E] border border-slate-800 rounded-2xl p-6 sm:p-7 shadow-2xl space-y-5">
            <div>
              <h2 className="text-xl font-semibold text-white tracking-tight">
                Investigator Sign In
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Access assigned case files, evidence records, and ForeQY Assistant.
              </p>
            </div>

            {error && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="login-identifier"
                  className="block text-xs font-medium text-slate-200"
                >
                  Email or Username
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-identifier"
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. investigator or investigator@foreqy.local"
                    autoComplete="username"
                    className="w-full bg-[#17243B] border border-slate-700/80 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#168BFF]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-slate-200"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className="w-full bg-[#17243B] border border-slate-700/80 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#168BFF]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 bg-[#168BFF] hover:bg-[#168BFF]/90 active:scale-[0.98] disabled:opacity-60 text-white font-semibold py-2.5 px-4 rounded-xl text-sm transition-all cursor-pointer whitespace-nowrap"
              >
                <span>{submitting ? 'Authenticating...' : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="pt-4 border-t border-slate-800 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <Shield className="w-3.5 h-3.5 text-[#35D5E8]" />
                <span>Hackathon Demo Accounts (Fictional Data)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.identifier}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDemoLogin(acc.identifier, acc.password)}
                    className="text-left p-2.5 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] active:scale-[0.98] border border-slate-700/70 hover:border-[#168BFF]/50 transition-all cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-[#35D5E8]">{acc.label}</div>
                    <div className="text-[11px] text-slate-300 truncate">{acc.name}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
