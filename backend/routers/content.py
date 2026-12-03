import hashlib
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List

import httpx
from bs4 import BeautifulSoup
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_current_user
from database import get_db
from models.competitor import Competitor
from models.content import ContentSnapshot
from models.crawl import CrawlRun
from models.page import Page
from models.user import User

router = APIRouter(prefix="/content", tags=["content"])


@router.get("/overview")
async def get_content_overview(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    """Return ONLY real crawled/synced content snapshots for all tracked websites."""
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

        snapshots: List[ContentSnapshot] = []
        if latest_crawl:
            snapshots = (
                await db.execute(
                    select(ContentSnapshot)
                    .where(ContentSnapshot.crawl_run_id == latest_crawl.id)
                    .order_by(ContentSnapshot.created_at.desc())
                    .limit(25)
                )
            ).scalars().all()
        else:
            snapshots = (
                await db.execute(
                    select(ContentSnapshot)
                    .where(ContentSnapshot.competitor_id == comp.id)
                    .order_by(ContentSnapshot.created_at.desc())
                    .limit(25)
                )
            ).scalars().all()

        feed = [
            {
                "id": s.id,
                "title": s.title or s.page_url,
                "url": s.page_url,
                "snippet": s.meta_description or (f"{s.word_count} words indexed" if s.word_count else ""),
                "word_count": s.word_count or 0,
                "discovered_at": s.created_at.strftime("%b %d, %Y") if s.created_at else None,
            }
            for s in snapshots
        ]

        count = len(snapshots)
        avg_words = round(sum(s.word_count or 0 for s in snapshots) / count) if count else 0
        momentum = "High" if count >= 10 else ("Medium" if count >= 3 else ("Low" if count > 0 else "Not Synced"))

        results.append({
            "id": comp.id,
            "name": comp.name,
            "url": comp.url,
            "articleCount": count,
            "avgWordCount": avg_words,
            "publishingFrequency": f"{count} pages indexed ({avg_words} avg words)" if count else "Not crawled yet",
            "momentum": momentum,
            "feed": feed,
        })

    return {"sites": results}


@router.post("/sync")
async def sync_real_content(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    """Live-fetch key pages from each tracked site if not yet indexed and persist real ContentSnapshots."""
    competitors = (
        await db.execute(select(Competitor).where(Competitor.user_id == current_user.id))
    ).scalars().all()
    if not competitors:
        raise HTTPException(status_code=400, detail="Add at least one website in Competitors first.")

    synced_pages = 0
    async with httpx.AsyncClient(timeout=12.0, follow_redirects=True, verify=False) as client:
        for comp in competitors:
            base = comp.url.rstrip("/")
            crawl_id = str(uuid.uuid4())
            crawl_run = CrawlRun(
                id=crawl_id,
                competitor_id=comp.id,
                status="completed",
                started_at=datetime.now(timezone.utc),
                completed_at=datetime.now(timezone.utc),
            )
            urls_checked: List[str] = [comp.url]

            # Discover links from homepage
            try:
                home_resp = await client.get(comp.url, headers={"User-Agent": "Mozilla/5.0"})
                if home_resp.status_code == 200 and home_resp.text:
                    home_soup = BeautifulSoup(home_resp.text, "lxml")
                    for a in home_soup.find_all("a", href=True):
                        href = a["href"].strip()
                        if href.startswith("/") and len(href) > 1 and not href.startswith("//"):
                            full = f"{base}{href.split('#')[0]}"
                            if full not in urls_checked and len(urls_checked) < 10:
                                urls_checked.append(full)
                        elif href.startswith(base) and href not in urls_checked and len(urls_checked) < 10:
                            urls_checked.append(href.split("#")[0])
            except Exception:
                continue

            pages_added_here = 0
            for target_url in urls_checked:
                try:
                    resp = await client.get(target_url, headers={"User-Agent": "Mozilla/5.0"})
                    if resp.status_code >= 400 or not resp.text:
                        continue
                    soup = BeautifulSoup(resp.text, "lxml")
                    title = soup.title.string.strip() if (soup.title and soup.title.string) else target_url
                    meta_tag = soup.find("meta", attrs={"name": "description"})
                    meta_desc = (meta_tag.get("content") or "").strip() if meta_tag else None
                    for noisy in soup(["script", "style", "noscript", "svg"]):
                        noisy.extract()
                    text = soup.get_text(" ", strip=True)
                    word_count = len(text.split())
                    c_hash = hashlib.md5(text.encode("utf-8", errors="ignore")).hexdigest()

                    if pages_added_here == 0:
                        db.add(crawl_run)

                    db.add(ContentSnapshot(
                        id=str(uuid.uuid4()),
                        crawl_run_id=crawl_id,
                        competitor_id=comp.id,
                        page_url=target_url,
                        title=title,
                        meta_description=meta_desc,
                        content_hash=c_hash,
                        word_count=word_count,
                    ))
                    pages_added_here += 1
                    synced_pages += 1
                except Exception:
                    continue

            if pages_added_here > 0:
                crawl_run.pages_discovered = len(urls_checked)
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
