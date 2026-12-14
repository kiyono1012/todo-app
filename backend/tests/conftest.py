"""バックエンド API テスト共通フィクスチャ。"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any, Callable, Iterator

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

# リポジトリルートから実行した場合でも `app` パッケージを解決できるようにする
BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import create_app  # noqa: E402


@pytest.fixture()
def app(tmp_path: Path) -> FastAPI:
    """テストごとに独立した SQLite DB を持つ FastAPI アプリを生成する。"""
    db_path = tmp_path / "test_tasks.db"
    return create_app(str(db_path))


@pytest.fixture()
def client(app: FastAPI) -> Iterator[TestClient]:
    """テスト用 HTTP クライアントを提供する。"""
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def create_task(client: TestClient) -> Callable[..., dict[str, Any]]:
    """テスト用タスクを作成するヘルパーフィクスチャ。"""

    def _create_task(**overrides: Any) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "title": "サンプルタスク",
            "description": "テスト用の説明",
            "assignee": "山田",
            "due_date": "2026-12-31",
            "status": "todo",
        }
        payload.update(overrides)
        response = client.post("/api/tasks", json=payload)
        assert response.status_code == 201, response.text
        return response.json()

    return _create_task
