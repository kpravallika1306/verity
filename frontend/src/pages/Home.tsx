import React, { useRef, useState } from 'react';
import { AlertCircle, Cpu, Database, FileCheck2, Globe, Search } from 'lucide-react';
import { Hero } from '../components/Hero';
import { ImageUploadCard } from '../components/ImageUploadCard';
import { LoadingState } from '../components/LoadingState';
import { ResultsDashboard } from '../components/ResultsDashboard';
import { TextInputCard } from '../components/TextInputCard';
import { analyzeNewsImage, analyzeTextOrUrl } from '../services/api';
import { AnalysisReport } from '../types';

export const Home: React.FC = () => {
  const [loadingMode, setLoadingMode] = useState<'text' | 'url' | 'image' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  const scrollToVerify = () => {
    document.getElementById('verify-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleTextOrUrlSubmit = async (payload: { text?: string; url?: string }) => {
    setError(null);
    setReport(null);
    setLoadingMode(payload.url ? 'url' : 'text');
    try {
      const result = await analyzeTextOrUrl(payload);
      setReport(result);
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred during analysis.');
    } finally {
      setLoadingMode(null);
    }
  };

  const handleImageSubmit = async (file: File) => {
    setError(null);
    setReport(null);
    setLoadingMode('image');
    try {
      const result = await analyzeNewsImage(file);
      setReport(result);
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred while analyzing the image.');
    } finally {
      setLoadingMode(null);
    }
  };

  const pipelineSteps = [
    {
      icon: FileCheck2,
      title: '1. Content Extraction',
      desc: 'Extracts clean article text from pasted claims, web URLs, or uploaded screenshots via Gemini Vision OCR.',
    },
    {
      icon: Cpu,
      title: '2. Claim Extraction',
      desc: 'Separates individual verifiable factual statements from opinions, predictions, and commentary.',
    },
    {
      icon: Globe,
      title: '3. Real-World Evidence',
      desc: 'Queries Google Fact Check Tools API and GDELT DOC API for independent reporting and fact-checks.',
    },
    {
      icon: Search,
      title: '4. AI Comparison & Highlighting',
      desc: 'Classifies each claim strictly from retrieved evidence and highlights every sentence interactively.',
    },
    {
      icon: Database,
      title: '5. Report & History',
      desc: 'Saves structured reports in MongoDB Atlas and generates downloadable VERITY PDF reports.',
    },
  ];

  return (
    <div>
      <Hero onStartClick={scrollToVerify} />

      <section id="verify-section" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8 text-center">
          <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Submit News for Verification
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Choose text, a live article URL, or an image screenshot—every input uses the same
            evidence-backed pipeline.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <TextInputCard disabled={loadingMode !== null} onSubmit={handleTextOrUrlSubmit} />
          <ImageUploadCard disabled={loadingMode !== null} onSubmit={handleImageSubmit} />
        </div>

        {error && (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-bold">Verification Could Not Be Completed</p>
              <p className="mt-0.5">{error}</p>
            </div>
          </div>
        )}

        {loadingMode && (
          <div className="mt-10">
            <LoadingState mode={loadingMode} />
          </div>
        )}

        {report && !loadingMode && (
          <div ref={resultsRef} className="mt-12 border-t border-slate-200 pt-10">
            <ResultsDashboard report={report} />
          </div>
        )}
      </section>

      <section id="how-it-works" className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 text-center">
            <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">How VERITY Works</h2>
            <p className="mt-2 text-sm text-slate-600">
              Transparent 5-stage architecture engineered for explainability rather than black-box
              guessing.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {pipelineSteps.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5"
                >
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{step.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
