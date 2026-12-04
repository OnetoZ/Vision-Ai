def calculate_seo_scores(pages_data: list[dict], competitor_id: str, crawl_run_id: str) -> tuple[list[dict], dict]:
    """
    Calculate deterministic, industry-aligned SEO scores across 7 pillars:
    on_page, technical, content, crawlability, internal_linking, structured_data, and performance.
    Returns a tuple of (findings, scores_dict).
    """
    findings = []

    score_categories = {
        "technical": {"max": 0.0, "earned": 0.0},
        "on_page": {"max": 0.0, "earned": 0.0},
        "performance": {"max": 0.0, "earned": 0.0},
        "content": {"max": 0.0, "earned": 0.0},
        "structured_data": {"max": 0.0, "earned": 0.0},
        "internal_linking": {"max": 0.0, "earned": 0.0},
        "crawlability": {"max": 0.0, "earned": 0.0},
    }

    issue_counts = {
        "critical_issues": 0,
        "high_issues": 0,
        "medium_issues": 0,
        "low_issues": 0,
    }

    def add_finding(page_url: str, rule: str, category: str, severity: str, desc: str, points: float):
        findings.append({
            "page_url": page_url,
            "rule": rule,
            "category": category,
            "severity": severity,
            "description": desc,
            "points_lost": points,
        })
        score_categories[category]["earned"] -= points

        if severity == "critical":
            issue_counts["critical_issues"] += 1
        elif severity == "high":
            issue_counts["high_issues"] += 1
        elif severity == "medium":
            issue_counts["medium_issues"] += 1
        elif severity == "low":
            issue_counts["low_issues"] += 1

    seen_titles: dict[str, str] = {}
    seen_descs: dict[str, str] = {}

    for idx, page in enumerate(pages_data):
        url = page["url"]
        seo = page.get("seo", {})
        schema = page.get("schema", {})
        # Homepage carries 2x weight compared to deep subpages
        weight = 2.0 if idx == 0 else 1.0

        for cat in score_categories:
            score_categories[cat]["max"] += 100.0 * weight
            score_categories[cat]["earned"] += 100.0 * weight

        # 1. Crawlability & HTTP Status
        status_code = page.get("status_code", 200)
        if status_code >= 400 or status_code == 0:
            add_finding(url, "BROKEN_LINK", "crawlability", "critical", f"Page returned HTTP {status_code} error", 100.0 * weight)
            continue

        # 2. Technical SEO
        if not seo.get("canonical_url"):
            add_finding(url, "MISSING_CANONICAL", "technical", "medium", "Missing canonical URL tag", 15.0 * weight)

        if not seo.get("has_viewport", True):
            add_finding(url, "MISSING_VIEWPORT", "technical", "high", "Missing mobile viewport meta tag", 20.0 * weight)

        meta_robots = (seo.get("meta_robots") or "").lower()
        if "noindex" in meta_robots:
            add_finding(url, "NOINDEX_DETECTED", "technical", "high", "Page contains noindex directive in meta robots", 30.0 * weight)

        # 3. On-Page SEO
        title = seo.get("title")
        if not title:
            add_finding(url, "MISSING_TITLE", "on_page", "high", "Missing <title> tag", 40.0 * weight)
        else:
            norm_title = title.strip().lower()
            if len(title) < 15 or len(title) > 65:
                add_finding(url, "BAD_TITLE_LENGTH", "on_page", "medium", f"Title length ({len(title)} chars) outside optimal 15-65 char range", 15.0 * weight)
            if norm_title in seen_titles:
                add_finding(url, "DUPLICATE_TITLE", "on_page", "medium", f"Duplicate title tag also used on {seen_titles[norm_title]}", 15.0 * weight)
            else:
                seen_titles[norm_title] = url

        desc = seo.get("meta_description")
        if not desc:
            add_finding(url, "MISSING_META_DESC", "on_page", "high", "Missing meta description", 30.0 * weight)
        else:
            norm_desc = desc.strip().lower()
            if len(desc) < 50 or len(desc) > 165:
                add_finding(url, "BAD_DESC_LENGTH", "on_page", "medium", f"Meta description length ({len(desc)} chars) outside optimal 50-165 char range", 15.0 * weight)
            if norm_desc in seen_descs:
                add_finding(url, "DUPLICATE_META_DESC", "on_page", "medium", f"Duplicate meta description also used on {seen_descs[norm_desc]}", 12.0 * weight)
            else:
                seen_descs[norm_desc] = url

        h1s = seo.get("h1", [])
        if not h1s:
            add_finding(url, "MISSING_H1", "on_page", "high", "Missing primary H1 heading", 30.0 * weight)
        elif len(h1s) > 1:
            add_finding(url, "MULTIPLE_H1", "on_page", "medium", f"Multiple H1 headings found ({len(h1s)})", 10.0 * weight)

        # 4. Content & Media
        images_without_alt = seo.get("images_without_alt", 0)
        if images_without_alt > 0:
            pts = min(30.0, images_without_alt * 5.0) * weight
            add_finding(url, "MISSING_ALT_TEXT", "content", "medium", f"{images_without_alt} image(s) missing alt attributes", pts)

        word_count = page.get("content", {}).get("word_count", 0)
        if word_count < 300:
            add_finding(url, "THIN_CONTENT", "content", "high", f"Thin content detected ({word_count} words; target >= 300)", 25.0 * weight)

        # 5. Internal Linking
        internal_links = seo.get("internal_links_count", 0)
        if internal_links == 0:
            add_finding(url, "ORPHAN_PAGE_RISK", "internal_linking", "high", "No internal links found on page", 35.0 * weight)

        # 6. Structured Data & Social Metadata
        schema_types = schema.get("types") or []
        if not schema_types:
            add_finding(url, "MISSING_STRUCTURED_DATA", "structured_data", "medium", "No JSON-LD Schema.org structured data detected", 30.0 * weight)
        if not seo.get("has_og_tags"):
            add_finding(url, "MISSING_OG_TAGS", "structured_data", "low", "Missing OpenGraph (og:title/og:description/og:image) tags", 15.0 * weight)

        # 7. Performance & Payload
        resp_ms = page.get("response_time_ms") or 0
        size_bytes = page.get("page_size_bytes") or 0
        if resp_ms > 1500:
            add_finding(url, "SLOW_RESPONSE_TIME", "performance", "high", f"Slow page response time ({resp_ms}ms > 1500ms)", 30.0 * weight)
        elif resp_ms > 800:
            add_finding(url, "MODERATE_RESPONSE_TIME", "performance", "medium", f"Elevated page response time ({resp_ms}ms > 800ms)", 15.0 * weight)

        if size_bytes > 500_000:
            kb = round(size_bytes / 1024, 1)
            add_finding(url, "LARGE_PAGE_SIZE", "performance", "medium", f"Large HTML payload ({kb} KB > 500 KB)", 15.0 * weight)

    # Calculate final scores (0-100)
    scores = {}
    for cat, vals in score_categories.items():
        if vals["max"] == 0:
            scores[cat] = 100
        else:
            pct = (vals["earned"] / vals["max"]) * 100.0
            scores[cat] = max(0, min(100, int(round(pct))))

    overall = int(round(
        (scores["on_page"] * 0.25) +
        (scores["technical"] * 0.20) +
        (scores["content"] * 0.20) +
        (scores["crawlability"] * 0.15) +
        (scores["performance"] * 0.10) +
        (scores["internal_linking"] * 0.05) +
        (scores["structured_data"] * 0.05)
    ))
    scores["overall"] = max(0, min(100, overall))
    scores["total_issues"] = sum(issue_counts.values())
    scores.update(issue_counts)

    return findings, scores
