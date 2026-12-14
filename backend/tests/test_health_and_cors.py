"""ヘルスチェック・CORS・DB 独立性のテスト。"""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import create_app


def test_health_check_returns_ok(client: TestClient) -> None:
    """GET /api/health が 200 と {"status": "ok"} を返すこと。"""
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


@pytest.mark.parametrize(
    "origin",
    [
        "http://localhost:5173",
        "http://localhost:8080",
    ],
)
def test_cors_allows_configured_origins(client: TestClient, origin: str) -> None:
    """仕様で許可されたオリジンに対して CORS ヘッダーが返ること。"""
    response = client.options(
        "/api/tasks",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        },
    )
    assert response.status_code in (200, 204)
    assert response.headers.get("access-control-allow-origin") == origin


def test_create_app_uses_isolated_databases(tmp_path: Path) -> None:
    """create_app に異なる DB パスを渡すとデータが完全に独立すること。"""
    app_a = create_app(str(tmp_path / "db_a.db"))
    app_b = create_app(str(tmp_path / "db_b.db"))

    with TestClient(app_a) as client_a, TestClient(app_b) as client_b:
        res = client_a.post("/api/tasks", json={"title": "DB A のタスク"})
        assert res.status_code == 201

        assert len(client_a.get("/api/tasks").json()) == 1
        assert client_b.get("/api/tasks").json() == []
