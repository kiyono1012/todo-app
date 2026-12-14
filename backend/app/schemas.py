from datetime import date
from enum import Enum
import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

_DUE_DATE_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}$")


class TaskStatus(str, Enum):
    """タスクのステータス。"""

    TODO = "todo"
    IN_PROGRESS = "in_progress"
    DONE = "done"


class TaskInput(BaseModel):
    """タスク新規登録・編集用リクエストボディ。"""

    model_config = ConfigDict(extra="ignore")

    title: str = Field(
        ...,
        description="タスク名（前後空白を除去後 1〜100 文字）",
        examples=["設計書レビュー"],
    )
    description: str = Field(
        default="",
        max_length=1000,
        description="説明（0〜1000 文字）",
        examples=["API仕様の確認"],
    )
    assignee: str = Field(
        default="",
        description="担当者（前後空白を除去後 0〜50 文字）",
        examples=["山田"],
    )
    due_date: str | None = Field(
        default=None,
        description="期限（YYYY-MM-DD 形式）",
        examples=["2026-12-31"],
    )
    status: TaskStatus = Field(
        default=TaskStatus.TODO,
        description="ステータス（todo / in_progress / done）",
    )

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 1:
            raise ValueError("タスク名は1文字以上で入力してください")
        if len(stripped) > 100:
            raise ValueError("タスク名は100文字以内で入力してください")
        return stripped

    @field_validator("assignee")
    @classmethod
    def validate_assignee(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) > 50:
            raise ValueError("担当者は50文字以内で入力してください")
        return stripped

    @field_validator("due_date")
    @classmethod
    def validate_due_date(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if not _DUE_DATE_PATTERN.fullmatch(value):
            raise ValueError("期限はYYYY-MM-DD形式で入力してください")
        try:
            date.fromisoformat(value)
        except ValueError as exc:
            raise ValueError("期限に有効な日付を入力してください") from exc
        return value


class TaskStatusUpdate(BaseModel):
    """タスクステータス変更用リクエストボディ。"""

    model_config = ConfigDict(extra="ignore")

    status: TaskStatus = Field(
        ...,
        description="変更後のステータス（todo / in_progress / done）",
        examples=["in_progress"],
    )


class TaskResponse(BaseModel):
    """タスクレスポンスモデル。"""

    id: int = Field(..., description="タスクID", examples=[1])
    title: str = Field(..., description="タスク名", examples=["設計書レビュー"])
    description: str = Field(..., description="説明", examples=["API仕様の確認"])
    assignee: str = Field(..., description="担当者", examples=["山田"])
    due_date: str | None = Field(
        ...,
        description="期限（YYYY-MM-DD 形式）",
        examples=["2026-12-31"],
    )
    status: TaskStatus = Field(..., description="ステータス", examples=["todo"])
    created_at: str = Field(
        ...,
        description="登録日時（ISO 8601・UTC）",
        examples=["2026-12-14T06:00:00Z"],
    )
    updated_at: str = Field(
        ...,
        description="更新日時（ISO 8601・UTC）",
        examples=["2026-12-14T06:00:00Z"],
    )


class HealthResponse(BaseModel):
    """ヘルスチェックレスポンス。"""

    status: Literal["ok"] = "ok"


class ErrorResponse(BaseModel):
    """エラーレスポンス。"""

    detail: str
