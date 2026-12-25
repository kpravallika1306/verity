import { AnalysisReport, HistoryListResponse } from '../types';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/$/, '');

async function parseError(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.detail === 'string') return data.detail;
    if (Array.isArray(data?.detail)) return data.detail.map((d: { msg?: string }) => d.msg).join(', ');
  } catch {
    // Ignore JSON parsing failure
  }
  return `Request failed with status ${response.status}`;
}

export async function analyzeTextOrUrl(payload: { text?: string; url?: string }): Promise<AnalysisReport> {
  const response = await fetch(`${API_BASE_URL}/api/analyze/text`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json();
}

export async function analyzeNewsImage(file: File): Promise<AnalysisReport> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_BASE_URL}/api/analyze/image`, {
    method: 'POST',
    body: formData,
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json();
}

export async function fetchHistory(limit = 50, skip = 0): Promise<HistoryListResponse> {
  const response = await fetch(`${API_BASE_URL}/api/history?limit=${limit}&skip=${skip}`);
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json();
}

export async function fetchAnalysisById(analysisId: string): Promise<AnalysisReport> {
  const response = await fetch(`${API_BASE_URL}/api/history/${encodeURIComponent(analysisId)}`);
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  return response.json();
}

export async function deleteAnalysisById(analysisId: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/history/${encodeURIComponent(analysisId)}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
}

export async function downloadReportPdf(report: AnalysisReport): Promise<void> {
  let response: Response;
  if (report.saved_to_history) {
    response = await fetch(`${API_BASE_URL}/api/report/${encodeURIComponent(report.analysis_id)}/pdf`);
  } else {
    response = await fetch(`${API_BASE_URL}/api/report/pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(report),
    });
  }

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  const blob = await response.blob();
  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `VERITY-Report-${report.analysis_id}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(objectUrl);
}
