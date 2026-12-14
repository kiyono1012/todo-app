# フロントエンド（React + TypeScript + Vite）

タスク管理アプリの画面。API 仕様は [../docs/API_SPEC.md](../docs/API_SPEC.md) を参照。

## コマンド

```bash
npm install
npm run dev      # http://localhost:5173 （/api は http://localhost:8000 にプロキシ）
npm run build    # 型チェック + 本番ビルド（dist/）
npm run lint     # ESLint
npm test         # Vitest（jsdom + Testing Library）
```

- プロキシ先は環境変数 `VITE_PROXY_TARGET` で変更可能（既定 `http://localhost:8000`）。
- API のベース URL は `VITE_API_BASE_URL`（既定 `/api`）。

## 画面とルーティング

| パス | 画面 |
|---|---|
| `/` | タスク一覧（ステータス絞り込み・キーワード検索・一覧上でのステータス変更・削除） |
| `/tasks/new` | 新規登録 |
| `/tasks/:id` | 詳細（ステータス変更・削除） |
| `/tasks/:id/edit` | 編集 |

一覧の絞り込み条件は URL クエリ（`?status=todo&q=レビュー`）に保持されます。

## ディレクトリ構成

```
src/
  api/tasks.ts        API クライアント（仕様書 5 章の契約）
  components/         共通部品（StatusBadge, ConfirmDialog, TaskForm など）
  pages/              各画面
  utils/              表示用ユーティリティ（日本時間の日時整形・期限切れ判定・入力チェック）
  hooks.ts            useTask / useFlash などのフック
  App.tsx             ルーティング（`App` はヘッダー込み、`AppRoutes` はルートのみ）
  test/setup.ts       Vitest セットアップ（jest-dom 読み込み・cleanup）
```

## テストを書く際のメモ

- `App` / `AppRoutes` は Router を内包しないため、テストでは `MemoryRouter` で包む。
  ```tsx
  render(<MemoryRouter initialEntries={['/tasks/new']}><App /></MemoryRouter>);
  ```
- テストファイルは `src/**/*.{test,spec}.{ts,tsx}`（`src/__tests__/` 推奨）。`vi` / `expect` などはグローバルで利用可能。
- 主なアクセシブルネーム:
  - 絞り込みボタン: `すべて` / `未着手` / `進行中` / `完了`（`aria-pressed`）、検索欄: ラベル `キーワード検索`
  - 一覧のステータス変更: `「{タスク名}」のステータスを変更`（select）、詳細画面: `ステータスを変更`
  - 一覧の操作: `「{タスク名}」の詳細` / `「{タスク名}」を編集` / `「{タスク名}」を削除`
  - 削除確認: `role="alertdialog"` 内の `削除する` / `キャンセル` ボタン（Esc でもキャンセル）
  - フォーム: ラベル `タスク名`（必須）/ `説明` / `担当者` / `期限` / `ステータス`、ボタン `登録する` / `更新する` / `キャンセル`
  - 入力エラーは各項目の下に表示（`aria-invalid="true"`）。422 の項目外エラー等はフォーム上部に `role="alert"` で表示
  - 状態表示: ローディング `role="status"`（読み込み中…）、エラー `role="alert"`（再読み込みボタン付き）
- 登録・更新成功後は詳細画面へ遷移し「タスクを登録しました」/「タスクを更新しました」を表示。削除成功時は一覧に「「{タスク名}」を削除しました」を表示。

## Docker

マルチステージビルド（node:20-alpine でビルド → nginx:1.27-alpine で配信）。`nginx.conf` で `/api/` を `http://backend:8000` にプロキシし、それ以外は SPA フォールバック（`index.html`）。
