import os
from pathlib import Path
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from backend.database import engine, Base
from backend.services.matcher import AccountingUnitMatcher
from backend.api.routes_jobs import router as jobs_router
from backend.api.routes_guide import router as guide_router
from backend.api.routes_settings import router as settings_router
from backend.api.websocket import manager

# Create SQLite tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Bank Statements Reconciliation API",
    description="نظام المطابقة والتحليل الذكي لكشوف الحسابات الحكومية المصرية (e-finance)",
    version="2.0.0"
)

# Enable CORS for local frontend dev
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize matcher at startup
@app.on_event("startup")
def startup_event():
    print("🚀 Initializing AccountingUnitMatcher...")
    AccountingUnitMatcher.get_instance()
    print("✅ AccountingUnitMatcher ready.")

# Register API routes
app.include_router(jobs_router)
app.include_router(guide_router)
app.include_router(settings_router)

# WebSocket endpoint for real-time progress
@app.websocket("/ws/jobs")
async def websocket_jobs(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            # Keep connection open and receive any ping/messages from client
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception:
        manager.disconnect(websocket)

# Serve frontend build if exists
FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if FRONTEND_DIST.exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="assets")

    @app.get("/")
    async def serve_index():
        return FileResponse(FRONTEND_DIST / "index.html")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        # Don't intercept API routes or docs or websocket
        if full_path.startswith("api") or full_path.startswith("docs") or full_path.startswith("openapi.json") or full_path.startswith("ws"):
            return None
        file_path = FRONTEND_DIST / full_path
        if file_path.is_file():
            return FileResponse(file_path)
        return FileResponse(FRONTEND_DIST / "index.html")
else:
    @app.get("/")
    def index():
        return {
            "status": "online",
            "message": "خادم المطابقة المحاسبية يعمل بنجاح. الواجهة الأمامية قيد التشغيل في منفذ 5173 أو قيد البناء.",
            "api_docs": "/docs"
        }
