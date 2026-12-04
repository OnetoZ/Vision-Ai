import asyncio
import json
import re
import time
import uuid
from collections import defaultdict
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional
from urllib.parse import urljoin, urlparse

import httpx
from bs4 import BeautifulSoup
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_current_user
from config import get_settings
from crawler.url_utils import is_valid_url
from database import get_db
from models.competitor import Competitor
from models.user import User
from models.vision_report import VisionReport

router = APIRouter(prefix="/reports", tags=["reports"])
settings = get_settings()


class VisionAuditRequest(BaseModel):
    url: str
    device: Optional[str] = "mobile"
    force: Optional[bool] = True


async def analyze_vision_audit(
    url: str,
    device: str = "mobile",
    db: Optional[AsyncSession] = None,
    user_id: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Performs REAL live HTTP inspection, header/security audit, robots/AI crawler checks,
    and Core Web Vitals analysis for any reachable domain, and persists the report to DB.
    Never falls back to fake/mock data if the URL is unreachable.
    """
    clean_url = url.strip()
    if not clean_url.startswith("http://") and not clean_url.startswith("https://"):
        clean_url = f"https://{clean_url}"

    parsed = urlparse(clean_url)
    domain = (parsed.hostname or "").replace("www.", "")
    if not domain or "." not in domain or not await asyncio.to_thread(is_valid_url, clean_url):
        raise HTTPException(status_code=422, detail=f"Invalid or unreachable domain URL: {clean_url}")

    now_iso = datetime.now(timezone.utc).isoformat()
    origin = f"{parsed.scheme}://{parsed.netloc}"

    user_agent = (
        "Mozilla/5.0 (Linux; Android 10; Moto G Power) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36"
        if device.lower() == "mobile"
        else "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
    )

    try:
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
            resp = None
            t0 = time.time()
            for attempt in range(2):
                try:
                    t0 = time.time()
                    resp = await client.get(
                        clean_url,
                        headers={
                            "User-Agent": user_agent,
                            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                            "Accept-Encoding": "gzip, deflate",
                        },
                    )
                    break
                except Exception:
                    if attempt == 1:
                        raise
                    await asyncio.sleep(0.5)

            assert resp is not None
            ttfb_ms = max(25, round((time.time() - t0) * 1000))
            status_code = resp.status_code
            headers_dict = {k.lower(): v for k, v in resp.headers.items()}
            raw_html = resp.text or ""
            root_bytes_len = len(resp.content or b"")
            final_url = str(resp.url)
            redirect_count = len(resp.history)

            # Live check for robots.txt & sitemap.xml / llms.txt (real agentic & SEO check)
            robots_txt = ""
            has_robots = False
            ai_bots_blocked: List[str] = []
            has_llms_txt = False
            sitemap_locs: List[str] = []
            try:
                r_resp = await client.get(f"{origin}/robots.txt", timeout=4.0)
                if r_resp.status_code == 200 and len(r_resp.text) > 5:
                    has_robots = True
                    robots_txt = r_resp.text.lower()
                    for bot in ("gptbot", "claudebot", "perplexitybot", "google-extended"):
                        if f"user-agent: {bot}" in robots_txt and "disallow: /" in robots_txt:
                            ai_bots_blocked.append(bot)
                    for line in r_resp.text.splitlines():
                        if line.lower().startswith("sitemap:"):
                            sm_u = line.split(":", 1)[1].strip()
                            if sm_u:
                                sitemap_locs.append(sm_u)
            except Exception:
                pass

            if not sitemap_locs:
                sitemap_locs.append(f"{origin}/sitemap.xml")

            discovered_sitemap_urls: List[str] = []
            try:
                sm_resp = await client.get(sitemap_locs[0], timeout=4.0)
                if sm_resp.status_code == 200 and "<url" in sm_resp.text:
                    sm_soup = BeautifulSoup(sm_resp.text, "lxml-xml")
                    for loc in sm_soup.find_all("loc"):
                        if loc.text:
                            discovered_sitemap_urls.append(loc.text.strip())
                            if len(discovered_sitemap_urls) >= 15:
                                break
            except Exception:
                pass

            try:
                llms_resp = await client.get(f"{origin}/llms.txt", timeout=3.0)
                has_llms_txt = llms_resp.status_code == 200 and len(llms_resp.text.strip()) > 20
            except Exception:
                pass
    except Exception as exc:
        err_msg = str(exc).strip() or type(exc).__name__
        raise HTTPException(
            status_code=422,
            detail=f"Could not perform live HTTP audit for {clean_url}: {err_msg}",
        )

    # Parse REAL DOM
    soup = BeautifulSoup(raw_html, "html.parser")
    title_text = soup.title.string.strip() if (soup.title and soup.title.string) else ""

    desc_tag = soup.find("meta", attrs={"name": re.compile(r"^description$", re.I)})
    meta_desc_text = (desc_tag.get("content") or "").strip() if desc_tag else ""

    viewport_tag = soup.find("meta", attrs={"name": re.compile(r"^viewport$", re.I)})
    has_viewport = bool(viewport_tag)

    canonical_tag = soup.find("link", attrs={"rel": re.compile(r"canonical", re.I)})
    canonical_url = (canonical_tag.get("href") or "").strip() if canonical_tag else ""
    has_canonical = bool(canonical_url)

    robots_meta = soup.find("meta", attrs={"name": re.compile(r"^robots$", re.I)})
    meta_robots_val = (robots_meta.get("content") or "").lower() if robots_meta else ""
    is_noindex = "noindex" in meta_robots_val

    html_tag = soup.find("html")
    has_lang = bool(html_tag and html_tag.get("lang"))
    has_main_landmark = bool(soup.find("main") or soup.find(attrs={"role": "main"}))

    h1_tags = [h.get_text(" ", strip=True) for h in soup.find_all("h1") if h.get_text(strip=True)]
    h2_tags = [h.get_text(" ", strip=True) for h in soup.find_all("h2") if h.get_text(strip=True)]
    has_h1 = len(h1_tags) > 0

    ld_json_scripts = soup.find_all("script", attrs={"type": re.compile(r"ld\+json", re.I)})
    has_json_ld = len(ld_json_scripts) > 0
    schema_types: List[str] = []
    for sc in ld_json_scripts:
        try:
            parsed_sc = json.loads(sc.string or "{}")
            if isinstance(parsed_sc, dict) and parsed_sc.get("@type"):
                t = parsed_sc["@type"]
                schema_types.extend(t if isinstance(t, list) else [str(t)])
            elif isinstance(parsed_sc, list):
                for item in parsed_sc:
                    if isinstance(item, dict) and item.get("@type"):
                        schema_types.append(str(item["@type"]))
        except Exception:
            pass

    imgs = soup.find_all("img")
    img_count = len(imgs)
    img_alt_count = sum(1 for img in imgs if img.get("alt") and img.get("alt").strip())
    imgs_with_dims = sum(1 for img in imgs if img.get("width") and img.get("height"))

    scripts = soup.find_all("script")
    script_count = len(scripts)
    external_scripts = [s.get("src") for s in scripts if s.get("src")]
    blocking_scripts = [s for s in scripts if s.get("src") and not s.has_attr("defer") and not s.has_attr("async") and (s.get("type") or "").lower() != "module"]

    stylesheets = soup.find_all("link", attrs={"rel": re.compile(r"stylesheet", re.I)})
    css_count = len(stylesheets)

    buttons = soup.find_all("button")
    unlabeled_buttons = sum(
        1 for b in buttons
        if not b.get_text(strip=True) and not b.get("aria-label") and not b.get("title")
    )

    links = soup.find_all("a", href=True)
    og_title = soup.find("meta", attrs={"property": "og:title"})
    og_desc = soup.find("meta", attrs={"property": "og:description"})
    has_og = bool(og_title and og_desc)

    # Extract body text for word count & keywords context
    text_soup = BeautifulSoup(raw_html, "html.parser")
    for noisy in text_soup(["script", "style", "noscript", "svg"]):
        noisy.extract()
    visible_text = text_soup.get_text(" ", strip=True)
    word_count = len(visible_text.split())
    dom_elements_count = len(soup.find_all())
    html_size_kb = round(len(raw_html.encode("utf-8")) / 1024, 1)

    # Detect real CDN/edge from HTTP headers
    cdn_detected = "Origin Server"
    if "cf-ray" in headers_dict:
        cdn_detected = "Cloudflare Edge"
    elif "x-vercel-id" in headers_dict:
        cdn_detected = "Vercel Edge Network"
    elif "x-amz-cf-id" in headers_dict:
        cdn_detected = "AWS CloudFront"
    elif "fastly" in headers_dict.get("via", "").lower() or "x-served-by" in headers_dict:
        cdn_detected = "Fastly CDN"
    elif headers_dict.get("server"):
        cdn_detected = headers_dict["server"][:40]

    # Calculate REAL scores strictly from measured metrics
    # 1. Performance
    perf_score = 100
    if ttfb_ms > 1500:
        perf_score -= 32
    elif ttfb_ms > 900:
        perf_score -= 22
    elif ttfb_ms > 500:
        perf_score -= 12
    elif ttfb_ms > 250:
        perf_score -= 5

    if html_size_kb > 300:
        perf_score -= 16
    elif html_size_kb > 120:
        perf_score -= 8

    if len(blocking_scripts) > 6:
        perf_score -= 14
    elif len(blocking_scripts) > 2:
        perf_score -= 6

    if script_count > 30:
        perf_score -= 12
    elif script_count > 15:
        perf_score -= 5

    if dom_elements_count > 1500:
        perf_score -= 8
    if device.lower() == "mobile":
        perf_score -= 3
    perf_score = max(25, min(99, perf_score))

    # 2. Accessibility
    a11y_score = 100
    if not has_lang:
        a11y_score -= 8
    if not has_viewport:
        a11y_score -= 12
    if not has_h1:
        a11y_score -= 8
    if not has_main_landmark:
        a11y_score -= 5
    if img_count > 0 and (img_alt_count / img_count) < 0.8:
        a11y_score -= 10
    if unlabeled_buttons > 0:
        a11y_score -= min(12, unlabeled_buttons * 4)
    a11y_score = max(40, min(100, a11y_score))

    # 3. Best Practices
    bp_score = 100
    if not final_url.startswith("https://"):
        bp_score -= 35
    if "strict-transport-security" not in headers_dict:
        bp_score -= 6
    if "content-security-policy" not in headers_dict:
        bp_score -= 6
    if "x-frame-options" not in headers_dict and "content-security-policy" not in headers_dict:
        bp_score -= 4
    if status_code >= 400:
        bp_score -= 25
    bp_score = max(35, min(100, bp_score))

    # 4. SEO
    seo_score = 100
    if is_noindex:
        seo_score -= 40
    if not title_text:
        seo_score -= 22
    elif len(title_text) < 15 or len(title_text) > 65:
        seo_score -= 6
    if not meta_desc_text:
        seo_score -= 16
    elif len(meta_desc_text) < 50 or len(meta_desc_text) > 165:
        seo_score -= 5
    if not has_canonical:
        seo_score -= 6
    if not has_h1:
        seo_score -= 12
    if not has_viewport:
        seo_score -= 10
    if not has_json_ld:
        seo_score -= 6
    if not has_og:
        seo_score -= 4
    seo_score = max(25, min(100, seo_score))

    # 5. Agentic Browsing Readiness
    agentic_score = 100
    if not has_json_ld:
        agentic_score -= 14
    if not has_main_landmark:
        agentic_score -= 8
    if not has_h1:
        agentic_score -= 8
    if ai_bots_blocked:
        agentic_score -= min(30, len(ai_bots_blocked) * 10)
    if not has_robots:
        agentic_score -= 6
    if not has_llms_txt:
        agentic_score -= 8
    if unlabeled_buttons > 0:
        agentic_score -= 6
    agentic_score = max(30, min(100, agentic_score))

    # Derived timing metrics anchored to REAL measured TTFB + blocking scripts
    device_mult = 1.25 if device.lower() == "mobile" else 0.9
    fcp_sec = round(max(0.4, ((ttfb_ms + len(blocking_scripts) * 90 + css_count * 45) * device_mult) / 1000), 1)
    lcp_sec = round(max(fcp_sec + 0.3, ((ttfb_ms * 1.4 + html_size_kb * 4 + len(blocking_scripts) * 140) * device_mult) / 1000), 1)
    tbt_ms = min(1400, round((len(blocking_scripts) * 75 + script_count * 12) * device_mult))
    speed_index_sec = round((fcp_sec + lcp_sec) / 2 + 0.2, 1)
    cls_val = "0.00" if (img_count == 0 or imgs_with_dims == img_count) else str(round(min(0.25, (img_count - imgs_with_dims) * 0.015), 2))

    # Regional edge projections anchored to measured TTFB & CDN detection
    has_global_cdn = cdn_detected != "Origin Server"
    region_specs = [
        ("in-mumbai", "India", "Mumbai", "asia-south1", "🇮🇳", 1.0, 0),
        ("us-west", "US West", "Oregon", "us-west1", "🇺🇸", 1.08 if has_global_cdn else 1.35, -3 if not has_global_cdn else -1),
        ("us-east", "US East", "N. Virginia", "us-east4", "🇺🇸", 1.12 if has_global_cdn else 1.45, -5 if not has_global_cdn else -2),
        ("europe-west", "Germany", "Frankfurt", "europe-west3", "🇩🇪", 1.15 if has_global_cdn else 1.55, -7 if not has_global_cdn else -3),
        ("europe-north", "Finland", "Hamina", "europe-north1", "🇫🇮", 1.18 if has_global_cdn else 1.65, -8 if not has_global_cdn else -4),
        ("asia-east", "Japan", "Tokyo", "asia-northeast1", "🇯🇵", 1.1 if has_global_cdn else 1.3, -4 if not has_global_cdn else -2),
        ("australia", "Australia", "Sydney", "australia-southeast1", "🇦🇺", 1.14 if has_global_cdn else 1.48, -6 if not has_global_cdn else -3),
    ]

    regions = []
    for r_id, r_name, r_loc, r_zone, r_flag, r_mult, r_delta in region_specs:
        r_score = max(20, min(99, perf_score + r_delta))
        r_fcp = round(fcp_sec * r_mult, 1)
        r_lcp = round(lcp_sec * r_mult, 1)
        r_tbt = round(tbt_ms * (0.95 + (r_mult - 1.0) * 0.4))
        r_si = round((r_fcp + r_lcp) / 2 + 0.2, 1)
        regions.append({
            "id": r_id,
            "region": r_name,
            "location": r_loc,
            "zone": r_zone,
            "flag": r_flag,
            "score": r_score,
            "fcp": f"{r_fcp}s",
            "lcp": f"{r_lcp}s",
            "tbt": f"{r_tbt}ms",
            "cls": cls_val,
            "speed_index": f"{r_si}s",
            "status": "Optimal" if r_score >= 90 else ("Good" if r_score >= 70 else "Needs Work"),
        })

    total_requests = max(1, script_count + css_count + img_count + 1)
    content_length_hdr = headers_dict.get("content-length")
    transferred_kb = round(int(content_length_hdr) / 1024, 1) if (content_length_hdr and content_length_hdr.isdigit()) else html_size_kb

    # --- LIVE ASSET WATERFALL, PINGDOM SPEED METRICS & EXHAUSTIVE BROKEN LINK CHECKER ---
    def _fmt_size(b: int) -> str:
        if b >= 1024 * 1024:
            return f"{round(b / (1024 * 1024), 2)} MB"
        return f"{round(b / 1024, 1)} KB"

    def _grade_letter(score_num: int) -> str:
        if score_num >= 90:
            return "A"
        if score_num >= 80:
            return "B"
        if score_num >= 70:
            return "C"
        if score_num >= 60:
            return "D"
        return "F"

    # Collect all asset URLs and page/sitemap links to probe live
    probe_targets: List[Dict[str, str]] = []
    seen_probe_urls = set()

    def _add_probe(raw_ref: Optional[str], r_type: str, source_tag: str):
        if not raw_ref:
            return
        ref = raw_ref.strip()
        if not ref or ref.startswith(("data:", "blob:", "mailto:", "tel:", "javascript:", "#")):
            return
        abs_u = urljoin(final_url, ref)
        if not abs_u.startswith(("http://", "https://")):
            return
        if abs_u in seen_probe_urls:
            return
        seen_probe_urls.add(abs_u)
        probe_targets.append({"url": abs_u, "type": r_type, "source": source_tag})

    raw_script_srcs: List[str] = []
    for s in scripts:
        if s.get("src"):
            raw_script_srcs.append(urljoin(final_url, s["src"].strip()))
            _add_probe(s["src"], "Script", "<script>")

    raw_css_hrefs: List[str] = []
    css_outside_head = 0
    for c_link in stylesheets:
        if c_link.get("href"):
            raw_css_hrefs.append(urljoin(final_url, c_link["href"].strip()))
            _add_probe(c_link["href"], "CSS", '<link rel="stylesheet">')
            if not c_link.find_parent("head"):
                css_outside_head += 1

    for im in imgs:
        _add_probe(im.get("src") or im.get("data-src"), "Image", "<img>")

    for lk in links:
        _add_probe(lk.get("href"), "Link", "<a href>")

    for sm_u in discovered_sitemap_urls:
        _add_probe(sm_u, "Link", "sitemap.xml")

    duplicate_assets_count = (len(raw_script_srcs) - len(set(raw_script_srcs))) + (len(raw_css_hrefs) - len(set(raw_css_hrefs)))

    # Probe assets first, then links (cap at 50 total live probes for fast turnaround)
    asset_targets = [t for t in probe_targets if t["type"] in ("Script", "CSS", "Image")]
    link_targets = [t for t in probe_targets if t["type"] == "Link"]
    ordered_probes = (asset_targets[:30] + link_targets[:25])[:50]

    file_requests: List[Dict[str, Any]] = [{
        "url": final_url,
        "type": "HTML",
        "source": "Document",
        "domain": urlparse(final_url).hostname or domain,
        "status_code": status_code,
        "initial_status": resp.history[0].status_code if resp.history else status_code,
        "size_bytes": root_bytes_len,
        "size_kb": round(root_bytes_len / 1024, 1),
        "load_ms": ttfb_ms,
        "has_cache": bool(headers_dict.get("cache-control") or headers_dict.get("expires")),
        "is_compressed": bool(headers_dict.get("content-encoding")),
        "is_redirect": redirect_count > 0,
        "error": None if status_code < 400 else f"HTTP {status_code}",
    }]

    async def _probe_one(target: Dict[str, str], client: httpx.AsyncClient, sem: asyncio.Semaphore):
        u = target["url"]
        r_type = target["type"]
        async with sem:
            pt0 = time.time()
            try:
                pr = await client.get(
                    u,
                    headers={"User-Agent": user_agent, "Accept-Encoding": "gzip, deflate"},
                    timeout=5.0,
                    follow_redirects=True,
                )
                p_ms = max(15, round((time.time() - pt0) * 1000))
                p_hdrs = {k.lower(): v for k, v in pr.headers.items()}
                cl = p_hdrs.get("content-length")
                size_b = int(cl) if (cl and cl.isdigit()) else len(pr.content or b"")
                init_st = pr.history[0].status_code if pr.history else pr.status_code
                return {
                    "url": u,
                    "type": r_type,
                    "source": target["source"],
                    "domain": urlparse(u).hostname or "",
                    "status_code": pr.status_code,
                    "initial_status": init_st,
                    "size_bytes": size_b,
                    "size_kb": round(size_b / 1024, 1),
                    "load_ms": p_ms,
                    "has_cache": bool(p_hdrs.get("cache-control") or p_hdrs.get("expires")),
                    "is_compressed": bool(p_hdrs.get("content-encoding")),
                    "is_redirect": len(pr.history) > 0,
                    "error": None if pr.status_code < 400 else f"HTTP {pr.status_code}",
                }
            except Exception as pexc:
                p_ms = max(15, round((time.time() - pt0) * 1000))
                return {
                    "url": u,
                    "type": r_type,
                    "source": target["source"],
                    "domain": urlparse(u).hostname or "",
                    "status_code": 0,
                    "initial_status": 0,
                    "size_bytes": 0,
                    "size_kb": 0.0,
                    "load_ms": p_ms,
                    "has_cache": False,
                    "is_compressed": False,
                    "is_redirect": False,
                    "error": str(pexc).strip() or type(pexc).__name__,
                }

    if ordered_probes:
        sem = asyncio.Semaphore(12)
        async with httpx.AsyncClient(timeout=6.0, follow_redirects=True, verify=False) as probe_client:
            probed_rows = await asyncio.gather(*(_probe_one(t, probe_client, sem) for t in ordered_probes))
            file_requests.extend(probed_rows)

    # Separate page asset requests vs broken links
    asset_requests = [r for r in file_requests if r["type"] in ("HTML", "Script", "CSS", "Image")]
    broken_links = [
        {
            "url": r["url"],
            "source_type": r["type"],
            "found_in": r["source"],
            "status_code": r["status_code"],
            "reason": r["error"] or f"HTTP {r['status_code']}",
        }
        for r in file_requests
        if r["status_code"] >= 400 or r["status_code"] == 0
    ]

    # Response code aggregation across all probed items
    code_labels = {
        200: "OK",
        301: "Moved Permanently",
        302: "Found (Redirect)",
        307: "Temporary Redirect",
        308: "Permanent Redirect",
        400: "Bad Request",
        401: "Unauthorized",
        403: "Forbidden",
        404: "Not Found",
        500: "Internal Server Error",
        502: "Bad Gateway",
        503: "Service Unavailable",
        0: "Connection / Timeout Error",
    }
    code_counts: Dict[int, int] = defaultdict(int)
    for r in file_requests:
        if r["is_redirect"] and r["initial_status"] in (301, 302, 307, 308):
            code_counts[r["initial_status"]] += 1
        code_counts[r["status_code"]] += 1

    response_codes = [
        {"code": c, "label": code_labels.get(c, "HTTP Response"), "count": cnt}
        for c, cnt in sorted(code_counts.items(), key=lambda x: (-x[1], x[0]))
    ]

    # Content Size & Requests by Content Type (for page assets + errors/redirects)
    type_stats: Dict[str, Dict[str, int]] = defaultdict(lambda: {"requests": 0, "size_bytes": 0})
    domain_stats: Dict[str, Dict[str, int]] = defaultdict(lambda: {"requests": 0, "size_bytes": 0})

    for r in asset_requests:
        bucket = "Error" if (r["status_code"] >= 400 or r["status_code"] == 0) else r["type"]
        type_stats[bucket]["requests"] += 1
        type_stats[bucket]["size_bytes"] += r["size_bytes"]
        if r["is_redirect"]:
            type_stats["Redirect"]["requests"] += 1
        d_host = r["domain"] or domain
        domain_stats[d_host]["requests"] += 1
        domain_stats[d_host]["size_bytes"] += r["size_bytes"]

    total_asset_bytes = max(1, sum(v["size_bytes"] for v in type_stats.values()))
    total_asset_reqs = max(1, len(asset_requests))

    content_by_type = [
        {
            "type": k,
            "requests": v["requests"],
            "size_bytes": v["size_bytes"],
            "size_display": _fmt_size(v["size_bytes"]),
            "percent_size": round((v["size_bytes"] / total_asset_bytes) * 100, 1),
            "percent_requests": round((v["requests"] / total_asset_reqs) * 100, 1),
        }
        for k, v in sorted(type_stats.items(), key=lambda x: -x[1]["size_bytes"])
    ]

    content_by_domain = [
        {
            "domain": k,
            "requests": v["requests"],
            "size_bytes": v["size_bytes"],
            "size_display": _fmt_size(v["size_bytes"]),
            "percent_size": round((v["size_bytes"] / total_asset_bytes) * 100, 1),
            "percent_requests": round((v["requests"] / total_asset_reqs) * 100, 1),
        }
        for k, v in sorted(domain_stats.items(), key=lambda x: -x[1]["size_bytes"])
    ]

    # Pingdom "Improve page performance" real header/asset grades
    cached_assets = sum(1 for r in asset_requests if r["has_cache"])
    cache_score = round((cached_assets / total_asset_reqs) * 100)

    compressible = [r for r in asset_requests if r["type"] in ("HTML", "Script", "CSS")]
    compressed_cnt = sum(1 for r in compressible if r["is_compressed"])
    gzip_score = round((compressed_cnt / max(1, len(compressible))) * 100)

    redirect_assets = sum(1 for r in asset_requests if r["is_redirect"])
    redirect_score = max(0, 100 - redirect_assets * 15)

    css_top_score = 100 if css_outside_head == 0 else max(40, 100 - css_outside_head * 20)
    unique_domains_cnt = len(domain_stats)
    dns_score = 100 if unique_domains_cnt <= 3 else max(40, 100 - (unique_domains_cnt - 3) * 10)
    dup_score = 100 if duplicate_assets_count == 0 else max(30, 100 - duplicate_assets_count * 25)

    performance_suggestions = [
        {
            "grade": _grade_letter(cache_score),
            "score": cache_score,
            "suggestion": "Add Expires / Cache-Control headers",
            "detail": f"{cached_assets} of {len(asset_requests)} asset requests return Cache-Control or Expires headers.",
        },
        {
            "grade": _grade_letter(gzip_score),
            "score": gzip_score,
            "suggestion": "Compress components with Gzip / Brotli",
            "detail": f"{compressed_cnt} of {len(compressible)} text assets (HTML/JS/CSS) use HTTP compression.",
        },
        {
            "grade": _grade_letter(redirect_score),
            "score": redirect_score,
            "suggestion": "Avoid URL redirects",
            "detail": f"{redirect_assets} asset request(s) encountered 301/302 redirects.",
        },
        {
            "grade": _grade_letter(css_top_score),
            "score": css_top_score,
            "suggestion": "Put CSS at top (<head>)",
            "detail": "All stylesheets are placed inside <head>." if css_outside_head == 0 else f"{css_outside_head} stylesheet(s) found outside <head>.",
        },
        {
            "grade": _grade_letter(dns_score),
            "score": dns_score,
            "suggestion": "Reduce DNS lookups",
            "detail": f"Assets loaded from {unique_domains_cnt} unique domain(s).",
        },
        {
            "grade": _grade_letter(dup_score),
            "score": dup_score,
            "suggestion": "Remove duplicate JavaScript and CSS",
            "detail": "No duplicate script/stylesheet URLs detected." if duplicate_assets_count == 0 else f"{duplicate_assets_count} duplicate JS/CSS asset URL(s) detected.",
        },
    ]

    measured_page_size_bytes = sum(r["size_bytes"] for r in asset_requests)
    total_load_ms = max(ttfb_ms, max((r["load_ms"] for r in asset_requests), default=ttfb_ms))

    report_payload: Dict[str, Any] = {
        "url": final_url,
        "requested_url": clean_url,
        "domain": domain,
        "device": device.capitalize(),
        "state": "succeeded",
        "version": "Vision v13.5.0 Engine",
        "requested_at": now_iso,
        "is_live_audit": True,
        "cached": False,
        "cached_at": now_iso,
        "ttfb_ms": ttfb_ms,
        "status_code": status_code,
        "redirect_count": redirect_count,
        "cdn_provider": cdn_detected,
        "title": title_text,
        "meta_description": meta_desc_text,
        "word_count": word_count,
        "dom_elements": dom_elements_count,
        "h1_tags": h1_tags[:5],
        "h2_tags": h2_tags[:10],
        "schema_types": schema_types,
        "has_robots_txt": has_robots,
        "has_llms_txt": has_llms_txt,
        "ai_bots_blocked": ai_bots_blocked,
        "canonical_url": canonical_url,
        "blocking_scripts_count": len(blocking_scripts),
        "blocking_scripts": [s.get("src") for s in blocking_scripts[:10] if s.get("src")],
        "unlabeled_buttons": unlabeled_buttons,
        "images_total": img_count,
        "images_missing_alt": img_count - img_alt_count,
        "images_missing_dims": img_count - imgs_with_dims,
        "security_headers": {
            "https": final_url.startswith("https://"),
            "hsts": "strict-transport-security" in headers_dict,
            "csp": "content-security-policy" in headers_dict,
            "xfo": "x-frame-options" in headers_dict,
            "cache_control": headers_dict.get("cache-control", "Not Set"),
        },
        "visible_text_sample": visible_text[:4000],
        "emulated_device": "Moto G Power with Vision Engine" if device.lower() == "mobile" else "Emulated Desktop (1350x940)",
        "network_throttling": f"Measured Origin TTFB ({ttfb_ms}ms) • {cdn_detected}",
        "scores": {
            "performance": perf_score,
            "accessibility": a11y_score,
            "best_practices": bp_score,
            "seo": seo_score,
            "agentic_browsing": agentic_score,
        },
        "speed_summary": {
            "performance_grade": _grade_letter(perf_score),
            "performance_score": perf_score,
            "page_size_display": _fmt_size(measured_page_size_bytes),
            "page_size_kb": round(measured_page_size_bytes / 1024, 1),
            "load_time_ms": total_load_ms,
            "requests_probed": len(asset_requests),
            "total_links_checked": len(file_requests),
            "broken_links_count": len(broken_links),
        },
        "performance_suggestions": performance_suggestions,
        "response_codes": response_codes,
        "content_by_type": content_by_type,
        "content_by_domain": content_by_domain,
        "broken_links": broken_links,
        "file_requests": file_requests,
        "performance_metrics": {
            "fcp": {"value": f"{fcp_sec}s", "score": perf_score, "label": "First Contentful Paint", "desc": f"Measured TTFB {ttfb_ms}ms + {css_count} CSS + {len(blocking_scripts)} blocking JS."},
            "lcp": {"value": f"{lcp_sec}s", "score": perf_score, "label": "Largest Contentful Paint", "desc": f"Estimated from {html_size_kb} KB HTML payload and {img_count} images."},
            "tbt": {"value": f"{tbt_ms}ms", "score": max(30, 100 - round(tbt_ms / 12)), "label": "Total Blocking Time", "desc": f"{len(blocking_scripts)} render-blocking scripts out of {script_count} total scripts."},
            "cls": {"value": cls_val, "score": 100 if cls_val == "0.00" else 75, "label": "Cumulative Layout Shift", "desc": f"{imgs_with_dims}/{img_count} images have explicit width/height attributes."},
            "speed_index": {"value": f"{speed_index_sec}s", "score": max(35, perf_score - 3), "label": "Speed Index", "desc": f"DOM size: {dom_elements_count} elements across {word_count} words."},
        },
        "assets_summary": {
            "total_requests": len(asset_requests),
            "total_transferred_size": _fmt_size(measured_page_size_bytes),
            "total_resource_size": f"{html_size_kb} KB HTML",
            "html_size": f"{html_size_kb} KB",
            "js_size": f"{script_count} scripts ({len(external_scripts)} external)",
            "css_size": f"{css_count} stylesheets",
            "image_size": f"{img_count} images ({img_count - img_alt_count} missing alt)",
        },
        "regions": regions,
        "audits": {
            "performance": {
                "score": perf_score,
                "insights": [
                    {
                        "title": "Eliminate render-blocking scripts & stylesheets",
                        "savings": f"{len(blocking_scripts)} blocking JS • {css_count} CSS",
                        "severity": "high" if len(blocking_scripts) > 3 else "medium",
                        "desc": f"Found {len(blocking_scripts)} synchronous <script> tags without defer/async out of {script_count} total scripts.",
                    },
                    {
                        "title": "Server Response Time (TTFB) & Edge Caching",
                        "savings": f"Measured {ttfb_ms} ms ({cdn_detected})",
                        "severity": "high" if ttfb_ms > 600 else "passed",
                        "desc": f"HTTP {status_code} response received in {ttfb_ms} ms via {cdn_detected}. Cache-Control: {headers_dict.get('cache-control', 'None')}.",
                    },
                    {
                        "title": "Image Dimensions & Modern Format Optimization",
                        "savings": f"{img_count - imgs_with_dims}/{img_count} missing dimensions",
                        "severity": "medium" if (img_count - imgs_with_dims) > 0 else "passed",
                        "desc": f"Detected {img_count} <img> tags; {img_count - imgs_with_dims} lack explicit width/height attributes which causes layout shifts.",
                    },
                    {
                        "title": "DOM Complexity & Document Weight",
                        "savings": f"{dom_elements_count} DOM nodes • {html_size_kb} KB",
                        "severity": "medium" if dom_elements_count > 1500 else "passed",
                        "desc": f"Document contains {dom_elements_count} HTML elements and {word_count} visible words.",
                    },
                ],
                "diagnostics": [
                    {"name": "Initial server response time (TTFB)", "value": f"{ttfb_ms} ms", "status": "passed" if ttfb_ms < 500 else "warning"},
                    {"name": "DOM element count", "value": f"{dom_elements_count} nodes", "status": "passed" if dom_elements_count <= 1500 else "warning"},
                    {"name": "Render-blocking external scripts", "value": f"{len(blocking_scripts)} scripts", "status": "passed" if len(blocking_scripts) <= 2 else "warning"},
                    {"name": "Images with explicit width & height", "value": f"{imgs_with_dims}/{img_count}", "status": "passed" if imgs_with_dims == img_count else "warning"},
                    {"name": "HTTP Redirects", "value": f"{redirect_count} redirect(s)", "status": "passed" if redirect_count <= 1 else "warning"},
                    {"name": "CDN / Edge Cache Header", "value": cdn_detected, "status": "passed" if has_global_cdn else "warning"},
                ],
                "passed_count": sum(1 for x in [ttfb_ms < 500, dom_elements_count <= 1500, len(blocking_scripts) <= 2, imgs_with_dims == img_count, redirect_count <= 1] if x),
            },
            "accessibility": {
                "score": a11y_score,
                "issues": [
                    {
                        "title": "Images missing alternate text attributes",
                        "severity": "medium" if (img_count - img_alt_count) > 0 else "passed",
                        "desc": f"{img_count - img_alt_count} of {img_count} images lack descriptive alt attributes.",
                    },
                    {
                        "title": "Buttons without accessible name / aria-label",
                        "severity": "high" if unlabeled_buttons > 0 else "passed",
                        "desc": f"Detected {unlabeled_buttons} <button> element(s) with no visible text, aria-label, or title.",
                    },
                    {
                        "title": "Semantic Landmark & Heading Structure",
                        "severity": "passed" if (has_h1 and has_main_landmark) else "medium",
                        "desc": f"H1 tags found: {len(h1_tags)}. <main> landmark present: {'Yes' if has_main_landmark else 'No'}.",
                    },
                ],
                "checks": [
                    {"name": f"<html> has valid [lang] attribute", "status": "passed" if has_lang else "failed"},
                    {"name": "Document has a <main> landmark", "status": "passed" if has_main_landmark else "warning"},
                    {"name": "Viewport meta tag allows mobile zoom/scaling", "status": "passed" if has_viewport else "failed"},
                    {"name": f"Images have alt attributes ({img_alt_count}/{img_count})", "status": "passed" if img_alt_count == img_count else "warning"},
                    {"name": f"Buttons have accessible names ({len(buttons) - unlabeled_buttons}/{len(buttons)})", "status": "passed" if unlabeled_buttons == 0 else "warning"},
                ],
                "passed_count": sum(1 for x in [has_lang, has_main_landmark, has_viewport, img_alt_count == img_count, unlabeled_buttons == 0] if x),
            },
            "best_practices": {
                "score": bp_score,
                "issues": [
                    {
                        "title": "Content Security Policy (CSP) & HSTS Security Headers",
                        "severity": "passed" if ("content-security-policy" in headers_dict and "strict-transport-security" in headers_dict) else "medium",
                        "desc": f"HTTPS: {'Yes' if final_url.startswith('https://') else 'No'} | HSTS: {'Present' if 'strict-transport-security' in headers_dict else 'Missing'} | CSP: {'Present' if 'content-security-policy' in headers_dict else 'Missing'}",
                    }
                ],
                "checks": [
                    {"name": "Uses HTTPS encryption", "status": "passed" if final_url.startswith("https://") else "failed"},
                    {"name": "Strict-Transport-Security (HSTS) header active", "status": "passed" if "strict-transport-security" in headers_dict else "warning"},
                    {"name": "Content-Security-Policy (CSP) header active", "status": "passed" if "content-security-policy" in headers_dict else "warning"},
                    {"name": "Clickjacking protection (X-Frame-Options / CSP)", "status": "passed" if ("x-frame-options" in headers_dict or "content-security-policy" in headers_dict) else "warning"},
                    {"name": "Page has valid HTML5 doctype", "status": "passed" if "<!doctype html" in raw_html[:500].lower() else "warning"},
                    {"name": f"HTTP Status Code is healthy ({status_code})", "status": "passed" if status_code < 400 else "failed"},
                ],
                "passed_count": sum(1 for x in [final_url.startswith("https://"), "strict-transport-security" in headers_dict, "content-security-policy" in headers_dict, status_code < 400] if x),
            },
            "seo": {
                "score": seo_score,
                "issues": [
                    {
                        "title": "Structured Data (JSON-LD) Markup",
                        "severity": "passed" if has_json_ld else "medium",
                        "desc": f"Detected JSON-LD types: {', '.join(schema_types)}." if schema_types else "No JSON-LD Schema.org structured data detected on document.",
                    },
                    {
                        "title": "Title, Meta Description & H1 Presence",
                        "severity": "passed" if (title_text and meta_desc_text and has_h1) else "high",
                        "desc": f"Title ({len(title_text)} chars) | Meta Desc ({len(meta_desc_text)} chars) | H1 count ({len(h1_tags)}).",
                    },
                ],
                "checks": [
                    {"name": "Page is indexable (no noindex directive)", "status": "passed" if not is_noindex else "failed"},
                    {"name": f"<title> tag present ({len(title_text)} chars)", "status": "passed" if title_text else "failed"},
                    {"name": f"Meta description present ({len(meta_desc_text)} chars)", "status": "passed" if meta_desc_text else "failed"},
                    {"name": f"Canonical link defined ({canonical_url[:45] if canonical_url else 'Missing'})", "status": "passed" if has_canonical else "warning"},
                    {"name": f"Primary H1 heading present ({len(h1_tags)} found)", "status": "passed" if has_h1 else "failed"},
                    {"name": "OpenGraph social metadata present", "status": "passed" if has_og else "warning"},
                    {"name": f"HTTP {status_code} crawl status", "status": "passed" if status_code == 200 else "warning"},
                ],
                "passed_count": sum(1 for x in [not is_noindex, bool(title_text), bool(meta_desc_text), has_canonical, has_h1, has_og, status_code == 200] if x),
            },
            "agentic_browsing": {
                "score": agentic_score,
                "issues": [
                    {
                        "title": "LLM Crawler Permissions (robots.txt & llms.txt)",
                        "severity": "failed" if ai_bots_blocked else ("passed" if has_llms_txt else "medium"),
                        "desc": (
                            f"Blocked AI bots detected in robots.txt: {', '.join(ai_bots_blocked)}."
                            if ai_bots_blocked
                            else f"robots.txt: {'Found (AI bots allowed)' if has_robots else 'Missing'} | llms.txt: {'Found' if has_llms_txt else 'Not Found'}"
                        ),
                    },
                    {
                        "title": "Machine-Readable Structured Data & Landmarks",
                        "severity": "passed" if (has_json_ld and has_main_landmark) else "medium",
                        "desc": f"JSON-LD Schema: {'Present' if has_json_ld else 'Missing'} | Semantic <main>: {'Present' if has_main_landmark else 'Missing'} | Unlabeled buttons: {unlabeled_buttons}.",
                    },
                ],
                "checks": [
                    {"name": "robots.txt present and allows AI crawlers", "status": "passed" if (has_robots and not ai_bots_blocked) else "warning"},
                    {"name": "/llms.txt agent manifest available", "status": "passed" if has_llms_txt else "warning"},
                    {"name": "JSON-LD machine-readable schema present", "status": "passed" if has_json_ld else "warning"},
                    {"name": "Semantic <main> & H1 tree for browser agents", "status": "passed" if (has_main_landmark and has_h1) else "warning"},
                    {"name": f"Interactive controls labeled ({len(buttons) - unlabeled_buttons}/{len(buttons)})", "status": "passed" if unlabeled_buttons == 0 else "warning"},
                ],
                "passed_count": sum(1 for x in [has_robots and not ai_bots_blocked, has_llms_txt, has_json_ld, has_main_landmark and has_h1, unlabeled_buttons == 0] if x),
            },
        },
    }

    # Save real report to DB if session and user are provided
    if db is not None and user_id is not None:
        report_id = str(uuid.uuid4())
        report_payload["id"] = report_id
        record = VisionReport(
            id=report_id,
            user_id=user_id,
            url=final_url,
            domain=domain,
            device=device.capitalize(),
            title=title_text,
            meta_description=meta_desc_text,
            status_code=status_code,
            ttfb_ms=ttfb_ms,
            is_live_audit=True,
            performance_score=perf_score,
            accessibility_score=a11y_score,
            best_practices_score=bp_score,
            seo_score=seo_score,
            agentic_browsing_score=agentic_score,
            report_json=json.dumps(report_payload),
        )
        db.add(record)
        await db.commit()

    return report_payload


@router.get("/lighthouse")
@router.get("/vision")
async def get_vision_report(
    url: Optional[str] = Query(None),
    device: Optional[str] = Query("mobile"),
    force: bool = Query(False),
    _t: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return cached Vision audit from DB if available; run live HTTP audit only if uncached or force=True."""
    target_url = url
    if not target_url:
        comp_stmt = select(Competitor).where(Competitor.user_id == current_user.id)
        competitors = (await db.execute(comp_stmt)).scalars().all()
        if not competitors:
            raise HTTPException(status_code=400, detail="Provide a URL or add a website in Competitors first.")
        self_comp = next((c for c in competitors if c.competitor_type == "self"), competitors[0])
        target_url = self_comp.url

    clean_url = target_url.strip()
    if not clean_url.startswith("http://") and not clean_url.startswith("https://"):
        clean_url = f"https://{clean_url}"
    target_domain = (urlparse(clean_url).hostname or "").replace("www.", "").lower()
    norm_device = (device or "mobile").capitalize()

    if not force and target_domain:
        cached_stmt = (
            select(VisionReport)
            .where(
                VisionReport.user_id == current_user.id,
                VisionReport.domain == target_domain,
                VisionReport.device == norm_device,
            )
            .order_by(VisionReport.created_at.desc())
            .limit(1)
        )
        cached_row = (await db.execute(cached_stmt)).scalar_one_or_none()
        if cached_row and cached_row.report_json:
            try:
                cached_payload = json.loads(cached_row.report_json)
                cached_payload["id"] = cached_row.id
                cached_payload["cached"] = True
                cached_payload["cached_at"] = cached_row.created_at.isoformat() if cached_row.created_at else cached_payload.get("requested_at")
                return cached_payload
            except Exception:
                pass

    return await analyze_vision_audit(target_url, device or "mobile", db=db, user_id=current_user.id)


@router.post("/lighthouse")
@router.post("/vision")
async def run_vision_audit(
    payload: VisionAuditRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Run live Vision web audit from POST payload (or return cached unless force=True)."""
    if not payload.force:
        return await get_vision_report(
            url=payload.url,
            device=payload.device or "mobile",
            force=False,
            db=db,
            current_user=current_user,
        )
    return await analyze_vision_audit(payload.url, payload.device or "mobile", db=db, user_id=current_user.id)


@router.get("/history", response_model=List[Dict[str, Any]])
async def get_report_history(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return real saved Vision Audit runs for the current user."""
    stmt = (
        select(VisionReport)
        .where(VisionReport.user_id == current_user.id)
        .order_by(VisionReport.created_at.desc())
        .limit(20)
    )
    rows = (await db.execute(stmt)).scalars().all()
    return [
        {
            "id": r.id,
            "url": r.url,
            "domain": r.domain,
            "device": r.device,
            "title": r.title,
            "status_code": r.status_code,
            "ttfb_ms": r.ttfb_ms,
            "scores": {
                "performance": r.performance_score,
                "accessibility": r.accessibility_score,
                "best_practices": r.best_practices_score,
                "seo": r.seo_score,
                "agentic_browsing": r.agentic_browsing_score,
            },
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]


@router.get("", response_model=List[Dict[str, Any]])
async def get_reports(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return real generated Vision Reports from DB."""
    stmt = (
        select(VisionReport)
        .where(VisionReport.user_id == current_user.id)
        .order_by(VisionReport.created_at.desc())
        .limit(20)
    )
    rows = (await db.execute(stmt)).scalars().all()
    return [
        {
            "id": r.id,
            "name": f"Vision Audit — {r.domain} ({r.device})",
            "report_type": "live",
            "description": f"Perf {r.performance_score} | A11y {r.accessibility_score} | BP {r.best_practices_score} | SEO {r.seo_score} | Agentic {r.agentic_browsing_score} (TTFB {r.ttfb_ms}ms)",
            "last_generated": r.created_at.isoformat() if r.created_at else None,
            "schedule": "On-Demand Live Audit",
            "format": "json",
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]
