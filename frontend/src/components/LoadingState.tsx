import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';

interface LoadingStateProps {
  mode: 'text' | 'url' | 'image';
}

const STEPS_BY_MODE = {
  text: [
    'Parsing submitted news content',
    'Extracting individual factual claims via Gemini AI',
    'Querying Google Fact Check Tools & GDELT DOC API',
    'Comparing claims against retrieved real-world evidence',
    'Compiling claim-level report & saving history',
  ],
  url: [
    'Fetching and extracting readable article from URL',
    'Extracting individual factual claims via Gemini AI',
    'Querying Google Fact Check Tools & GDELT DOC API',
    'Comparing claims against retrieved real-world evidence',
    'Compiling claim-level report & saving history',
  ],
  image: [
    'Running Gemini Vision OCR & region detection on image',
    'Separating factual claims from non-factual text',
    'Querying Google Fact Check Tools & GDELT DOC API',
    'Comparing claims against retrieved real-world evidence',
    'Compiling interactive report & saving history',
  ],
};

export const LoadingState: React.FC<LoadingStateProps> = ({ mode }) => {
  const steps = STEPS_BY_MODE[mode];
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev < steps.length - 1 ? prev + 1 : prev));
    }, 2400);
    return () => clearInterval(interval);
  }, [mode, steps.length]);

  const progress = Math.round(((activeIndex + 1) / steps.length) * 100);

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-blue-200 bg-white p-8 shadow-md">
      <div className="flex items-center gap-3">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        <div>
          <h3 className="text-lg font-bold text-slate-900">Verifying Content with Real-World Evidence</h3>
          <p className="text-xs text-slate-500">
            This typically takes 8–20 seconds depending on the number of factual claims.
          </p>
        </div>
      </div>

      <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-blue-600 transition-all duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="mt-6 space-y-3">
        {steps.map((step, idx) => {
          const isDone = idx < activeIndex;
          const isActive = idx === activeIndex;
          return (
            <div key={step} className="flex items-center gap-3 text-sm">
              {isDone ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              ) : isActive ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-blue-600" />
              ) : (
                <div className="h-4 w-4 shrink-0 rounded-full border border-slate-300" />
              )}
              <span
                className={
                  isDone
                    ? 'font-medium text-emerald-700'
                    : isActive
                    ? 'font-semibold text-slate-900'
                    : 'text-slate-400'
                }
              >
                {step}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
