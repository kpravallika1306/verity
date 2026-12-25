from fastapi import APIRouter, HTTPException, Query, status

from app.database.mongodb import db_manager
from app.models.schemas import AnalysisReport, DeleteResponse, HistoryListResponse

router = APIRouter(prefix="/api/history", tags=["History"])


@router.get("", response_model=HistoryListResponse)
async def get_analysis_history(
    limit: int = Query(default=50, ge=1, le=100),
    skip: int = Query(default=0, ge=0),
) -> HistoryListResponse:
    items, total = await db_manager.list_history(limit=limit, skip=skip)
    return HistoryListResponse(items=items, total=total)


@router.get("/{analysis_id}", response_model=AnalysisReport)
async def get_analysis_by_id(analysis_id: str) -> AnalysisReport:
    if not db_manager.is_connected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="MongoDB Atlas is not connected.",
        )
    report = await db_manager.get_analysis(analysis_id)
    if not report:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Analysis report '{analysis_id}' was not found.",
        )
    return report


@router.delete("/{analysis_id}", response_model=DeleteResponse)
async def delete_analysis_by_id(analysis_id: str) -> DeleteResponse:
    if not db_manager.is_connected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="MongoDB Atlas is not connected.",
        )
    deleted = await db_manager.delete_analysis(analysis_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Analysis report '{analysis_id}' was not found.",
        )
    return DeleteResponse(deleted=True, analysis_id=analysis_id)
