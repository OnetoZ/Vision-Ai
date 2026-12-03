import os
from pathlib import Path
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from config import get_settings

settings = get_settings()

BACKEND_DIR = Path(__file__).resolve().parent

db_url = settings.DATABASE_URL
if "sqlite" in db_url and "///./" in db_url:
    db_file = db_url.split("///./")[-1]
    db_path = BACKEND_DIR / db_file
    db_url = f"sqlite+aiosqlite:///{db_path}"
elif db_url.startswith("postgres://"):
    db_url = db_url.replace("postgres://", "postgresql+asyncpg://", 1)
elif db_url.startswith("postgresql://") and "+asyncpg" not in db_url:
    db_url = db_url.replace("postgresql://", "postgresql+asyncpg://", 1)

engine = create_async_engine(
    db_url,
    echo=False,
    connect_args={"check_same_thread": False} if "sqlite" in db_url else {},
)

async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db():
    async with async_session() as session:
        try:
            yield session
        finally:
            await session.close()


async def init_db():
    from sqlalchemy import text
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        # Ensure new columns exist on ai_insights for existing SQLite databases
        try:
            res = await conn.execute(text("PRAGMA table_info(ai_insights)"))
            existing_cols = {row[1] for row in res.fetchall()}
            migrations = {
                "report_id": "VARCHAR",
                "target_url": "VARCHAR",
                "category": "VARCHAR DEFAULT 'SEO'",
                "what_to_do": "TEXT",
                "how_to_do": "TEXT",
                "ai_prompt": "TEXT",
                "seo_keywords": "TEXT",
                "expected_impact": "VARCHAR",
                "is_actioned": "BOOLEAN DEFAULT 0",
            }
            for col_name, col_type in migrations.items():
                if col_name not in existing_cols:
                    await conn.execute(text(f"ALTER TABLE ai_insights ADD COLUMN {col_name} {col_type}"))
        except Exception:
            pass
