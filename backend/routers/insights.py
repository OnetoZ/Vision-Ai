import asyncio
import json
import uuid
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from ai_client import generate_json_with_gemini
from auth import get_current_user
from database import get_db
from models.competitor import Competitor
from models.finding import SEOFinding
from models.insight import AIInsight
from models.page import Page
from models.pricing import PricingPlan
from models.product import Product
from models.score import SEOScore
from models.user import User
from models.vision_report import VisionReport
from routers.reports import analyze_vision_audit

router = APIRouter(prefix="/insights", tags=["insights"])


class GenerateInsightsRequest(BaseModel):
    report_id: Optional[str] = None
    url: Optional[str] = None
    competitor_id: Optional[str] = None
    type: Optional[str] = None
    focus: Optional[str] = "all"
    replace_existing: Optional[bool] = True


class UpdateInsightRequest(BaseModel):
    is_read: Optional[bool] = None
    is_actioned: Optional[bool] = None


def _safe_json_loads(raw: Optional[str], default: Any) -> Any:
    if not raw:
        return default
    if not isinstance(raw, str):
        return raw
    try:
        return json.loads(raw)
    except Exception:
        return default


def _serialize_insight(ins: AIInsight) -> Dict[str, Any]:
    return {
        "id": ins.id,
        "user_id": ins.user_id,
        "competitor_id": ins.competitor_id,
        "report_id": ins.report_id,
        "target_url": ins.target_url,
        "category": ins.category or "SEO",
        "insight_type": ins.insight_type,
        "title": ins.title,
        "description": ins.description,
        "what_to_do": ins.what_to_do,
        "how_to_do": _safe_json_loads(ins.how_to_do, []),
        "ai_prompt": ins.ai_prompt,
        "seo_keywords": _safe_json_loads(ins.seo_keywords, {}),
        "expected_impact": ins.expected_impact,
        "action_items": _safe_json_loads(ins.action_items, []),
        "priority": ins.priority,
        "is_read": bool(ins.is_read),
        "is_actioned": bool(ins.is_actioned),
        "created_at": ins.created_at.isoformat() if ins.created_at else None,
    }


@router.get("")
async def get_insights(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return ONLY real stored AI insights for the current user. Never seeds fake data."""
    stmt = (
        select(AIInsight)
        .where(AIInsight.user_id == current_user.id)
        .order_by(AIInsight.created_at.desc())
    )
    insights = (await db.execute(stmt)).scalars().all()
    return {"insights": [_serialize_insight(i) for i in insights]}


@router.post("/generate")
async def generate_insights(
    payload: Optional[GenerateInsightsRequest] = None,
    competitor_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Analyze a real Vision Report and/or crawled competitor SEO/page data using Gemini AI
    to produce actionable strategy, What-To / How-To steps, copy-ready Developer AI Prompts,
    and AI-curated SEO & GEO keywords.
    """
    report_id = payload.report_id if payload else None
    target_url = payload.url.strip() if (payload and payload.url) else None
    target_comp_id = competitor_id or (payload.competitor_id if payload else None)
    focus = (payload.focus if payload else None) or "all"

    report_data: Optional[Dict[str, Any]] = None
    report_record: Optional[VisionReport] = None

    # 1. Load specific VisionReport if report_id is passed
    if report_id:
        r_stmt = select(VisionReport).where(
            VisionReport.id == report_id,
            VisionReport.user_id == current_user.id,
        )
        report_record = (await db.execute(r_stmt)).scalar_one_or_none()
        if not report_record:
            raise HTTPException(status_code=404, detail="Selected Vision Report not found.")
        report_data = _safe_json_loads(report_record.report_json, {})
        target_url = report_record.url

    # 2. If URL passed without report_id, find latest saved report by domain or run fresh audit
    elif target_url:
        formatted = target_url if target_url.startswith(("http://", "https://")) else f"https://{target_url}"
        target_domain = (urlparse(formatted).hostname or "").replace("www.", "").lower()
        r_stmt = (
            select(VisionReport)
            .where(VisionReport.user_id == current_user.id, VisionReport.domain == target_domain)
            .order_by(VisionReport.created_at.desc())
            .limit(1)
        )
        report_record = (await db.execute(r_stmt)).scalar_one_or_none()
        if report_record:
            report_data = _safe_json_loads(report_record.report_json, {})
            report_id = report_record.id
        else:
            report_data = await analyze_vision_audit(formatted, "mobile", db=db, user_id=current_user.id)
            report_id = report_data.get("id")
        target_url = report_data.get("url") or formatted

    # 3. Otherwise load latest VisionReport for this user if available
    else:
        r_stmt = (
            select(VisionReport)
            .where(VisionReport.user_id == current_user.id)
            .order_by(VisionReport.created_at.desc())
            .limit(1)
        )
        report_record = (await db.execute(r_stmt)).scalar_one_or_none()
        if report_record:
            report_data = _safe_json_loads(report_record.report_json, {})
            report_id = report_record.id
            target_url = report_record.url

    # 4. Gather real crawled competitor telemetry from DB
    comp_stmt = select(Competitor).where(Competitor.user_id == current_user.id)
    if target_comp_id:
        comp_stmt = comp_stmt.where(Competitor.id == target_comp_id)
    competitors = (await db.execute(comp_stmt)).scalars().all()
    comp_ids = [c.id for c in competitors]

    # If still no report_data and we have a competitor URL, run a real live audit on it
    if not report_data and competitors:
        first_comp = competitors[0]
        report_data = await analyze_vision_audit(first_comp.url, "mobile", db=db, user_id=current_user.id)
        report_id = report_data.get("id")
        target_url = report_data.get("url") or first_comp.url

    if not report_data and not competitors:
        raise HTTPException(
            status_code=400,
            detail="No Vision Report or tracked website found. Run a live Vision Report or add a website first.",
        )

    findings = []
    pages = []
    seo_scores = []
    products = []
    pricing_plans = []
    if comp_ids:
        findings = (
            await db.execute(
                select(SEOFinding)
                .where(SEOFinding.competitor_id.in_(comp_ids))
                .order_by(SEOFinding.created_at.desc())
                .limit(30)
            )
        ).scalars().all()
        pages = (
            await db.execute(
                select(Page)
                .where(Page.competitor_id.in_(comp_ids))
                .order_by(Page.created_at.desc())
                .limit(15)
            )
        ).scalars().all()
        seo_scores = (
            await db.execute(
                select(SEOScore)
                .where(SEOScore.competitor_id.in_(comp_ids))
                .order_by(SEOScore.created_at.desc())
                .limit(5)
            )
        ).scalars().all()
        products = (
            await db.execute(
                select(Product).where(Product.competitor_id.in_(comp_ids)).limit(15)
            )
        ).scalars().all()
        pricing_plans = (
            await db.execute(
                select(PricingPlan).where(PricingPlan.competitor_id.in_(comp_ids)).limit(15)
            )
        ).scalars().all()

    # Build strict, grounded real context for Gemini
    trimmed_report = None
    if report_data:
        trimmed_report = {
            "url": report_data.get("url"),
            "domain": report_data.get("domain"),
            "device": report_data.get("device"),
            "status_code": report_data.get("status_code"),
            "ttfb_ms": report_data.get("ttfb_ms"),
            "cdn_provider": report_data.get("cdn_provider"),
            "title": report_data.get("title"),
            "meta_description": report_data.get("meta_description"),
            "word_count": report_data.get("word_count"),
            "dom_elements": report_data.get("dom_elements"),
            "h1_tags": report_data.get("h1_tags"),
            "h2_tags": report_data.get("h2_tags"),
            "schema_types": report_data.get("schema_types"),
            "has_robots_txt": report_data.get("has_robots_txt"),
            "has_llms_txt": report_data.get("has_llms_txt"),
            "ai_bots_blocked": report_data.get("ai_bots_blocked"),
            "canonical_url": report_data.get("canonical_url"),
            "blocking_scripts": report_data.get("blocking_scripts"),
            "unlabeled_buttons": report_data.get("unlabeled_buttons"),
            "images_total": report_data.get("images_total"),
            "images_missing_alt": report_data.get("images_missing_alt"),
            "images_missing_dims": report_data.get("images_missing_dims"),
            "security_headers": report_data.get("security_headers"),
            "scores": report_data.get("scores"),
            "performance_metrics": {
                k: v.get("value") for k, v in (report_data.get("performance_metrics") or {}).items()
            },
            "audits": report_data.get("audits"),
            "visible_text_sample": (report_data.get("visible_text_sample") or "")[:2500],
        }

    context_data = {
        "focus_area": focus,
        "vision_report": trimmed_report,
        "tracked_competitors": [
            {"id": c.id, "name": c.name, "url": c.url, "type": c.competitor_type, "industry": c.industry}
            for c in competitors
        ],
        "crawled_seo_scores": [
            {
                "competitor_id": s.competitor_id,
                "overall": s.overall,
                "technical": s.technical,
                "on_page": s.on_page,
                "content": s.content,
                "total_issues": s.total_issues,
            }
            for s in seo_scores
        ],
        "crawled_seo_findings": [
            {
                "page_url": f.page_url,
                "rule": f.rule,
                "category": f.category,
                "severity": f.severity,
                "description": f.description,
            }
            for f in findings[:20]
        ],
        "crawled_pages_sample": [
            {
                "url": p.url,
                "title": p.title,
                "meta_description": p.meta_description,
                "word_count": p.word_count,
                "images_without_alt": p.images_without_alt,
                "schema_types": p.schema_types,
            }
            for p in pages[:10]
        ],
        "extracted_products": [{"name": pr.name, "category": pr.category, "price": pr.price} for pr in products],
        "extracted_pricing": [{"plan": pp.plan_name, "price": pp.price, "currency": pp.currency} for pp in pricing_plans],
    }

    focus_instruction = {
        "performance": "Focus ALL 5 insights deeply on Web Performance & Core Web Vitals (TTFB, render-blocking scripts, image dimensions, DOM size, caching). Set category to 'Performance'.",
        "seo": "Focus ALL 5 insights deeply on Technical & On-Page SEO, metadata, canonicals, internal linking, and SEO/GEO keyword targeting. Set category to 'SEO'.",
        "agentic": "Focus ALL 5 insights deeply on Agentic Browsing & AI Search (GEO) Readiness (robots.txt AI bots, /llms.txt, JSON-LD, semantic landmarks, labeled controls). Set category to 'Agentic AI'.",
    }.get(
        focus,
        """Generate 5 comprehensive, deeply actionable AI Insights covering:
1. Performance & Core Web Vitals optimization (using actual TTFB, blocking scripts, image dims, DOM nodes from the report)
2. Technical & On-Page SEO + Keyword Targeting (using actual title, meta description, headings, canonical, schema, and crawled findings)
3. Accessibility & Security Best Practices (using actual unlabeled buttons, missing alt attributes, CSP/HSTS headers)
4. Agentic Browsing & AI Search (GEO) Readiness (using robots.txt, llms.txt, JSON-LD schema, semantic landmarks)
5. Competitive Growth & Content Positioning (comparing visible copy, products, pricing, and SEO keyword gaps)""",
    )

    prompt = f"""
You are a Principal Web Performance Architect, Technical SEO Strategist, and Agentic AI Web Engineer.
Analyze the REAL website audit report and crawled competitive telemetry below.
DO NOT invent fake numbers or generic placeholder advice—reference the ACTUAL domain, title, scores, TTFB, missing tags, headers, scripts, and crawled findings from the context data.

REAL AUDIT & CRAWL DATA:
{json.dumps(context_data, indent=2)}

{focus_instruction}

For EVERY single insight object, you MUST provide:
- "title": Short, high-impact title referencing the real site/issue
- "category": One of ["Performance", "SEO", "Accessibility", "Best Practices", "Agentic AI", "Growth"]
- "insight_type": One of ["opportunity", "threat", "trend", "recommendation"]
- "priority": One of ["high", "medium", "low"]
- "description": Detailed diagnosis citing the exact measured metrics, URLs, tags, or findings from the real data
- "what_to_do": Clear 1-2 sentence statement of EXACTLY what needs to be changed, built, or added
- "how_to_do": Array of 3 to 5 concrete step-by-step developer/marketing execution steps (include exact HTML tags, headers, JSON-LD types, or config changes needed)
- "action_items": Array of 2 to 4 concise checklist items
- "ai_prompt": A complete, copy-paste-ready AI Developer Prompt tailored specifically to {target_url or 'this site'} that a developer can paste directly into Cursor / Antigravity / Claude / ChatGPT to generate the exact code, schema, headers, or component fixes for this issue
- "seo_keywords": {{
    "primary_keywords": ["3-5 real target keywords for this site's actual niche & content"],
    "long_tail_keywords": ["3-5 high-intent long-tail SEO keywords"],
    "question_keywords": ["2-4 People Also Ask / FAQ keywords"],
    "ai_search_queries": ["2-4 prompts users ask ChatGPT/Perplexity where this site should rank"]
  }}
- "expected_impact": Concrete measurable expected improvement (e.g., "+15 Performance Score, ~0.8s faster LCP")
- "competitor_id": Matching competitor ID from context if applicable, else null

Respond ONLY with a valid JSON array of these 5 objects. No markdown fences or extra text.
"""

    try:
        parsed, model_used = await asyncio.to_thread(generate_json_with_gemini, prompt, 60)
        insights_data = parsed if isinstance(parsed, list) else [parsed]
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Real AI generation failed ({exc}). Please check GOOGLE_API_KEY quota or retry in a moment.",
        )

    replace_existing = True if payload is None or payload.replace_existing is None else payload.replace_existing
    if replace_existing:
        if target_url:
            t_domain = (urlparse(target_url).hostname or "").replace("www.", "").lower()
            if t_domain:
                await db.execute(
                    delete(AIInsight).where(
                        AIInsight.user_id == current_user.id,
                        AIInsight.target_url.ilike(f"%{t_domain}%"),
                    )
                )
        else:
            await db.execute(delete(AIInsight).where(AIInsight.user_id == current_user.id))

    created_records: List[AIInsight] = []
    for item in insights_data:
        if not isinstance(item, dict) or not item.get("title"):
            continue
        new_insight = AIInsight(
            id=str(uuid.uuid4()),
            user_id=current_user.id,
            competitor_id=item.get("competitor_id") or target_comp_id,
            report_id=report_id,
            target_url=target_url,
            category=item.get("category") or "SEO",
            insight_type=item.get("insight_type") or "recommendation",
            title=item.get("title"),
            description=item.get("description") or "",
            what_to_do=item.get("what_to_do") or "",
            how_to_do=json.dumps(item.get("how_to_do") or []),
            ai_prompt=item.get("ai_prompt") or "",
            seo_keywords=json.dumps(item.get("seo_keywords") or {}),
            expected_impact=item.get("expected_impact") or "",
            priority=item.get("priority") or "medium",
            action_items=json.dumps(item.get("action_items") or []),
            is_read=False,
            is_actioned=False,
        )
        db.add(new_insight)
        created_records.append(new_insight)

    await db.commit()
    return {
        "success": True,
        "count": len(created_records),
        "report_id": report_id,
        "target_url": target_url,
        "model_used": model_used,
        "insights": [_serialize_insight(i) for i in created_records],
    }


@router.patch("/{insight_id}")
async def update_insight(
    insight_id: str,
    payload: UpdateInsightRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = select(AIInsight).where(AIInsight.id == insight_id, AIInsight.user_id == current_user.id)
    ins = (await db.execute(stmt)).scalar_one_or_none()
    if not ins:
        raise HTTPException(status_code=404, detail="Insight not found")

    if payload.is_read is not None:
        ins.is_read = payload.is_read
    if payload.is_actioned is not None:
        ins.is_actioned = payload.is_actioned
        if payload.is_actioned:
            ins.is_read = True

    await db.commit()
    await db.refresh(ins)
    return _serialize_insight(ins)


@router.delete("/{insight_id}")
async def delete_insight(
    insight_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = delete(AIInsight).where(AIInsight.id == insight_id, AIInsight.user_id == current_user.id)
    await db.execute(stmt)
    await db.commit()
    return {"success": True}
