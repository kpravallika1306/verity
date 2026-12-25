import logging
import re
from dataclasses import dataclass
from urllib.parse import urlparse

import httpx
from bs4 import BeautifulSoup

from app.utils.validators import ValidationError, validate_public_url

logger = logging.getLogger(__name__)


class ArticleExtractionError(Exception):
    """Raised when an article URL cannot be fetched or parsed into readable text."""


@dataclass
class ExtractedArticle:
    url: str
    title: str
    content: str
    publisher: str


PAYWALL_INDICATORS = (
    "subscribe to read",
    "subscribe now to continue",
    "create a free account to continue",
    "you have reached your limit",
    "enable javascript and cookies to continue",
    "please verify you are a human",
    "access denied",
)


async def extract_article_from_url(url: str) -> ExtractedArticle:
    try:
        clean_url = validate_public_url(url)
    except ValidationError as exc:
        raise ArticleExtractionError(str(exc)) from exc

    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
        ),
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
    }

    try:
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True, max_redirects=5) as client:
            response = await client.get(clean_url, headers=headers)
    except httpx.TimeoutException as exc:
        raise ArticleExtractionError("The target website timed out while trying to load the article.") from exc
    except httpx.RequestError as exc:
        raise ArticleExtractionError(f"Unable to reach the website: {exc}") from exc

    final_url = str(response.url)
    try:
        validate_public_url(final_url)
    except ValidationError as exc:
        raise ArticleExtractionError(f"Redirected to a restricted URL: {exc}") from exc

    if response.status_code in (401, 403):
        raise ArticleExtractionError(
            "This website blocked automated access or requires a login/subscription (HTTP "
            f"{response.status_code}). Please paste the article text directly instead."
        )
    if response.status_code == 404:
        raise ArticleExtractionError("The requested article page was not found (HTTP 404).")
    if response.status_code >= 400:
        raise ArticleExtractionError(
            f"The website returned an error (HTTP {response.status_code}). Unable to extract article content."
        )

    content_type = response.headers.get("content-type", "").lower()
    if "text/html" not in content_type and "application/xhtml" not in content_type:
        raise ArticleExtractionError(
            f"Unsupported URL content type '{content_type}'. Please provide a standard web article URL."
        )

    soup = BeautifulSoup(response.text, "html.parser")

    for tag in soup(["script", "style", "noscript", "header", "footer", "nav", "aside", "form", "svg", "iframe"]):
        tag.decompose()

    title = _extract_title(soup, final_url)
    publisher = urlparse(final_url).netloc.replace("www.", "")

    container = soup.find("article") or soup.find("main") or soup.body or soup
    paragraphs = []
    seen = set()
    for p in container.find_all(["p", "h2", "h3"]):
        text = re.sub(r"\s+", " ", p.get_text(" ", strip=True)).strip()
        if len(text) < 30:
            continue
        if text.lower() in seen:
            continue
        if any(marker in text.lower() for marker in ("cookie policy", "all rights reserved", "sign up for our newsletter")):
            continue
        seen.add(text.lower())
        paragraphs.append(text)

    body_text = "\n\n".join(paragraphs)

    if len(body_text) < 200 and container is not soup.body and soup.body:
        alt_paragraphs = []
        for p in soup.body.find_all("p"):
            text = re.sub(r"\s+", " ", p.get_text(" ", strip=True)).strip()
            if len(text) >= 35 and text.lower() not in seen:
                seen.add(text.lower())
                alt_paragraphs.append(text)
        if len("\n\n".join(alt_paragraphs)) > len(body_text):
            body_text = "\n\n".join(alt_paragraphs)

    lower_body = body_text.lower()
    if len(body_text) < 120:
        if any(ind in response.text.lower() for ind in PAYWALL_INDICATORS):
            raise ArticleExtractionError(
                "This article appears to be behind a paywall or bot-protection wall. "
                "Please copy and paste the article text manually."
            )
        raise ArticleExtractionError(
            "Could not extract enough readable article text from this URL. "
            "The site may render content dynamically with JavaScript or restrict scraping."
        )

    if len(body_text) < 300 and any(ind in lower_body for ind in PAYWALL_INDICATORS):
        raise ArticleExtractionError(
            "Only a paywall preview was accessible at this URL. Please paste the full article text directly."
        )

    full_content = body_text[:20000]
    return ExtractedArticle(
        url=final_url,
        title=title,
        content=full_content,
        publisher=publisher,
    )


def _extract_title(soup: BeautifulSoup, fallback_url: str) -> str:
    og_title = soup.find("meta", property="og:title")
    if og_title and og_title.get("content"):
        return og_title["content"].strip()
    h1 = soup.find("h1")
    if h1 and h1.get_text(strip=True):
        return re.sub(r"\s+", " ", h1.get_text(" ", strip=True)).strip()
    if soup.title and soup.title.string:
        return soup.title.string.strip()
    return urlparse(fallback_url).netloc
