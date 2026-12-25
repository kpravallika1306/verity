export type InputType = 'text' | 'url' | 'image';

export type ClaimClassification =
  | 'SUPPORTED'
  | 'CONTRADICTED'
  | 'PARTIALLY_SUPPORTED'
  | 'UNVERIFIED'
  | 'NOT_FACTUAL';

export type OverallVerdict =
  | 'MOSTLY_SUPPORTED'
  | 'MIXED_EVIDENCE'
  | 'MOSTLY_CONTRADICTED'
  | 'INSUFFICIENT_EVIDENCE'
  | 'NO_FACTUAL_CLAIMS';

export type ImageClassification =
  | 'PLAIN_PHOTOGRAPH'
  | 'AI_GENERATED_IMAGE'
  | 'EDITED_MANIPULATED_IMAGE'
  | 'NEWS_ARTICLE_SCREENSHOT'
  | 'SOCIAL_MEDIA_MEME'
  | 'MIXED_TEXT_AND_VISUAL';

export type ImageAnalysisStrategy =
  | 'VISUAL_PRIMARY'
  | 'TEXT_OCR_PRIMARY'
  | 'HYBRID_VISUAL_AND_TEXT';

export interface ImageAnalysisDetails {
  image_classification: ImageClassification;
  analysis_strategy: ImageAnalysisStrategy;
  visual_summary: string;
  extracted_text: string;
  ai_manipulation_likelihood: number;
  forensic_indicators: string[];
  forensic_explanation: string;
  uncertainty_note: string;
}

export interface BoundingBox {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

export interface EvidenceItem {
  evidence_id: string;
  source_provider: 'google_fact_check' | 'gdelt';
  source_name: string;
  title: string;
  url: string;
  published_date: string | null;
  excerpt: string;
  fact_check_rating: string | null;
  stance: 'supporting' | 'contradicting' | 'contextual';
}

export interface AnalyzedClaim {
  claim_id: string;
  original_sentence: string;
  claim_text: string;
  claim_type: 'FACTUAL' | 'NOT_FACTUAL';
  keywords: string[];
  search_query: string;
  classification: ClaimClassification;
  explanation: string;
  evidence: EvidenceItem[];
  bounding_box: BoundingBox | null;
}

export interface VerificationStats {
  total_claims_extracted: number;
  total_factual_claims: number;
  supported_count: number;
  contradicted_count: number;
  partially_supported_count: number;
  unverified_count: number;
  not_factual_count: number;
  supported_percentage: number;
  contradicted_percentage: number;
  partially_supported_percentage: number;
  unverified_percentage: number;
}

export interface SourceStatus {
  google_fact_check: 'ok' | 'unavailable' | 'error' | 'no_key';
  gdelt: 'ok' | 'unavailable' | 'error';
  warnings: string[];
}

export interface AnalysisReport {
  analysis_id: string;
  title: string;
  input_type: InputType;
  source_url: string | null;
  original_content: string;
  image_preview_data_url: string | null;
  has_bounding_boxes: boolean;
  image_analysis?: ImageAnalysisDetails | null;
  created_at: string;
  overall_verdict: OverallVerdict;
  overall_assessment: string;
  stats: VerificationStats;
  claims: AnalyzedClaim[];
  source_status: SourceStatus;
  saved_to_history: boolean;
}

export interface HistorySummary {
  analysis_id: string;
  title: string;
  input_type: InputType;
  source_url: string | null;
  created_at: string;
  overall_verdict: OverallVerdict;
  overall_assessment: string;
  stats: VerificationStats;
}

export interface HistoryListResponse {
  items: HistorySummary[];
  total: number;
}