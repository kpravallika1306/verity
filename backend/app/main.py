import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database.mongodb import db_manager
from app.routes.analyze import router as analyze_router
from app.routes.history import router as history_router
from app.routes.report import router as report_router

settings = get_settings()

logging.basicConfig(
    level=getattr(logging, settings.log_level.upper(), logging.INFO),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    await db_manager.connect()
    yield
    await db_manager.close()


app = FastAPI(
    title="VERITY — AI-Powered Fake News Detection & Verification API",
    description="Backend verification pipeline powered by Gemini, Google Fact Check Tools API, GDELT DOC API, and MongoDB Atlas.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(analyze_router)
app.include_router(history_router)
app.include_router(report_router)


@app.get("/api/health", tags=["Health"])
async def health_check() -> dict:
    return {
        "status": "ok",
        "service": "VERITY Backend",
        "database": "connected" if db_manager.is_connected else "disconnected",
        "gemini_configured": bool(settings.gemini_api_key),
        "fact_check_configured": bool(settings.google_fact_check_api_key),
    }
