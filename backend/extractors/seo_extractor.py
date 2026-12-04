"""SEO data extraction from HTML using BeautifulSoup."""
import re
from bs4 import BeautifulSoup
from crawler.url_utils import is_same_domain


def extract_seo_data(soup: BeautifulSoup, page_url: str, base_url: str) -> dict:
    """Extract all SEO-relevant data from a parsed HTML page."""
    data = {}

    # Title
    title_tag = soup.find("title")
    title = title_tag.get_text(" ", strip=True) if title_tag else None
    data["title"] = title or None
    data["title_length"] = len(title) if title else 0

    # Meta description (case-insensitive)
    meta_desc = soup.find("meta", attrs={"name": re.compile(r"^description$", re.I)})
    description = meta_desc.get("content", "").strip() if meta_desc else None
    data["meta_description"] = description or None
    data["meta_description_length"] = len(description) if description else 0

    # Headings (ignore empty tags, preserve spaces across inline tags/<br>)
    data["h1"] = [t for h in soup.find_all("h1") if (t := h.get_text(" ", strip=True))]
    data["h2"] = [t for h in soup.find_all("h2") if (t := h.get_text(" ", strip=True))]
    data["h3"] = [t for h in soup.find_all("h3") if (t := h.get_text(" ", strip=True))]

    # Canonical
    canonical = soup.find(
        "link",
        attrs={"rel": lambda v: bool(v) and "canonical" in ([x.lower() for x in v] if isinstance(v, list) else [str(v).lower()])},
    )
    data["canonical_url"] = (canonical.get("href", "").strip() or None) if canonical else None

    # Meta robots
    robots_meta = soup.find("meta", attrs={"name": re.compile(r"^robots$", re.I)})
    data["meta_robots"] = (robots_meta.get("content", "").strip() or None) if robots_meta else None

    # Viewport (mobile-friendliness check)
    viewport = soup.find("meta", attrs={"name": re.compile(r"^viewport$", re.I)})
    data["has_viewport"] = viewport is not None

    # Images
    images = soup.find_all("img")
    data["images_count"] = len(images)
    images_without_alt = 0
    for img in images:
        alt = img.get("alt")
        if alt is None or alt.strip() == "":
            images_without_alt += 1
    data["images_without_alt"] = images_without_alt

    # Links
    all_links = soup.find_all("a", href=True)
    internal_links = []
    external_links = []
    nofollow_links = []

    for link in all_links:
        href = link.get("href", "").strip()
        if not href or href.startswith("#") or href.startswith("javascript:") or href.startswith("mailto:") or href.startswith("tel:"):
            continue

        rel = link.get("rel", [])
        if isinstance(rel, str):
            rel = [rel]

        if is_same_domain(href, base_url) or href.startswith("/") or href.startswith("./"):
            internal_links.append(href)
        else:
            external_links.append(href)

        if "nofollow" in rel:
            nofollow_links.append(href)

    data["internal_links"] = internal_links
    data["internal_links_count"] = len(internal_links)
    data["external_links"] = external_links
    data["external_links_count"] = len(external_links)

    # Open Graph
    og_title = soup.find("meta", attrs={"property": "og:title"})
    og_desc = soup.find("meta", attrs={"property": "og:description"})
    og_image = soup.find("meta", attrs={"property": "og:image"})
    og_url = soup.find("meta", attrs={"property": "og:url"})
    data["has_og_tags"] = any([og_title, og_desc, og_image])
    data["og"] = {
        "title": og_title.get("content", "") if og_title else None,
        "description": og_desc.get("content", "") if og_desc else None,
        "image": og_image.get("content", "") if og_image else None,
        "url": og_url.get("content", "") if og_url else None,
    }

    # Twitter Card
    tw_card = soup.find("meta", attrs={"name": "twitter:card"})
    tw_title = soup.find("meta", attrs={"name": "twitter:title"})
    tw_desc = soup.find("meta", attrs={"name": "twitter:description"})
    tw_image = soup.find("meta", attrs={"name": "twitter:image"})
    data["has_twitter_tags"] = any([tw_card, tw_title])
    data["twitter"] = {
        "card": tw_card.get("content", "") if tw_card else None,
        "title": tw_title.get("content", "") if tw_title else None,
        "description": tw_desc.get("content", "") if tw_desc else None,
        "image": tw_image.get("content", "") if tw_image else None,
    }

    return data
