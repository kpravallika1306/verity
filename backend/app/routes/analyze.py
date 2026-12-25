from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status

from app.config import get_settings
from app.models.schemas import AnalysisReport, AnalyzeTextRequest
from app.services.article_extractor import ArticleExtractionError
from app.services.gemini_service import GeminiServiceError
from app.services.verification_service import verify_image, verify_text_or_url
from app.utils.validators import (
    InMemoryRateLimiter,
    ValidationError,
    validate_image_upload,
    validate_text_input,
)

router = APIRouter(prefix="/api/analyze", tags=["Analysis"])
settings = get_settings()
rate_limiter = InMemoryRateLimiter(max_requests=settings.rate_limit_requests_per_minute, window_seconds=60)


def check_rate_limit(request: Request) -> None:
    rate_limiter.check(request)


@router.post("/text", response_model=AnalysisReport)
async def analyze_text_or_url(
    payload: AnalyzeTextRequest,
    _: None = Depends(check_rate_limit),
) -> AnalysisReport:
    has_url = bool(payload.url and payload.url.strip())
    has_text = bool(payload.text and payload.text.strip())

    if not has_url and not has_text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide either news text/claim or a valid news article URL.",
        )

    cleaned_text = None
    if has_text and not has_url:
        try:
            cleaned_text = validate_text_input(payload.text or "")
        except ValidationError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    try:
        return await verify_text_or_url(cleaned_text, payload.url if has_url else None)
    except ArticleExtractionError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    except GeminiServiceError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.post("/image", response_model=AnalysisReport)
async def analyze_news_image(
    file: UploadFile = File(...),
    _: None = Depends(check_rate_limit),
) -> AnalysisReport:
    raw_bytes = await file.read()
    try:
        mime_type, validated_bytes = validate_image_upload(
            filename=file.filename or "",
            content_type=file.content_type or "",
            data=raw_bytes,
            max_bytes=settings.max_image_bytes,
        )
    except ValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    try:
        return await verify_image(validated_bytes, mime_type)
    except GeminiServiceError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
