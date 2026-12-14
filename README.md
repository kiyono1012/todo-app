# タスク管理Webアプリ

React（フロントエンド）+ FastAPI（バックエンド）+ SQLite（データベース）で構成したタスク管理Webアプリです。
Devin のマルチエージェント機能を使い、フロントエンド・バックエンド・テストの3エージェントが並行開発しました。

## 機能

- タスク一覧表示（ステータス絞り込み・キーワード検索・期限切れの強調表示）
- タスク新規登録 / 編集 / 削除（削除は画面内の確認ダイアログ）
- ステータス変更（未着手・進行中・完了）を一覧・詳細画面から実行
- タスク詳細表示

管理項目: タスクID、タスク名、説明、担当者、期限、ステータス、登録日時（＋更新日時）

## 構成

| ディレクトリ | 内容 |
|---|---|
| `frontend/` | React 18 + TypeScript + Vite。本番は nginx で配信し `/api` をバックエンドへプロキシ |
| `backend/` | Python 3.12 + FastAPI + SQLite。CRUD API・入力チェック・エラーハンドリング |
| `backend/tests/` | API テスト（pytest） |
| `frontend/src/__tests__/` | フロントエンドテスト（Vitest + Testing Library） |
| `e2e/` | ブラウザ E2E テスト（Playwright） |
| `docs/API_SPEC.md` | API 仕様書（エージェント間の共通インターフェース） |
| `docs/PROJECT_PLAN.md` | 開発体制・担当範囲 |
| `docker-compose.yml` | Docker 実行環境 |

## 起動方法（Docker・推奨）

前提: Docker / Docker Compose v2

```bash
git clone https://github.com/kiyono1012/todo-app.git
cd todo-app
docker compose up -d --build
```

- アプリ: http://localhost:8080
- API ドキュメント（Swagger UI）: http://localhost:8000/docs
- 停止: `docker compose down`（データも削除する場合は `docker compose down -v`）

SQLite の DB ファイルは Docker ボリューム `task-data`（コンテナ内 `/app/data/tasks.db`）に保存され、再起動後も保持されます。

## ローカル開発環境の構築

前提: Python 3.12、Node.js 20

### バックエンド

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000
```

環境変数: `DATABASE_PATH`（既定 `data/tasks.db`）、`CORS_ORIGINS`（既定 `http://localhost:5173,http://localhost:8080`）

### フロントエンド

```bash
cd frontend
npm install
npm run dev   # http://localhost:5173（/api は http://localhost:8000 にプロキシ）
```

## テストの実行

```bash
# バックエンド API テスト
cd backend && .venv/bin/python -m pytest

# フロントエンドテスト・Lint・ビルド
cd frontend && npm test && npm run lint && npm run build
```

E2E テストの実行方法は [e2e/README.md](e2e/README.md) を参照してください。

## API 概要

| メソッド | パス | 説明 |
|---|---|---|
| GET | `/api/health` | ヘルスチェック |
| GET | `/api/tasks?status=&q=` | 一覧（絞り込み・検索） |
| POST | `/api/tasks` | 新規登録 |
| GET | `/api/tasks/{id}` | 詳細 |
| PUT | `/api/tasks/{id}` | 編集 |
| PATCH | `/api/tasks/{id}/status` | ステータス変更 |
| DELETE | `/api/tasks/{id}` | 削除 |

詳細（入力チェック・エラー形式）は [docs/API_SPEC.md](docs/API_SPEC.md) を参照してください。
