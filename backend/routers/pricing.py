import json
from typing import Any, Dict, List

import httpx
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_current_user
from database import get_db
from extractors.pricing_extractor import extract_pricing_data
from models.competitor import Competitor
from models.crawl import CrawlRun
from models.pricing import PricingPlan, PricingSnapshot
from models.user import User

router = APIRouter(prefix="/pricing", tags=["pricing"])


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
                "price": p.price if p.price is not None else 0,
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
    """Live-fetch pricing/plans pages for tracked competitors and extract ONLY real pricing tiers."""
    competitors = (
        await db.execute(select(Competitor).where(Competitor.user_id == current_user.id))
    ).scalars().all()
    if not competitors:
        raise HTTPException(status_code=400, detail="Add at least one website in Competitors first.")

    total_plans = 0
    async with httpx.AsyncClient(timeout=12.0, follow_redirects=True, verify=False) as client:
        for comp in competitors:
            base = comp.url.rstrip("/")
            candidates = [f"{base}/pricing", f"{base}/plans", comp.url]
            combined_html = ""
            source_url = comp.url
            for target in candidates:
                try:
                    resp = await client.get(target, headers={"User-Agent": "Mozilla/5.0"})
                    if resp.status_code == 200 and len(resp.text or "") > 300:
                        combined_html += f"\n<!-- {target} -->\n{resp.text[:18000]}"
                        if "pricing" in target or "plans" in target:
                            source_url = target
                except Exception:
                    continue

            if not combined_html.strip():
                continue

            plans = extract_pricing_data(combined_html)
            if not plans:
                continue

            await db.execute(delete(PricingPlan).where(PricingPlan.competitor_id == comp.id))
            for item in plans:
                raw_val = item.get("price")
                val = None
                try:
                    if raw_val is not None:
                        val = float(raw_val)
                except (ValueError, TypeError):
                    val = None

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
                    pricing_type=item.get("pricing_type", "public" if val else "contact_sales"),
                    source_url=source_url,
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
    crawl_stmt = select(CrawlRun).where(CrawlRun.competitor_id == competitor_id).order_by(CrawlRun.created_at.desc()).limit(1)
    latest_crawl = (await db.execute(crawl_stmt)).scalar_one_or_none()

    if not latest_crawl:
        return {"pricing": None}

    stmt = select(PricingSnapshot).where(PricingSnapshot.crawl_run_id == latest_crawl.id)
    snapshot = (await db.execute(stmt)).scalar_one_or_none()

    return {"pricing": snapshot}
