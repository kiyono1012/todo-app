# E2E テスト（Playwright）

Docker で起動したタスク管理アプリ（既定 `http://localhost:8080`）に対するブラウザ E2E テストです。

## 前提条件

- Node.js 20 以上
- Docker Compose でアプリが起動していること（リポジトリルートで以下を実行）

```bash
docker compose up -d --build
```

## セットアップ

```bash
cd e2e
npm install
npx playwright install chromium
```

## 実行方法

```bash
cd e2e
npm test
```

接続先 URL を変更したい場合は `E2E_BASE_URL` 環境変数を指定します。

```bash
E2E_BASE_URL=http://localhost:5173 npm test
```

HTML レポートを表示する場合:

```bash
npm run report
```

## テスト内容

- `tests/tasks.spec.ts`
  - **CRUD 一連のフロー**: 新規登録 → 詳細表示 → 一覧表示・キーワード検索・ステータス絞り込み → 編集 → 詳細画面・一覧画面でのステータス変更 → 画面内確認ダイアログでのキャンセル・削除 → 削除後の 404 表示
  - **バリデーションエラー表示**: クライアント側入力チェック（空白タイトル・文字数超過）およびサーバー 422 レスポンス時の項目別エラー表示
  - **実環境 API 検証**: `/api/health`、422（日本語エラーメッセージ）、404、非整数 ID
