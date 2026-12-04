import asyncio
import json
import uuid
from typing import Any, Dict, List

import httpx
from bs4 import BeautifulSoup
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from ai_client import generate_json_with_gemini
from auth import get_current_user
from database import get_db
from models.company_profile import CompanyProfile
from models.competitor import Competitor
from models.finding import SEOFinding
from models.gap import CompetitorGap
from models.page import Page
from models.pricing import PricingPlan
from models.product import Product
from models.score import SEOScore
from models.user import User
from models.vision_report import VisionReport

router = APIRouter(prefix="/gap-finder", tags=["gap-finder"])


def _format_gaps_from_db(gaps: List[CompetitorGap], comp_names: Dict[str, str]) -> Dict[str, Any]:
    feature_gaps: List[Dict[str, Any]] = []
    pricing_gaps: List[Dict[str, Any]] = []

    for g in gaps:
        eff_level = "Low" if g.impact_score >= 80 else ("Medium" if g.impact_score >= 55 else "High")
        imp_level = "High" if g.severity in ("critical", "high") else ("Medium" if g.severity == "medium" else "Low")
        item = {
            "id": g.id,
            "title": g.issue_type,
            "description": f"{g.description}" + (f" Recommendation: {g.recommendation}" if g.recommendation else ""),
            "impact": imp_level,
            "effort": eff_level,
            "company": comp_names.get(g.competitor_id, "Market Analysis"),
            "category": g.category,
        }
        if (g.category or "").lower() == "pricing":
            pricing_gaps.append(item)
        else:
            feature_gaps.append(item)

    return {
        "status": "completed" if gaps else "empty",
        "feature_gaps": feature_gaps,
        "pricing_gaps": pricing_gaps,
    }


@router.get("/analysis")
async def get_gap_analysis(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return ONLY real stored CompetitorGap records from DB (never fake defaults)."""
    competitors = (
        await db.execute(select(Competitor).where(Competitor.user_id == current_user.id))
    ).scalars().all()
    if not competitors:
        return {"status": "empty", "feature_gaps": [], "pricing_gaps": []}

    comp_ids = [c.id for c in competitors]
    comp_names = {c.id: c.name for c in competitors}

    gaps = (
        await db.execute(
            select(CompetitorGap)
            .where(CompetitorGap.competitor_id.in_(comp_ids))
            .order_by(CompetitorGap.created_at.desc())
        )
    ).scalars().all()

    return _format_gaps_from_db(gaps, comp_names)


@router.post("/analysis/generate")
async def trigger_gap_analysis(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Run REAL AI Gap Analysis comparing crawled data, live site content, Vision Reports, and pricing."""
    competitors = (
        await db.execute(select(Competitor).where(Competitor.user_id == current_user.id))
    ).scalars().all()
    if not competitors:
        raise HTTPException(status_code=400, detail="Add at least one website in Competitors first.")

    comp_ids = [c.id for c in competitors]
    comp_names = {c.id: c.name for c in competitors}

    profiles = (await db.execute(select(CompanyProfile).where(CompanyProfile.competitor_id.in_(comp_ids)))).scalars().all()
    products = (await db.execute(select(Product).where(Product.competitor_id.in_(comp_ids)).limit(25))).scalars().all()
    pricing = (await db.execute(select(PricingPlan).where(PricingPlan.competitor_id.in_(comp_ids)).limit(25))).scalars().all()
    scores = (await db.execute(select(SEOScore).where(SEOScore.competitor_id.in_(comp_ids)).limit(10))).scalars().all()
    findings = (await db.execute(select(SEOFinding).where(SEOFinding.competitor_id.in_(comp_ids)).limit(25))).scalars().all()
    vision_reports = (
        await db.execute(select(VisionReport).where(VisionReport.user_id == current_user.id).order_by(VisionReport.created_at.desc()).limit(5))
    ).scalars().all()

    # Live-fetch homepage copy for any competitor lacking crawled pages
    live_snippets: Dict[str, str] = {}
    async with httpx.AsyncClient(timeout=8.0, follow_redirects=True, verify=False) as client:
        for c in competitors:
            page_rows = (await db.execute(select(Page).where(Page.competitor_id == c.id).limit(5))).scalars().all()
            if page_rows:
                live_snippets[c.id] = " | ".join(f"{p.title or ''} ({p.meta_description or ''})" for p in page_rows)
            else:
                try:
                    r = await client.get(c.url, headers={"User-Agent": "Mozilla/5.0"})
                    if r.status_code == 200 and r.text:
                        soup = BeautifulSoup(r.text, "lxml")
                        for t in soup(["script", "style", "svg"]):
                            t.extract()
                        live_snippets[c.id] = soup.get_text(" ", strip=True)[:2000]
                except Exception:
                    pass

    context = {
        "sites": [
            {
                "id": c.id,
                "name": c.name,
                "url": c.url,
                "type": c.competitor_type,
                "live_text_summary": live_snippets.get(c.id, ""),
            }
            for c in competitors
        ],
        "profiles": [{"competitor_id": p.competitor_id, "industry": p.industry, "value_prop": p.value_proposition} for p in profiles],
        "products": [{"competitor_id": pr.competitor_id, "name": pr.name, "price": pr.price} for pr in products],
        "pricing_plans": [{"competitor_id": pp.competitor_id, "plan": pp.plan_name, "price": pp.price, "currency": pp.currency} for pp in pricing],
        "seo_scores": [{"competitor_id": s.competitor_id, "overall": s.overall, "technical": s.technical, "content": s.content} for s in scores],
        "seo_findings_sample": [{"competitor_id": f.competitor_id, "rule": f.rule, "desc": f.description} for f in findings[:15]],
        "vision_reports": [{"url": vr.url, "perf": vr.performance_score, "seo": vr.seo_score, "agentic": vr.agentic_browsing_score} for vr in vision_reports],
    }

    prompt = f"""
You are a Competitive Strategy Analyst. Based ONLY on the real website telemetry, copy, pricing, and SEO findings below, compare MY COMPANY (type="self") against EACH COMPETITOR (type="direct"/"indirect"/"aspirational") and identify concrete Market, Feature, Technical, and Pricing Gaps between them.
You MUST attribute gaps to the specific competitor_id being compared (do NOT only output gaps for the "self" site). Highlight what competitors offer or do better than my company, and where my company can outperform them.
Do NOT invent fake companies or features unrelated to these websites.

REAL DATA:
{json.dumps(context, indent=2)}

Return ONLY a valid JSON object with two arrays:
{{
  "feature_gaps": [
    {{
      "competitor_id": "ID from sites list",
      "category": "Feature" | "Technical" | "Content" | "Agentic AI",
      "title": "Short specific gap title",
      "description": "Specific explanation grounded in the real site data above",
      "recommendation": "Concrete action to take",
      "severity": "high" | "medium" | "low",
      "impact_score": 85
    }}
  ],
  "pricing_gaps": [
    {{
      "competitor_id": "ID from sites list",
      "category": "Pricing",
      "title": "Short specific pricing/packaging gap title",
      "description": "Specific pricing or transparency observation from the real site data",
      "recommendation": "Concrete pricing/packaging action",
      "severity": "high" | "medium" | "low",
      "impact_score": 80
    }}
  ]
}}
"""

    try:
        parsed, _ = await asyncio.to_thread(generate_json_with_gemini, prompt, 50)
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"AI Gap Analysis failed: {exc}")

    # Replace previous gaps for these competitors with fresh real ones
    await db.execute(delete(CompetitorGap).where(CompetitorGap.competitor_id.in_(comp_ids)))

    new_gaps: List[CompetitorGap] = []
    default_comp_id = competitors[0].id
    for group_key, fallback_cat in (("feature_gaps", "Feature"), ("pricing_gaps", "Pricing")):
        for item in parsed.get(group_key, []) or []:
            if not isinstance(item, dict) or not item.get("title"):
                continue
            cid = item.get("competitor_id") if item.get("competitor_id") in comp_names else default_comp_id
            gap = CompetitorGap(
                id=str(uuid.uuid4()),
                competitor_id=cid,
                category=fallback_cat if fallback_cat == "Pricing" else (item.get("category") or "Feature"),
                issue_type=item["title"],
                description=item.get("description") or "",
                recommendation=item.get("recommendation") or "",
                severity=(item.get("severity") or "medium").lower(),
                impact_score=int(item.get("impact_score") or 75),
                status="open",
            )
            db.add(gap)
            new_gaps.append(gap)

    await db.commit()
    return _format_gaps_from_db(new_gaps, comp_names)
