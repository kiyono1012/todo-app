"""タスク API 異常系（404 / 422 バリデーション）テスト。"""

from __future__ import annotations

import re
from typing import Any, Callable

import pytest
from fastapi.testclient import TestClient

NOT_FOUND_BODY = {"detail": "タスクが見つかりません"}
_JAPANESE_PATTERN = re.compile(r"[ぁ-んァ-ヶ一-龥]")


def assert_fastapi_422(response: Any, expected_field: str | None = None) -> None:
    """レスポンスが FastAPI 標準の 422 エラー形式かつ日本語 msg であることを検証する。"""
    assert response.status_code == 422, response.text
    body = response.json()
    assert isinstance(body, dict)
    assert "detail" in body
    assert isinstance(body["detail"], list)
    assert len(body["detail"]) > 0

    for item in body["detail"]:
        assert isinstance(item, dict)
        assert "loc" in item and isinstance(item["loc"], list) and len(item["loc"]) > 0
        assert "msg" in item and isinstance(item["msg"], str)
        assert _JAPANESE_PATTERN.search(item["msg"]), (
            f"422 の msg が日本語ではありません: {item['msg']!r}"
        )
        assert "type" in item and isinstance(item["type"], str)

    if expected_field is not None:
        loc_tails = [item["loc"][-1] for item in body["detail"]]
        assert expected_field in loc_tails, (
            f"期待したフィールド {expected_field!r} が loc 末尾に含まれません: {loc_tails}"
        )


# ---------------------------------------------------------------------------
# POST /api/tasks 異常系
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("payload", "expected_field"),
    [
        ({}, "title"),
        ({"title": None}, "title"),
        ({"title": ""}, "title"),
        ({"title": "   "}, "title"),
        ({"title": "\t\n  "}, "title"),
        ({"title": "a" * 101}, "title"),
        ({"title": "正常タイトル", "description": "d" * 1001}, "description"),
        ({"title": "正常タイトル", "assignee": "a" * 51}, "assignee"),
        ({"title": "正常タイトル", "due_date": "2026/12/31"}, "due_date"),
        ({"title": "正常タイトル", "due_date": "2026-13-01"}, "due_date"),
        ({"title": "正常タイトル", "due_date": "2026-02-30"}, "due_date"),
        ({"title": "正常タイトル", "due_date": "not-a-date"}, "due_date"),
        ({"title": "正常タイトル", "due_date": ""}, "due_date"),
        ({"title": "正常タイトル", "status": "invalid"}, "status"),
        ({"title": "正常タイトル", "status": "TODO"}, "status"),
        ({"title": "正常タイトル", "status": ""}, "status"),
    ],
)
def test_create_task_validation_errors(
    client: TestClient, payload: dict[str, Any], expected_field: str
) -> None:
    """POST /api/tasks の入力チェック違反が 422（FastAPI 標準形式）を返すこと。"""
    response = client.post("/api/tasks", json=payload)
    assert_fastapi_422(response, expected_field=expected_field)


def test_create_task_malformed_json_returns_422(client: TestClient) -> None:
    """不正な JSON ボディで 422 が返ること。"""
    response = client.post(
        "/api/tasks",
        content="{invalid json",
        headers={"Content-Type": "application/json"},
    )
    assert_fastapi_422(response)


# ---------------------------------------------------------------------------
# GET /api/tasks 異常系
# ---------------------------------------------------------------------------


@pytest.mark.parametrize("invalid_status", ["invalid", "TODO", "completed"])
def test_list_tasks_invalid_status_query_returns_422(
    client: TestClient, invalid_status: str
) -> None:
    """GET /api/tasks に不正な status クエリを渡すと 422 が返ること。"""
    response = client.get("/api/tasks", params={"status": invalid_status})
    assert_fastapi_422(response, expected_field="status")


# ---------------------------------------------------------------------------
# GET /api/tasks/{id} 異常系
# ---------------------------------------------------------------------------


def test_get_task_not_found_returns_404(client: TestClient) -> None:
    """存在しない ID の詳細取得が 404 と規定メッセージを返すこと。"""
    response = client.get("/api/tasks/99999")
    assert response.status_code == 404
    assert response.json() == NOT_FOUND_BODY


@pytest.mark.parametrize("bad_id", ["abc", "1.5"])
def test_get_task_non_integer_id_returns_422(client: TestClient, bad_id: str) -> None:
    """非整数 ID の詳細取得が 422 を返すこと。"""
    response = client.get(f"/api/tasks/{bad_id}")
    assert_fastapi_422(response)


# ---------------------------------------------------------------------------
# PUT /api/tasks/{id} 異常系
# ---------------------------------------------------------------------------


def test_update_task_not_found_returns_404(client: TestClient) -> None:
    """存在しない ID の編集が 404 を返すこと。"""
    response = client.put("/api/tasks/99999", json={"title": "更新試行"})
    assert response.status_code == 404
    assert response.json() == NOT_FOUND_BODY


@pytest.mark.parametrize("bad_id", ["abc", "1.5"])
def test_update_task_non_integer_id_returns_422(client: TestClient, bad_id: str) -> None:
    """非整数 ID の編集が 422 を返すこと。"""
    response = client.put(f"/api/tasks/{bad_id}", json={"title": "更新試行"})
    assert_fastapi_422(response)


@pytest.mark.parametrize(
    ("payload", "expected_field"),
    [
        ({}, "title"),
        ({"title": "   "}, "title"),
        ({"title": "a" * 101}, "title"),
        ({"title": "正常", "description": "d" * 1001}, "description"),
        ({"title": "正常", "assignee": "a" * 51}, "assignee"),
        ({"title": "正常", "due_date": "2026-02-30"}, "due_date"),
        ({"title": "正常", "status": "unknown"}, "status"),
    ],
)
def test_update_task_validation_errors_keep_existing_record(
    client: TestClient,
    create_task: Callable[..., dict[str, Any]],
    payload: dict[str, Any],
    expected_field: str,
) -> None:
    """PUT の入力チェック違反が 422 を返し、既存データが変更されないこと。"""
    created = create_task(title="変更されないタスク", status="todo")

    response = client.put(f"/api/tasks/{created['id']}", json=payload)
    assert_fastapi_422(response, expected_field=expected_field)

    # 既存データが壊れていないことを確認
    fetched = client.get(f"/api/tasks/{created['id']}")
    assert fetched.status_code == 200
    assert fetched.json() == created


# ---------------------------------------------------------------------------
# PATCH /api/tasks/{id}/status 異常系
# ---------------------------------------------------------------------------


def test_patch_status_not_found_returns_404(client: TestClient) -> None:
    """存在しない ID のステータス変更が 404 を返すこと。"""
    response = client.patch("/api/tasks/99999/status", json={"status": "done"})
    assert response.status_code == 404
    assert response.json() == NOT_FOUND_BODY


@pytest.mark.parametrize("bad_id", ["abc", "1.5"])
def test_patch_status_non_integer_id_returns_422(
    client: TestClient, bad_id: str
) -> None:
    """非整数 ID のステータス変更が 422 を返すこと。"""
    response = client.patch(f"/api/tasks/{bad_id}/status", json={"status": "done"})
    assert_fastapi_422(response)


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"status": None},
        {"status": ""},
        {"status": "unknown"},
        {"status": "DONE"},
    ],
)
def test_patch_status_validation_errors_keep_existing_record(
    client: TestClient,
    create_task: Callable[..., dict[str, Any]],
    payload: dict[str, Any],
) -> None:
    """PATCH /api/tasks/{id}/status の不正値が 422 を返し、既存ステータスが維持されること。"""
    created = create_task(title="ステータス保護テスト", status="todo")

    response = client.patch(f"/api/tasks/{created['id']}/status", json=payload)
    assert_fastapi_422(response, expected_field="status")

    fetched = client.get(f"/api/tasks/{created['id']}")
    assert fetched.status_code == 200
    assert fetched.json()["status"] == "todo"


# ---------------------------------------------------------------------------
# DELETE /api/tasks/{id} 異常系
# ---------------------------------------------------------------------------


def test_delete_task_not_found_returns_404(client: TestClient) -> None:
    """存在しない ID の削除が 404 を返すこと。"""
    response = client.delete("/api/tasks/99999")
    assert response.status_code == 404
    assert response.json() == NOT_FOUND_BODY


def test_delete_task_twice_returns_404_on_second_call(
    client: TestClient, create_task: Callable[..., dict[str, Any]]
) -> None:
    """同じ ID を 2 回削除すると 2 回目は 404 を返すこと。"""
    created = create_task(title="二重削除テスト")

    first = client.delete(f"/api/tasks/{created['id']}")
    assert first.status_code == 204

    second = client.delete(f"/api/tasks/{created['id']}")
    assert second.status_code == 404
    assert second.json() == NOT_FOUND_BODY


@pytest.mark.parametrize("bad_id", ["abc", "1.5"])
def test_delete_task_non_integer_id_returns_422(client: TestClient, bad_id: str) -> None:
    """非整数 ID の削除が 422 を返すこと。"""
    response = client.delete(f"/api/tasks/{bad_id}")
    assert_fastapi_422(response)
