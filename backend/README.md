# タスク管理 API バックエンド

Python 3.12 / FastAPI / Pydantic v2 / SQLite で実装されたタスク管理 Web アプリのバックエンド API です。共通仕様はリポジトリルートの `docs/API_SPEC.md` に準拠しています。

## ディレクトリ構成

- `app/main.py`: FastAPI アプリ生成ファクトリ `create_app(database_path)`・CORS・500 エラーハンドリング・既定 `app` インスタンス
- `app/database.py`: SQLite 接続管理・親ディレクトリおよび `tasks` テーブルの自動作成
- `app/schemas.py`: Pydantic v2 リクエスト / レスポンスモデルおよび入力バリデーション
- `app/repository.py`: SQLite に対するタスク CRUD クエリ実装
- `app/routers/tasks.py`: `/api/health` および `/api/tasks` 配下のエンドポイント定義
- `requirements.txt` / `requirements-dev.txt`: 本番・開発（テスト）用依存パッケージ
- `pyproject.toml`: `pytest` 設定（`pythonpath = ["."]`, `testpaths = ["tests"]`）
- `Dockerfile` / `.dockerignore`: コンテナ実行用設定

## ローカル起動手順

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

起動後、以下の URL で OpenAPI 仕様を確認できます。

- Swagger UI: `http://localhost:8000/docs`
- OpenAPI JSON: `http://localhost:8000/openapi.json`

## 環境変数

| 変数名 | 既定値 | 説明 |
|---|---|---|
| `DATABASE_PATH` | `data/tasks.db` | SQLite データベースファイルのパス（Docker では `/app/data/tasks.db`） |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:8080` | 許可するオリジン（カンマ区切り） |

## 実装上の補足（フロントエンド・テスト担当向け）

- `docs/API_SPEC.md` との仕様差異はありません。
- `POST /api/tasks` および `PUT /api/tasks/{id}` の入力チェック:
  - `title` と `assignee` は前後空白を除去した上で文字数制約（`title`: 1〜100 文字、`assignee`: 0〜50 文字）を検証し、除去後の値で保存します。
  - `due_date` は `YYYY-MM-DD` 形式かつ実在する日付（例: `2026-02-30` は 422）のみ許可します。空文字 `""` も 422 となります。
  - 未定義フィールドは無視します（`extra="ignore"`）。
  - 422 エラーは FastAPI 標準形式 `{"detail": [{"loc": [...], "msg": "...", "type": "..."}]}` で返却し、`msg` はすべて日本語メッセージに統一しています（例: `タスク名は必須です`、`タスク名は100文字以内で入力してください`、`期限は YYYY-MM-DD 形式で入力してください`、`ステータスが不正です`）。
- `GET /api/tasks` のキーワード検索（`q`）:
  - `title` / `description` / `assignee` に対して大文字小文字を無視した部分一致検索を行います。`%` や `_` などのワイルドカード文字はエスケープしてリテラル一致させます。
- テスト契約:
  - `app.main.create_app(database_path: str) -> FastAPI` は呼び出しごとに独立した DB（`app.state` 管理）を使用し、テーブルを即時作成するため ASGI lifespan を経由しないテストクライアントでもそのまま動作します。
  - テスト実行は `cd backend && pytest` で行えます（`backend/tests/` はテスト担当が管理）。

## Docker ビルド・起動

```bash
cd backend
docker build -t todo-backend .
docker run --rm -p 8000:8000 -v task-data:/app/data todo-backend
```
