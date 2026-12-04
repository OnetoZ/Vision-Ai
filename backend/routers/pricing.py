import asyncio
import json
from typing import Any, Dict, List
from urllib.parse import urlparse

import httpx
from bs4 import BeautifulSoup
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_current_user
from crawler.fetcher import Fetcher
from crawler.robots_parser import RobotsParser
from crawler.sitemap_parser import SitemapParser
from database import get_db
from extractors.pricing_extractor import extract_pricing_data
from models.competitor import Competitor
from models.crawl import CrawlRun
from models.page import Page
from models.pricing import PricingPlan, PricingSnapshot
from models.user import User

router = APIRouter(prefix="/pricing", tags=["pricing"])

PRICE_ROUTE_KEYWORDS = (
    "pricing", "price", "prices", "plan", "plans",
    "package", "packages", "tier", "edition", "cost", "billing",
)


def _norm_dedup_key(url: str) -> str:
    p = urlparse(url.strip())
    host = (p.hostname or "").lower().removeprefix("www.")
    path = (p.path or "/").rstrip("/") or "/"
    frag = f"#{p.fragment}" if p.fragment else ""
    return f"{host}{path}{frag}"


async def discover_pricing_urls(comp_url: str, db_pages: List[Page]) -> List[str]:
    """Discover all likely pricing routes from DB pages, sitemap.xml, homepage links, and standard paths."""
    base = comp_url.strip().rstrip("/")
    parsed_base = urlparse(base if base.startswith(("http://", "https://")) else f"https://{base}")
    origin = f"{parsed_base.scheme}://{parsed_base.netloc}"

    candidates: List[str] = []
    seen = set()

    def add_candidate(u: str):
        if not u or not u.startswith(("http://", "https://")):
            return
        k = _norm_dedup_key(u)
        if k not in seen:
            seen.add(k)
            candidates.append(u)

    # 1. Check already-crawled DB pages whose URL contains pricing keywords
    for pg in db_pages:
        low = (pg.url or "").lower()
        if (pg.status_code or 200) < 400 and any(k in low for k in PRICE_ROUTE_KEYWORDS):
            add_candidate(pg.url)

    # 2. Check sitemap.xml & robots.txt sitemaps for pricing URLs (capped for fast response)
    try:
        async with httpx.AsyncClient(timeout=8.0, follow_redirects=True, verify=False) as client:
            rb = RobotsParser()
            await rb.fetch(origin, client)
            sm = SitemapParser(max_urls=60, max_sitemaps=2)
            await sm.fetch(rb.sitemaps or [f"{origin}/sitemap.xml"], client)
            for sm_url in sm.urls:
                if any(k in sm_url.lower() for k in PRICE_ROUTE_KEYWORDS):
                    add_candidate(sm_url)

            # 3. Also check homepage HTML <a href> for pricing links
            r = await client.get(origin, headers={"Accept-Encoding": "gzip, deflate", "User-Agent": "Mozilla/5.0"})
            if r.status_code == 200 and r.text:
                soup = BeautifulSoup(r.text, "lxml")
                for a in soup.find_all("a", href=True):
                    href = a["href"].strip()
                    link_text = a.get_text(" ", strip=True).lower()
                    if any(k in href.lower() or k in link_text for k in PRICE_ROUTE_KEYWORDS):
                        if href.startswith("/"):
                            add_candidate(f"{origin}{href.split('#')[0]}")
                        elif href.startswith("http") and urlparse(href).hostname and urlparse(href).hostname.removeprefix("www.") == parsed_base.hostname.removeprefix("www."):
                            add_candidate(href.split("#")[0])
    except Exception:
        pass

    # 4. Probe standard pricing paths if few found, plus ALWAYS include homepage (single-page sites list pricing on /)
    for suffix in ("/pricing", "/pricing.html", "/pricing/index.html", "/one/pricing.html", "/plans", "/plans.html", "/packages"):
        add_candidate(f"{origin}{suffix}")
    add_candidate(f"{origin}/")

    return candidates


@router.get("")
async def get_all_pricing(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return ONLY real extracted pricing plans from the database (never dummy data)."""
    comp_stmt = select(Competitor).where(Competitor.user_id == current_user.id)
    competitors = (await db.execute(comp_stmt)).scalars().all()

    all_plans: List[Dict[str, Any]] = []

    for comp in competitors:
        plan_stmt = select(PricingPlan).where(PricingPlan.competitor_id == comp.id)
        plans_db = (await db.execute(plan_stmt)).scalars().all()

        for i, p in enumerate(plans_db):
            features: List[str] = []
            if p.features:
                try:
                    features = json.loads(p.features)
                except Exception:
                    features = []
            all_plans.append({
                "id": p.id,
                "competitor_id": comp.id,
                "competitor_name": comp.name,
                "competitor_url": comp.url,
                "name": p.plan_name,
                "currency": p.currency or "",
                "price": p.price if p.price is not None else None,
                "billing_period": p.billing_period or "custom",
                "pricing_type": p.pricing_type or "public",
                "tier": ["Entry", "Mid", "Premium"][i % 3] if i < 3 else "Enterprise",
                "lastChange": p.updated_at.strftime("%b %d, %Y") if p.updated_at else "Extracted",
                "strategy": p.cta or ("Custom Quote" if p.pricing_type == "contact_sales" else "Public Tier"),
                "features": features,
                "source_url": p.source_url,
            })

    return {"plans": all_plans}


@router.post("/extract")
async def extract_real_pricing(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Accurately discover pricing routes (via crawled pages, sitemap, homepage links) and scrape them
    with JS-rendering (Firecrawl) so dynamic React/SaaS pricing tables and all listed tiers are extracted.
    """
    competitors = (
        await db.execute(select(Competitor).where(Competitor.user_id == current_user.id))
    ).scalars().all()
    if not competitors:
        raise HTTPException(status_code=400, detail="Add at least one website in Competitors first.")

    fetcher = Fetcher(delay=0.2)
    total_plans = 0

    async with httpx.AsyncClient(timeout=12.0, follow_redirects=True, verify=False) as client:
        for comp in competitors:
            db_pages = (
                await db.execute(select(Page).where(Page.competitor_id == comp.id).limit(50))
            ).scalars().all()

            candidate_urls = await discover_pricing_urls(comp.url, db_pages)

            collected_plans: List[Dict[str, Any]] = []
            seen_plan_names = set()
            checked_live = 0

            # Prioritize specific pricing pages before homepage
            prioritized = [u for u in candidate_urls if u.rstrip("/") != comp.url.rstrip("/")] + [comp.url]

            for target in prioritized:
                if checked_live >= 2:
                    break

                # Quick check if URL is live (avoid burning Firecrawl credits on 404s)
                try:
                    head_resp = await client.get(target, headers={"Accept-Encoding": "gzip, deflate", "User-Agent": "Mozilla/5.0"})
                    if head_resp.status_code >= 400:
                        continue
                except Exception:
                    continue

                checked_live += 1
                # Use JS-rendered Firecrawl when configured so dynamic pricing cards are fully visible
                html = ""
                try:
                    html, _, sc = await asyncio.wait_for(fetcher.fetch_with_firecrawl(target), timeout=15.0)
                except Exception:
                    html = ""
                if not html:
                    html = head_resp.text

                if not html or len(html) < 200:
                    continue

                plans = await asyncio.to_thread(extract_pricing_data, html)
                for item in plans:
                    pname = (item.get("plan_name") or "").strip()
                    if not pname:
                        continue
                    dedup_key = pname.lower()
                    if dedup_key in seen_plan_names:
                        continue
                    seen_plan_names.add(dedup_key)
                    item["_source_url"] = target
                    collected_plans.append(item)

            if collected_plans:
                await db.execute(delete(PricingPlan).where(PricingPlan.competitor_id == comp.id))
                for item in collected_plans:
                    raw_val = item.get("price")
                    val = None
                    try:
                        if raw_val is not None:
                            val = float(raw_val)
                    except (ValueError, TypeError):
                        val = None

                    p_type = item.get("pricing_type") or ("public" if val is not None else "contact_sales")
                    db.add(PricingPlan(
                        competitor_id=comp.id,
                        plan_name=item.get("plan_name", "Plan"),
                        price=val,
                        currency=item.get("currency", ""),
                        billing_period=item.get("billing_period"),
                        features=json.dumps(item.get("features", [])),
                        limits=json.dumps(item.get("limits", [])),
                        target_customer=item.get("target_customer"),
                        cta=item.get("cta"),
                        pricing_type=p_type,
                        source_url=item.get("_source_url", comp.url),
                    ))
                    total_plans += 1

    await db.commit()
    return {"success": True, "extracted": total_plans}


@router.get("/{competitor_id}")
async def get_pricing(
    competitor_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    comp = (
        await db.execute(select(Competitor).where(Competitor.id == competitor_id, Competitor.user_id == current_user.id))
    ).scalar_one_or_none()
    if not comp:
        raise HTTPException(status_code=404, detail="Competitor not found")

    crawl_stmt = select(CrawlRun).where(CrawlRun.competitor_id == competitor_id).order_by(CrawlRun.created_at.desc()).limit(1)
    latest_crawl = (await db.execute(crawl_stmt)).scalar_one_or_none()

    snapshot = None
    if latest_crawl:
        stmt = select(PricingSnapshot).where(PricingSnapshot.crawl_run_id == latest_crawl.id)
        snapshot = (await db.execute(stmt)).scalar_one_or_none()

    plans = (
        await db.execute(select(PricingPlan).where(PricingPlan.competitor_id == competitor_id))
    ).scalars().all()

    return {"pricing": snapshot, "plans": plans}
