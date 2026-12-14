import logging
import os

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.database import Database
from app.repository import TaskRepository
from app.routers.tasks import router as tasks_router

logger = logging.getLogger(__name__)

DEFAULT_CORS_ORIGINS = ["http://localhost:5173", "http://localhost:8080"]
INTERNAL_ERROR_DETAIL = "サーバー内部エラーが発生しました"


def _parse_cors_origins() -> list[str]:
    raw = os.getenv("CORS_ORIGINS", "")
    origins = [origin.strip() for origin in raw.split(",") if origin.strip()]
    return origins if origins else list(DEFAULT_CORS_ORIGINS)


def create_app(database_path: str) -> FastAPI:
    """指定された SQLite DB パスを使用する FastAPI アプリを生成する。"""
    application = FastAPI(
        title="タスク管理 API",
        version="1.0.0",
        description="タスク管理 Web アプリのバックエンド API（docs/API_SPEC.md 準拠）",
    )

    origins = _parse_cors_origins()
    application.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials="*" not in origins,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    db = Database(database_path)
    application.state.database_path = database_path
    application.state.db = db
    application.state.task_repository = TaskRepository(db)

    @application.exception_handler(Exception)
    async def unhandled_exception_handler(
        request: Request, exc: Exception
    ) -> JSONResponse:
        logger.exception("想定外エラーが発生しました: %s %s", request.method, request.url.path)
        return JSONResponse(
            status_code=500,
            content={"detail": INTERNAL_ERROR_DETAIL},
        )

    application.include_router(tasks_router)
    return application


app = create_app(os.getenv("DATABASE_PATH", "data/tasks.db"))
