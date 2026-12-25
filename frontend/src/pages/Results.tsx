import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react';
import { ResultsDashboard } from '../components/ResultsDashboard';
import { fetchAnalysisById } from '../services/api';
import { AnalysisReport } from '../types';

export const Results: React.FC = () => {
  const { analysisId } = useParams<{ analysisId: string }>();
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!analysisId) return;
    setLoading(true);
    setError(null);
    fetchAnalysisById(analysisId)
      .then(setReport)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load analysis report.'))
      .finally(() => setLoading(false));
  }, [analysisId]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6">
        <Link
          to="/history"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Analysis History
        </Link>
      </div>

      {loading && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-12">
          <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
          <p className="mt-3 text-sm font-medium text-slate-600">Loading verification report...</p>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <p className="font-bold">Could not load report</p>
            <p className="mt-1">{error}</p>
          </div>
        </div>
      )}

      {report && <ResultsDashboard report={report} />}
    </div>
  );
};
