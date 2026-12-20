import React from 'react';

interface PlaceholderPageProps {
  title: string;
  description: string;
}

export const PlaceholderPage: React.FC<PlaceholderPageProps> = ({ title, description }) => (
  <div className="bg-[#111B2E] border border-slate-800 rounded-2xl p-6">
    <h1 className="text-xl font-bold text-white">{title}</h1>
    <p className="text-sm text-slate-400 mt-1">{description}</p>
  </div>
);
