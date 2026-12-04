import json
from typing import Any, Dict, List
from urllib.parse import urlparse

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_current_user
from database import get_db
from models.competitor import Competitor
from models.crawl import CrawlRun
from models.finding import SEOFinding
from models.user import User
from models.vision_report import VisionReport

router = APIRouter(prefix="/maintenance", tags=["maintenance"])


def _extract_domain(url: str) -> str:
    try:
        clean = url.strip()
        if not clean.startswith(("http://", "https://")):
            clean = f"https://{clean}"
        return (urlparse(clean).hostname or "").replace("www.", "").lower()
    except Exception:
        return ""


@router.get("")
async def get_maintenance_findings(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    """Retrieve operational, SEO, SSL/security, broken-link, and PageSpeed findings from crawls & Vision audits."""
    comp_stmt = select(Competitor).where(Competitor.user_id == current_user.id)
    competitors = (await db.execute(comp_stmt)).scalars().all()

    findings: List[Dict[str, Any]] = []
    tracked_sites: List[Dict[str, Any]] = []

    for comp in competitors:
        crawl_stmt = (
            select(CrawlRun)
            .where(CrawlRun.competitor_id == comp.id)
            .order_by(CrawlRun.created_at.desc())
            .limit(1)
        )
        latest_crawl = (await db.execute(crawl_stmt)).scalar_one_or_none()

        seen_broken_urls = set()
        site_findings_count = 0

        if latest_crawl:
            find_stmt = select(SEOFinding).where(SEOFinding.crawl_run_id == latest_crawl.id).limit(50)
            db_findings = (await db.execute(find_stmt)).scalars().all()
            site_findings_count += len(db_findings)
            for f in db_findings:
                if f.rule == "BROKEN_LINK":
                    seen_broken_urls.add(f.page_url)
                findings.append({
                    "id": f.id,
                    "competitorId": comp.id,
                    "competitorName": comp.name,
                    "competitorUrl": comp.url,
                    "pageUrl": f.page_url,
                    "rule": f.rule,
                    "category": f.category,
                    "severity": f.severity,
                    "description": f.description,
                    "date": f.created_at.isoformat() if f.created_at else None,
                })

        # Also inspect latest cached VisionReport for accurate PageSpeed, SSL/HTTPS & broken links
        domain = _extract_domain(comp.url)
        latest_vr = None
        if domain:
            vr_stmt = (
                select(VisionReport)
                .where(VisionReport.user_id == current_user.id, VisionReport.domain == domain)
                .order_by(VisionReport.created_at.desc())
                .limit(1)
            )
            latest_vr = (await db.execute(vr_stmt)).scalar_one_or_none()

        if latest_vr:
            vr_date = latest_vr.created_at.isoformat() if latest_vr.created_at else None
            payload: Dict[str, Any] = {}
            try:
                payload = json.loads(latest_vr.report_json) if latest_vr.report_json else {}
            except Exception:
                payload = {}

            # 1. PageSpeed / Vision performance threshold (< 90)
            if latest_vr.performance_score < 90:
                site_findings_count += 1
                findings.append({
                    "id": f"vr-speed-{latest_vr.id}",
                    "competitorId": comp.id,
                    "competitorName": comp.name,
                    "competitorUrl": comp.url,
                    "pageUrl": latest_vr.url,
                    "rule": "PAGESPEED_LOW_SCORE",
                    "category": "Performance",
                    "severity": "critical" if latest_vr.performance_score < 50 else ("high" if latest_vr.performance_score < 75 else "medium"),
                    "description": f"Vision Performance score is {latest_vr.performance_score}/100 (TTFB: {latest_vr.ttfb_ms or 0}ms) — below 90/100 target.",
                    "date": vr_date,
                })

            # 2. SSL / Transport Security check
            sec_headers = payload.get("security_headers") or {}
            uses_https = sec_headers.get("https", latest_vr.url.startswith("https://"))
            has_hsts = bool(sec_headers.get("hsts"))
            if not uses_https:
                site_findings_count += 1
                findings.append({
                    "id": f"vr-ssl-{latest_vr.id}",
                    "competitorId": comp.id,
                    "competitorName": comp.name,
                    "competitorUrl": comp.url,
                    "pageUrl": latest_vr.url,
                    "rule": "SSL_NOT_HTTPS",
                    "category": "Security",
                    "severity": "critical",
                    "description": "Site is not serving traffic over HTTPS/TLS encryption.",
                    "date": vr_date,
                })
            elif not has_hsts:
                site_findings_count += 1
                findings.append({
                    "id": f"vr-hsts-{latest_vr.id}",
                    "competitorId": comp.id,
                    "competitorName": comp.name,
                    "competitorUrl": comp.url,
                    "pageUrl": latest_vr.url,
                    "rule": "SSL_MISSING_HSTS",
                    "category": "Security",
                    "severity": "medium",
                    "description": "HTTPS is active, but Strict-Transport-Security (HSTS) header is missing.",
                    "date": vr_date,
                })

            # 3. Broken links captured during Vision Audit
            for idx, bl in enumerate(payload.get("broken_links") or []):
                b_url = bl.get("url")
                if b_url and b_url not in seen_broken_urls:
                    seen_broken_urls.add(b_url)
                    site_findings_count += 1
                    findings.append({
                        "id": f"vr-broken-{latest_vr.id}-{idx}",
                        "competitorId": comp.id,
                        "competitorName": comp.name,
                        "competitorUrl": comp.url,
                        "pageUrl": b_url,
                        "rule": "BROKEN_LINK",
                        "category": "Crawlability",
                        "severity": "critical",
                        "description": f"Vision Audit probed {b_url} and received HTTP {bl.get('status_code', 'error')}.",
                        "date": vr_date,
                    })

        last_analyzed = None
        if latest_crawl and latest_crawl.completed_at:
            last_analyzed = latest_crawl.completed_at.isoformat()
        elif latest_vr and latest_vr.created_at:
            last_analyzed = latest_vr.created_at.isoformat()
        elif comp.last_scanned_at:
            last_analyzed = comp.last_scanned_at.isoformat()

        site_status = latest_crawl.status if latest_crawl else ("completed" if latest_vr else comp.status)
        tracked_sites.append({
            "id": comp.id,
            "name": comp.name,
            "url": comp.url,
            "type": comp.competitor_type,
            "status": site_status,
            "issuesCount": site_findings_count,
            "lastAnalyzed": last_analyzed,
        })

    return {"findings": findings, "trackedSites": tracked_sites}
