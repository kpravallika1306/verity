from fastapi import APIRouter, HTTPException, status
from fastapi.responses import Response

from app.database.mongodb import db_manager
from app.models.schemas import AnalysisReport
from app.services.pdf_service import generate_pdf_report

router = APIRouter(prefix="/api/report", tags=["PDF Reports"])


@router.get("/{analysis_id}/pdf")
async def download_saved_pdf_report(analysis_id: str) -> Response:
    if not db_manager.is_connected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database unavailable to look up saved report.",
        )
    report = await db_manager.get_analysis(analysis_id)
    if not report:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Report '{analysis_id}' was not found.",
        )
    pdf_bytes = generate_pdf_report(report)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="VERITY-Report-{analysis_id}.pdf"'},
    )


@router.post("/pdf")
async def generate_pdf_from_report_payload(report: AnalysisReport) -> Response:
    pdf_bytes = generate_pdf_report(report)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="VERITY-Report-{report.analysis_id}.pdf"'},
    )
