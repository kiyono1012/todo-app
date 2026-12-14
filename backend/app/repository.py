from datetime import datetime, timezone
import sqlite3
from typing import Any

from app.database import Database
from app.schemas import TaskInput, TaskStatus


def _utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _escape_like(value: str) -> str:
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "title": row["title"],
        "description": row["description"],
        "assignee": row["assignee"],
        "due_date": row["due_date"],
        "status": row["status"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


class TaskRepository:
    """タスクの永続化操作を担当するリポジトリ。"""

    def __init__(self, db: Database) -> None:
        self._db = db

    def list_tasks(
        self,
        *,
        status: TaskStatus | None = None,
        q: str | None = None,
    ) -> list[dict[str, Any]]:
        conditions: list[str] = []
        params: list[Any] = []

        if status is not None:
            conditions.append("status = ?")
            params.append(status.value)

        if q is not None and q != "":
            pattern = f"%{_escape_like(q.lower())}%"
            conditions.append(
                "(LOWER(title) LIKE ? ESCAPE '\\' "
                "OR LOWER(description) LIKE ? ESCAPE '\\' "
                "OR LOWER(assignee) LIKE ? ESCAPE '\\')"
            )
            params.extend([pattern, pattern, pattern])

        sql = (
            "SELECT id, title, description, assignee, due_date, status, "
            "created_at, updated_at FROM tasks"
        )
        if conditions:
            sql += " WHERE " + " AND ".join(conditions)
        sql += " ORDER BY created_at DESC, id DESC"

        with self._db.connect() as conn:
            rows = conn.execute(sql, params).fetchall()
        return [_row_to_dict(row) for row in rows]

    def get_task(self, task_id: int) -> dict[str, Any] | None:
        sql = (
            "SELECT id, title, description, assignee, due_date, status, "
            "created_at, updated_at FROM tasks WHERE id = ?"
        )
        with self._db.connect() as conn:
            row = conn.execute(sql, (task_id,)).fetchone()
        return _row_to_dict(row) if row is not None else None

    def create_task(self, data: TaskInput) -> dict[str, Any]:
        now = _utc_now()
        sql = (
            "INSERT INTO tasks (title, description, assignee, due_date, status, "
            "created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
        )
        with self._db.connect() as conn:
            cursor = conn.execute(
                sql,
                (
                    data.title,
                    data.description,
                    data.assignee,
                    data.due_date,
                    data.status.value,
                    now,
                    now,
                ),
            )
            task_id = cursor.lastrowid
            row = conn.execute(
                "SELECT id, title, description, assignee, due_date, status, "
                "created_at, updated_at FROM tasks WHERE id = ?",
                (task_id,),
            ).fetchone()
        assert row is not None
        return _row_to_dict(row)

    def update_task(self, task_id: int, data: TaskInput) -> dict[str, Any] | None:
        now = _utc_now()
        sql = (
            "UPDATE tasks SET title = ?, description = ?, assignee = ?, "
            "due_date = ?, status = ?, updated_at = ? WHERE id = ?"
        )
        with self._db.connect() as conn:
            cursor = conn.execute(
                sql,
                (
                    data.title,
                    data.description,
                    data.assignee,
                    data.due_date,
                    data.status.value,
                    now,
                    task_id,
                ),
            )
            if cursor.rowcount == 0:
                return None
            row = conn.execute(
                "SELECT id, title, description, assignee, due_date, status, "
                "created_at, updated_at FROM tasks WHERE id = ?",
                (task_id,),
            ).fetchone()
        return _row_to_dict(row) if row is not None else None

    def update_task_status(
        self, task_id: int, status: TaskStatus
    ) -> dict[str, Any] | None:
        now = _utc_now()
        sql = "UPDATE tasks SET status = ?, updated_at = ? WHERE id = ?"
        with self._db.connect() as conn:
            cursor = conn.execute(sql, (status.value, now, task_id))
            if cursor.rowcount == 0:
                return None
            row = conn.execute(
                "SELECT id, title, description, assignee, due_date, status, "
                "created_at, updated_at FROM tasks WHERE id = ?",
                (task_id,),
            ).fetchone()
        return _row_to_dict(row) if row is not None else None

    def delete_task(self, task_id: int) -> bool:
        with self._db.connect() as conn:
            cursor = conn.execute("DELETE FROM tasks WHERE id = ?", (task_id,))
        return cursor.rowcount > 0
