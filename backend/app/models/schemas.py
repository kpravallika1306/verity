from typing import List, Literal, Optional
from pydantic import BaseModel, Field


InputType = Literal["text", "url", "image"]

ClaimClassification = Literal[
    "SUPPORTED",
    "CONTRADICTED",
    "PARTIALLY_SUPPORTED",
    "UNVERIFIED",
    "NOT_FACTUAL",
]

OverallVerdict = Literal[
    "MOSTLY_SUPPORTED",
    "MIXED_EVIDENCE",
    "MOSTLY_CONTRADICTED",
    "INSUFFICIENT_EVIDENCE",
    "NO_FACTUAL_CLAIMS",
]

ImageClassification = Literal[
    "PLAIN_PHOTOGRAPH",
    "AI_GENERATED_IMAGE",
    "EDITED_MANIPULATED_IMAGE",
    "NEWS_ARTICLE_SCREENSHOT",
    "SOCIAL_MEDIA_MEME",
    "MIXED_TEXT_AND_VISUAL",
]

ImageAnalysisStrategy = Literal[
    "VISUAL_PRIMARY",
    "TEXT_OCR_PRIMARY",
    "HYBRID_VISUAL_AND_TEXT",
]


class AnalyzeTextRequest(BaseModel):
    text: Optional[str] = Field(default=None, description="News claim or full article text")
    url: Optional[str] = Field(default=None, description="News article URL to fetch and analyze")


class BoundingBox(BaseModel):
    ymin: int = Field(ge=0, le=1000)
    xmin: int = Field(ge=0, le=1000)
    ymax: int = Field(ge=0, le=1000)
    xmax: int = Field(ge=0, le=1000)


class EvidenceItem(BaseModel):
    evidence_id: str
    source_provider: Literal["google_fact_check", "gdelt"]
    source_name: str
    title: str
    url: str
    published_date: Optional[str] = None
    excerpt: str
    fact_check_rating: Optional[str] = None
    stance: Literal["supporting", "contradicting", "contextual"] = "contextual"


class ExtractedClaim(BaseModel):
    claim_id: str
    original_sentence: str
    claim_text: str
    claim_type: Literal["FACTUAL", "NOT_FACTUAL"]
    keywords: List[str] = Field(default_factory=list)
    search_query: str = ""
    bounding_box: Optional[BoundingBox] = None


class AnalyzedClaim(BaseModel):
    claim_id: str
    original_sentence: str
    claim_text: str
    claim_type: Literal["FACTUAL", "NOT_FACTUAL"]
    keywords: List[str] = Field(default_factory=list)
    search_query: str = ""
    classification: ClaimClassification
    explanation: str
    evidence: List[EvidenceItem] = Field(default_factory=list)
    bounding_box: Optional[BoundingBox] = None


class VerificationStats(BaseModel):
    total_claims_extracted: int
    total_factual_claims: int
    supported_count: int
    contradicted_count: int
    partially_supported_count: int
    unverified_count: int
    not_factual_count: int
    supported_percentage: float
    contradicted_percentage: float
    partially_supported_percentage: float
    unverified_percentage: float


class SourceStatus(BaseModel):
    google_fact_check: Literal["ok", "unavailable", "error", "no_key"]
    gdelt: Literal["ok", "unavailable", "error"]
    warnings: List[str] = Field(default_factory=list)


class ImageAnalysisDetails(BaseModel):
    image_classification: ImageClassification
    analysis_strategy: ImageAnalysisStrategy
    visual_summary: str
    extracted_text: str = ""
    ai_manipulation_likelihood: int = Field(ge=0, le=100)
    forensic_indicators: List[str] = Field(default_factory=list)
    forensic_explanation: str
    uncertainty_note: str


class AnalysisReport(BaseModel):
    analysis_id: str
    title: str
    input_type: InputType
    source_url: Optional[str] = None
    original_content: str
    image_preview_data_url: Optional[str] = None
    has_bounding_boxes: bool = False
    image_analysis: Optional[ImageAnalysisDetails] = None
    created_at: str
    overall_verdict: OverallVerdict
    overall_assessment: str
    stats: VerificationStats
    claims: List[AnalyzedClaim]
    source_status: SourceStatus
    saved_to_history: bool = False


class HistorySummary(BaseModel):
    analysis_id: str
    title: str
    input_type: InputType
    source_url: Optional[str] = None
    created_at: str
    overall_verdict: OverallVerdict
    overall_assessment: str
    stats: VerificationStats


class HistoryListResponse(BaseModel):
    items: List[HistorySummary]
    total: int


class DeleteResponse(BaseModel):
    deleted: bool
    analysis_id: str