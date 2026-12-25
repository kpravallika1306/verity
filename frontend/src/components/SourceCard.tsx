import React from 'react';
import { Calendar, ExternalLink, ShieldAlert, ShieldCheck } from 'lucide-react';
import { EvidenceItem } from '../types';

interface SourceCardProps {
  item: EvidenceItem;
}

export const SourceCard: React.FC<SourceCardProps> = ({ item }) => {
  const providerLabel =
    item.source_provider === 'google_fact_check' ? 'Google Fact Check' : 'GDELT News Coverage';

  const stanceBadge =
    item.stance === 'supporting'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : item.stance === 'contradicting'
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition-colors hover:bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-900">{item.source_name}</span>
          <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
            {providerLabel}
          </span>
        </div>
        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${stanceBadge}`}>
          {item.stance}
        </span>
      </div>

      <h4 className="mt-1.5 text-sm font-semibold leading-snug text-slate-900">{item.title}</h4>

      {item.fact_check_rating && (
        <div className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
          {item.stance === 'contradicting' ? (
            <ShieldAlert className="h-3.5 w-3.5" />
          ) : (
            <ShieldCheck className="h-3.5 w-3.5" />
          )}
          Rating: {item.fact_check_rating}
        </div>
      )}

      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.excerpt}</p>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Calendar className="h-3 w-3" />
          {item.published_date || 'Date unavailable'}
        </span>
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-800 hover:underline"
        >
          Open Source
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
};
