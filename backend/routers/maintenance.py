from typing import Any, Dict, List

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_current_user
from database import get_db
from models.competitor import Competitor
from models.crawl import CrawlRun
from models.finding import SEOFinding
from models.user import User

router = APIRouter(prefix="/maintenance", tags=["maintenance"])


@router.get("")
async def get_maintenance_findings(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Dict[str, Any]:
    """Retrieve ONLY real operational and technical maintenance findings across tracked competitors."""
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

        site_findings_count = 0
        if latest_crawl:
            find_stmt = select(SEOFinding).where(SEOFinding.crawl_run_id == latest_crawl.id).limit(25)
            db_findings = (await db.execute(find_stmt)).scalars().all()
            site_findings_count = len(db_findings)
            for f in db_findings:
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

        tracked_sites.append({
            "id": comp.id,
            "name": comp.name,
            "url": comp.url,
            "type": comp.competitor_type,
            "status": latest_crawl.status if latest_crawl else comp.status,
            "issuesCount": site_findings_count,
            "lastAnalyzed": (
                latest_crawl.completed_at.isoformat()
                if (latest_crawl and latest_crawl.completed_at)
                else (comp.last_scanned_at.isoformat() if comp.last_scanned_at else None)
            ),
        })

    return {"findings": findings, "trackedSites": tracked_sites}
