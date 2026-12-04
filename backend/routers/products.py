import json
from typing import Any, Dict, List

import httpx
from bs4 import BeautifulSoup
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_current_user
from database import get_db
from extractors.intelligence_extractor import extract_company_intelligence
from extractors.product_extractor import extract_product_data
from models.company_profile import CompanyProfile
from models.competitor import Competitor
from models.page import Page
from models.product import Product, ProductSnapshot
from models.service import Service
from models.solution import Solution
from models.user import User

router = APIRouter(prefix="/products", tags=["products"])


def _safe_json_list(raw: Any) -> List[str]:
    if isinstance(raw, list):
        return [str(x) for x in raw]
    if isinstance(raw, str) and raw.strip():
        try:
            parsed = json.loads(raw)
            return parsed if isinstance(parsed, list) else []
        except Exception:
            return []
    return []


@router.get("", response_model=List[Dict[str, Any]])
async def get_products(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Retrieve ONLY real products, services, solutions, and Schema.org products extracted from tracked sites."""
    comp_stmt = select(Competitor).where(Competitor.user_id == current_user.id)
    competitors = (await db.execute(comp_stmt)).scalars().all()
    if not competitors:
        return []

    comp_ids = [c.id for c in competitors]
    results: List[Dict[str, Any]] = []
    seen_names = set()

    db_products = (await db.execute(select(Product).where(Product.competitor_id.in_(comp_ids)))).scalars().all()
    for p in db_products:
        key = (p.competitor_id, (p.name or "").strip().lower())
        if key in seen_names:
            continue
        seen_names.add(key)
        results.append({
            "id": p.id,
            "competitor_id": p.competitor_id,
            "name": p.name,
            "description": p.description,
            "category": p.category or "Product",
            "price": p.price,
            "currency": p.currency or "",
            "availability": p.availability,
            "features": _safe_json_list(p.features),
            "url": p.url or p.source_url,
            "created_at": p.created_at.isoformat() if p.created_at else None,
        })

    db_services = (await db.execute(select(Service).where(Service.competitor_id.in_(comp_ids)))).scalars().all()
    for s in db_services:
        key = (s.competitor_id, (s.name or "").strip().lower())
        if key in seen_names:
            continue
        seen_names.add(key)
        results.append({
            "id": s.id,
            "competitor_id": s.competitor_id,
            "name": s.name,
            "description": s.description,
            "category": "Service",
            "price": None,
            "currency": "",
            "features": _safe_json_list(s.features),
            "url": s.source_url,
            "created_at": s.created_at.isoformat() if s.created_at else None,
        })

    db_solutions = (await db.execute(select(Solution).where(Solution.competitor_id.in_(comp_ids)))).scalars().all()
    for sol in db_solutions:
        key = (sol.competitor_id, (sol.name or "").strip().lower())
        if key in seen_names:
            continue
        seen_names.add(key)
        results.append({
            "id": sol.id,
            "competitor_id": sol.competitor_id,
            "name": sol.name,
            "description": sol.problem_solved,
            "category": sol.target_industry or "Solution",
            "price": None,
            "currency": "",
            "features": _safe_json_list(sol.features),
            "url": sol.source_url,
            "created_at": sol.created_at.isoformat() if sol.created_at else None,
        })

    # Include Schema.org product snapshots captured during crawl
    snaps = (await db.execute(select(ProductSnapshot).where(ProductSnapshot.competitor_id.in_(comp_ids)))).scalars().all()
    for snap in snaps:
        if not snap.product_name:
            continue
        key = (snap.competitor_id, snap.product_name.strip().lower())
        if key in seen_names:
            continue
        seen_names.add(key)
        results.append({
            "id": snap.id,
            "competitor_id": snap.competitor_id,
            "name": snap.product_name,
            "description": f"Extracted from {snap.page_url}",
            "category": "Detected Offering",
            "price": snap.price,
            "currency": snap.currency or "",
            "availability": snap.availability,
            "features": [],
            "url": snap.page_url,
            "created_at": snap.created_at.isoformat() if snap.created_at else None,
        })

    return results


@router.post("/extract")
async def extract_real_products(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Live-extract real products, services, and solutions from tracked websites
    using crawled DB pages and/or live HTTP fetch + Gemini AI.
    """
    competitors = (
        await db.execute(select(Competitor).where(Competitor.user_id == current_user.id))
    ).scalars().all()
    if not competitors:
        raise HTTPException(status_code=400, detail="Add at least one website in Competitors first.")

    extracted_total = 0
    import asyncio
    async with httpx.AsyncClient(timeout=12.0, follow_redirects=True) as client:
        for comp in competitors:
            base = comp.url.rstrip("/")
            combined_text = ""
            collected_schema_products = []

            # Check crawled pages in DB first
            db_pages = (
                await db.execute(select(Page).where(Page.competitor_id == comp.id).limit(12))
            ).scalars().all()
            for pg in db_pages:
                combined_text += f"URL: {pg.url}\nTitle: {pg.title or ''}\nDesc: {pg.meta_description or ''}\n\n"

            # Always fetch homepage & common offerings routes live for rich real body text
            candidate_urls = [comp.url, f"{base}/products", f"{base}/services", f"{base}/solutions"]
            for target in candidate_urls:
                try:
                    resp = await client.get(target, headers={"User-Agent": "Mozilla/5.0"})
                    if resp.status_code == 200 and resp.text:
                        soup = BeautifulSoup(resp.text, "lxml")
                        schema_prods = extract_product_data(soup, resp.text)
                        for sp in schema_prods:
                            if sp.get("name"):
                                collected_schema_products.append((sp, target))
                        for noisy in soup(["script", "style", "noscript", "svg"]):
                            noisy.extract()
                        combined_text += f"LIVE PAGE ({target}):\n{soup.get_text(' ', strip=True)[:6000]}\n\n"
                except Exception:
                    continue

            if not combined_text.strip():
                continue

            intel = await asyncio.to_thread(extract_company_intelligence, combined_text, comp.url)
            if not intel and not collected_schema_products:
                continue

            # Replace old products/services/solutions for this competitor BEFORE inserting new ones
            await db.execute(delete(Product).where(Product.competitor_id == comp.id))
            await db.execute(delete(Service).where(Service.competitor_id == comp.id))
            await db.execute(delete(Solution).where(Solution.competitor_id == comp.id))

            for sp, target in collected_schema_products:
                db.add(Product(
                    competitor_id=comp.id,
                    name=sp["name"],
                    category="Schema.org Product",
                    price=sp.get("price"),
                    currency=sp.get("currency"),
                    availability=sp.get("availability"),
                    source_url=target,
                ))
                extracted_total += 1

            if not intel:
                continue

            if intel.get("brand_name") or intel.get("description"):
                await db.execute(delete(CompanyProfile).where(CompanyProfile.competitor_id == comp.id))
                db.add(CompanyProfile(
                    competitor_id=comp.id,
                    brand_name=intel.get("brand_name") or comp.name,
                    legal_name=intel.get("legal_name"),
                    website_domain=comp.url,
                    industry=intel.get("industry") or comp.industry,
                    business_type=intel.get("business_type"),
                    country=intel.get("country"),
                    primary_market=intel.get("primary_market"),
                    description=intel.get("description"),
                    tagline=intel.get("tagline"),
                    value_proposition=intel.get("value_proposition"),
                    business_model=intel.get("business_model"),
                    target_customers=intel.get("target_customers", []),
                    target_industries=intel.get("target_industries", []),
                    primary_problems_solved=intel.get("primary_problems_solved", []),
                    business_categories=intel.get("business_categories", []),
                    source_url=comp.url,
                ))

            for prod in intel.get("products", []):
                if prod.get("name"):
                    db.add(Product(
                        competitor_id=comp.id,
                        name=prod["name"],
                        category=prod.get("category") or "Product",
                        description=prod.get("description"),
                        price=str(prod.get("price")) if prod.get("price") is not None else None,
                        currency=prod.get("currency"),
                        features=json.dumps(prod.get("features", [])),
                        benefits=json.dumps(prod.get("benefits", [])),
                        source_url=comp.url,
                    ))
                    extracted_total += 1

            for srv in intel.get("services", []):
                if srv.get("name"):
                    db.add(Service(
                        competitor_id=comp.id,
                        name=srv["name"],
                        description=srv.get("description"),
                        target_customer=srv.get("target_customer"),
                        features=json.dumps(srv.get("features", [])),
                        source_url=comp.url,
                    ))
                    extracted_total += 1

            for sol in intel.get("solutions", []):
                if sol.get("name"):
                    db.add(Solution(
                        competitor_id=comp.id,
                        name=sol["name"],
                        problem_solved=sol.get("problem_solved"),
                        target_industry=sol.get("target_industry"),
                        features=json.dumps(sol.get("features", [])),
                        source_url=comp.url,
                    ))
                    extracted_total += 1

    await db.commit()
    return {"success": True, "extracted": extracted_total}
