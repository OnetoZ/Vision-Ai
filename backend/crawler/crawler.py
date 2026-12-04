"""Main crawl orchestrator — discovers and crawls pages for a competitor."""
import asyncio
import hashlib
import json
import time
import uuid
from datetime import datetime, timezone
from urllib.parse import urlparse

from bs4 import BeautifulSoup
from sqlalchemy.ext.asyncio import AsyncSession

from config import get_settings
from .fetcher import Fetcher
from .robots_parser import RobotsParser
from .sitemap_parser import SitemapParser
from .url_utils import (
    format_url, is_same_domain, is_crawlable_url,
    normalize_url, resolve_url, is_valid_url,
)
from extractors.seo_extractor import extract_seo_data
from extractors.schema_extractor import extract_schema_data
from extractors.content_extractor import extract_content_data
from extractors.product_extractor import extract_product_data
from extractors.pricing_extractor import extract_pricing_data
from analyzers.seo_scorer import calculate_seo_scores
from models.crawl import CrawlRun
from models.page import Page
from models.finding import SEOFinding
from models.score import SEOScore
from models.content import ContentSnapshot
from models.product import ProductSnapshot
from models.pricing import PricingSnapshot
from models.competitor import Competitor
from models.gap import CompetitorGap

settings = get_settings()


async def run_crawl(competitor_id: str, crawl_run_id: str, db_factory) -> None:
    """Run a full crawl for a competitor. Called as a background task."""
    async with db_factory() as db:
        try:
            # Update crawl status
            crawl_run = await db.get(CrawlRun, crawl_run_id)
            if not crawl_run:
                return
            crawl_run.status = "crawling"
            crawl_run.started_at = datetime.now(timezone.utc)
            await db.commit()

            competitor = await db.get(Competitor, competitor_id)
            if not competitor:
                return

            base_url = format_url(competitor.url)
            if not await asyncio.to_thread(is_valid_url, base_url):
                crawl_run.status = "failed"
                crawl_run.error_message = f"Invalid or blocked URL: {base_url}"
                crawl_run.completed_at = datetime.now(timezone.utc)
                competitor.status = "error"
                await db.commit()
                return

            # Create fetcher and client
            fetcher = Fetcher(delay=0.3)
            async with fetcher.create_client() as client:
                # Phase 1: Fetch robots.txt
                robots = RobotsParser()
                await robots.fetch(base_url, client)

                # Adjust delay from robots.txt crawl-delay
                if robots.crawl_delay and robots.crawl_delay > fetcher.delay:
                    fetcher.delay = min(robots.crawl_delay, 5.0)

                # Phase 2: Discover sitemap URLs
                sitemap = SitemapParser()
                sitemap_urls = robots.sitemaps or [f"{urlparse(base_url).scheme}://{urlparse(base_url).netloc}/sitemap.xml"]
                await sitemap.fetch(sitemap_urls, client)

                # Phase 3: Build URL queue (deduplicate ignoring www vs non-www)
                urls_to_crawl: list[str] = []
                visited: set[str] = set()
                seen_canon: set[str] = set()

                def canon_key(u: str) -> str:
                    pu = urlparse(u)
                    return f"{(pu.hostname or '').lower().removeprefix('www.')}{(pu.path or '/').rstrip('/') or '/'}"

                # Start with homepage
                homepage = normalize_url(base_url)
                urls_to_crawl.append(homepage)
                seen_canon.add(canon_key(homepage))

                # Add sitemap URLs
                for url in sitemap.urls:
                    if is_same_domain(url, base_url):
                        ck = canon_key(url)
                        if ck not in seen_canon:
                            seen_canon.add(ck)
                            urls_to_crawl.append(url)

                # Phase 4: Crawl pages (cap at 25 pages per background run for fast turnaround)
                pages_data = []
                max_pages = min(settings.CRAWL_MAX_PAGES, 25)
                crawl_index = 0

                while crawl_index < len(urls_to_crawl) and len(visited) < max_pages:
                    url = urls_to_crawl[crawl_index]
                    crawl_index += 1

                    if url in visited:
                        continue
                    if not is_crawlable_url(url):
                        continue
                    if not robots.is_allowed(url):
                        continue

                    visited.add(url)

                    # Fetch the page (JS-render homepage via Firecrawl rawHtml if available, httpx fallback/head check)
                    start_time = time.monotonic()
                    html, content_type, status_code = "", "", 0
                    if url == homepage:
                        html, content_type, status_code = await fetcher.fetch_with_firecrawl(url)
                        if html and "<title" not in html.lower():
                            # Ensure <head> tags are preserved if Firecrawl returned stripped HTML
                            resp = await fetcher.fetch(url, client)
                            if resp is not None and resp.text and "<title" in resp.text.lower():
                                html = resp.text
                                content_type = resp.headers.get("content-type", "text/html")
                                status_code = resp.status_code
                    if not html:
                        resp = await fetcher.fetch(url, client)
                        if resp is not None:
                            html = resp.text or ""
                            content_type = resp.headers.get("content-type", "text/html")
                            status_code = resp.status_code
                        else:
                            html, content_type, status_code = await fetcher.fetch_with_firecrawl(url)
                    elapsed_ms = int((time.monotonic() - start_time) * 1000)

                    if not html:
                        crawl_run.pages_failed += 1
                        await db.commit()
                        continue

                    page_size = len(html.encode('utf-8'))
                    redirect_chain = []

                    # Extract SEO data
                    soup = BeautifulSoup(html, "lxml")
                    seo_data = extract_seo_data(soup, url, base_url)
                    schema_data = extract_schema_data(soup)
                    content_data = extract_content_data(soup, html=html)
                    product_data = extract_product_data(soup, html)

                    # Discover internal links (deduplicating www vs non-www)
                    for link in seo_data.get("internal_links", []):
                        resolved = resolve_url(link, url)
                        if resolved and is_same_domain(resolved, base_url):
                            ck = canon_key(resolved)
                            if ck not in seen_canon:
                                seen_canon.add(ck)
                                urls_to_crawl.append(resolved)

                    # Content hash for change detection
                    main_text = content_data.get("main_text", "")
                    content_hash = hashlib.md5(main_text.encode()).hexdigest() if main_text else None

                    # Store page data
                    page = Page(
                        id=str(uuid.uuid4()),
                        crawl_run_id=crawl_run_id,
                        competitor_id=competitor_id,
                        url=url,
                        status_code=status_code,
                        final_url=url,
                        redirect_chain=json.dumps(redirect_chain) if redirect_chain else None,
                        response_time_ms=elapsed_ms,
                        page_size_bytes=page_size,
                        content_type=content_type,
                        title=seo_data.get("title"),
                        title_length=seo_data.get("title_length"),
                        meta_description=seo_data.get("meta_description"),
                        meta_description_length=seo_data.get("meta_description_length"),
                        h1=json.dumps(seo_data.get("h1", [])),
                        h2=json.dumps(seo_data.get("h2", [])),
                        h3=json.dumps(seo_data.get("h3", [])),
                        canonical_url=seo_data.get("canonical_url"),
                        meta_robots=seo_data.get("meta_robots"),
                        word_count=content_data.get("word_count", 0),
                        internal_links_count=seo_data.get("internal_links_count", 0),
                        external_links_count=seo_data.get("external_links_count", 0),
                        images_count=seo_data.get("images_count", 0),
                        images_without_alt=seo_data.get("images_without_alt", 0),
                        has_og_tags=seo_data.get("has_og_tags", False),
                        has_twitter_tags=seo_data.get("has_twitter_tags", False),
                        schema_types=json.dumps(schema_data.get("types", [])),
                        raw_content_hash=content_hash,
                    )
                    db.add(page)

                    # Store content snapshot
                    snapshot = ContentSnapshot(
                        id=str(uuid.uuid4()),
                        crawl_run_id=crawl_run_id,
                        competitor_id=competitor_id,
                        page_url=url,
                        title=seo_data.get("title"),
                        meta_description=seo_data.get("meta_description"),
                        content_hash=content_hash,
                        word_count=content_data.get("word_count", 0),
                    )
                    db.add(snapshot)

                    # Store product snapshots
                    for product in product_data:
                        prod_snap = ProductSnapshot(
                            id=str(uuid.uuid4()),
                            crawl_run_id=crawl_run_id,
                            competitor_id=competitor_id,
                            page_url=url,
                            product_name=product.get("name"),
                            price=product.get("price"),
                            currency=product.get("currency"),
                            availability=product.get("availability"),
                        )
                        db.add(prod_snap)

                    pages_data.append({
                        "url": url,
                        "seo": seo_data,
                        "schema": schema_data,
                        "content": content_data,
                        "products": product_data,
                        "status_code": status_code,
                        "response_time_ms": elapsed_ms,
                        "page_size_bytes": page_size,
                    })

                    crawl_run.pages_discovered = len(visited)
                    crawl_run.pages_analyzed = len(pages_data)
                    await db.commit()

            # Phase 5: Analyze — Deep Intelligence Extraction
            crawl_run.status = "analyzing"
            await db.commit()

            # Aggregate text from all crawled pages to feed into Gemini intelligence
            full_html = ""
            for p in pages_data:
                full_html += f"Page URL: {p['url']}\n{p.get('content', {}).get('main_text', '')}\n\n"

            from sqlalchemy import delete
            from models.company_profile import CompanyProfile
            from models.product import Product
            from models.service import Service
            from models.solution import Solution
            from models.pricing import PricingPlan
            from extractors.intelligence_extractor import extract_company_intelligence

            intel = await asyncio.to_thread(extract_company_intelligence, full_html, homepage)

            if intel:
                await db.execute(delete(CompanyProfile).where(CompanyProfile.competitor_id == competitor_id))
                profile = CompanyProfile(
                    competitor_id=competitor_id,
                    crawl_run_id=crawl_run_id,
                    brand_name=intel.get("brand_name"),
                    legal_name=intel.get("legal_name"),
                    website_domain=intel.get("website_domain") or homepage,
                    industry=intel.get("industry"),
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
                    source_url=homepage
                )
                db.add(profile)

                if intel.get("products"):
                    await db.execute(delete(Product).where(Product.competitor_id == competitor_id))
                for prod in intel.get("products", []):
                    db.add(Product(
                        competitor_id=competitor_id,
                        crawl_run_id=crawl_run_id,
                        name=prod.get("name", "Unknown"),
                        category=prod.get("category"),
                        description=prod.get("description"),
                        price=str(prod.get("price")) if prod.get("price") is not None else None,
                        currency=prod.get("currency"),
                        features=json.dumps(prod.get("features", [])),
                        benefits=json.dumps(prod.get("benefits", [])),
                        source_url=homepage
                    ))

                if intel.get("services"):
                    await db.execute(delete(Service).where(Service.competitor_id == competitor_id))
                for srv in intel.get("services", []):
                    db.add(Service(
                        competitor_id=competitor_id,
                        crawl_run_id=crawl_run_id,
                        name=srv.get("name", "Unknown"),
                        description=srv.get("description"),
                        target_customer=srv.get("target_customer"),
                        features=json.dumps(srv.get("features", [])),
                        source_url=homepage
                    ))

                if intel.get("solutions"):
                    await db.execute(delete(Solution).where(Solution.competitor_id == competitor_id))
                for sol in intel.get("solutions", []):
                    db.add(Solution(
                        competitor_id=competitor_id,
                        crawl_run_id=crawl_run_id,
                        name=sol.get("name", "Unknown"),
                        problem_solved=sol.get("problem_solved"),
                        target_industry=sol.get("target_industry"),
                        features=json.dumps(sol.get("features", [])),
                        source_url=homepage
                    ))

            # 2. Extract SEO findings and scores
            findings, scores = calculate_seo_scores(pages_data, competitor_id, crawl_run_id)

            for finding in findings:
                f = SEOFinding(
                    id=str(uuid.uuid4()),
                    crawl_run_id=crawl_run_id,
                    competitor_id=competitor_id,
                    page_url=finding["page_url"],
                    rule=finding["rule"],
                    category=finding["category"],
                    severity=finding["severity"],
                    description=finding["description"],
                    points_lost=finding["points_lost"],
                )
                db.add(f)

            score = SEOScore(
                id=str(uuid.uuid4()),
                crawl_run_id=crawl_run_id,
                competitor_id=competitor_id,
                overall=scores["overall"],
                technical=scores["technical"],
                on_page=scores["on_page"],
                performance=scores["performance"],
                content=scores["content"],
                structured_data=scores["structured_data"],
                internal_linking=scores["internal_linking"],
                crawlability=scores["crawlability"],
                total_issues=scores["total_issues"],
                critical_issues=scores["critical_issues"],
                high_issues=scores["high_issues"],
                medium_issues=scores["medium_issues"],
                low_issues=scores["low_issues"],
            )
            db.add(score)

            # 3. Store aggregated pricing snapshot AND granular plans (single Gemini pass on pricing pages)
            pricing_pages = [p for p in pages_data if any(k in p["url"].lower() for k in ("pricing", "plan", "package", "cost"))]
            if not pricing_pages and pages_data:
                pricing_pages = pages_data[:2]
            pricing_text = "\n\n".join(
                f"URL: {p['url']}\n{p.get('content', {}).get('main_text', '')}"
                for p in pricing_pages[:4]
            )
            extracted_plans = await asyncio.to_thread(extract_pricing_data, pricing_text)
            pricing_source_url = pricing_pages[0]["url"] if pricing_pages else homepage

            all_prices = []
            price_details_list = []

            if extracted_plans:
                await db.execute(delete(PricingPlan).where(PricingPlan.competitor_id == competitor_id))

            for price_info in extracted_plans:
                raw_val = price_info.get("price") or price_info.get("amount")
                val = None
                try:
                    if raw_val is not None:
                        val = float(raw_val)
                except (ValueError, TypeError):
                    val = None

                if val is not None and val >= 0:
                    all_prices.append(val)
                price_details_list.append(price_info)

                db.add(PricingPlan(
                    competitor_id=competitor_id,
                    crawl_run_id=crawl_run_id,
                    plan_name=price_info.get("plan_name", "Plan"),
                    price=val,
                    currency=price_info.get("currency", ""),
                    billing_period=price_info.get("billing_period"),
                    features=json.dumps(price_info.get("features", [])),
                    limits=json.dumps(price_info.get("limits", [])),
                    target_customer=price_info.get("target_customer"),
                    cta=price_info.get("cta"),
                    pricing_type=price_info.get("pricing_type", "public" if val is not None else "contact_sales"),
                    source_url=pricing_source_url
                ))

            if all_prices:
                pricing_snap = PricingSnapshot(
                    id=str(uuid.uuid4()),
                    crawl_run_id=crawl_run_id,
                    competitor_id=competitor_id,
                    min_price=min(all_prices),
                    max_price=max(all_prices),
                    avg_price=sum(all_prices) / len(all_prices),
                    product_count=len(all_prices),
                    price_details=json.dumps(price_details_list[:50]),
                )
                db.add(pricing_snap)

            # Update crawl status to completed
            crawl_run.status = "completed"
            crawl_run.completed_at = datetime.now(timezone.utc)
            crawl_run.pages_discovered = len(visited)
            crawl_run.pages_analyzed = len(pages_data)

            # Update competitor
            competitor.status = "active"
            competitor.last_scanned_at = datetime.now(timezone.utc)

            await db.commit()

        except Exception as e:
            try:
                crawl_run = await db.get(CrawlRun, crawl_run_id)
                if crawl_run:
                    crawl_run.status = "failed"
                    crawl_run.error_message = str(e)[:500]
                    crawl_run.completed_at = datetime.now(timezone.utc)

                competitor = await db.get(Competitor, competitor_id)
                if competitor:
                    competitor.status = "error"

                await db.commit()
            except Exception:
                pass
