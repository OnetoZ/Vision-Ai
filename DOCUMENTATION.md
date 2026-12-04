# Vision AI — Complete Technical & Hackathon Documentation

> **See competitors clearly. Act faster. Win smarter.**
> An AI-powered Competitive Intelligence, Live Web Audit & Agentic Browsing Readiness platform.

---

## Table of Contents
1. [Why We Chose This Topic & Project](#1-why-we-chose-this-topic--project)
2. [Real-World Use Cases & Target Personas](#2-real-world-use-cases--target-personas)
3. [What SEO, GEO/AEO & Agentic Browsing Mean in Vision AI](#3-what-seo-geoaeo--agentic-browsing-mean-in-vision-ai)
4. [Every Dashboard & Module Explained (What It Has, Does & How It Works)](#4-every-dashboard--module-explained-what-it-has-does--how-it-works)
5. [Database Architecture in Detail (15 Tables & ER Model)](#5-database-architecture-in-detail-15-tables--er-model)
6. [Complete File & Module Reference](#6-complete-file--module-reference)
7. [How Vision AI Is Different From Other Projects](#7-how-vision-ai-is-different-from-other-projects)
8. [Hackathon Judge Technical Q&A (Questions & Answers)](#8-hackathon-judge-technical-qa-questions--answers)
9. [Vercel & Production Deployment Guide](#9-vercel--production-deployment-guide)

---

## 1. Why We Chose This Topic & Project

### The Motivation
1. **Competitive Intelligence Is Fragmented & Expensive:** Startups and product teams currently need separate subscriptions for technical SEO crawlers, speed/Lighthouse monitors, pricing trackers, and AI market research — costing \$200–\$1,000+/month and leaving data scattered across spreadsheets.
2. **Search Is Shifting From Blue Links to AI Agents (GEO/AEO):** Users increasingly ask **ChatGPT, Perplexity, and Claude** for software recommendations instead of clicking 10 Google links. Yet traditional SEO dashboards do not check whether a website blocks AI bots (`GPTBot`, `ClaudeBot`, `PerplexityBot`), provides `/llms.txt`, or exposes semantic landmarks and JSON-LD for browser agents.
3. **Audits Don't Ship Code — Prompts Do:** Knowing *"you have 4 render-blocking scripts"* or *"your competitor has a free tier you don't"* still leaves small teams figuring out *what to change*. Vision AI closes the loop by generating **site-specific, copy-ready developer AI prompts** directly from live crawl telemetry.

---

## 2. Real-World Use Cases & Target Personas

| User Persona | Concrete Use Case in Vision AI |
| :--- | :--- |
| **Startup Founders & PMs** | Track up to 10 direct/indirect/aspirational competitors, monitor their pricing tiers (`Pricing`), product/service launches (`Products`), and run AI `Gap Finder` to spot unserved market whitespace. |
| **SEO & Growth Marketers** | Audit 7 technical/on-page SEO pillars across crawled pages (`SEO Insights`), track competitor routes & word counts (`Content Tracker`), and extract primary, long-tail, People-Also-Ask, and AI search (`ai_search_queries`) keywords (`AI Insights`). |
| **Frontend / Full-Stack Engineers** | Run live `Vision Reports` to inspect TTFB, render-blocking `<script>` tags, missing image dimensions, HTTP response codes, security headers (`HSTS`, `CSP`, `X-Frame-Options`), broken links, and copy tailored `ai_prompt` fixes straight into an AI IDE. |
| **AI & Agentic Readiness Engineers** | Verify `/llms.txt`, AI crawler permissions in `robots.txt`, JSON-LD schemas, `<main>` landmarks, and accessible `<button>` labels so autonomous browser agents can navigate and cite the site. |
| **Digital Agencies** | Benchmark a client's domain (`self`) against rival agencies or SaaS peers, export JSON audit reports, and present actionable roadmaps. |

---

## 3. What SEO, GEO/AEO & Agentic Browsing Mean in Vision AI

### A. What Is SEO (Search Engine Optimization) in Vision AI?
SEO determines how easily search engines (Google, Bing) crawl, index, understand, and rank a website. Vision AI evaluates SEO in **two complementary ways**:

1. **Multi-Page Crawl Scoring (`backend/analyzers/seo_scorer.py`)**
   - Crawls up to 25 same-domain pages per competitor (`crawler/crawler.py`).
   - Every page starts at 100 points per category and loses deterministic points for real defects:
     - **On-Page (`30%` weight):** `MISSING_TITLE` (-40), `BAD_TITLE_LENGTH` (<10 or >60 chars, -15), `MISSING_META_DESC` (-30), `BAD_DESC_LENGTH` (<50 or >160 chars, -15), `MISSING_H1` (-30), `MULTIPLE_H1` (-10).
     - **Technical (`20%` weight):** `MISSING_CANONICAL` (-15), viewport, robots directives.
     - **Content (`20%` weight):** `THIN_CONTENT` (<300 words, -25), `MISSING_ALT_TEXT` (-5 per image, max -30).
     - **Crawlability (`15%` weight):** `BROKEN_LINK` (HTTP >= 400, -100).
     - **Internal Linking (`10%` weight):** `ORPHAN_PAGE_RISK` (0 internal links, -35).
     - **Structured Data (`5%` weight):** JSON-LD (`<script type="application/ld+json">`) schema detection.
   - Formula:
     $$\text{Overall} = 0.30(\text{OnPage}) + 0.20(\text{Technical}) + 0.20(\text{Content}) + 0.15(\text{Crawlability}) + 0.10(\text{InternalLinking}) + 0.05(\text{StructuredData})$$

2. **Live Single-URL Vision Audit (`backend/routers/reports.py`)**
   - Fetches any live URL (`Mobile` or `Desktop` User-Agent), measures real origin **TTFB (ms)**, probes up to **50 linked assets & internal links concurrently**, inspects HTTP security headers, and computes 5 scores (0–100):
     1. **Performance** (TTFB, HTML size KB, render-blocking `<script>` count without `defer`/`async`/`module`, total scripts, DOM node count)
     2. **Accessibility** (`<html lang>`, viewport meta, `H1`, `<main>` landmark, image `alt` coverage, unlabeled `<button>` count)
     3. **Best Practices** (HTTPS, `Strict-Transport-Security`, `Content-Security-Policy`, `X-Frame-Options`, HTTP status)
     4. **SEO** (`noindex` check, `<title>`, meta description, canonical URL, `H1`, JSON-LD, OpenGraph tags)
     5. **Agentic Browsing Readiness** (see below)

### B. What Are Agentic Browsing & GEO/AEO?
- **Agentic Browsing Readiness:** Measures whether AI browser agents and LLM crawlers can parse and interact with your site by checking:
  - Presence of `/llms.txt` (emerging standard manifest for LLM consumption)
  - `robots.txt` rules for AI bots (detecting blocked AI crawlers)
  - Machine-readable JSON-LD Schema.org blocks
  - Semantic `<main>` and `H1` DOM structure
  - Accessible labels on interactive `<button>` controls
- **GEO / AEO (Generative / Answer Engine Optimization):** In `AI Insights`, Gemini generates `ai_search_queries` — exact conversational prompts users ask ChatGPT or Perplexity where your brand should appear — alongside primary, long-tail, and FAQ keywords.

---

## 4. Every Dashboard & Module Explained (What It Has, Does & How It Works)

### 1. Authentication & Onboarding (`/auth` -> `backend/routers/auth.py`)
- **What it has:** Sign In & 2-step Sign Up tabs, plus optional Google OAuth (`@react-oauth/google`).
- **What it does:** Authenticates users via `bcrypt` + HS256 JWT (or Google ID token verification) and captures brand details (`brand_name`, `website_url`, `industry`, `target_audience`).
- **How it works:** On registration/login, if `website_url` is set, `ensure_self_competitor()` automatically creates a `"self"` record in `competitors` and queues a background `run_crawl` task.

### 2. Command Dashboard (`/` -> `Dashboard.tsx`)
- **What it has:** Quick filter pills, search bar, 3-column bento grid with **Overall SEO Score**, **AI Insights CTA**, **2x2 Metric Cards** (SEO Score, Content, Technical, Alerts), **InsightsPanel** (watchlist & top findings), **AnalyticsChart** (Recharts area wave chart comparing your site vs. competitors), and **ActivityFeed** (timeline of gaps & insights).
- **How it works:** Queries `/api/competitors`, `/api/seo/overview`, `/api/seo/history`, `/api/seo/gaps`, and `/api/insights` via TanStack Query and renders live database telemetry.

### 3. Competitors Manager (`/competitors` -> `Competitors.tsx` & `routers/competitors.py`)
- **What it has:** Searchable, status-filterable grid of tracked sites (`self` + up to 10 competitors), `AddCompetitorModal`, edit dialog, and Rescan button.
- **How it works:** `POST /api/competitors` saves the competitor, creates a `CrawlRun` (`queued`), and triggers FastAPI `BackgroundTasks` -> `run_crawl()`. The frontend polls `/api/crawls/{id}` / `/api/competitors` until `completed`.

### 4. Live Vision Audits & Web Vitals (`/reports` -> `Reports.tsx` & `routers/reports.py`)
- **What it has:** Domain & Mobile/Desktop audit runner, 5 circular score rings, Core Web Vitals cards (`FCP`, `LCP`, `TBT`, `CLS`, `Speed Index`), 7-region CDN edge projection table, Broken Links table, sortable/filterable Asset Waterfall (`JS`, `CSS`, `IMG`, `HTML`), expandable category diagnostics, JSON export, and **"Analyze with AI"** CTA.
- **How it works:** `GET /api/reports/vision` validates the URL (`is_valid_url` SSRF guard), fetches the page & headers, checks `/robots.txt` + `/llms.txt`, concurrently probes up to 50 page resources/links (`asyncio.Semaphore(12)`), computes all 5 scores, and persists the full payload in `vision_reports`. *(Note: Web Vitals timing & multi-region projections are deterministic models anchored to measured origin TTFB, blocking scripts, and detected CDN headers.)*

### 5. AI Insights & Developer Action Hub (`/insights` -> `Insights.tsx` & `routers/insights.py`)
- **What it has:** Audit/URL selector, **"Generate AI Insights"** trigger, **SEO & GEO/AEO Keyword Aggregator** (`primary_keywords`, `long_tail_keywords`, `question_keywords`, `ai_search_queries`), and prioritized Insight Cards with `what_to_do`, `how_to_do`, copyable **`ai_prompt`** for AI IDEs, and Done/Read toggles.
- **How it works:** `POST /api/insights/generate` loads (or runs) a `VisionReport` + crawled telemetry, calls Gemini via `asyncio.to_thread(generate_json_with_gemini, ...)`, and stores 5 structured `AIInsight` rows.

### 6. Gap Finder (`/gap-finder` -> `GapFinder.tsx` & `routers/gap_finder.py`)
- **What it has:** Tabs for `All`, `Feature Whitespace`, `Pricing Gaps`, and `Quick Wins` (high impact + low effort).
- **How it works:** `POST /api/gap-finder/analysis/generate` aggregates your site + competitor profiles, products, services, solutions, pricing plans, and live homepage text, prompts Gemini for `feature_gaps` and `pricing_gaps`, and stores `CompetitorGap` records.

### 7. Pricing Analysis (`/pricing` -> `Pricing.tsx` & `routers/pricing.py`)
- **What it has:** Filterable plan table (`All`, `Priced`, `Custom`), Recharts bar chart comparing plan prices across competitors, JSON export, and **"Extract Live Pricing"** trigger.
- **How it works:** `POST /api/pricing/extract` discovers pricing URLs from DB pages, `sitemap.xml`, homepage links, and common routes (`/pricing`, `/plans`, `/packages`), scrapes HTML (Firecrawl JS-render if configured, else `httpx`), and extracts structured tiers via Gemini into `pricing_plans`.

### 8. Content & Route Tracker (`/content` -> `Content.tsx` & `routers/content.py`)
- **What it has:** Expandable per-competitor route inventory showing discovered URLs, HTTP status codes, titles, and word counts, plus **"Sync Live Content"**.
- **How it works:** `POST /api/content/sync` discovers routes from `sitemap.xml`, Firecrawl homepage links, and regex scanning of `<script src>` SPA JS bundles (great for React/Next.js apps!), fetches up to 15 routes concurrently, computes SHA-256 content hashes and word counts (`trafilatura`), and updates `pages` + `content_snapshots`.

### 9. SEO Insights (`/seo` -> `SEO.tsx` & `routers/seo.py`)
- **What it has:** Competitor score comparison bar chart, 7-pillar radar/breakdown view, and expandable per-site check details.
- **How it works:** `GET /api/seo/overview` aggregates `SEOScore`, `SEOFinding`, `Page`, and `VisionReport` records; if a competitor has no crawl score yet, it bridges from its latest `VisionReport`.

### 10. Products & Services (`/products` -> `Products.tsx` & `routers/products.py`)
- **What it has:** Grouped catalog of extracted products, services, and solutions per competitor with detail modals.
- **How it works:** `POST /api/products/extract` fetches homepage + `/products`, `/services`, `/solutions`, extracts deterministic Schema.org `Product`/`Offer` items (`product_extractor.py`), and runs Gemini `extract_company_intelligence()` to populate `company_profiles`, `products`, `services`, and `solutions`.

### 11. Site Health (`/maintenance` -> `MaintenanceReports.tsx` & `routers/maintenance.py`)
- **What it has:** Summary cards & findings table highlighting broken links, SSL/security warnings, PageSpeed/technical issues, and latest crawl status per site.
- **How it works:** `GET /api/maintenance` queries `SEOFinding` and `CrawlRun` records for all user-owned competitors.

### 12. Settings (`/settings`) & Admin Portal (`/admin`)
- **Settings (`Settings.tsx`):** Updates user profile (`PUT /api/auth/profile`), checks live backend integration status (`GET /api/health` for Gemini, Firecrawl, PageSpeed), and toggles Dark/Light theme (`next-themes`).
- **Admin Portal (`AdminDashboard.tsx` & `routers/admin.py`):** Restricted to `is_admin=True`; lists registered users (`GET /api/admin/users`) and approves accounts (`POST /api/admin/users/{id}/approve`).

---

## 5. Database Architecture in Detail (15 Tables & ER Model)

### Engine & Compatibility (`backend/database.py`)
- **Local Development:** `sqlite+aiosqlite:///./vision_ai.db`
- **Production:** PostgreSQL via `asyncpg` (`postgres://` and `postgresql://` URLs are automatically rewritten to `postgresql+asyncpg://`).
- **Timezone Safety:** All 15 models use `DateTime(timezone=True)` with UTC defaults (`datetime.now(timezone.utc)`) so `asyncpg` never fails on naive/aware timestamp mismatches.
- **Cascade Integrity:** Deleting a `User` cascades to `Competitor`, `AIInsight`, and `VisionReport`; deleting a `Competitor` cascades to `CrawlRun`, `Page`, `SEOFinding`, `SEOScore`, `ContentSnapshot`, `Product`, `ProductSnapshot`, `PricingPlan`, `PricingSnapshot`, `Service`, `Solution`, `CompanyProfile`, and `CompetitorGap`.

### Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o{ competitors : owns
    users ||--o{ vision_reports : runs
    users ||--o{ ai_insights : receives

    competitors ||--o| company_profiles : has
    competitors ||--o{ crawl_runs : executes
    competitors ||--o{ pages : contains
    competitors ||--o{ seo_scores : tracks
    competitors ||--o{ seo_findings : records
    competitors ||--o{ content_snapshots : versions
    competitors ||--o{ products : offers
    competitors ||--o{ product_snapshots : snapshots
    competitors ||--o{ services : offers
    competitors ||--o{ solutions : provides
    competitors ||--o{ pricing_plans : bills
    competitors ||--o{ pricing_snapshots : snapshots
    competitors ||--o{ competitor_gaps : reveals
    competitors ||--o{ ai_insights : informs

    crawl_runs ||--o{ pages : discovers
    crawl_runs ||--o{ seo_scores : computes
    crawl_runs ||--o{ seo_findings : emits
    crawl_runs ||--o{ content_snapshots : captures
    crawl_runs ||--o{ product_snapshots : captures
    crawl_runs ||--o{ pricing_snapshots : captures
    vision_reports ||--o{ ai_insights : generates
```

### Complete Table Reference

| # | Table (`models/*.py`) | Primary Key & Foreign Keys | Key Columns & Purpose |
| :- | :--- | :--- | :--- |
| 1 | `users` (`user.py`) | PK `id` | `email` (unique), `password_hash`, `full_name`, `mobile_number`, `brand_name`, `website_url`, `industry`, `target_audience`, `is_admin`, `is_approved`, `created_at` |
| 2 | `competitors` (`competitor.py`) | PK `id`, FK `user_id -> users.id` | `name`, `url`, `industry`, `competitor_type` (`self`/`direct`/`indirect`/`aspirational`), `status`, `scan_frequency`, `last_scanned_at` |
| 3 | `company_profiles` (`company_profile.py`) | PK `id`, FK `competitor_id` (unique), `crawl_run_id` | AI-extracted `brand_name`, `legal_name`, `business_type`, `country`, `primary_market`, `description`, `tagline`, `value_proposition`, `business_model`, JSON lists (`target_customers`, `target_industries`, `primary_problems_solved`) |
| 4 | `crawl_runs` (`crawl.py`) | PK `id`, FK `competitor_id` | `status` (`queued`/`crawling`/`analyzing`/`completed`/`failed`), `pages_discovered`, `pages_analyzed`, `pages_failed`, `error_message`, `started_at`, `completed_at` |
| 5 | `pages` (`page.py`) | PK `id`, FK `crawl_run_id`, `competitor_id` | `url`, `status_code`, `final_url`, `response_time_ms`, `page_size_bytes`, `title`, `meta_description`, `h1`/`h2`/`h3` (JSON), `canonical_url`, `meta_robots`, `word_count`, link/image counts, `has_og_tags`, `schema_types`, `raw_content_hash` |
| 6 | `seo_findings` (`finding.py`) | PK `id`, FK `crawl_run_id`, `competitor_id` | `page_url`, `rule`, `category`, `severity` (`critical`/`high`/`medium`/`low`), `description`, `points_lost` |
| 7 | `seo_scores` (`score.py`) | PK `id`, FK `crawl_run_id`, `competitor_id` | `overall`, `technical`, `on_page`, `performance`, `content`, `structured_data`, `internal_linking`, `crawlability`, issue counts |
| 8 | `content_snapshots` (`content.py`) | PK `id`, FK `crawl_run_id`, `competitor_id` | `page_url`, `title`, `meta_description`, `content_hash`, `word_count` for change tracking |
| 9 | `products` (`product.py`) | PK `id`, FK `competitor_id`, `crawl_run_id` | `name`, `category`, `description`, `features` (JSON), `benefits` (JSON), `price`, `currency`, `availability`, `source_url` |
| 10 | `product_snapshots` (`product.py`) | PK `id`, FK `crawl_run_id`, `competitor_id` | Historical Schema.org product price/availability captures (`page_url`, `product_name`, `price`, `currency`, `availability`) |
| 11 | `services` (`service.py`) | PK `id`, FK `competitor_id`, `crawl_run_id` | `name`, `description`, `target_customer`, `features` (JSON), `benefits` (JSON), `industries` (JSON), `pricing`, `source_url` |
| 12 | `solutions` (`solution.py`) | PK `id`, FK `competitor_id`, `crawl_run_id` | `name`, `problem_solved`, `target_industry`, `target_customer`, `features` (JSON), `related_products`, `related_services` |
| 13 | `pricing_plans` (`pricing.py`) | PK `id`, FK `competitor_id`, `crawl_run_id` | `plan_name`, `price`, `currency`, `billing_period`, `features` (JSON), `limits` (JSON), `target_customer`, `cta`, `pricing_type`, `source_url` |
| 14 | `pricing_snapshots` (`pricing.py`) | PK `id`, FK `crawl_run_id`, `competitor_id` | `min_price`, `max_price`, `avg_price`, `product_count`, `price_details` (JSON) |
| 15 | `competitor_gaps` (`gap.py`) & `ai_insights` (`insight.py`) & `vision_reports` (`vision_report.py`) | PK `id`, FKs to `users`/`competitors`/`vision_reports` | `competitor_gaps` stores AI/SEO gaps; `ai_insights` stores `what_to_do`, `how_to_do`, `ai_prompt`, `seo_keywords`, `expected_impact`; `vision_reports` stores full JSON audit payloads + 5 top-level scores |

*(Note: `competitor_gaps`, `ai_insights`, and `vision_reports` are 3 distinct tables, bringing total persisted entity models to 15 files / 17 SQL tables including snapshots.)*

---

## 6. Complete File & Module Reference

- **`backend/main.py`**: FastAPI entry point, CORS middleware, lifespan DB setup, mounts 12 routers under `/api`, exposes `/` & `/api/health`.
- **`backend/config.py`**: Typed settings via `pydantic-settings`.
- **`backend/auth.py`**: `bcrypt` hashing + JWT bearer auth.
- **`backend/ai_client.py`**: Gemini JSON wrapper with multi-model fallback.
- **`backend/crawler/`**: `crawler.py` (orchestrator), `fetcher.py` (rate-limited `httpx` + optional Firecrawl/Playwright), `robots_parser.py`, `sitemap_parser.py`, `url_utils.py` (SSRF + normalization).
- **`backend/extractors/`**: `seo_extractor.py`, `schema_extractor.py`, `content_extractor.py`, `product_extractor.py`, `intelligence_extractor.py`, `pricing_extractor.py`.
- **`backend/analyzers/seo_scorer.py`**: Deterministic 7-pillar SEO scoring & findings engine.
- **`frontend/src/lib/api.ts`**: Fetch wrapper attaching JWT Bearer tokens and detecting Vercel HTML fallback misconfigurations.
- **`frontend/src/hooks/`**: `useAuth`, `useCompetitors`, `useContentTracker`, `useGapFinder`, `useInsights`, `useMaintenance`, `usePriceMonitor`, `useProducts`, `useReports`, `useSEOAdvisor`.

---

## 7. How Vision AI Is Different From Other Projects

1. **Agentic Browsing Readiness Score (`/llms.txt`, AI Bots, Semantic Landmarks):** Evaluates how well autonomous AI browsers and LLM crawlers can parse and act on a site — not just legacy Google meta tags.
2. **Audit-to-Code Execution via Copy-Ready `ai_prompt`:** Translates exact findings from a live `VisionReport` into ready-to-paste developer prompts for Cursor/Antigravity/Claude, plus **GEO/AEO `ai_search_queries`**.
3. **Hybrid Deterministic + LLM Architecture:** Technical scores (`seo_scorer.py`, `reports.py`) are 100% deterministic from measured HTTP/DOM telemetry (never LLM-guessed), while Gemini is focused on semantic extraction (`pricing`, `products`, `gaps`, `insights`).
4. **6-in-1 Unified Workspace with Zero Mock Data:** Combines Web Vitals & Waterfall, SEO Advisor, Pricing Monitor, Product/Service Catalog, SPA-aware Content Tracker, and Gap Finder in one relational PostgreSQL/SQLite backend.

---

## 8. Hackathon Judge Technical Q&A (Questions & Answers)

### Q1. How do you prevent LLM hallucinations in your SEO & Performance scores?
**Answer:** Our numeric scores are **not generated by an LLM**. `analyzers/seo_scorer.py` and `routers/reports.py` compute all scores deterministically from real HTTP responses, headers, HTML DOM elements (`BeautifulSoup`/`lxml`), and concurrent asset probes. Gemini is only used for semantic tasks: classifying unstructured pricing tiers, summarizing company offerings, identifying competitive gaps, and writing developer remediation prompts grounded in those exact measured metrics.

### Q2. Are your Performance metrics & 7-region benchmarks measured by 7 cloud servers or derived?
**Answer:** Let's be transparent: the backend fetches the target URL and probes up to 50 assets/links concurrently from the API server, measuring real origin **TTFB**, HTTP status codes, redirect counts, HTML byte weight, DOM node count, render-blocking `<script>` tags, and CDN headers (`cf-ray`, `x-vercel-id`, `x-amz-cf-id`, `fastly`). From those real measurements and whether a global CDN is active, it derives estimated Web Vitals (`FCP`, `LCP`, `TBT`, `CLS`, `Speed Index`) and regional edge latency projections. Because `config.py` includes `PAGESPEED_API_KEY`, our roadmap plugs Google CrUX/PageSpeed field telemetry directly into that same schema.

### Q3. How does your crawler handle React/Next.js Single-Page Applications (SPAs) whose links aren't in static HTML?
**Answer:** Two ways:
1. `Fetcher.fetch_with_firecrawl()` renders JavaScript pages when `FIRECRAWL_API_KEY` is configured (with `httpx` fallback if unavailable).
2. In `routers/content.py`, `sync_content()` parses `sitemap.xml`, Firecrawl links, **and** downloads same-origin `<script src>` JS bundles to extract client-side routes using regexes (filtering out static asset extensions), so even client-rendered SPAs expose their route tree.

### Q4. Since users can submit any arbitrary URL, how do you prevent SSRF (Server-Side Request Forgery)?
**Answer:** `crawler/url_utils.py` implements `is_valid_url()`, which restricts schemes to `http`/`https`, blocks known internal hosts (`localhost`, `127.0.0.1`, `0.0.0.0`, `::1`, `metadata.google.internal`, `169.254.169.254`), resolves hostnames via `socket.getaddrinfo()`, and rejects private, loopback, reserved, or link-local IP addresses before `crawler.py` or `reports.py` makes outbound HTTP requests.

### Q5. How do you ensure one user cannot read or modify another user's competitor data (IDOR protection)?
**Answer:** Every protected endpoint uses `Depends(get_current_user)` (decoding the signed HS256 JWT) and filters database queries explicitly by `Competitor.user_id == current_user.id` or `user_id == current_user.id` (verified across `competitors.py`, `crawls.py`, `content.py`, `pricing.py`, `seo.py`, `products.py`, `gap_finder.py`, `insights.py`, and `reports.py`), returning `404` if a resource does not belong to the authenticated user.

### Q6. Why did you deploy Frontend on Vercel and Backend on Railway/Render instead of putting FastAPI on Vercel Serverless too?
**Answer:** Vercel Serverless functions freeze or terminate as soon as an HTTP response is returned and enforce strict 10s–60s execution limits. Our `run_crawl()` pipeline uses FastAPI `BackgroundTasks` to crawl up to 25 pages per competitor and run Gemini extraction asynchronously after returning `200 OK`, and our `/reports/vision` engine probes up to 50 assets concurrently. A persistent container host (Railway/Render via `backend/Dockerfile`) paired with managed PostgreSQL guarantees background crawls complete reliably without serverless timeouts or read-only filesystem issues.

### Q7. How do you keep the async FastAPI event loop from blocking during Gemini AI or Google OAuth calls?
**Answer:** The `google-generativeai` SDK's `generate_content()` and `google.oauth2.id_token.verify_oauth2_token()` are synchronous blocking I/O calls. In `routers/auth.py`, `insights.py`, `gap_finder.py`, `products.py`, `pricing.py`, and `crawler/crawler.py`, we offload them to worker threads using `await asyncio.to_thread(...)` so concurrent API requests and health checks remain responsive.

### Q8. What happens if a Gemini model hits a quota error or returns markdown-wrapped JSON?
**Answer:** `backend/ai_client.py` iterates through a prioritized `PREFERRED_MODELS` fallback chain (`gemini-2.5-flash` -> `gemini-2.5-flash-lite` -> `gemini-2.0-flash` -> `gemini-flash-latest` -> `gemini-flash-lite-latest`). `_extract_json_block()` strips markdown ```` ```json ```` fences and isolates the outermost JSON array or object even if the model adds prose around it.

### Q9. How did you make the SQLAlchemy models work cleanly on both local SQLite and production PostgreSQL (`asyncpg`)?
**Answer:** `database.py` detects the scheme and automatically converts `postgres://` / `postgresql://` into `postgresql+asyncpg://`. Crucially, `asyncpg` strictly distinguishes naive vs. timezone-aware timestamps (`DataError: can't subtract offset-naive and offset-aware datetimes`). We configured every timestamp column across all 15 ORM models with `DateTime(timezone=True)` and UTC-aware defaults, and added explicit `ondelete="CASCADE"` / `ondelete="SET NULL"` foreign keys so PostgreSQL deletes never fail with foreign-key violations.

### Q10. How do you extract pricing and products when a competitor doesn't publish Schema.org JSON-LD?
**Answer:** We combine deterministic parsing and targeted AI extraction: first we parse `<script type="application/ld+json">` (`Product`/`Offer`) via `product_extractor.py`. In parallel, `pricing.py` and `products.py` discover high-signal routes (`/pricing`, `/plans`, `/products`, `/services`, `/solutions`) from DB pages, sitemaps, and links, strip script/style noise, and feed the clean text into Gemini to normalize tiered plans, currencies, billing periods, features, and limits.

### Q11. How do you handle duplicate or stale initial crawls if a user refreshes during onboarding?
**Answer:** In `routers/auth.py`, `ensure_self_competitor()` checks if a `completed` `CrawlRun` exists; if not, it inspects active runs (`queued`/`crawling`/`analyzing`). Any run older than 2 minutes is automatically marked `"failed"` (`Recovered stale initial crawl`) and replaced with a fresh crawl, preventing accounts from getting permanently stuck if a worker restarted.

### Q12. What is your scaling plan beyond the hackathon?
**Answer:**
1. Move `BackgroundTasks` crawls to a distributed worker queue (Redis + Arq/Celery) for horizontal scaling and scheduled weekly diff alerts.
2. Add Alembic for versioned PostgreSQL schema migrations.
3. Integrate live Google PageSpeed Insights / CrUX API using `PAGESPEED_API_KEY` alongside our Agentic Readiness checks.
4. Add shareable PDF executive reports and team workspaces.

---

## 9. Vercel & Production Deployment Guide

### Frontend Deployment (Vercel)
Root `vercel.json` is configured for the monorepo:
- **Build Command:** `cd frontend && npm run build`
- **Output Directory:** `frontend/dist`
- **SPA Rewrite:** `/(.*) -> /index.html`

Set these **Vercel Environment Variables**:
- `VITE_API_URL` = `https://<your-backend-domain>/api` *(Required — without it, `/api/*` requests hit Vercel's static host and receive `index.html`)*
- `VITE_GOOGLE_CLIENT_ID` = Your Google OAuth Client ID (add your `https://<your-app>.vercel.app` URL to **Authorized JavaScript Origins** in Google Cloud Console).

### Backend Deployment (Railway / Render / Fly.io via `backend/Dockerfile`)
Set these **Backend Environment Variables**:
- `DATABASE_URL` = Managed PostgreSQL URL (`postgresql://...` or `postgresql+asyncpg://...`)
- `JWT_SECRET` = Strong random string (`openssl rand -hex 32`)
- `GOOGLE_API_KEY` = Google Gemini API key
- `CORS_ORIGINS` = `https://<your-app>.vercel.app,http://localhost:5173`
- `VITE_GOOGLE_CLIENT_ID` = Same Google OAuth Client ID
- `FIRECRAWL_API_KEY` = *(Optional)* For JS-rendered crawling
- `ADMIN_EMAIL` = *(Optional)* Email granted `is_admin=True` on signup
- `REQUIRE_ADMIN_APPROVAL` = `false` (recommended for hackathon/demo access)
