"""タスク API 正常系・CRUD・検索・境界値テスト。"""

from __future__ import annotations

import time
from datetime import datetime, timezone
from typing import Any, Callable

import pytest
from fastapi.testclient import TestClient

EXPECTED_TASK_KEYS = {
    "id",
    "title",
    "description",
    "assignee",
    "due_date",
    "status",
    "created_at",
    "updated_at",
}


def assert_iso8601_utc(value: Any) -> datetime:
    """値が ISO 8601 かつ UTC の日時文字列であることを検証する。"""
    assert isinstance(value, str), f"日時が文字列ではありません: {value!r}"
    assert value.endswith("Z") or value.endswith("+00:00"), (
        f"UTC 表記ではありません: {value!r}"
    )
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    assert parsed.tzinfo == timezone.utc
    return parsed


# ---------------------------------------------------------------------------
# POST /api/tasks（新規登録）
# ---------------------------------------------------------------------------


def test_create_task_with_all_fields(client: TestClient) -> None:
    """全項目を指定してタスクを新規登録できること。"""
    payload = {
        "title": "設計書レビュー",
        "description": "API仕様の確認",
        "assignee": "山田",
        "due_date": "2026-12-31",
        "status": "in_progress",
    }
    response = client.post("/api/tasks", json=payload)
    assert response.status_code == 201

    data = response.json()
    assert set(data.keys()) == EXPECTED_TASK_KEYS
    assert isinstance(data["id"], int) and data["id"] > 0
    assert data["title"] == "設計書レビュー"
    assert data["description"] == "API仕様の確認"
    assert data["assignee"] == "山田"
    assert data["due_date"] == "2026-12-31"
    assert data["status"] == "in_progress"
    assert_iso8601_utc(data["created_at"])
    assert_iso8601_utc(data["updated_at"])
    assert data["created_at"] == data["updated_at"]


def test_create_task_with_only_required_title_uses_defaults(client: TestClient) -> None:
    """必須の title のみ指定した場合、任意項目がデフォルト値で登録されること。"""
    response = client.post("/api/tasks", json={"title": "最小タスク"})
    assert response.status_code == 201

    data = response.json()
    assert data["title"] == "最小タスク"
    assert data["description"] == ""
    assert data["assignee"] == ""
    assert data["due_date"] is None
    assert data["status"] == "todo"
    assert data["created_at"] == data["updated_at"]


def test_create_task_trims_title_and_assignee_whitespace(client: TestClient) -> None:
    """title と assignee の前後空白が除去されて保存されること。"""
    response = client.post(
        "/api/tasks",
        json={
            "title": "  前後空白付きタイトル\t\n ",
            "assignee": "  佐藤 太郎  ",
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["title"] == "前後空白付きタイトル"
    assert data["assignee"] == "佐藤 太郎"


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("title", "あ"),
        ("title", "a" * 100),
        ("title", f"  {'b' * 100}  "),
        ("description", ""),
        ("description", "説" * 1000),
        ("assignee", ""),
        ("assignee", "担" * 50),
        ("assignee", f"  {'c' * 50}  "),
        ("due_date", None),
        ("due_date", "2024-02-29"),
        ("status", "todo"),
        ("status", "in_progress"),
        ("status", "done"),
    ],
)
def test_create_task_boundary_valid_values(
    client: TestClient, field: str, value: Any
) -> None:
    """仕様の境界値（1/100文字、0/1000文字、0/50文字、うるう年、全ステータス）が受け付けられること。"""
    payload: dict[str, Any] = {"title": "標準タイトル"}
    payload[field] = value
    response = client.post("/api/tasks", json=payload)
    assert response.status_code == 201, response.text

    expected = value.strip() if field in ("title", "assignee") and isinstance(value, str) else value
    assert response.json()[field] == expected


def test_create_task_ignores_undefined_fields(client: TestClient) -> None:
    """未定義フィールドやサーバー自動設定項目は無視されて 201 で登録されること。"""
    response = client.post(
        "/api/tasks",
        json={
            "title": "未定義フィールド付き",
            "id": 9999,
            "created_at": "2000-01-01T00:00:00Z",
            "updated_at": "2000-01-01T00:00:00Z",
            "unknown_field": "ignored",
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert set(data.keys()) == EXPECTED_TASK_KEYS
    assert data["id"] != 9999
    assert data["created_at"] != "2000-01-01T00:00:00Z"


# ---------------------------------------------------------------------------
# GET /api/tasks（一覧・並び順・絞り込み・検索）
# ---------------------------------------------------------------------------


def test_list_tasks_empty_initially(client: TestClient) -> None:
    """初期状態でタスク一覧が空配列を返すこと。"""
    response = client.get("/api/tasks")
    assert response.status_code == 200
    assert response.json() == []


def test_list_tasks_ordered_newest_first(
    client: TestClient, create_task: Callable[..., dict[str, Any]]
) -> None:
    """タスク一覧が created_at 降順（同時刻は id 降順）＝新しい順で返ること。"""
    t1 = create_task(title="1番目")
    t2 = create_task(title="2番目")
    t3 = create_task(title="3番目")

    response = client.get("/api/tasks")
    assert response.status_code == 200
    items = response.json()
    assert [item["id"] for item in items] == [t3["id"], t2["id"], t1["id"]]


@pytest.mark.parametrize("target_status", ["todo", "in_progress", "done"])
def test_list_tasks_filter_by_status(
    client: TestClient,
    create_task: Callable[..., dict[str, Any]],
    target_status: str,
) -> None:
    """status クエリパラメータで該当ステータスのタスクのみ絞り込めること。"""
    create_task(title="未着手タスク", status="todo")
    create_task(title="進行中タスク", status="in_progress")
    create_task(title="完了タスク", status="done")

    response = client.get("/api/tasks", params={"status": target_status})
    assert response.status_code == 200
    items = response.json()
    assert len(items) == 1
    assert items[0]["status"] == target_status


def test_list_tasks_search_q_matches_title_description_assignee_case_insensitive(
    client: TestClient, create_task: Callable[..., dict[str, Any]]
) -> None:
    """q クエリパラメータが title / description / assignee に大文字小文字無視で部分一致すること。"""
    t_title = create_task(title="FastAPI 設計", description="概要", assignee="佐藤")
    t_desc = create_task(title="画面実装", description="React Router の導入", assignee="鈴木")
    t_assignee = create_task(title="テスト", description="単体テスト", assignee="Alice Tanaka")

    res_title = client.get("/api/tasks", params={"q": "fastapi"})
    assert res_title.status_code == 200
    assert [t["id"] for t in res_title.json()] == [t_title["id"]]

    res_desc = client.get("/api/tasks", params={"q": "ROUTER"})
    assert res_desc.status_code == 200
    assert [t["id"] for t in res_desc.json()] == [t_desc["id"]]

    res_assignee = client.get("/api/tasks", params={"q": "alice"})
    assert res_assignee.status_code == 200
    assert [t["id"] for t in res_assignee.json()] == [t_assignee["id"]]

    res_none = client.get("/api/tasks", params={"q": "存在しないキーワード"})
    assert res_none.status_code == 200
    assert res_none.json() == []


def test_list_tasks_combined_status_and_q_filter(
    client: TestClient, create_task: Callable[..., dict[str, Any]]
) -> None:
    """status と q を同時に指定した場合、AND 条件で絞り込まれること。"""
    create_task(title="API実装", status="todo")
    target = create_task(title="APIレビュー", status="in_progress")
    create_task(title="UI実装", status="in_progress")

    response = client.get("/api/tasks", params={"status": "in_progress", "q": "api"})
    assert response.status_code == 200
    items = response.json()
    assert [t["id"] for t in items] == [target["id"]]


# ---------------------------------------------------------------------------
# GET /api/tasks/{id}（詳細）
# ---------------------------------------------------------------------------


def test_get_task_detail(
    client: TestClient, create_task: Callable[..., dict[str, Any]]
) -> None:
    """存在する ID でタスク詳細を取得できること。"""
    created = create_task(
        title="詳細確認タスク",
        description="詳細な説明文",
        assignee="高橋",
        due_date="2027-01-15",
        status="done",
    )

    response = client.get(f"/api/tasks/{created['id']}")
    assert response.status_code == 200
    assert response.json() == created


# ---------------------------------------------------------------------------
# PUT /api/tasks/{id}（全項目置換編集）
# ---------------------------------------------------------------------------


def test_update_task_replaces_all_fields_and_preserves_created_at(
    client: TestClient, create_task: Callable[..., dict[str, Any]]
) -> None:
    """PUT で全項目を更新でき、id/created_at は不変、updated_at は更新されること。"""
    created = create_task(
        title="更新前",
        description="更新前の説明",
        assignee="旧担当",
        due_date="2026-12-01",
        status="todo",
    )

    # 秒精度タイムスタンプ実装でも updated_at の変化を確実に検知する
    time.sleep(1.05)

    update_payload = {
        "title": "  更新後タイトル  ",
        "description": "更新後の説明",
        "assignee": "  新担当  ",
        "due_date": "2027-03-31",
        "status": "done",
        "extra_ignored": "should be ignored",
    }
    response = client.put(f"/api/tasks/{created['id']}", json=update_payload)
    assert response.status_code == 200

    updated = response.json()
    assert set(updated.keys()) == EXPECTED_TASK_KEYS
    assert updated["id"] == created["id"]
    assert updated["title"] == "更新後タイトル"
    assert updated["description"] == "更新後の説明"
    assert updated["assignee"] == "新担当"
    assert updated["due_date"] == "2027-03-31"
    assert updated["status"] == "done"
    assert updated["created_at"] == created["created_at"]
    assert assert_iso8601_utc(updated["updated_at"]) > assert_iso8601_utc(
        created["created_at"]
    )

    # GET でも永続化されていることを確認
    fetched = client.get(f"/api/tasks/{created['id']}")
    assert fetched.status_code == 200
    assert fetched.json() == updated


def test_update_task_omitted_optional_fields_reset_to_defaults(
    client: TestClient, create_task: Callable[..., dict[str, Any]]
) -> None:
    """PUT で任意項目を省略した場合、デフォルト値で置換されること。"""
    created = create_task(
        title="元のタスク",
        description="元の説明",
        assignee="元の担当者",
        due_date="2026-12-31",
        status="done",
    )

    response = client.put(f"/api/tasks/{created['id']}", json={"title": "置換後タイトル"})
    assert response.status_code == 200

    updated = response.json()
    assert updated["id"] == created["id"]
    assert updated["title"] == "置換後タイトル"
    assert updated["description"] == ""
    assert updated["assignee"] == ""
    assert updated["due_date"] is None
    assert updated["status"] == "todo"
    assert updated["created_at"] == created["created_at"]


# ---------------------------------------------------------------------------
# PATCH /api/tasks/{id}/status（ステータス変更）
# ---------------------------------------------------------------------------


def test_patch_task_status_transitions_and_preserves_other_fields(
    client: TestClient, create_task: Callable[..., dict[str, Any]]
) -> None:
    """PATCH /api/tasks/{id}/status でステータスのみ更新され、updated_at が更新されること。"""
    created = create_task(
        title="ステータス遷移テスト",
        description="変更されない説明",
        assignee="伊藤",
        due_date="2026-12-20",
        status="todo",
    )

    time.sleep(1.05)

    for next_status in ("in_progress", "done", "todo"):
        response = client.patch(
            f"/api/tasks/{created['id']}/status",
            json={"status": next_status},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == created["id"]
        assert data["status"] == next_status
        assert data["title"] == created["title"]
        assert data["description"] == created["description"]
        assert data["assignee"] == created["assignee"]
        assert data["due_date"] == created["due_date"]
        assert data["created_at"] == created["created_at"]
        assert assert_iso8601_utc(data["updated_at"]) > assert_iso8601_utc(
            created["created_at"]
        )


# ---------------------------------------------------------------------------
# DELETE /api/tasks/{id}（削除）
# ---------------------------------------------------------------------------


def test_delete_task_returns_204_and_removes_only_target(
    client: TestClient, create_task: Callable[..., dict[str, Any]]
) -> None:
    """DELETE が 204（ボディなし）を返し、対象タスクのみ削除されること。"""
    target = create_task(title="削除対象")
    remaining = create_task(title="残すタスク")

    response = client.delete(f"/api/tasks/{target['id']}")
    assert response.status_code == 204
    assert response.content == b""

    # 削除後の詳細取得は 404
    after_get = client.get(f"/api/tasks/{target['id']}")
    assert after_get.status_code == 404
    assert after_get.json() == {"detail": "タスクが見つかりません"}

    # 一覧からは削除対象のみ消えていること
    items = client.get("/api/tasks").json()
    assert [t["id"] for t in items] == [remaining["id"]]


# ---------------------------------------------------------------------------
# CRUD 一連シナリオ
# ---------------------------------------------------------------------------


def test_full_crud_lifecycle(client: TestClient) -> None:
    """登録 → 一覧 → 詳細 → 編集 → ステータス変更 → 削除 → 404 の一連の CRUD が動作すること。"""
    # 1. 新規登録
    res_create = client.post(
        "/api/tasks",
        json={
            "title": "CRUD検証タスク",
            "description": "初期説明",
            "assignee": "田中",
            "due_date": "2026-12-25",
            "status": "todo",
        },
    )
    assert res_create.status_code == 201
    task = res_create.json()
    task_id = task["id"]

    # 2. 一覧確認
    res_list = client.get("/api/tasks")
    assert res_list.status_code == 200
    assert any(t["id"] == task_id for t in res_list.json())

    # 3. 詳細確認
    res_get = client.get(f"/api/tasks/{task_id}")
    assert res_get.status_code == 200
    assert res_get.json()["title"] == "CRUD検証タスク"

    # 4. 編集
    res_put = client.put(
        f"/api/tasks/{task_id}",
        json={
            "title": "CRUD検証タスク（更新済）",
            "description": "更新説明",
            "assignee": "鈴木",
            "due_date": "2026-12-30",
            "status": "in_progress",
        },
    )
    assert res_put.status_code == 200
    assert res_put.json()["title"] == "CRUD検証タスク（更新済）"

    # 5. ステータス変更
    res_patch = client.patch(f"/api/tasks/{task_id}/status", json={"status": "done"})
    assert res_patch.status_code == 200
    assert res_patch.json()["status"] == "done"

    # 6. 削除
    res_delete = client.delete(f"/api/tasks/{task_id}")
    assert res_delete.status_code == 204

    # 7. 削除後の参照は 404
    res_after = client.get(f"/api/tasks/{task_id}")
    assert res_after.status_code == 404
