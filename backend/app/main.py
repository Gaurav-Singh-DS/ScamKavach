from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.routers import check, community, emergency, quiz
from app.seed import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="ScamKavach API",
    description="Hindi & English AI Scam Defense API for Indian users",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(check.router)
app.include_router(community.router)
app.include_router(emergency.router)
app.include_router(quiz.router)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": "ScamKavach",
        "ai_enabled": settings.ai_enabled,
        "ai_model": settings.OPENAI_MODEL if settings.ai_enabled else "deterministic_fallback",
        "community_confirm_threshold": settings.COMMUNITY_CONFIRM_THRESHOLD,
        "max_daily_reports": settings.MAX_DAILY_REPORTS,
    }
