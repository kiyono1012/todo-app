import logging
import os
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.database import Database
from app.repository import TaskRepository
from app.routers.tasks import router as tasks_router

logger = logging.getLogger(__name__)

DEFAULT_CORS_ORIGINS = ["http://localhost:5173", "http://localhost:8080"]
INTERNAL_ERROR_DETAIL = "サーバー内部エラーが発生しました"

_FIELD_LABELS: dict[str, str] = {
    "title": "タスク名",
    "description": "説明",
    "assignee": "担当者",
    "due_date": "期限",
    "status": "ステータス",
    "id": "タスクID",
    "q": "検索キーワード",
}


def _localize_validation_error(err: dict[str, Any]) -> dict[str, Any]:
    loc = list(err.get("loc", ()))
    err_type = str(err.get("type", ""))
    ctx = err.get("ctx") or {}
    raw_msg = str(err.get("msg", ""))

    field_key = str(loc[-1]) if loc else ""
    label = _FIELD_LABELS.get(field_key)

    if err_type == "value_error":
        if "error" in ctx and ctx["error"] is not None:
            msg = str(ctx["error"])
        else:
            msg = raw_msg.removeprefix("Value error, ")
    elif err_type == "missing":
        if loc == ["body"]:
            msg = "リクエストボディは必須です"
        elif label:
            msg = f"{label}は必須です"
        else:
            msg = "必須項目が入力されていません"
    elif err_type == "string_too_long":
        max_length = ctx.get("max_length")
        if label and max_length is not None:
            msg = f"{label}は{max_length}文字以内で入力してください"
        elif max_length is not None:
            msg = f"{max_length}文字以内で入力してください"
        else:
            msg = "文字数が上限を超えています"
    elif err_type == "string_too_short":
        min_length = ctx.get("min_length")
        if label and min_length is not None:
            msg = f"{label}は{min_length}文字以上で入力してください"
        else:
            msg = "文字数が不足しています"
    elif err_type == "enum":
        msg = f"{label}が不正です" if label else "指定された値が不正です"
    elif err_type in ("int_parsing", "int_type"):
        msg = f"{label}は整数で入力してください" if label else "整数で入力してください"
    elif err_type == "string_type":
        msg = f"{label}は文字列で入力してください" if label else "文字列で入力してください"
    elif err_type == "json_invalid":
        msg = "リクエストのJSON形式が不正です"
    elif err_type in ("model_type", "model_attributes_type", "dict_type"):
        msg = "リクエストボディはJSONオブジェクトで入力してください"
    else:
        msg = f"{label}の入力値が不正です" if label else "入力値が不正です"

    return {"loc": loc, "msg": msg, "type": err_type}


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

    @application.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        del request
        errors = [_localize_validation_error(err) for err in exc.errors()]
        return JSONResponse(status_code=422, content={"detail": errors})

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
