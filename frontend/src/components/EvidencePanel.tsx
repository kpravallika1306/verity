import React from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  MessageSquareQuote,
  XCircle,
} from 'lucide-react';
import { AnalyzedClaim, ClaimClassification } from '../types';
import { ParagraphGroup } from './ClaimHighlighter';
import { SourceCard } from './SourceCard';

interface EvidencePanelProps {
  claims: AnalyzedClaim[];
  selectedClaimId: string | null;
  onSelectClaim: (claimId: string) => void;
  viewMode: 'sentence' | 'paragraph';
  paragraphGroups: ParagraphGroup[];
  selectedParagraphIdx: number;
  onSelectParagraph: (index: number) => void;
}

export const CLASSIFICATION_META: Record<
  ClaimClassification,
  {
    label: string;
    badgeClass: string;
    borderClass: string;
    icon: React.ReactNode;
  }
> = {
  SUPPORTED: {
    label: 'Supported',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    borderClass: 'border-emerald-300',
    icon: <CheckCircle2 className="h-4 w-4 text-emerald-700" />,
  },
  CONTRADICTED: {
    label: 'Contradicted',
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
    borderClass: 'border-rose-300',
    icon: <XCircle className="h-4 w-4 text-rose-700" />,
  },
  PARTIALLY_SUPPORTED: {
    label: 'Partially Supported / Misleading',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    borderClass: 'border-amber-300',
    icon: <AlertTriangle className="h-4 w-4 text-amber-700" />,
  },
  UNVERIFIED: {
    label: 'Unverified',
    badgeClass: 'bg-slate-200 text-slate-800 border-slate-300',
    borderClass: 'border-slate-300',
    icon: <HelpCircle className="h-4 w-4 text-slate-700" />,
  },
  NOT_FACTUAL: {
    label: 'Non-Factual Statement',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    borderClass: 'border-slate-200',
    icon: <MessageSquareQuote className="h-4 w-4 text-slate-500" />,
  },
};

export const EvidencePanel: React.FC<EvidencePanelProps> = ({
  claims,
  selectedClaimId,
  onSelectClaim,
  viewMode,
  paragraphGroups,
  selectedParagraphIdx,
  onSelectParagraph,
}) => {
  if (viewMode === 'paragraph') {
    const group = paragraphGroups[selectedParagraphIdx] || paragraphGroups[0];
    if (!group) {
      return (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <p className="text-sm text-slate-500">No paragraph content available.</p>
        </div>
      );
    }

    const handlePrevPara = () => {
      const next = selectedParagraphIdx > 0 ? selectedParagraphIdx - 1 : paragraphGroups.length - 1;
      onSelectParagraph(next);
    };

    const handleNextPara = () => {
      const next = selectedParagraphIdx < paragraphGroups.length - 1 ? selectedParagraphIdx + 1 : 0;
      onSelectParagraph(next);
    };

    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-20">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Paragraph {group.index + 1} of {paragraphGroups.length}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrevPara}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
              aria-label="Previous paragraph"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleNextPara}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
              aria-label="Next paragraph"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 max-h-[680px] space-y-4 overflow-y-auto pr-1">
          {group.claims.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
              No standalone factual claims were extracted from this paragraph (it may be background
              context or transitional text).
            </div>
          ) : (
            group.claims.map((claim) => {
              const meta = CLASSIFICATION_META[claim.classification];
              return (
                <div
                  key={claim.claim_id}
                  className={`rounded-xl border p-4 ${meta.borderClass} bg-slate-50/50`}
                >
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${meta.badgeClass}`}
                  >
                    {meta.icon}
                    {meta.label}
                  </div>
                  <p className="mt-2 text-sm font-semibold text-slate-900">
                    &ldquo;{claim.original_sentence}&rdquo;
                  </p>
                  <div className="mt-2.5 rounded-lg border border-blue-100 bg-blue-50/60 p-2.5">
                    <div className="flex items-center gap-1 text-[11px] font-bold uppercase text-blue-900">
                      <Bot className="h-3.5 w-3.5 text-blue-600" />
                      AI Interpretation
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">{claim.explanation}</p>
                  </div>
                  {claim.evidence.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {claim.evidence.map((ev) => (
                        <SourceCard key={ev.evidence_id} item={ev} />
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  if (claims.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <p className="text-sm text-slate-500">No individual claims were extracted from this content.</p>
      </div>
    );
  }

  const currentIdx = Math.max(
    0,
    claims.findIndex((c) => c.claim_id === selectedClaimId)
  );
  const claim = claims[currentIdx] || claims[0];
  const meta = CLASSIFICATION_META[claim.classification];

  const handlePrev = () => {
    const nextIdx = currentIdx > 0 ? currentIdx - 1 : claims.length - 1;
    onSelectClaim(claims[nextIdx].claim_id);
  };

  const handleNext = () => {
    const nextIdx = currentIdx < claims.length - 1 ? currentIdx + 1 : 0;
    onSelectClaim(claims[nextIdx].claim_id);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-20">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Claim {currentIdx + 1} of {claims.length}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrev}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
            aria-label="Previous claim"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
            aria-label="Next claim"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-4">
        <div
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${meta.badgeClass}`}
        >
          {meta.icon}
          {meta.label}
        </div>

        <div className="mt-4">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Highlighted Sentence / Claim
          </h4>
          <blockquote className="mt-1.5 rounded-xl border-l-4 border-blue-500 bg-slate-50 p-3 text-sm font-medium leading-relaxed text-slate-900">
            &ldquo;{claim.original_sentence}&rdquo;
          </blockquote>
          {claim.claim_text !== claim.original_sentence && (
            <p className="mt-2 text-xs text-slate-500">
              <span className="font-semibold">Normalized claim:</span> {claim.claim_text}
            </p>
          )}
        </div>

        <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/50 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-900">
            <Bot className="h-3.5 w-3.5 text-blue-600" />
            AI Interpretation
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{claim.explanation}</p>
        </div>

        <div className="mt-5">
          <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            Retrieved External Evidence ({claim.evidence.length})
          </h4>
          {claim.evidence.length > 0 ? (
            <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
              {claim.evidence.map((ev) => (
                <SourceCard key={ev.evidence_id} item={ev} />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
              {claim.classification === 'NOT_FACTUAL'
                ? 'Non-factual statements (opinions, predictions, subjective views) are not checked against external evidence.'
                : 'No matching evidence records were found in Google Fact Check Tools or GDELT DOC API for this claim.'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};