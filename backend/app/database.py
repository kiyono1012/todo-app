from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
import sqlite3

CREATE_TASKS_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    assignee TEXT NOT NULL DEFAULT '',
    due_date TEXT,
    status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
)
"""

CREATE_TASKS_INDEX_SQL = """
CREATE INDEX IF NOT EXISTS idx_tasks_created_at_id
ON tasks (created_at DESC, id DESC)
"""


class Database:
    """SQLite データベース接続とスキーマ初期化を管理するクラス。"""

    def __init__(self, database_path: str) -> None:
        self.database_path = database_path
        self._memory_conn: sqlite3.Connection | None = None

        if database_path == ":memory:":
            conn = sqlite3.connect(":memory:", check_same_thread=False)
            conn.row_factory = sqlite3.Row
            self._memory_conn = conn
        else:
            path = Path(database_path)
            if path.parent and str(path.parent) != ".":
                path.parent.mkdir(parents=True, exist_ok=True)

        self.initialize()

    @contextmanager
    def connect(self) -> Iterator[sqlite3.Connection]:
        if self._memory_conn is not None:
            conn = self._memory_conn
            try:
                yield conn
                conn.commit()
            except Exception:
                conn.rollback()
                raise
            return

        conn = sqlite3.connect(
            self.database_path,
            timeout=30.0,
            check_same_thread=False,
        )
        conn.row_factory = sqlite3.Row
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def initialize(self) -> None:
        with self.connect() as conn:
            conn.execute(CREATE_TASKS_TABLE_SQL)
            conn.execute(CREATE_TASKS_INDEX_SQL)
