import logging
from typing import List, Optional, Tuple
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from app.config import get_settings
from app.models.schemas import AnalysisReport, HistorySummary

logger = logging.getLogger(__name__)


class MongoDBManager:
    def __init__(self) -> None:
        self.client: Optional[AsyncIOMotorClient] = None
        self.db: Optional[AsyncIOMotorDatabase] = None

    @property
    def is_connected(self) -> bool:
        return self.db is not None

    async def connect(self) -> None:
        settings = get_settings()
        if not settings.mongodb_uri:
            logger.warning("MONGODB_URI is not configured. Analysis history persistence is disabled.")
            return
        try:
            self.client = AsyncIOMotorClient(
                settings.mongodb_uri,
                serverSelectionTimeoutMS=5000,
            )
            await self.client.admin.command("ping")
            self.db = self.client[settings.mongodb_db_name]
            await self.db.analyses.create_index("analysis_id", unique=True)
            await self.db.analyses.create_index([("created_at", -1)])
            logger.info("Connected to MongoDB Atlas database '%s'.", settings.mongodb_db_name)
        except Exception as exc:
            logger.error("Failed to connect to MongoDB Atlas: %s", exc)
            self.client = None
            self.db = None

    async def close(self) -> None:
        if self.client is not None:
            self.client.close()
            self.client = None
            self.db = None

    async def save_analysis(self, report: AnalysisReport) -> bool:
        if self.db is None:
            return False
        doc = report.model_dump()
        doc["saved_to_history"] = True
        try:
            await self.db.analyses.replace_one(
                {"analysis_id": report.analysis_id},
                doc,
                upsert=True,
            )
            return True
        except Exception as exc:
            logger.error("Failed to save analysis %s: %s", report.analysis_id, exc)
            return False

    async def list_history(self, limit: int = 50, skip: int = 0) -> Tuple[List[HistorySummary], int]:
        if self.db is None:
            return [], 0
        collection = self.db.analyses
        total = await collection.count_documents({})
        projection = {
            "_id": 0,
            "analysis_id": 1,
            "title": 1,
            "input_type": 1,
            "source_url": 1,
            "created_at": 1,
            "overall_verdict": 1,
            "overall_assessment": 1,
            "stats": 1,
        }
        cursor = collection.find({}, projection).sort("created_at", -1).skip(skip).limit(limit)
        docs = await cursor.to_list(length=limit)
        return [HistorySummary(**doc) for doc in docs], total

    async def get_analysis(self, analysis_id: str) -> Optional[AnalysisReport]:
        if self.db is None:
            return None
        doc = await self.db.analyses.find_one({"analysis_id": analysis_id}, {"_id": 0})
        if not doc:
            return None
        return AnalysisReport(**doc)

    async def delete_analysis(self, analysis_id: str) -> bool:
        if self.db is None:
            return False
        result = await self.db.analyses.delete_one({"analysis_id": analysis_id})
        return result.deleted_count > 0


db_manager = MongoDBManager()
