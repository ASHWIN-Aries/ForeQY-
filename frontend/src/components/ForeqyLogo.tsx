import React from 'react';

interface ForeqyLogoProps {
  size?: number;
  showText?: boolean;
  subtitle?: string;
}

export const ForeqyLogo: React.FC<ForeqyLogoProps> = ({
  size = 36,
  showText = true,
  subtitle,
}) => {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="ForeQY AI Logo"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="foreqyGrad" x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#168BFF" />
            <stop offset="100%" stopColor="#35D5E8" />
          </linearGradient>
        </defs>
        {/* Shield / Frame */}
        <rect x="2" y="2" width="44" height="44" rx="11" fill="#111B2E" stroke="url(#foreqyGrad)" strokeWidth="2" />
        {/* Evidence Document */}
        <path
          d="M14 11H26L31 16V34C31 35.1046 30.1046 36 29 36H14C12.8954 36 12 35.1046 12 34V13C12 11.8954 12.8954 11 14 11Z"
          fill="#17243B"
          stroke="#94A3B8"
          strokeWidth="1.5"
        />
        <path d="M26 11V16H31" stroke="#94A3B8" strokeWidth="1.5" strokeLinejoin="round" />
        {/* Document lines */}
        <path d="M16 20H23" stroke="#64748B" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M16 24H21" stroke="#64748B" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M16 28H22" stroke="#64748B" strokeWidth="1.5" strokeLinecap="round" />
        {/* Magnifying Glass */}
        <circle cx="29" cy="27" r="7" fill="#080D18" fillOpacity="0.85" stroke="url(#foreqyGrad)" strokeWidth="2.2" />
        <path d="M34.2 32.2L38.5 36.5" stroke="#35D5E8" strokeWidth="2.5" strokeLinecap="round" />
        {/* AI Intelligence Spark / Node inside lens */}
        <path
          d="M29 23.5L29.9 26.1L32.5 27L29.9 27.9L29 30.5L28.1 27.9L25.5 27L28.1 26.1L29 23.5Z"
          fill="#35D5E8"
        />
      </svg>

      {showText && (
        <div className="flex flex-col leading-tight">
          <span className="text-base font-bold tracking-tight text-white">
            ForeQY <span className="text-[#35D5E8]">AI</span>
          </span>
          {subtitle && (
            <span className="text-[11px] font-medium text-slate-400 tracking-wide">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
