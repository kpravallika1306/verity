import React from 'react';
import { BookOpen, Database, Globe, ShieldCheck } from 'lucide-react';

export const About: React.FC = () => {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
          <ShieldCheck className="h-4 w-4" />
          About VERITY
        </div>
        <h1 className="mt-3 text-3xl font-extrabold text-slate-900">
          Explainable, Evidence-First News Verification
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-slate-600">
          VERITY was built to solve a core weakness in naive AI fake-news detectors: asking a
          language model &ldquo;is this true?&rdquo; without live evidence leads to hallucinations and
          false confidence. Instead, VERITY decomposes articles into atomic claims, retrieves real
          evidence from established fact-checking and news databases, and explains every
          classification sentence by sentence.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
            <BookOpen className="h-5 w-5 text-blue-600" />
            <h2 className="mt-3 text-sm font-bold text-slate-900">Google Fact Check Tools</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Retrieves ClaimReview articles, ratings, and publisher links from accredited
              fact-checking organizations worldwide.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
            <Globe className="h-5 w-5 text-blue-600" />
            <h2 className="mt-3 text-sm font-bold text-slate-900">GDELT DOC 2.0 API</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Searches global news reporting, prioritizing official domains and reputable journalism
              while deduplicating syndicated mirrors.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
            <Database className="h-5 w-5 text-blue-600" />
            <h2 className="mt-3 text-sm font-bold text-slate-900">Epistemic Safeguards</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Claims lacking sufficient evidence are labeled UNVERIFIED rather than false, and AI
              explanations are strictly separated from retrieved citations.
            </p>
          </div>
        </div>

        <div className="mt-8 rounded-xl border border-slate-200 bg-slate-900 p-6 text-white">
          <h2 className="text-base font-bold">Classification Standards</h2>
          <ul className="mt-3 space-y-2 text-xs text-slate-300">
            <li>
              <strong className="text-emerald-400">SUPPORTED:</strong> Reliable retrieved evidence
              directly confirms the factual claim.
            </li>
            <li>
              <strong className="text-rose-400">CONTRADICTED:</strong> Reliable retrieved evidence
              directly refutes the factual claim.
            </li>
            <li>
              <strong className="text-amber-400">PARTIALLY SUPPORTED:</strong> Some elements are
              accurate, while important details, numbers, or context are misleading or wrong.
            </li>
            <li>
              <strong className="text-slate-300">UNVERIFIED:</strong> Available evidence is
              insufficient or absent—never treated automatically as false.
            </li>
            <li>
              <strong className="text-slate-400">NOT FACTUAL:</strong> Opinions, predictions, and
              subjective commentary excluded from factual accuracy percentages.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};
