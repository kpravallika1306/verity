import asyncio
import uuid
from datetime import datetime, timezone
from typing import List, Optional

from app.database.mongodb import db_manager
from app.models.schemas import (
    AnalysisReport,
    AnalyzedClaim,
    BoundingBox,
    EvidenceItem,
    ExtractedClaim,
    ImageAnalysisDetails,
    InputType,
    OverallVerdict,
    SourceStatus,
    VerificationStats,
)
from app.services.article_extractor import extract_article_from_url
from app.services.fact_check_service import search_fact_checks
from app.services.gdelt_service import search_gdelt_news
from app.services.gemini_service import (
    extract_claims_from_text,
    generate_overall_assessment,
    verify_claim_against_evidence,
)
from app.services.image_ocr_service import OCRRegion, extract_text_from_image


def _compute_stats(claims: List[AnalyzedClaim]) -> VerificationStats:
    total_extracted = len(claims)
    supported = sum(1 for c in claims if c.classification == "SUPPORTED")
    contradicted = sum(1 for c in claims if c.classification == "CONTRADICTED")
    partially = sum(1 for c in claims if c.classification == "PARTIALLY_SUPPORTED")
    unverified = sum(1 for c in claims if c.classification == "UNVERIFIED")
    not_factual = sum(1 for c in claims if c.classification == "NOT_FACTUAL")

    total_factual = supported + contradicted + partially + unverified
    if total_factual == 0:
        return VerificationStats(
            total_claims_extracted=total_extracted,
            total_factual_claims=0,
            supported_count=0,
            contradicted_count=0,
            partially_supported_count=0,
            unverified_count=0,
            not_factual_count=not_factual,
            supported_percentage=0.0,
            contradicted_percentage=0.0,
            partially_supported_percentage=0.0,
            unverified_percentage=0.0,
        )

    return VerificationStats(
        total_claims_extracted=total_extracted,
        total_factual_claims=total_factual,
        supported_count=supported,
        contradicted_count=contradicted,
        partially_supported_count=partially,
        unverified_count=unverified,
        not_factual_count=not_factual,
        supported_percentage=round((supported / total_factual) * 100, 1),
        contradicted_percentage=round((contradicted / total_factual) * 100, 1),
        partially_supported_percentage=round((partially / total_factual) * 100, 1),
        unverified_percentage=round((unverified / total_factual) * 100, 1),
    )


def _determine_overall_verdict(stats: VerificationStats) -> OverallVerdict:
    if stats.total_factual_claims == 0:
        return "NO_FACTUAL_CLAIMS"
    if stats.unverified_percentage >= 75.0:
        return "INSUFFICIENT_EVIDENCE"
    if stats.contradicted_count > 0 and stats.supported_count == 0 and stats.partially_supported_count == 0:
        return "MOSTLY_CONTRADICTED"
    if stats.contradicted_percentage > 50.0:
        return "MOSTLY_CONTRADICTED"
    if stats.supported_percentage >= 65.0 and stats.contradicted_count == 0:
        return "MOSTLY_SUPPORTED"
    if stats.supported_count > 0 or stats.contradicted_count > 0 or stats.partially_supported_count > 0:
        return "MIXED_EVIDENCE"
    return "INSUFFICIENT_EVIDENCE"


def _attach_bounding_box(claim: ExtractedClaim, regions: List[OCRRegion]) -> Optional[BoundingBox]:
    if not regions:
        return None
    target = claim.original_sentence.lower().strip()
    if not target:
        return None

    best_box: Optional[BoundingBox] = None
    best_overlap = 0.0
    target_words = set(target.split())

    for reg in regions:
        if not reg.bounding_box or not reg.text:
            continue
        reg_lower = reg.text.lower()
        if target in reg_lower or reg_lower in target:
            return reg.bounding_box
        reg_words = set(reg_lower.split())
        if not target_words or not reg_words:
            continue
        overlap = len(target_words & reg_words) / max(len(target_words), 1)
        if overlap > best_overlap and overlap >= 0.35:
            best_overlap = overlap
            best_box = reg.bounding_box

    if best_box is None and len(regions) == 1 and regions[0].bounding_box is not None:
        return regions[0].bounding_box
    return best_box


async def _run_core_pipeline(
    content: str,
    input_type: InputType,
    source_url: Optional[str] = None,
    preset_title: Optional[str] = None,
    image_preview_data_url: Optional[str] = None,
    ocr_regions: Optional[List[OCRRegion]] = None,
    image_analysis: Optional[ImageAnalysisDetails] = None,
) -> AnalysisReport:
    title, extracted_claims = await extract_claims_from_text(content, existing_title=preset_title)

    if ocr_regions:
        for claim in extracted_claims:
            claim.bounding_box = _attach_bounding_box(claim, ocr_regions)

    has_bounding_boxes = any(c.bounding_box is not None for c in extracted_claims)

    fc_statuses: List[str] = []
    gdelt_statuses: List[str] = []

    async def process_single_claim(claim: ExtractedClaim) -> AnalyzedClaim:
        if claim.claim_type == "NOT_FACTUAL":
            return await verify_claim_against_evidence(claim, [])

        query = claim.search_query or " ".join(claim.keywords) or claim.claim_text[:100]
        fc_task = search_fact_checks(query, max_results=4)
        gdelt_task = search_gdelt_news(claim.keywords, query, max_results=4)
        (fc_items, fc_status), (gdelt_items, gdelt_status) = await asyncio.gather(fc_task, gdelt_task)

        fc_statuses.append(fc_status)
        gdelt_statuses.append(gdelt_status)

        combined_evidence: List[EvidenceItem] = [*fc_items, *gdelt_items]
        return await verify_claim_against_evidence(claim, combined_evidence)

    analyzed_claims = await asyncio.gather(*(process_single_claim(c) for c in extracted_claims))
    stats = _compute_stats(list(analyzed_claims))
    overall_verdict = _determine_overall_verdict(stats)
    overall_assessment = await generate_overall_assessment(title, stats, list(analyzed_claims))

    if image_analysis is not None:
        overall_assessment = (
            f"{overall_assessment} "
            f"Visual & Forensic Summary ({image_analysis.image_classification.replace('_', ' ').title()}): "
            f"{image_analysis.forensic_explanation}"
        )

    warnings: List[str] = []
    fc_overall = "ok"
    if "no_key" in fc_statuses:
        fc_overall = "no_key"
        warnings.append(
            "Google Fact Check Tools API key is not configured; verification relied on GDELT news coverage."
        )
    elif fc_statuses and all(s == "error" for s in fc_statuses):
        fc_overall = "error"
        warnings.append("Google Fact Check Tools API encountered errors during evidence retrieval.")

    gdelt_overall = "ok"
    if gdelt_statuses and all(s == "error" for s in gdelt_statuses):
        gdelt_overall = "error"
        warnings.append("GDELT DOC API was temporarily unavailable or rate-limited; some evidence may be incomplete.")

    report = AnalysisReport(
        analysis_id=str(uuid.uuid4())[:12],
        title=title,
        input_type=input_type,
        source_url=source_url,
        original_content=content,
        image_preview_data_url=image_preview_data_url,
        has_bounding_boxes=has_bounding_boxes,
        image_analysis=image_analysis,
        created_at=datetime.now(timezone.utc).isoformat(),
        overall_verdict=overall_verdict,
        overall_assessment=overall_assessment,
        stats=stats,
        claims=list(analyzed_claims),
        source_status=SourceStatus(
            google_fact_check=fc_overall,
            gdelt=gdelt_overall,
            warnings=warnings,
        ),
        saved_to_history=False,
    )

    saved = await db_manager.save_analysis(report)
    report.saved_to_history = saved
    return report


async def verify_text_or_url(text: Optional[str], url: Optional[str]) -> AnalysisReport:
    if url and url.strip():
        article = await extract_article_from_url(url.strip())
        return await _run_core_pipeline(
            content=article.content,
            input_type="url",
            source_url=article.url,
            preset_title=article.title,
        )

    assert text is not None
    return await _run_core_pipeline(
        content=text,
        input_type="text",
    )


async def verify_image(image_bytes: bytes, mime_type: str) -> AnalysisReport:
    ocr_result = await extract_text_from_image(image_bytes, mime_type)
    return await _run_core_pipeline(
        content=ocr_result.pipeline_content,
        input_type="image",
        preset_title=ocr_result.headline,
        image_preview_data_url=ocr_result.preview_data_url,
        ocr_regions=ocr_result.regions,
        image_analysis=ocr_result.details,
    )