import asyncio
import logging
import re
from typing import List, Optional, Tuple
from urllib.parse import urlparse

import httpx
from bs4 import BeautifulSoup

from app.models.schemas import EvidenceItem
from app.utils.validators import ValidationError, validate_public_url

logger = logging.getLogger(__name__)

GDELT_DOC_ENDPOINT = "https://api.gdeltproject.org/api/v2/doc/doc"
_GDELT_LOCK = asyncio.Lock()

HIGH_CREDIBILITY_DOMAINS = (
    ".gov",
    ".edu",
    "who.int",
    "un.org",
    "nasa.gov",
    "cdc.gov",
    "nih.gov",
    "europa.eu",
    "pib.gov.in",
    "rbi.org.in",
    "reuters.com",
    "apnews.com",
    "bbc.com",
    "bbc.co.uk",
    "npr.org",
    "pbs.org",
    "nature.com",
    "science.org",
    "nytimes.com",
    "washingtonpost.com",
    "theguardian.com",
    "wsj.com",
    "bloomberg.com",
    "economist.com",
    "thehindu.com",
    "indianexpress.com",
    "snopes.com",
    "politifact.com",
    "factcheck.org",
    "altnews.in",
    "boomlive.in",
)


def _build_gdelt_query(keywords: List[str], fallback_query: str) -> str:
    tokens: List[str] = []
    source_terms = keywords if keywords else fallback_query.split()
    for term in source_terms:
        cleaned = re.sub(r"[^a-zA-Z0-9\-\s]", "", term).strip()
        if len(cleaned) < 3:
            continue
        if " " in cleaned:
            tokens.append(f'"{cleaned}"')
        else:
            tokens.append(cleaned)
        if len(tokens) >= 3:
            break
    return " ".join(tokens)


def _domain_priority_score(domain: str) -> int:
    d = domain.lower()
    if any(d.endswith(suffix) or suffix in d for suffix in (".gov", ".gov.in", ".edu", "who.int", "un.org")):
        return 3
    if any(trusted in d for trusted in HIGH_CREDIBILITY_DOMAINS):
        return 2
    return 1


def _format_gdelt_date(seendate: Optional[str]) -> Optional[str]:
    if not seendate:
        return None
    digits = re.sub(r"\D", "", seendate)
    if len(digits) >= 8:
        return f"{digits[:4]}-{digits[4:6]}-{digits[6:8]}"
    return None


async def _fetch_article_snippet(client: httpx.AsyncClient, url: str) -> Optional[str]:
    try:
        validate_public_url(url)
    except ValidationError:
        return None

    try:
        resp = await client.get(
            url,
            timeout=1.8,
            headers={"User-Agent": "Mozilla/5.0 (compatible; VERITY-Verifier/1.0)"},
            follow_redirects=True,
        )
        if resp.status_code != 200 or "text/html" not in resp.headers.get("content-type", "").lower():
            return None
        soup = BeautifulSoup(resp.text[:80000], "html.parser")
        for tag in soup(["script", "style", "nav", "header", "footer"]):
            tag.decompose()
        paragraphs = [
            re.sub(r"\s+", " ", p.get_text(" ", strip=True)).strip()
            for p in soup.find_all("p")
        ]
        meaningful = [p for p in paragraphs if len(p) >= 45][:2]
        if meaningful:
            return " ".join(meaningful)[:380]
    except Exception:
        return None
    return None


async def search_gdelt_news(
    keywords: List[str],
    fallback_query: str,
    max_results: int = 4,
) -> Tuple[List[EvidenceItem], str]:
    query = _build_gdelt_query(keywords, fallback_query)
    if not query:
        return [], "ok"

    params = {
        "query": f"{query} sourcelang:english",
        "mode": "artlist",
        "format": "json",
        "maxrecords": 15,
        "timespan": "3m",
        "sort": "HybridRel",
    }

    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            async with _GDELT_LOCK:
                resp = await client.get(GDELT_DOC_ENDPOINT, params=params)
                await asyncio.sleep(0.25)

            if resp.status_code == 429:
                logger.warning("GDELT DOC API rate-limited request.")
                return [], "error"
            if resp.status_code != 200:
                logger.warning("GDELT DOC API returned HTTP %s", resp.status_code)
                return [], "error"

            try:
                payload = resp.json()
            except ValueError:
                logger.warning("GDELT DOC API returned non-JSON body: %s", resp.text[:160])
                return [], "error"

            raw_articles = payload.get("articles") or []
            if not raw_articles:
                return [], "ok"

            seen_titles = set()
            seen_domains = set()
            ranked_candidates = []

            for art in raw_articles:
                url = (art.get("url") or "").strip()
                title = re.sub(r"\s+", " ", (art.get("title") or "")).strip()
                if not url or not title:
                    continue
                domain = (art.get("domain") or urlparse(url).netloc or "").lower().replace("www.", "")
                norm_title = re.sub(r"[^a-z0-9]", "", title.lower())[:80]
                if norm_title in seen_titles or domain in seen_domains:
                    continue
                seen_titles.add(norm_title)
                seen_domains.add(domain)
                ranked_candidates.append((_domain_priority_score(domain), art, domain, title, url))

            ranked_candidates.sort(key=lambda x: x[0], reverse=True)
            selected = ranked_candidates[:max_results]

            # Fetch snippets for only the top 2 URLs in parallel (outside lock)
            snippet_tasks = [
                _fetch_article_snippet(client, url) if idx <= 2 else asyncio.sleep(0, result=None)
                for idx, (_, _, _, _, url) in enumerate(selected, start=1)
            ]
            snippets = await asyncio.gather(*snippet_tasks)

            items: List[EvidenceItem] = []
            for idx, ((_, art, domain, title, url), snippet) in enumerate(zip(selected, snippets), start=1):
                pub_date = _format_gdelt_date(art.get("seendate"))
                excerpt = snippet if snippet else f"Headline coverage from {domain}: \"{title}\""
                items.append(
                    EvidenceItem(
                        evidence_id=f"gdelt-{idx}",
                        source_provider="gdelt",
                        source_name=domain or "News Publisher",
                        title=title,
                        url=url,
                        published_date=pub_date,
                        excerpt=excerpt,
                        fact_check_rating=None,
                        stance="contextual",
                    )
                )

            return items, "ok"
    except Exception as exc:
        logger.error("GDELT DOC API search failed (%s): %s", type(exc).__name__, exc)
        return [], "error"