# タスク管理 API 仕様書 (v1)

フロントエンド・バックエンド・テストの共通インターフェース。**変更はプロジェクトマネージャー（メインエージェント）の承認が必要。**

- ベースURL: `/api`（バックエンド単体起動時は `http://localhost:8000/api`）
- 文字コード: UTF-8 / リクエスト・レスポンスとも `application/json`
- CORS: `http://localhost:5173`, `http://localhost:8080` を許可（環境変数 `CORS_ORIGINS` でカンマ区切り上書き可）

## 1. データモデル `Task`

| フィールド | 型 | 必須(作成時) | 制約 / 説明 |
|---|---|---|---|
| `id` | integer | - (自動採番) | タスクID |
| `title` | string | 必須 | タスク名。前後空白を除去後 1〜100 文字 |
| `description` | string | 任意 | 説明。0〜1000 文字。省略時 `""` |
| `assignee` | string | 任意 | 担当者。前後空白除去後 0〜50 文字。省略時 `""` |
| `due_date` | string \| null | 任意 | 期限。`YYYY-MM-DD` 形式。省略時 `null` |
| `status` | string | 任意 | `todo`(未着手) / `in_progress`(進行中) / `done`(完了)。省略時 `todo` |
| `created_at` | string | - (自動) | 登録日時。ISO 8601・UTC（例 `2026-12-14T06:00:00Z`） |
| `updated_at` | string | - (自動) | 更新日時。ISO 8601・UTC。作成時は `created_at` と同値 |

レスポンス例:
```json
{
  "id": 1,
  "title": "設計書レビュー",
  "description": "API仕様の確認",
  "assignee": "山田",
  "due_date": "2026-12-31",
  "status": "todo",
  "created_at": "2026-12-14T06:00:00Z",
  "updated_at": "2026-12-14T06:00:00Z"
}
```

## 2. エンドポイント

| メソッド | パス | 説明 | 成功 | 主なエラー |
|---|---|---|---|---|
| GET | `/api/health` | ヘルスチェック → `{"status":"ok"}` | 200 | - |
| GET | `/api/tasks` | タスク一覧 | 200 `Task[]` | 422 |
| POST | `/api/tasks` | タスク新規登録 | 201 `Task` | 422 |
| GET | `/api/tasks/{id}` | タスク詳細 | 200 `Task` | 404, 422 |
| PUT | `/api/tasks/{id}` | タスク編集（全項目置換） | 200 `Task` | 404, 422 |
| PATCH | `/api/tasks/{id}/status` | ステータス変更 | 200 `Task` | 404, 422 |
| DELETE | `/api/tasks/{id}` | タスク削除 | 204 (ボディなし) | 404, 422 |

### GET `/api/tasks` クエリパラメータ（すべて任意）
- `status`: `todo` / `in_progress` / `done` のいずれかで絞り込み。それ以外は 422
- `q`: キーワード。`title` / `description` / `assignee` の部分一致（大文字小文字無視）
- 並び順: `created_at` 降順（同時刻は `id` 降順）＝新しい順

### POST `/api/tasks` / PUT `/api/tasks/{id}` リクエストボディ
```json
{ "title": "必須", "description": "", "assignee": "", "due_date": "2026-12-31", "status": "todo" }
```
- `title` 以外は省略可（省略時はデフォルト値。PUT でも省略項目はデフォルト値で置換）
- 未定義フィールドは無視
- PUT は `updated_at` のみ更新し、`id` / `created_at` は変更しない

### PATCH `/api/tasks/{id}/status` リクエストボディ
```json
{ "status": "in_progress" }
```

## 3. エラーレスポンス

| ステータス | 条件 | ボディ |
|---|---|---|
| 404 | 指定IDのタスクが存在しない | `{"detail": "タスクが見つかりません"}` |
| 422 | 入力チェックエラー（必須欠落・文字数超過・空白のみのタイトル・不正な日付・不正なステータス・ID が整数でない・JSON 不正 等） | FastAPI 標準形式 `{"detail": [{"loc": [...], "msg": "...", "type": "..."}]}` |
| 500 | 想定外エラー | `{"detail": "サーバー内部エラーが発生しました"}` |

422 の `msg` は日本語のメッセージとする（例: 「タスク名は必須です」）。
フロントエンドは 422 の `detail[].loc` の末尾要素（フィールド名）と `msg` を用いてフォーム項目ごとにエラー表示できること。

## 4. バックエンド実装上の契約（テスト用）
- ディレクトリ: `backend/`、パッケージ: `backend/app/`
- `app.main.create_app(database_path: str) -> FastAPI` を提供（呼び出しごとに独立したDBを使用。テーブルは自動作成）
- `app.main.app = create_app(os.getenv("DATABASE_PATH", "data/tasks.db"))`
- 起動: `cd backend && uvicorn app.main:app --host 0.0.0.0 --port 8000`
- 依存: `backend/requirements.txt`（本番）、`backend/requirements-dev.txt`（`-r requirements.txt` + `pytest`, `httpx`）
- テスト実行: `cd backend && pytest`

## 5. フロントエンド実装上の契約（テスト用）
- ディレクトリ: `frontend/`（React 18 + TypeScript + Vite）
- API クライアント `frontend/src/api/tasks.ts` が以下を export:
  - 型 `TaskStatus = 'todo' | 'in_progress' | 'done'`, `Task`, `TaskInput`（POST/PUT ボディ）
  - `listTasks(params?: { status?: TaskStatus; q?: string }): Promise<Task[]>`
  - `getTask(id: number): Promise<Task>`
  - `createTask(input: TaskInput): Promise<Task>`
  - `updateTask(id: number, input: TaskInput): Promise<Task>`
  - `updateTaskStatus(id: number, status: TaskStatus): Promise<Task>`
  - `deleteTask(id: number): Promise<void>`
  - `class ApiError extends Error { status: number; detail: unknown; fieldErrors: Record<string, string> }`（2xx 以外で throw。`fieldErrors` は 422 の `loc` 末尾→`msg`）
- `fetch` を使用し、ベースURLは `import.meta.env.VITE_API_BASE_URL ?? '/api'`
- 開発時は Vite の proxy で `/api` → `http://localhost:8000`
- テスト: `cd frontend && npm test`（Vitest + jsdom + @testing-library/react + @testing-library/user-event + @testing-library/jest-dom。セットアップファイル `src/test/setup.ts`）
- 画面ルーティング（React Router）: `/` 一覧, `/tasks/new` 新規登録, `/tasks/:id` 詳細, `/tasks/:id/edit` 編集
- 削除確認は `window.confirm()` を使わず画面内の確認ダイアログで行う
