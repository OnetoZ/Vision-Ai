from datetime import datetime, timezone
from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_current_user
from database import get_db
from models.competitor import Competitor
from models.crawl import CrawlRun
from models.finding import SEOFinding
from models.gap import CompetitorGap
from models.page import Page
from models.score import SEOScore
from models.user import User
from models.vision_report import VisionReport

router = APIRouter(prefix="/seo", tags=["seo"])


@router.get("/overview")
async def get_seo_overview(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns REAL aggregated SEO performance, findings, and checks for all tracked competitors."""
    stmt = select(Competitor).where(Competitor.user_id == current_user.id)
    competitors = (await db.execute(stmt)).scalars().all()

    seo_data: List[Dict[str, Any]] = []

    for comp in competitors:
        crawl_stmt = (
            select(CrawlRun)
            .where(CrawlRun.competitor_id == comp.id, CrawlRun.status == "completed")
            .order_by(CrawlRun.created_at.desc())
            .limit(1)
        )
        latest_crawl = (await db.execute(crawl_stmt)).scalar_one_or_none()

        if not latest_crawl:
            # Check if a live VisionReport exists for this domain instead of inventing fake scores
            domain = comp.url.replace("https://", "").replace("http://", "").replace("www.", "").split("/")[0]
            vr = (
                await db.execute(
                    select(VisionReport)
                    .where(VisionReport.user_id == current_user.id, VisionReport.domain == domain)
                    .order_by(VisionReport.created_at.desc())
                    .limit(1)
                )
            ).scalar_one_or_none()

            if vr:
                on_page = vr.seo_score
                technical = vr.best_practices_score
                content = vr.accessibility_score
                overall = round((on_page + technical + content) / 3)
                seo_data.append({
                    "id": comp.id,
                    "name": comp.name,
                    "url": comp.url,
                    "has_scan": True,
                    "source": "vision_report",
                    "critical_issues": 0,
                    "total_issues": 0,
                    "scores": {
                        "onPage": on_page,
                        "technical": technical,
                        "content": content,
                        "overall": overall,
                    },
                    "suggestions": [f"Live Vision Report audited {vr.url} (TTFB {vr.ttfb_ms}ms). Run full site crawl for page-by-page diagnostics."],
                    "details": {
                        "onPage": {"checks": [{"label": "Live Vision SEO Score", "score": vr.seo_score, "issue": None if vr.seo_score >= 85 else "Run AI Insights for keyword & tag fixes."}]},
                        "technical": {"checks": [{"label": "HTTPS, Headers & Best Practices", "score": vr.best_practices_score, "issue": None if vr.best_practices_score >= 90 else "Check CSP & HSTS headers in Vision Report."}]},
                        "content": {"checks": [{"label": "Semantic Structure & Accessibility", "score": vr.accessibility_score, "issue": None}]},
                    },
                })
            else:
                seo_data.append({
                    "id": comp.id,
                    "name": comp.name,
                    "url": comp.url,
                    "has_scan": False,
                    "source": "none",
                    "critical_issues": 0,
                    "total_issues": 0,
                    "scores": {
                        "onPage": 0,
                        "technical": 0,
                        "content": 0,
                        "overall": 0,
                    },
                    "suggestions": [],
                    "details": {
                        "onPage": {"checks": []},
                        "technical": {"checks": []},
                        "content": {"checks": []},
                    },
                })
            continue

        latest_score = (
            await db.execute(select(SEOScore).where(SEOScore.crawl_run_id == latest_crawl.id))
        ).scalar_one_or_none()

        findings = (
            await db.execute(select(SEOFinding).where(SEOFinding.crawl_run_id == latest_crawl.id))
        ).scalars().all()

        pages = (
            await db.execute(select(Page).where(Page.crawl_run_id == latest_crawl.id))
        ).scalars().all()

        on_page = latest_score.on_page if (latest_score and latest_score.on_page is not None) else 0
        technical = latest_score.technical if (latest_score and latest_score.technical is not None) else 0
        content = latest_score.content if (latest_score and latest_score.content is not None) else 0
        overall = latest_score.overall if (latest_score and latest_score.overall is not None) else 0

        # Compute real aggregate check metrics from actual crawled pages
        total_p = max(1, len(pages))
        missing_title = sum(1 for p in pages if not p.title)
        missing_desc = sum(1 for p in pages if not p.meta_description)
        missing_h1 = sum(1 for p in pages if not p.h1 or p.h1 == "[]")
        missing_canon = sum(1 for p in pages if not p.canonical_url)
        broken_pages = sum(1 for p in pages if (p.status_code or 200) >= 400)
        imgs_total = sum(p.images_count or 0 for p in pages)
        imgs_no_alt = sum(p.images_without_alt or 0 for p in pages)
        thin_pages = sum(1 for p in pages if (p.word_count or 0) < 300)
        avg_words = round(sum(p.word_count or 0 for p in pages) / total_p)
        pages_with_schema = sum(1 for p in pages if p.schema_types and p.schema_types != "[]")
        pages_with_og = sum(1 for p in pages if p.has_og_tags)
        noindex_pages = sum(1 for p in pages if p.meta_robots and "noindex" in p.meta_robots.lower())
        structured_score = latest_score.structured_data if (latest_score and latest_score.structured_data is not None) else round((pages_with_schema / total_p) * 100)

        # Deduplicate real finding descriptions for top suggestions
        seen_rules = set()
        suggestions: List[str] = []
        for f in findings:
            key = f.rule
            if key not in seen_rules:
                seen_rules.add(key)
                suggestions.append(f"{f.rule.replace('_', ' ')}: {f.description} ({f.page_url})")
            if len(suggestions) >= 6:
                break

        seo_data.append({
            "id": comp.id,
            "name": comp.name,
            "url": comp.url,
            "has_scan": True,
            "source": "crawl",
            "pages_crawled": len(pages),
            "critical_issues": (latest_score.critical_issues or 0) + (latest_score.high_issues or 0) if latest_score else 0,
            "total_issues": latest_score.total_issues if latest_score else len(findings),
            "scores": {
                "onPage": on_page,
                "technical": technical,
                "content": content,
                "overall": overall,
            },
            "suggestions": suggestions,
            "details": {
                "onPage": {
                    "checks": [
                        {
                            "label": f"Title Tags ({total_p - missing_title}/{total_p} pages)",
                            "score": round(((total_p - missing_title) / total_p) * 100),
                            "issue": f"{missing_title} page(s) missing <title> tag" if missing_title else None,
                        },
                        {
                            "label": f"Meta Descriptions ({total_p - missing_desc}/{total_p} pages)",
                            "score": round(((total_p - missing_desc) / total_p) * 100),
                            "issue": f"{missing_desc} page(s) missing meta description" if missing_desc else None,
                        },
                        {
                            "label": f"H1 Headings ({total_p - missing_h1}/{total_p} pages)",
                            "score": round(((total_p - missing_h1) / total_p) * 100),
                            "issue": f"{missing_h1} page(s) missing H1 heading" if missing_h1 else None,
                        },
                        {
                            "label": f"OpenGraph Social Tags ({pages_with_og}/{total_p} pages)",
                            "score": round((pages_with_og / total_p) * 100),
                            "issue": f"{total_p - pages_with_og} page(s) missing OpenGraph tags" if pages_with_og < total_p else None,
                        },
                    ]
                },
                "technical": {
                    "checks": [
                        {
                            "label": f"Healthy HTTP Responses ({total_p - broken_pages}/{total_p})",
                            "score": round(((total_p - broken_pages) / total_p) * 100),
                            "issue": f"{broken_pages} page(s) returned 4xx/5xx status" if broken_pages else None,
                        },
                        {
                            "label": f"Canonical Tags ({total_p - missing_canon}/{total_p} pages)",
                            "score": round(((total_p - missing_canon) / total_p) * 100),
                            "issue": f"{missing_canon} page(s) missing canonical tag" if missing_canon else None,
                        },
                        {
                            "label": f"Structured Data / JSON-LD ({pages_with_schema}/{total_p} pages)",
                            "score": structured_score,
                            "issue": f"{total_p - pages_with_schema} page(s) missing Schema.org JSON-LD" if pages_with_schema < total_p else None,
                        },
                        {
                            "label": "Indexability (No noindex blocks)",
                            "score": round(((total_p - noindex_pages) / total_p) * 100),
                            "issue": f"{noindex_pages} page(s) blocked by noindex" if noindex_pages else None,
                        },
                    ]
                },
                "content": {
                    "checks": [
                        {
                            "label": f"Image Alt Attributes ({max(0, imgs_total - imgs_no_alt)}/{imgs_total})",
                            "score": round(((imgs_total - imgs_no_alt) / imgs_total) * 100) if imgs_total else 100,
                            "issue": f"{imgs_no_alt} images missing alt text" if imgs_no_alt else None,
                        },
                        {
                            "label": f"Content Depth (Avg {avg_words} words/page)",
                            "score": round(((total_p - thin_pages) / total_p) * 100),
                            "issue": f"{thin_pages} page(s) have thin content (<300 words)" if thin_pages else None,
                        },
                    ]
                },
            },
        })

    return {"seo_data": seo_data}


@router.get("/history")
async def get_seo_history(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return real historical SEO scores and Vision Reports over time for Dashboard charts."""
    comps = (
        await db.execute(select(Competitor).where(Competitor.user_id == current_user.id))
    ).scalars().all()
    comp_map = {c.id: c for c in comps}
    comp_ids = list(comp_map.keys())

    history_points: List[Dict[str, Any]] = []

    if comp_ids:
        scores = (
            await db.execute(
                select(SEOScore)
                .where(SEOScore.competitor_id.in_(comp_ids))
                .order_by(SEOScore.created_at.asc())
                .limit(30)
            )
        ).scalars().all()
        for s in scores:
            c = comp_map.get(s.competitor_id)
            history_points.append({
                "date": s.created_at.isoformat() if s.created_at else None,
                "label": s.created_at.strftime("%b %d") if s.created_at else "Scan",
                "is_self": (c.competitor_type == "self") if c else False,
                "name": c.name if c else "Site",
                "overall": s.overall or 0,
                "technical": s.technical or 0,
                "content": s.content or 0,
            })

    # Also include real VisionReport entries so users who run reports see real chart data
    v_reports = (
        await db.execute(
            select(VisionReport)
            .where(VisionReport.user_id == current_user.id)
            .order_by(VisionReport.created_at.asc())
            .limit(30)
        )
    ).scalars().all()

    self_domains = {
        c.url.replace("https://", "").replace("http://", "").replace("www.", "").split("/")[0]
        for c in comps if c.competitor_type == "self"
    }
    for vr in v_reports:
        history_points.append({
            "date": vr.created_at.isoformat() if vr.created_at else None,
            "label": f"{vr.domain[:12]} ({vr.created_at.strftime('%m/%d') if vr.created_at else ''})",
            "is_self": vr.domain in self_domains,
            "name": vr.domain,
            "overall": vr.seo_score,
            "technical": vr.performance_score,
            "content": vr.accessibility_score,
        })

    return {"history": history_points}


@router.get("/gaps")
async def get_seo_gaps(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns REAL detected SEO opportunities & findings from DB (never fake fallbacks)."""
    stmt = select(Competitor).where(Competitor.user_id == current_user.id)
    competitors = (await db.execute(stmt)).scalars().all()

    gaps: List[Dict[str, Any]] = []
    now = datetime.now(timezone.utc).isoformat()
    for comp in competitors:
        db_gaps = (
            await db.execute(select(CompetitorGap).where(CompetitorGap.competitor_id == comp.id))
        ).scalars().all()

        for g in db_gaps:
            gaps.append({
                "id": g.id,
                "competitor_id": g.competitor_id,
                "company": comp.name,
                "category": g.category,
                "issue_type": g.issue_type,
                "description": g.description,
                "issue_description": g.description,
                "recommendation": g.recommendation,
                "severity": g.severity,
                "impact_score": g.impact_score,
                "created_at": g.created_at.isoformat() if g.created_at else now,
            })

        # Also include real high/critical SEOFinding items from latest crawl if no CompetitorGap rows exist yet
        if not db_gaps:
            latest_crawl = (
                await db.execute(
                    select(CrawlRun)
                    .where(CrawlRun.competitor_id == comp.id, CrawlRun.status == "completed")
                    .order_by(CrawlRun.created_at.desc())
                    .limit(1)
                )
            ).scalar_one_or_none()
            if latest_crawl:
                real_findings = (
                    await db.execute(
                        select(SEOFinding)
                        .where(SEOFinding.crawl_run_id == latest_crawl.id, SEOFinding.severity.in_(["critical", "high"]))
                        .limit(10)
                    )
                ).scalars().all()
                seen = set()
                for f in real_findings:
                    if f.rule in seen:
                        continue
                    seen.add(f.rule)
                    gaps.append({
                        "id": f.id,
                        "competitor_id": f.competitor_id,
                        "company": comp.name,
                        "category": f.category,
                        "issue_type": f.rule.replace("_", " ").title(),
                        "description": f"{f.description} — {f.page_url}",
                        "issue_description": f"{f.description} — {f.page_url}",
                        "recommendation": f"Fix {f.rule.replace('_', ' ').lower()} on {f.page_url}",
                        "severity": f.severity,
                        "impact_score": int(f.points_lost or 50),
                        "created_at": f.created_at.isoformat() if f.created_at else now,
                    })

    return {"gaps": gaps}


@router.get("/scores/{competitor_id}")
async def get_seo_scores(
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

    if not latest_crawl:
        return {"scores": None, "historical": []}

    latest_score = (
        await db.execute(select(SEOScore).where(SEOScore.crawl_run_id == latest_crawl.id))
    ).scalar_one_or_none()

    history = (
        await db.execute(
            select(SEOScore).where(SEOScore.competitor_id == competitor_id).order_by(SEOScore.created_at.desc()).limit(10)
        )
    ).scalars().all()

    return {
        "latest": latest_score,
        "historical": history[::-1],
    }


@router.get("/findings/{competitor_id}")
async def get_seo_findings(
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

    if not latest_crawl:
        return {"findings": []}

    findings = (
        await db.execute(
            select(SEOFinding).where(SEOFinding.crawl_run_id == latest_crawl.id).order_by(SEOFinding.severity)
        )
    ).scalars().all()

    return {"findings": findings}
