from io import BytesIO
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.main import app
from app.models.schemas import AnalysisReport, AnalyzedClaim, EvidenceItem, ExtractedClaim, HistorySummary, SourceStatus
from app.services.pdf_service import generate_pdf_report
from app.services.verification_service import _compute_stats, _determine_overall_verdict
from app.utils.validators import ValidationError, validate_image_upload, validate_public_url, validate_text_input


client = TestClient(app)


def _make_sample_png_bytes() -> bytes:
    img = Image.new("RGB", (200, 100), color=(240, 240, 240))
    buf = BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_health_endpoint():
    resp = client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert "database" in body


def test_text_validation_rejects_short_and_allows_valid():
    with pytest.raises(ValidationError):
        validate_text_input("Too short")
    cleaned = validate_text_input("  The Reserve Bank announced a new policy rate on Tuesday.  ")
    assert cleaned.startswith("The Reserve Bank")


def test_url_validation_blocks_ssrf_and_invalid_schemes():
    with pytest.raises(ValidationError):
        validate_public_url("http://127.0.0.1:8000/secret")
    with pytest.raises(ValidationError):
        validate_public_url("file:///etc/passwd")


def test_image_validation_rejects_non_image_and_accepts_png():
    with pytest.raises(ValidationError):
        validate_image_upload("fake.png", "image/png", b"not-an-image", 1024 * 1024)

    png_bytes = _make_sample_png_bytes()
    mime, data = validate_image_upload("news.png", "image/png", png_bytes, 1024 * 1024)
    assert mime == "image/png"
    assert data == png_bytes


def test_stats_calculation_excludes_not_factual():
    claims = [
        AnalyzedClaim(
            claim_id="1",
            original_sentence="S1",
            claim_text="C1",
            claim_type="FACTUAL",
            classification="SUPPORTED",
            explanation="Confirmed.",
        ),
        AnalyzedClaim(
            claim_id="2",
            original_sentence="S2",
            claim_text="C2",
            claim_type="FACTUAL",
            classification="CONTRADICTED",
            explanation="Refuted.",
        ),
        AnalyzedClaim(
            claim_id="3",
            original_sentence="S3",
            claim_text="C3",
            claim_type="NOT_FACTUAL",
            classification="NOT_FACTUAL",
            explanation="Opinion.",
        ),
    ]
    stats = _compute_stats(claims)
    assert stats.total_factual_claims == 2
    assert stats.not_factual_count == 1
    assert stats.supported_percentage == 50.0
    assert stats.contradicted_percentage == 50.0
    assert _determine_overall_verdict(stats) == "MIXED_EVIDENCE"


@pytest.mark.asyncio
async def test_text_analysis_pipeline_end_to_end_mocked():
    fake_claims = [
        ExtractedClaim(
            claim_id="claim-1",
            original_sentence="WHO declared the outbreak a global health emergency in 2024.",
            claim_text="WHO declared the outbreak a global health emergency in 2024.",
            claim_type="FACTUAL",
            keywords=["WHO", "global health emergency", "2024"],
            search_query="WHO global health emergency 2024",
        )
    ]
    fake_evidence = [
        EvidenceItem(
            evidence_id="gdelt-1",
            source_provider="gdelt",
            source_name="who.int",
            title="WHO declares public health emergency",
            url="https://www.who.int/news/example",
            published_date="2024-08-14",
            excerpt="The World Health Organization announced...",
        )
    ]
    fake_analyzed = AnalyzedClaim(
        claim_id="claim-1",
        original_sentence="WHO declared the outbreak a global health emergency in 2024.",
        claim_text="WHO declared the outbreak a global health emergency in 2024.",
        claim_type="FACTUAL",
        keywords=["WHO"],
        search_query="WHO global health emergency 2024",
        classification="SUPPORTED",
        explanation="Official WHO reporting confirms the declaration.",
        evidence=fake_evidence,
    )

    with (
        patch("app.services.verification_service.extract_claims_from_text", new=AsyncMock(return_value=("WHO Emergency", fake_claims))),
        patch("app.services.verification_service.search_fact_checks", new=AsyncMock(return_value=([], "ok"))),
        patch("app.services.verification_service.search_gdelt_news", new=AsyncMock(return_value=(fake_evidence, "ok"))),
        patch("app.services.verification_service.verify_claim_against_evidence", new=AsyncMock(return_value=fake_analyzed)),
        patch("app.services.verification_service.generate_overall_assessment", new=AsyncMock(return_value="Supported by WHO.")),
        patch("app.database.mongodb.db_manager.save_analysis", new=AsyncMock(return_value=True)),
    ):
        resp = client.post(
            "/api/analyze/text",
            json={"text": "WHO declared the outbreak a global health emergency in 2024."},
        )
    assert resp.status_code == 200
    data = resp.json()
    assert data["title"] == "WHO Emergency"
    assert data["stats"]["supported_percentage"] == 100.0
    assert data["claims"][0]["evidence"][0]["url"] == "https://www.who.int/news/example"


def test_empty_text_payload_returns_400():
    resp = client.post("/api/analyze/text", json={"text": "", "url": ""})
    assert resp.status_code == 400


def test_pdf_generation_produces_valid_pdf_bytes():
    stats = _compute_stats([])
    report = AnalysisReport(
        analysis_id="test123",
        title="Sample Report",
        input_type="text",
        original_content="Sample news article text for PDF verification.",
        created_at="2026-01-01T00:00:00Z",
        overall_verdict="NO_FACTUAL_CLAIMS",
        overall_assessment="No factual claims found.",
        stats=stats,
        claims=[],
        source_status=SourceStatus(google_fact_check="ok", gdelt="ok", warnings=[]),
    )
    pdf_bytes = generate_pdf_report(report)
    assert pdf_bytes.startswith(b"%PDF")
    assert len(pdf_bytes) > 500


def test_history_list_endpoint():
    sample_summary = HistorySummary(
        analysis_id="abc123",
        title="Test Headline",
        input_type="text",
        created_at="2026-01-01T00:00:00Z",
        overall_verdict="MOSTLY_SUPPORTED",
        overall_assessment="Verified.",
        stats=_compute_stats([]),
    )
    with patch("app.database.mongodb.db_manager.list_history", new=AsyncMock(return_value=([sample_summary], 1))):
        resp = client.get("/api/history")
    assert resp.status_code == 200
    assert resp.json()["total"] == 1
