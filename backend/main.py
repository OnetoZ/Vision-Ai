from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import get_settings
from database import init_db
from routers import auth, competitors, crawls, seo, content, pricing, insights, admin, products, gap_finder, maintenance, reports

settings = get_settings()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize DB
    await init_db()
    yield

app = FastAPI(
    title="Vision AI API",
    lifespan=lifespan
)

# CORS configuration
cors_origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()] if settings.CORS_ORIGINS else ["*"]
allow_all = "*" in cors_origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if allow_all else cors_origins,
    allow_credentials=not allow_all,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router, prefix="/api")
app.include_router(admin.router, prefix="/api")
app.include_router(competitors.router, prefix="/api")
app.include_router(crawls.router, prefix="/api")
app.include_router(seo.router, prefix="/api")
app.include_router(content.router, prefix="/api")
app.include_router(pricing.router, prefix="/api")
app.include_router(insights.router, prefix="/api")
app.include_router(products.router, prefix="/api")
app.include_router(gap_finder.router, prefix="/api")
app.include_router(maintenance.router, prefix="/api")
app.include_router(reports.router, prefix="/api")

@app.get("/")
async def root():
    return {"name": "Vision AI API", "status": "ok", "docs": "/docs"}


@app.get("/api/health")
async def health_check():
    return {
        "status": "ok",
        "integrations": {
            "gemini_configured": bool(settings.GOOGLE_API_KEY),
            "firecrawl_configured": bool(settings.FIRECRAWL_API_KEY),
            "pagespeed_configured": bool(settings.PAGESPEED_API_KEY),
        },
    }
