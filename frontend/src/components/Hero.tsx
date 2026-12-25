import React from 'react';
import { ArrowDown, CheckCircle2, Globe, SearchCheck } from 'lucide-react';

interface HeroProps {
  onStartClick: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onStartClick }) => {
  return (
    <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-white via-slate-50 to-blue-50/40 py-14 sm:py-20">
      <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-xs font-semibold text-blue-800">
          <SearchCheck className="h-3.5 w-3.5 text-blue-600" />
          Claim-Level Fact Verification &bull; Real-World Evidence
        </div>

        <h1 className="mx-auto max-w-3xl text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
          Don&apos;t just read the news.{' '}
          <span className="text-blue-600">Verify it.</span>
        </h1>

        <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
          Verify news articles, claims, and screenshots using AI-powered analysis and real-world
          evidence.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={onStartClick}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3.5 text-sm font-semibold text-white shadow-md transition-all hover:bg-blue-700 hover:shadow-lg"
          >
            Start Verifying Now
            <ArrowDown className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-3 text-left sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200/90 bg-white/80 p-4 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Sentence-Level Claims
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Extracts individual factual assertions and highlights each sentence by evidence status.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/90 bg-white/80 p-4 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Globe className="h-4 w-4 text-blue-600" />
              Live External Sources
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Retrieves real citations from Google Fact Check Tools API and GDELT global news.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/90 bg-white/80 p-4 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <SearchCheck className="h-4 w-4 text-slate-700" />
              Zero Fabricated Sources
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Separates retrieved evidence from AI interpretation and marks missing proof as Unverified.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
