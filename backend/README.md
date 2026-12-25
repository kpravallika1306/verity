# VERITY Backend (FastAPI)

REST API backend powering VERITY's claim extraction, external evidence retrieval, AI comparison, MongoDB persistence, and PDF report export.

## Setup
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
```

## Run Locally
```bash
uvicorn app.main:app --reload --port 8000
```

## Run Tests
```bash
pytest -v
```
