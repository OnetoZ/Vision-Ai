# Vision AI
### AI-Powered Competitive Intelligence, Live Web Audits & Agentic Readiness Platform

> **See competitors clearly. Act faster. Win smarter.**

Vision AI unifies live multi-page crawling, technical Web Vitals & asset waterfall inspection, Agentic Browsing readiness scoring (`/llms.txt`, AI bot rules, JSON-LD), pricing & product extraction, SEO/GEO keyword strategy, and Gemini-powered whitespace gap analysis into a single dashboard.

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, TanStack Query, Recharts, Google OAuth (`@react-oauth/google`)
- **Backend:** FastAPI (async), SQLAlchemy 2.0 (async), SQLite (`aiosqlite` for local dev) / PostgreSQL (`asyncpg` for production), `bcrypt`, `python-jose` JWT
- **Crawling & Extraction:** `httpx`, BeautifulSoup4 + `lxml`, `trafilatura`, `sitemap.xml` & `robots.txt` parsers, Firecrawl (optional JS rendering)
- **AI Engine:** Google Gemini (`google-generativeai`) with automatic multi-model fallback

---

## Core Modules

- **Dashboard (`/`)** — Overall SEO score, KPI metrics, performance comparison wave chart, and real-time activity feed
- **Competitors (`/competitors`)** — Track your own brand + up to 10 competitors (`direct`, `indirect`, `aspirational`) with background crawling
- **Gap Finder (`/gap-finder`)** — AI-detected feature whitespace, pricing/packaging gaps, and high-impact quick wins
- **Pricing Analysis (`/pricing`)** — Tiered pricing extraction, billing & feature comparison, and JSON export
- **Content Tracker (`/content`)** — Automatic route discovery (`sitemap.xml`, Firecrawl, SPA bundles) with HTTP status and word counts
- **SEO Insights (`/seo`)** — 7-pillar SEO scoring (`on_page`, `technical`, `content`, `crawlability`, `internal_linking`, `structured_data`, `performance`)
- **Products (`/products`)** — Schema.org + Gemini extraction of competitor products, services, and solutions
- **AI Insights (`/insights`)** — Actionable growth recommendations with copy-ready developer AI prompts and SEO/GEO keyword clusters
- **Vision Reports (`/reports`)** — Live HTTP audit for Performance, Accessibility, Best Practices, SEO & **Agentic Browsing**, plus asset waterfall & broken link checker
- **Site Health (`/maintenance`)** — Consolidated broken links, security headers, and crawl health diagnostics
- **Admin Portal (`/admin`)** — User management and approval dashboard

---

## Quick Start (Local Development)

1. **Backend**
   ```bash
   cd backend
   cp .env.example .env   # Add your GOOGLE_API_KEY
   ./run_backend.sh       # Starts FastAPI on http://127.0.0.1:8000
   ```

2. **Frontend**
   ```bash
   cd frontend
   cp .env.example .env
   npm install
   npm run dev            # Starts Vite on http://localhost:5173
   ```

Or run both from the repository root:
```bash
./start_all.sh
```

---

## Full Documentation & Production Deployment

See [DOCUMENTATION.md](./DOCUMENTATION.md) for:
- Complete file-by-file module & database schema reference
- Key differentiators vs. traditional SEO & competitor tools
- Vercel (Frontend) + Railway/Render + PostgreSQL (Backend) production deployment checklist
