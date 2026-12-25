import logging
import re
from typing import List, Tuple
import httpx

from app.config import get_settings
from app.models.schemas import EvidenceItem

logger = logging.getLogger(__name__)

FACT_CHECK_ENDPOINT = "https://factchecktools.googleapis.com/v1alpha1/claims:search"
STOP_WORDS = {
    "the", "and", "for", "that", "with", "this", "from", "were", "was", "are",
    "has", "have", "had", "will", "not", "into", "over", "after", "about",
    "false", "falsely", "claimed", "claim", "claims", "viral", "video", "posts",
    "show", "shows", "said", "according", "data", "efforts", "relief",
}


def _short_fallback_query(query: str) -> str:
    words = re.findall(r"[A-Za-z0-9]+", query)
    core = [
        w for w in words
        if len(w) >= 3 and w.lower() not in STOP_WORDS and not re.fullmatch(r"20\d{2}", w)
    ]
    return " ".join(core[:3])


def _parse_claims(raw_claims: list, max_results: int) -> List[EvidenceItem]:
    items: List[EvidenceItem] = []
    for idx, entry in enumerate(raw_claims[:max_results], start=1):
        claim_reviewed = entry.get("text", "").strip()
        claimant = entry.get("claimant", "").strip()
        for rev_idx, review in enumerate(entry.get("claimReview", [])[:2], start=1):
            url = review.get("url", "").strip()
            if not url:
                continue
            publisher = review.get("publisher") or {}
            pub_name = publisher.get("name") or publisher.get("site") or "Fact-Checking Publisher"
            title = review.get("title") or claim_reviewed or "Fact Check Review"
            rating = review.get("textualRating")
            review_date = review.get("reviewDate")
            if review_date and "T" in review_date:
                review_date = review_date.split("T")[0]

            excerpt_parts = []
            if claim_reviewed:
                excerpt_parts.append(f"Reviewed claim: \"{claim_reviewed}\"")
            if claimant:
                excerpt_parts.append(f"Claimant: {claimant}")
            if rating:
                excerpt_parts.append(f"Fact-check rating: {rating}")

            items.append(
                EvidenceItem(
                    evidence_id=f"fc-{idx}-{rev_idx}",
                    source_provider="google_fact_check",
                    source_name=pub_name,
                    title=title,
                    url=url,
                    published_date=review_date,
                    excerpt=" | ".join(excerpt_parts) or title,
                    fact_check_rating=rating,
                    stance="contextual",
                )
            )
    return items


async def search_fact_checks(query: str, max_results: int = 5) -> Tuple[List[EvidenceItem], str]:
    settings = get_settings()
    if not settings.google_fact_check_api_key:
        return [], "no_key"

    cleaned_query = " ".join(query.strip().split())[:200]
    if not cleaned_query:
        return [], "ok"

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                FACT_CHECK_ENDPOINT,
                params={
                    "query": cleaned_query,
                    "key": settings.google_fact_check_api_key,
                    "pageSize": max_results,
                    "languageCode": "en",
                },
            )
            if resp.status_code != 200:
                logger.warning("Google Fact Check API returned HTTP %s: %s", resp.status_code, resp.text[:250])
                return [], "error"

            raw_claims = resp.json().get("claims", [])

            if not raw_claims:
                short_q = _short_fallback_query(cleaned_query)
                if short_q and short_q.lower() != cleaned_query.lower():
                    resp2 = await client.get(
                        FACT_CHECK_ENDPOINT,
                        params={
                            "query": short_q,
                            "key": settings.google_fact_check_api_key,
                            "pageSize": max_results,
                            "languageCode": "en",
                        },
                    )
                    if resp2.status_code == 200:
                        raw_claims = resp2.json().get("claims", [])

        return _parse_claims(raw_claims, max_results), "ok"
    except Exception as exc:
        logger.error("Google Fact Check API request failed: %s", exc)
        return [], "error"