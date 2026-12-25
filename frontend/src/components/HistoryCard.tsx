import React from 'react';
import { Calendar, ExternalLink, FileText, Image as ImageIcon, Link2, Trash2 } from 'lucide-react';
import { HistorySummary } from '../types';

interface HistoryCardProps {
  item: HistorySummary;
  onOpen: (analysisId: string) => void;
  onDelete: (analysisId: string) => void;
  isDeleting: boolean;
}

const VERDICT_PILL: Record<string, string> = {
  MOSTLY_SUPPORTED: 'bg-emerald-100 text-emerald-800',
  MIXED_EVIDENCE: 'bg-amber-100 text-amber-900',
  MOSTLY_CONTRADICTED: 'bg-rose-100 text-rose-800',
  INSUFFICIENT_EVIDENCE: 'bg-slate-200 text-slate-800',
  NO_FACTUAL_CLAIMS: 'bg-slate-100 text-slate-700',
};

export const HistoryCard: React.FC<HistoryCardProps> = ({
  item,
  onOpen,
  onDelete,
  isDeleting,
}) => {
  const TypeIcon =
    item.input_type === 'url' ? Link2 : item.input_type === 'image' ? ImageIcon : FileText;

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <TypeIcon className="h-4 w-4" />
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                VERDICT_PILL[item.overall_verdict] || 'bg-slate-100 text-slate-700'
              }`}
            >
              {item.overall_verdict.replace(/_/g, ' ')}
            </span>
          </div>

          <button
            type="button"
            disabled={isDeleting}
            onClick={() => onDelete(item.analysis_id)}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
            title="Delete analysis"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>

        <h3 className="mt-3 line-clamp-2 text-base font-bold text-slate-900">{item.title}</h3>
        <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600">
          {item.overall_assessment}
        </p>
      </div>

      <div className="mt-4 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
          <span className="text-emerald-700">{item.stats.supported_count} Supported</span>
          <span>&bull;</span>
          <span className="text-rose-700">{item.stats.contradicted_count} Contradicted</span>
          <span>&bull;</span>
          <span className="text-slate-600">{item.stats.unverified_count} Unverified</span>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
            <Calendar className="h-3 w-3" />
            {new Date(item.created_at).toLocaleDateString(undefined, {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })}
          </span>

          <button
            type="button"
            onClick={() => onOpen(item.analysis_id)}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Open Report
            <ExternalLink className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
};
