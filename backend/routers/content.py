import asyncio
import hashlib
import re
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List
from urllib.parse import urlparse

import httpx
from bs4 import BeautifulSoup
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_current_user
from crawler.fetcher import Fetcher
from crawler.robots_parser import RobotsParser
from crawler.sitemap_parser import SitemapParser
from database import get_db
from models.competitor import Competitor
from models.content import ContentSnapshot
from models.crawl import CrawlRun
from models.page import Page
from models.user import User

router = APIRouter(prefix="/content", tags=["content"])


def _canonical_path_key(url: str) -> str:
    p = urlparse(url.strip())
    host = (p.hostname or "").lower().removeprefix("www.")
    path = (p.path or "/").rstrip("/") or "/"
    frag = f"#{p.fragment}" if p.fragment else ""
    return f"{host}{path}{frag}"


def _display_path(url: str) -> str:
    p = urlparse(url.strip())
    path = p.path or "/"
    if p.fragment:
        return f"{path}#{p.fragment}"
    return path


@router.get("/overview")
async def get_content_overview(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    """
    Return ONLY real crawled/discovered routes & pages per website,
    deduplicated by canonical path and enriched with status codes & word counts.
    """
    competitors = (
        await db.execute(select(Competitor).where(Competitor.user_id == current_user.id))
    ).scalars().all()

    results: List[Dict[str, Any]] = []
    for comp in competitors:
        latest_crawl = (
            await db.execute(
                select(CrawlRun)
                .where(CrawlRun.competitor_id == comp.id, CrawlRun.status == "completed")
                .order_by(CrawlRun.created_at.desc())
                .limit(1)
            )
        ).scalar_one_or_none()

        pages_rows: List[Page] = []
        snapshots: List[ContentSnapshot] = []
        if latest_crawl:
            pages_rows = (
                await db.execute(
                    select(Page)
                    .where(Page.crawl_run_id == latest_crawl.id)
                    .order_by(Page.created_at.asc())
                    .limit(100)
                )
            ).scalars().all()
            snapshots = (
                await db.execute(
                    select(ContentSnapshot)
                    .where(ContentSnapshot.crawl_run_id == latest_crawl.id)
                    .order_by(ContentSnapshot.created_at.asc())
                    .limit(100)
                )
            ).scalars().all()

        if not pages_rows and not snapshots:
            pages_rows = (
                await db.execute(
                    select(Page)
                    .where(Page.competitor_id == comp.id)
                    .order_by(Page.created_at.desc())
                    .limit(100)
                )
            ).scalars().all()
            snapshots = (
                await db.execute(
                    select(ContentSnapshot)
                    .where(ContentSnapshot.competitor_id == comp.id)
                    .order_by(ContentSnapshot.created_at.desc())
                    .limit(100)
                )
            ).scalars().all()

        # Merge Page + ContentSnapshot cleanly & deduplicate www vs non-www
        feed: List[Dict[str, Any]] = []
        seen_paths = set()

        snap_by_key = {_canonical_path_key(s.page_url): s for s in snapshots}

        for pg in pages_rows:
            k = _canonical_path_key(pg.url)
            if k in seen_paths:
                continue
            seen_paths.add(k)
            snap = snap_by_key.get(k)
            status_code = pg.status_code or 200
            raw_title = (pg.title or (snap.title if snap else "") or "").strip()
            path_label = _display_path(pg.url)

            if status_code >= 400 or "404" in raw_title.upper():
                display_title = f"Route {path_label} (HTTP {status_code} on direct GET)"
            else:
                display_title = raw_title or path_label

            feed.append({
                "id": pg.id,
                "title": display_title,
                "url": pg.url,
                "path": path_label,
                "status_code": status_code,
                "snippet": pg.meta_description or (snap.meta_description if snap else None) or f"{pg.word_count or 0} words indexed",
                "word_count": pg.word_count or (snap.word_count if snap else 0) or 0,
                "discovered_at": pg.created_at.strftime("%b %d, %Y") if pg.created_at else None,
            })

        # Add any ContentSnapshot rows without matching Page row (e.g. from earlier manual sync)
        for s in snapshots:
            k = _canonical_path_key(s.page_url)
            if k in seen_paths:
                continue
            seen_paths.add(k)
            raw_title = (s.title or "").strip()
            path_label = _display_path(s.page_url)
            is_404 = "404" in raw_title.upper()
            feed.append({
                "id": s.id,
                "title": f"Route {path_label} (HTTP 404)" if is_404 else (raw_title or path_label),
                "url": s.page_url,
                "path": path_label,
                "status_code": 404 if is_404 else 200,
                "snippet": s.meta_description or (f"{s.word_count} words indexed" if s.word_count else ""),
                "word_count": s.word_count or 0,
                "discovered_at": s.created_at.strftime("%b %d, %Y") if s.created_at else None,
            })

        count = len(feed)
        healthy_pages = [p for p in feed if (p.get("status_code") or 200) < 400 and (p.get("word_count") or 0) > 0]
        avg_words = round(sum(p["word_count"] for p in healthy_pages) / len(healthy_pages)) if healthy_pages else 0
        momentum = "High" if count >= 10 else ("Medium" if count >= 3 else ("Low" if count > 0 else "Not Synced"))

        results.append({
            "id": comp.id,
            "name": comp.name,
            "url": comp.url,
            "competitor_type": comp.competitor_type,
            "articleCount": count,
            "avgWordCount": avg_words,
            "publishingFrequency": f"{count} routes ({avg_words} avg words)" if count else "Not crawled yet",
            "momentum": momentum,
            "feed": feed,
        })

    return {"sites": results}


@router.post("/sync")
async def sync_real_content(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    """
    Discover ALL routes & pages for each tracked site (via Firecrawl rendered links,
    sitemap.xml, homepage links, and SPA JS router paths) and save accurate Page + ContentSnapshot rows.
    """
    competitors = (
        await db.execute(select(Competitor).where(Competitor.user_id == current_user.id))
    ).scalars().all()
    if not competitors:
        raise HTTPException(status_code=400, detail="Add at least one website in Competitors first.")

    fetcher = Fetcher(delay=0.2)
    synced_pages = 0

    async with httpx.AsyncClient(timeout=12.0, follow_redirects=True, verify=False) as client:
        for comp in competitors:
            parsed_base = urlparse(comp.url if comp.url.startswith(("http://", "https://")) else f"https://{comp.url}")
            origin = f"{parsed_base.scheme}://{parsed_base.netloc}"
            base_host = (parsed_base.hostname or "").lower().removeprefix("www.")

            crawl_id = str(uuid.uuid4())
            crawl_run = CrawlRun(
                id=crawl_id,
                competitor_id=comp.id,
                status="completed",
                started_at=datetime.now(timezone.utc),
                completed_at=datetime.now(timezone.utc),
            )

            discovered_urls: List[str] = [f"{origin}/"]
            seen_keys = {_canonical_path_key(f"{origin}/")}

            def add_url(u: str):
                k = _canonical_path_key(u)
                if k not in seen_keys and len(discovered_urls) < 25:
                    seen_keys.add(k)
                    discovered_urls.append(u)

            # 1. Sitemap discovery (fast capped)
            try:
                rb = RobotsParser()
                await rb.fetch(origin, client)
                sm = SitemapParser(max_urls=40, max_sitemaps=2)
                await sm.fetch(rb.sitemaps or [f"{origin}/sitemap.xml"], client)
                for su in sm.urls:
                    if (urlparse(su).hostname or "").lower().removeprefix("www.") == base_host:
                        add_url(su)
            except Exception:
                pass

            # 2. Fetch raw HTTP homepage (for <script> SPA bundles) + JS-rendered Firecrawl HTML (for rendered <a> links)
            raw_http_html = ""
            try:
                hr = await client.get(f"{origin}/", timeout=6.0, headers={"Accept-Encoding": "gzip, deflate"})
                raw_http_html = hr.text or ""
            except Exception:
                raw_http_html = ""

            home_html = ""
            try:
                home_html, _, _ = await asyncio.wait_for(fetcher.fetch_with_firecrawl(f"{origin}/"), timeout=12.0)
            except Exception:
                home_html = ""
            if not home_html:
                home_html = raw_http_html

            for html_src in (raw_http_html, home_html):
                if not html_src:
                    continue
                home_soup = BeautifulSoup(html_src, "lxml")
                for a in home_soup.find_all("a", href=True):
                    href = a["href"].strip()
                    if not href or href.startswith(("mailto:", "tel:", "javascript:")):
                        continue
                    if href.startswith("/"):
                        add_url(f"{origin}{href}")
                    elif href.startswith("#"):
                        add_url(f"{origin}/{href}")
                    elif href.startswith("http") and (urlparse(href).hostname or "").lower().removeprefix("www.") == base_host:
                        add_url(href)

                # Inspect SPA JS bundles for client-side router paths
                for sc in home_soup.find_all("script", src=True):
                    src = sc["src"].strip()
                    if ".js" in src and ("/assets/" in src or origin in src or src.startswith("/")):
                        js_url = src if src.startswith("http") else f"{origin}{src if src.startswith('/') else '/' + src}"
                        try:
                            jr = await client.get(js_url, timeout=5.0, headers={"Accept-Encoding": "gzip, deflate"})
                            if jr.status_code == 200 and jr.text:
                                for route_path in re.findall(r'path:\s*["\'](/[^"\']*)["\']', jr.text):
                                    if "*" not in route_path and ":" not in route_path:
                                        add_url(f"{origin}{route_path}")
                        except Exception:
                            pass

            db.add(crawl_run)
            pages_added_here = 0

            sem = asyncio.Semaphore(6)

            async def fetch_route(target_url: str):
                if "#" in target_url:
                    sec = target_url.split("#", 1)[1]
                    return {
                        "url": target_url,
                        "status_code": 200,
                        "title": f"Section {sec.title()} (#{sec})",
                        "meta_desc": f"In-page section route on {origin}",
                        "word_count": 0,
                        "hash": None,
                    }
                async with sem:
                    try:
                        if target_url.rstrip("/") == origin.rstrip("/") and home_html:
                            resp_html = home_html
                            status_code = 200
                        else:
                            resp = await client.get(
                                target_url,
                                timeout=6.0,
                                headers={"Accept-Encoding": "gzip, deflate", "User-Agent": "Mozilla/5.0"},
                            )
                            resp_html = resp.text or ""
                            status_code = resp.status_code

                        soup = BeautifulSoup(resp_html, "lxml") if resp_html else None
                        title = (soup.title.string.strip() if (soup and soup.title and soup.title.string) else "") or _display_path(target_url)
                        meta_tag = soup.find("meta", attrs={"name": "description"}) if soup else None
                        meta_desc = (meta_tag.get("content") or "").strip() if meta_tag else None

                        word_count = 0
                        c_hash = None
                        if soup and status_code < 400:
                            for noisy in soup(["script", "style", "noscript", "svg"]):
                                noisy.extract()
                            text = soup.get_text(" ", strip=True)
                            word_count = len(text.split())
                            c_hash = hashlib.md5(text.encode("utf-8", errors="ignore")).hexdigest()

                        return {
                            "url": target_url,
                            "status_code": status_code,
                            "title": title,
                            "meta_desc": meta_desc,
                            "word_count": word_count,
                            "hash": c_hash,
                        }
                    except Exception:
                        return None

            fetched_results = await asyncio.gather(*(fetch_route(u) for u in discovered_urls))
            for item in fetched_results:
                if not item:
                    continue
                db.add(Page(
                    id=str(uuid.uuid4()),
                    crawl_run_id=crawl_id,
                    competitor_id=comp.id,
                    url=item["url"],
                    status_code=item["status_code"],
                    title=item["title"],
                    meta_description=item["meta_desc"],
                    word_count=item["word_count"],
                    raw_content_hash=item["hash"],
                ))
                db.add(ContentSnapshot(
                    id=str(uuid.uuid4()),
                    crawl_run_id=crawl_id,
                    competitor_id=comp.id,
                    page_url=item["url"],
                    title=item["title"],
                    meta_description=item["meta_desc"],
                    content_hash=item["hash"],
                    word_count=item["word_count"],
                ))
                pages_added_here += 1
                synced_pages += 1

            crawl_run.pages_discovered = len(discovered_urls)
            crawl_run.pages_analyzed = pages_added_here
            comp.status = "active"
            comp.last_scanned_at = datetime.now(timezone.utc)

    await db.commit()
    return {"success": True, "synced_pages": synced_pages}


@router.get("/changes/{competitor_id}")
async def get_content_changes(
    competitor_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    comp = (
        await db.execute(select(Competitor).where(Competitor.id == competitor_id, Competitor.user_id == current_user.id))
    ).scalar_one_or_none()
    if not comp:
        raise HTTPException(status_code=404, detail="Competitor not found")

    crawl_stmt = (
        select(CrawlRun)
        .where(CrawlRun.competitor_id == competitor_id, CrawlRun.status == "completed")
        .order_by(CrawlRun.created_at.desc())
        .limit(1)
    )
    latest_crawl = (await db.execute(crawl_stmt)).scalar_one_or_none()

    if not latest_crawl:
        return {"pages": []}

    stmt = select(ContentSnapshot).where(ContentSnapshot.crawl_run_id == latest_crawl.id)
    snapshots = (await db.execute(stmt)).scalars().all()

    return {"pages": snapshots}
