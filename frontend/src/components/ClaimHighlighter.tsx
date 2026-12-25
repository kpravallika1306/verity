import React, { useMemo } from 'react';
import { AlignLeft, Info, ListTree } from 'lucide-react';
import { AnalyzedClaim, ClaimClassification, ImageAnalysisDetails } from '../types';

export interface ParagraphGroup {
  index: number;
  text: string;
  claims: AnalyzedClaim[];
  status: ClaimClassification | 'CONTEXT';
}

interface ClaimHighlighterProps {
  content: string;
  claims: AnalyzedClaim[];
  selectedClaimId: string | null;
  onSelectClaim: (claimId: string) => void;
  viewMode: 'sentence' | 'paragraph';
  onViewModeChange: (mode: 'sentence' | 'paragraph') => void;
  paragraphGroups: ParagraphGroup[];
  selectedParagraphIdx: number;
  onSelectParagraph: (index: number) => void;
  imagePreviewDataUrl?: string | null;
  hasBoundingBoxes?: boolean;
  imageAnalysis?: ImageAnalysisDetails | null;
}

const HIGHLIGHT_STYLES: Record<ClaimClassification, string> = {
  SUPPORTED: 'bg-emerald-100/90 text-emerald-950 border-b-2 border-emerald-500 hover:bg-emerald-200/80',
  CONTRADICTED: 'bg-rose-100/90 text-rose-950 border-b-2 border-rose-500 hover:bg-rose-200/80',
  PARTIALLY_SUPPORTED: 'bg-amber-100/90 text-amber-950 border-b-2 border-amber-500 hover:bg-amber-200/80',
  UNVERIFIED: 'bg-slate-200/85 text-slate-900 border-b-2 border-slate-500 hover:bg-slate-300/80',
  NOT_FACTUAL: 'bg-slate-100 text-slate-700 border-b border-dashed border-slate-400 hover:bg-slate-200/60',
};

const PARAGRAPH_CARD_STYLES: Record<ClaimClassification | 'CONTEXT', { card: string; badge: string; label: string }> = {
  SUPPORTED: {
    card: 'border-l-4 border-l-emerald-500 border-emerald-200 bg-emerald-50/35 hover:bg-emerald-50/70',
    badge: 'bg-emerald-100 text-emerald-800',
    label: 'Supported',
  },
  CONTRADICTED: {
    card: 'border-l-4 border-l-rose-500 border-rose-200 bg-rose-50/35 hover:bg-rose-50/70',
    badge: 'bg-rose-100 text-rose-800',
    label: 'Contradicted',
  },
  PARTIALLY_SUPPORTED: {
    card: 'border-l-4 border-l-amber-500 border-amber-200 bg-amber-50/40 hover:bg-amber-50/75',
    badge: 'bg-amber-100 text-amber-900',
    label: 'Mixed / Partially Supported',
  },
  UNVERIFIED: {
    card: 'border-l-4 border-l-slate-400 border-slate-200 bg-slate-50/80 hover:bg-slate-100/80',
    badge: 'bg-slate-200 text-slate-800',
    label: 'Unverified',
  },
  NOT_FACTUAL: {
    card: 'border-l-4 border-l-slate-300 border-slate-200 bg-slate-50/40 hover:bg-slate-100/60',
    badge: 'bg-slate-100 text-slate-600',
    label: 'Non-Factual',
  },
  CONTEXT: {
    card: 'border-l-4 border-l-slate-200 border-slate-200 bg-white hover:bg-slate-50',
    badge: 'bg-slate-100 text-slate-500',
    label: 'No Extracted Claims',
  },
};

const BOX_STYLES: Record<ClaimClassification, string> = {
  SUPPORTED: 'border-emerald-500 bg-emerald-500/15 hover:bg-emerald-500/25',
  CONTRADICTED: 'border-rose-500 bg-rose-500/15 hover:bg-rose-500/25',
  PARTIALLY_SUPPORTED: 'border-amber-500 bg-amber-500/15 hover:bg-amber-500/25',
  UNVERIFIED: 'border-slate-500 bg-slate-500/15 hover:bg-slate-500/25',
  NOT_FACTUAL: 'border-slate-400 bg-slate-400/10 hover:bg-slate-400/20',
};

interface TextSegment {
  text: string;
  claim?: AnalyzedClaim;
}

export function buildParagraphGroups(content: string, claims: AnalyzedClaim[]): ParagraphGroup[] {
  const byDouble = content.split(/\n\s*\n+/).map((p) => p.trim()).filter(Boolean);
  const rawParagraphs =
    byDouble.length > 1
      ? byDouble
      : content.split(/\n+/).map((p) => p.trim()).filter(Boolean);

  const paragraphs = rawParagraphs.length > 0 ? rawParagraphs : [content.trim()];

  return paragraphs.map((paraText, index) => {
    const paraLower = paraText.toLowerCase();
    const matched = claims.filter((c) => {
      const needle = c.original_sentence.trim().toLowerCase();
      if (!needle) return false;
      if (paraLower.includes(needle)) return true;
      const snippet = needle.slice(0, Math.min(needle.length, 45));
      return snippet.length >= 15 && paraLower.includes(snippet);
    });

    const factual = matched.filter((c) => c.claim_type === 'FACTUAL');
    let status: ClaimClassification | 'CONTEXT' = 'CONTEXT';

    if (factual.length > 0) {
      const sup = factual.filter((c) => c.classification === 'SUPPORTED').length;
      const con = factual.filter((c) => c.classification === 'CONTRADICTED').length;
      const part = factual.filter((c) => c.classification === 'PARTIALLY_SUPPORTED').length;
      const unv = factual.filter((c) => c.classification === 'UNVERIFIED').length;

      if (con > 0 && sup === 0 && part === 0) {
        status = 'CONTRADICTED';
      } else if (con > 0 || part > 0 || (sup > 0 && unv > 0)) {
        status = 'PARTIALLY_SUPPORTED';
      } else if (sup > 0 && unv === 0) {
        status = 'SUPPORTED';
      } else {
        status = 'UNVERIFIED';
      }
    } else if (matched.length > 0) {
      status = 'NOT_FACTUAL';
    }

    return { index, text: paraText, claims: matched, status };
  });
}

function buildHighlightedSegments(content: string, claims: AnalyzedClaim[]): TextSegment[] {
  if (!content || claims.length === 0) {
    return [{ text: content }];
  }

  const lowerContent = content.toLowerCase();
  const spans: Array<{ start: number; end: number; claim: AnalyzedClaim }> = [];

  for (const claim of claims) {
    const needle = claim.original_sentence.trim();
    if (!needle || needle.length < 6) continue;

    let idx = content.indexOf(needle);
    if (idx === -1) {
      idx = lowerContent.indexOf(needle.toLowerCase());
    }
    if (idx !== -1) {
      spans.push({ start: idx, end: idx + needle.length, claim });
    }
  }

  spans.sort((a, b) => a.start - b.start || b.end - a.end);

  const nonOverlapping: typeof spans = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.start >= cursor) {
      nonOverlapping.push(span);
      cursor = span.end;
    }
  }

  const segments: TextSegment[] = [];
  let pos = 0;
  for (const span of nonOverlapping) {
    if (span.start > pos) {
      segments.push({ text: content.slice(pos, span.start) });
    }
    segments.push({
      text: content.slice(span.start, span.end),
      claim: span.claim,
    });
    pos = span.end;
  }

  if (pos < content.length) {
    segments.push({ text: content.slice(pos) });
  }

  return segments;
}

export const ClaimHighlighter: React.FC<ClaimHighlighterProps> = ({
  content,
  claims,
  selectedClaimId,
  onSelectClaim,
  viewMode,
  onViewModeChange,
  paragraphGroups,
  selectedParagraphIdx,
  onSelectParagraph,
  imagePreviewDataUrl,
  hasBoundingBoxes,
  imageAnalysis,
}) => {
  const segments = useMemo(() => buildHighlightedSegments(content, claims), [content, claims]);
  const boxedClaims = claims.filter((c) => c.bounding_box !== null);

  const textSectionHeading =
    viewMode === 'paragraph'
      ? `Paragraph-by-Paragraph Verification (${paragraphGroups.length} paragraphs)`
      : imageAnalysis?.analysis_strategy === 'VISUAL_PRIMARY'
      ? 'Visual Scene Claims (Sentence-by-Sentence)'
      : imageAnalysis?.analysis_strategy === 'HYBRID_VISUAL_AND_TEXT'
      ? 'Extracted Text & Visual Claims (Sentence-by-Sentence)'
      : imagePreviewDataUrl
      ? 'Extracted Article Text (Sentence-by-Sentence)'
      : 'Sentence-by-Sentence Verification';

  return (
    <div className="space-y-6">
      {imagePreviewDataUrl && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">Uploaded Image Inspection</h3>
            <span className="text-xs text-slate-500">
              {hasBoundingBoxes && boxedClaims.length > 0
                ? 'Click a highlighted region on the image to inspect evidence'
                : 'Claim highlighting shown below'}
            </span>
          </div>

          {(!hasBoundingBoxes || boxedClaims.length === 0) && (
            <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Image-region bounding boxes were unavailable for this upload; extracted claims and
                visual statements are highlighted interactively below.
              </span>
            </div>
          )}

          <div className="relative mx-auto inline-block max-w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            <img
              src={imagePreviewDataUrl}
              alt="Analyzed upload"
              className="block max-h-[520px] w-auto max-w-full object-contain"
            />
            {hasBoundingBoxes &&
              boxedClaims.map((claim) => {
                const box = claim.bounding_box!;
                const isSelected = claim.claim_id === selectedClaimId;
                return (
                  <button
                    key={claim.claim_id}
                    type="button"
                    onClick={() => {
                      onViewModeChange('sentence');
                      onSelectClaim(claim.claim_id);
                    }}
                    title={`${claim.classification}: ${claim.claim_text}`}
                    style={{
                      top: `${box.ymin / 10}%`,
                      left: `${box.xmin / 10}%`,
                      height: `${(box.ymax - box.ymin) / 10}%`,
                      width: `${(box.xmax - box.xmin) / 10}%`,
                    }}
                    className={`absolute rounded border-2 transition-all ${
                      BOX_STYLES[claim.classification]
                    } ${isSelected ? 'ring-2 ring-blue-600 ring-offset-1' : ''}`}
                  />
                );
              })}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">{textSectionHeading}</h3>
            <p className="text-xs text-slate-500">
              {viewMode === 'paragraph'
                ? 'Click any paragraph to inspect all claims and external sources inside it.'
                : 'Click any highlighted sentence to inspect retrieved evidence and AI explanation.'}
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => onViewModeChange('sentence')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                viewMode === 'sentence'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <AlignLeft className="h-3.5 w-3.5" />
              Each Sentence
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('paragraph')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                viewMode === 'paragraph'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ListTree className="h-3.5 w-3.5" />
              Each Paragraph ({paragraphGroups.length})
            </button>
          </div>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-emerald-800">Supported</span>
          <span className="rounded-md bg-rose-100 px-2 py-0.5 text-rose-800">Contradicted</span>
          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-amber-900">Partially Supported</span>
          <span className="rounded-md bg-slate-200 px-2 py-0.5 text-slate-800">Unverified</span>
        </div>

        {viewMode === 'sentence' ? (
          <div className="whitespace-pre-wrap text-[15px] leading-8 text-slate-800">
            {segments.map((seg, index) => {
              if (!seg.claim) {
                return <React.Fragment key={index}>{seg.text}</React.Fragment>;
              }
              const isSelected = seg.claim.claim_id === selectedClaimId;
              return (
                <button
                  key={`${seg.claim.claim_id}-${index}`}
                  type="button"
                  onClick={() => onSelectClaim(seg.claim!.claim_id)}
                  className={`inline rounded px-1 py-0.5 text-left transition-all ${
                    HIGHLIGHT_STYLES[seg.claim.classification]
                  } ${isSelected ? 'ring-2 ring-blue-600 ring-offset-1' : ''}`}
                >
                  {seg.text}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            {paragraphGroups.map((group) => {
              const style = PARAGRAPH_CARD_STYLES[group.status];
              const isSelected = group.index === selectedParagraphIdx;
              return (
                <button
                  key={group.index}
                  type="button"
                  onClick={() => onSelectParagraph(group.index)}
                  className={`w-full rounded-xl border p-4 text-left transition-all ${style.card} ${
                    isSelected ? 'ring-2 ring-blue-600 ring-offset-1' : ''
                  }`}
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Paragraph {group.index + 1}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-medium text-slate-500">
                        {group.claims.length} claim(s)
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${style.badge}`}>
                        {style.label}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-800">{group.text}</p>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};