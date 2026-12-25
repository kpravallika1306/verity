import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  HelpCircle,
  Info,
  Layers,
  Loader2,
  Newspaper,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { downloadReportPdf } from '../services/api';
import {
  AnalysisReport,
  ImageAnalysisStrategy,
  ImageClassification,
  OverallVerdict,
} from '../types';
import { buildParagraphGroups, ClaimHighlighter } from './ClaimHighlighter';
import { EvidencePanel } from './EvidencePanel';

interface ResultsDashboardProps {
  report: AnalysisReport;
}

const VERDICT_BANNER: Record<
  OverallVerdict,
  {
    shortLabel: string;
    title: string;
    subtitle: string;
    badge: string;
    box: string;
    accentText: string;
    icon: React.ReactNode;
  }
> = {
  MOSTLY_SUPPORTED: {
    shortLabel: 'MOSTLY SUPPORTED',
    title: 'Mostly Supported by Real-World Evidence',
    subtitle: 'Most verifiable factual claims in this submission are confirmed by reliable sources.',
    badge: 'bg-emerald-600 text-white',
    box: 'border-emerald-300 bg-emerald-50/70',
    accentText: 'text-emerald-900',
    icon: <ShieldCheck className="h-7 w-7 text-emerald-600" />,
  },
  MIXED_EVIDENCE: {
    shortLabel: 'MIXED ACCURACY',
    title: 'Mixed or Partially Accurate Information',
    subtitle: 'This submission mixes supported facts with contradicted, misleading, or unverified claims.',
    badge: 'bg-amber-600 text-white',
    box: 'border-amber-300 bg-amber-50/70',
    accentText: 'text-amber-950',
    icon: <AlertTriangle className="h-7 w-7 text-amber-600" />,
  },
  MOSTLY_CONTRADICTED: {
    shortLabel: 'MOSTLY CONTRADICTED',
    title: 'Mostly Contradicted by Real-World Evidence',
    subtitle: 'A majority of verifiable claims or all verified claims conflict with reliable sources.',
    badge: 'bg-rose-600 text-white',
    box: 'border-rose-300 bg-rose-50/70',
    accentText: 'text-rose-950',
    icon: <ShieldAlert className="h-7 w-7 text-rose-600" />,
  },
  INSUFFICIENT_EVIDENCE: {
    shortLabel: 'UNVERIFIED',
    title: 'Insufficient External Evidence',
    subtitle: 'Not enough matching evidence was retrieved to confirm or refute most factual claims.',
    badge: 'bg-slate-700 text-white',
    box: 'border-slate-300 bg-slate-100/90',
    accentText: 'text-slate-900',
    icon: <HelpCircle className="h-7 w-7 text-slate-600" />,
  },
  NO_FACTUAL_CLAIMS: {
    shortLabel: 'NON-FACTUAL / OPINION',
    title: 'No Verifiable Factual Claims Detected',
    subtitle: 'The submitted content consists of opinions, predictions, or subjective commentary.',
    badge: 'bg-slate-700 text-white',
    box: 'border-slate-300 bg-slate-100/90',
    accentText: 'text-slate-900',
    icon: <FileCheck2 className="h-7 w-7 text-slate-600" />,
  },
};

const IMAGE_CLASS_META: Record<
  ImageClassification,
  { label: string; pillClass: string; icon: React.ReactNode }
> = {
  PLAIN_PHOTOGRAPH: {
    label: 'Plain Photograph',
    pillClass: 'bg-blue-100 text-blue-900 border-blue-200',
    icon: <Camera className="h-3.5 w-3.5 text-blue-700" />,
  },
  AI_GENERATED_IMAGE: {
    label: 'Suspected AI-Generated Image',
    pillClass: 'bg-rose-100 text-rose-900 border-rose-200',
    icon: <Sparkles className="h-3.5 w-3.5 text-rose-700" />,
  },
  EDITED_MANIPULATED_IMAGE: {
    label: 'Edited / Manipulated Image',
    pillClass: 'bg-amber-100 text-amber-900 border-amber-200',
    icon: <AlertTriangle className="h-3.5 w-3.5 text-amber-700" />,
  },
  NEWS_ARTICLE_SCREENSHOT: {
    label: 'News / Article Screenshot',
    pillClass: 'bg-slate-900 text-white border-slate-900',
    icon: <Newspaper className="h-3.5 w-3.5 text-blue-400" />,
  },
  SOCIAL_MEDIA_MEME: {
    label: 'Social Media Post or Meme',
    pillClass: 'bg-indigo-100 text-indigo-900 border-indigo-200',
    icon: <Layers className="h-3.5 w-3.5 text-indigo-700" />,
  },
  MIXED_TEXT_AND_VISUAL: {
    label: 'Mixed Text & Visual Content',
    pillClass: 'bg-indigo-100 text-indigo-900 border-indigo-200',
    icon: <Layers className="h-3.5 w-3.5 text-indigo-700" />,
  },
};

const STRATEGY_LABEL: Record<ImageAnalysisStrategy, string> = {
  VISUAL_PRIMARY: 'Pipeline: Full Visual & Forensic Analysis',
  TEXT_OCR_PRIMARY: 'Pipeline: Full Article OCR & Fact Verification',
  HYBRID_VISUAL_AND_TEXT: 'Pipeline: Combined Visual + Text Verification',
};

export const ResultsDashboard: React.FC<ResultsDashboardProps> = ({ report }) => {
  const paragraphGroups = useMemo(
    () => buildParagraphGroups(report.original_content, report.claims),
    [report.original_content, report.claims]
  );

  const [viewMode, setViewMode] = useState<'sentence' | 'paragraph'>(() =>
    paragraphGroups.length > 3 ? 'paragraph' : 'sentence'
  );
  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(
    report.claims[0]?.claim_id ?? null
  );
  const [selectedParagraphIdx, setSelectedParagraphIdx] = useState<number>(0);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    setViewMode(paragraphGroups.length > 3 ? 'paragraph' : 'sentence');
    setSelectedClaimId(report.claims[0]?.claim_id ?? null);
    setSelectedParagraphIdx(0);
  }, [report.analysis_id, paragraphGroups.length, report.claims]);

  const verdictStyle = VERDICT_BANNER[report.overall_verdict];
  const { stats } = report;
  const totalSourcesCited = report.claims.reduce((sum, c) => sum + c.evidence.length, 0);
  const imageMeta = report.image_analysis;

  const visualVerdict = !imageMeta
    ? null
    : imageMeta.image_classification === 'AI_GENERATED_IMAGE'
    ? {
        title: 'Suspected AI-Generated Image',
        description: 'Visual analysis detected characteristics associated with AI-generated images.',
        color: 'rose',
      }
    : imageMeta.image_classification === 'EDITED_MANIPULATED_IMAGE'
    ? {
        title: 'Suspected Manipulated Image',
        description: 'Visual analysis detected possible signs of image editing or manipulation.',
        color: 'amber',
      }
    : imageMeta.image_classification === 'PLAIN_PHOTOGRAPH' &&
      imageMeta.ai_manipulation_likelihood <= 30
    ? {
        title: 'Likely Authentic Image',
        description: 'The image appears consistent with a real photograph, with no strong visual indicators of AI generation or manipulation.',
        color: 'emerald',
      }
    : imageMeta.ai_manipulation_likelihood >= 65
    ? {
        title: 'High Visual Manipulation Concern',
        description: 'Visual analysis detected indicators that may be associated with AI generation or image manipulation.',
        color: 'rose',
      }
    : {
        title: 'Image Authenticity Uncertain',
        description: 'The available visual indicators are not sufficient to determine whether this image is authentic or manipulated.',
        color: 'amber',
      };

  const likelihoodBarColor =
    !imageMeta
      ? 'bg-slate-400'
      : imageMeta.ai_manipulation_likelihood >= 65
      ? 'bg-rose-500'
      : imageMeta.ai_manipulation_likelihood >= 35
      ? 'bg-amber-500'
      : 'bg-emerald-500';

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    setPdfError(null);
    try {
      await downloadReportPdf(report);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'Failed to generate PDF report.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      {report.source_status.warnings.length > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div className="space-y-1">
              <p className="font-bold">External Source Notice</p>
              {report.source_status.warnings.map((w, i) => (
                <p key={i}>{w}</p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 1. OVERALL FULL ANALYSIS */}
      <div className={`rounded-2xl border-2 p-6 shadow-sm ${verdictStyle.box}`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                Overall Analysis
              </span>
              <span className={`rounded-full px-3 py-1 text-xs font-extrabold tracking-wide ${verdictStyle.badge}`}>
                {verdictStyle.shortLabel}
              </span>
              <span className="rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-600">
                {report.input_type} input
              </span>
              {imageMeta && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                    IMAGE_CLASS_META[imageMeta.image_classification].pillClass
                  }`}
                >
                  {IMAGE_CLASS_META[imageMeta.image_classification].icon}
                  {IMAGE_CLASS_META[imageMeta.image_classification].label}
                </span>
              )}
              <span className="text-xs text-slate-500">
                ID: <span className="font-mono">{report.analysis_id}</span>
              </span>
            </div>

            <div className="mt-3 flex items-start gap-3">
              <div className="mt-0.5 shrink-0">{verdictStyle.icon}</div>
              <div>
                <h2 className={`text-xl font-extrabold sm:text-2xl ${verdictStyle.accentText}`}>
                  {verdictStyle.title}
                </h2>
                <p className="mt-0.5 text-xs font-medium text-slate-600">{verdictStyle.subtitle}</p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-white/80 bg-white/90 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Full Submission Summary
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">{report.title}</p>
              {report.source_url && (
                <a
                  href={report.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                >
                  {report.source_url}
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                {report.overall_assessment}
              </p>
              <div className="mt-3 flex flex-wrap gap-3 border-t border-slate-200/80 pt-2.5 text-xs font-semibold text-slate-600">
                <span>Factual Claims: {stats.total_factual_claims}</span>
                <span>&bull;</span>
                <span>Non-Factual Opinions: {stats.not_factual_count}</span>
                <span>&bull;</span>
                <span>External Evidence Links Cited: {totalSourcesCited}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-60"
            >
              {downloadingPdf ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Download PDF Report
            </button>
            {pdfError && <p className="text-xs text-rose-600">{pdfError}</p>}
          </div>
        </div>
      </div>

      {/* 2. IMAGE UNDERSTANDING & AI/MANIPULATION LIKELIHOOD */}
      {imageMeta && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2">
              <Eye className="h-5 w-5 text-blue-600" />
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Full Visual &amp; AI Manipulation Analysis
                </h3>
                <p className="text-xs text-slate-500">
                  {STRATEGY_LABEL[imageMeta.analysis_strategy]}
                </p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                IMAGE_CLASS_META[imageMeta.image_classification].pillClass
              }`}
            >
              {IMAGE_CLASS_META[imageMeta.image_classification].icon}
              {IMAGE_CLASS_META[imageMeta.image_classification].label}
            </span>
          </div>

          {visualVerdict && (
            <div
              className={`mb-5 rounded-xl border p-4 ${
                visualVerdict.color === 'emerald'
                  ? 'border-emerald-300 bg-emerald-50'
                  : visualVerdict.color === 'rose'
                  ? 'border-rose-300 bg-rose-50'
                  : 'border-amber-300 bg-amber-50'
              }`}
            >
              <div className="flex items-center gap-2">
                {visualVerdict.color === 'emerald' ? (
                  <ShieldCheck className="h-6 w-6 text-emerald-600" />
                ) : visualVerdict.color === 'rose' ? (
                  <ShieldAlert className="h-6 w-6 text-rose-600" />
                ) : (
                  <AlertTriangle className="h-6 w-6 text-amber-600" />
                )}
                <h3 className="text-lg font-extrabold text-slate-900">
                  {visualVerdict.title}
                </h3>
              </div>
              <p className="mt-2 text-sm text-slate-700">
                {visualVerdict.description}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                This is an AI-based visual assessment, not definitive proof of authenticity.
                Image authenticity and factual accuracy are evaluated separately.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Whole-Image Visual Understanding
                </h4>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                  {imageMeta.visual_summary}
                </p>
              </div>

              {imageMeta.forensic_indicators.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Visual &amp; Forensic Indicators
                  </h4>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                    {imageMeta.forensic_indicators.map((indicator, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                        <span>{indicator}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 lg:col-span-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    AI / Manipulation Likelihood
                  </span>
                  <span className="text-2xl font-extrabold text-slate-900">
                    {imageMeta.ai_manipulation_likelihood}%
                  </span>
                </div>
                <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    style={{ width: `${imageMeta.ai_manipulation_likelihood}%` }}
                    className={`h-full rounded-full transition-all ${likelihoodBarColor}`}
                  />
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-700">
                  {imageMeta.forensic_explanation}
                </p>
              </div>

              <div className="mt-4 flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50/70 p-2.5 text-[11px] text-blue-900">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                <span>{imageMeta.uncertainty_note}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. FACTUAL EVIDENCE PERCENTAGE BREAKDOWN */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Evidence Verification Breakdown
            </h3>
            <p className="text-xs text-slate-500">
              Percentages reflect the {stats.total_factual_claims} factual claim(s) verified against
              external sources (separate from AI/manipulation likelihood).
            </p>
          </div>
          <span className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800">
            Total Factual Claims: {stats.total_factual_claims}
          </span>
        </div>

        {stats.total_factual_claims === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center text-sm text-slate-600">
            No objectively verifiable factual claims were found in this submission.
          </div>
        ) : (
          <>
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-100">
              {stats.supported_percentage > 0 && (
                <div
                  style={{ width: `${stats.supported_percentage}%` }}
                  className="bg-emerald-500 transition-all"
                  title={`Supporting Evidence: ${stats.supported_percentage}%`}
                />
              )}
              {stats.partially_supported_percentage > 0 && (
                <div
                  style={{ width: `${stats.partially_supported_percentage}%` }}
                  className="bg-amber-400 transition-all"
                  title={`Partially Supported: ${stats.partially_supported_percentage}%`}
                />
              )}
              {stats.contradicted_percentage > 0 && (
                <div
                  style={{ width: `${stats.contradicted_percentage}%` }}
                  className="bg-rose-500 transition-all"
                  title={`Contradicting Evidence: ${stats.contradicted_percentage}%`}
                />
              )}
              {stats.unverified_percentage > 0 && (
                <div
                  style={{ width: `${stats.unverified_percentage}%` }}
                  className="bg-slate-400 transition-all"
                  title={`Unverified: ${stats.unverified_percentage}%`}
                />
              )}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Supporting Evidence
                </div>
                <p className="mt-1.5 text-2xl font-extrabold text-emerald-900">
                  {stats.supported_percentage}%
                </p>
                <p className="text-xs text-emerald-700">{stats.supported_count} claim(s)</p>
              </div>

              <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-800">
                  <XCircle className="h-4 w-4 text-rose-600" />
                  Contradicting Evidence
                </div>
                <p className="mt-1.5 text-2xl font-extrabold text-rose-900">
                  {stats.contradicted_percentage}%
                </p>
                <p className="text-xs text-rose-700">{stats.contradicted_count} claim(s)</p>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Partially Supported
                </div>
                <p className="mt-1.5 text-2xl font-extrabold text-amber-950">
                  {stats.partially_supported_percentage}%
                </p>
                <p className="text-xs text-amber-800">
                  {stats.partially_supported_count} claim(s)
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <HelpCircle className="h-4 w-4 text-slate-500" />
                  Unverified
                </div>
                <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
                  {stats.unverified_percentage}%
                </p>
                <p className="text-xs text-slate-600">{stats.unverified_count} claim(s)</p>
              </div>
            </div>
          </>
        )}
      </div>

      {/* 4. CLAIM INSPECTOR */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ClaimHighlighter
            content={report.original_content}
            claims={report.claims}
            selectedClaimId={selectedClaimId}
            onSelectClaim={setSelectedClaimId}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            paragraphGroups={paragraphGroups}
            selectedParagraphIdx={selectedParagraphIdx}
            onSelectParagraph={setSelectedParagraphIdx}
            imagePreviewDataUrl={report.image_preview_data_url}
            hasBoundingBoxes={report.has_bounding_boxes}
            imageAnalysis={report.image_analysis}
          />
        </div>

        <div className="lg:col-span-5">
          <EvidencePanel
            claims={report.claims}
            selectedClaimId={selectedClaimId}
            onSelectClaim={setSelectedClaimId}
            viewMode={viewMode}
            paragraphGroups={paragraphGroups}
            selectedParagraphIdx={selectedParagraphIdx}
            onSelectParagraph={setSelectedParagraphIdx}
          />
        </div>
      </div>
    </div>
  );
};