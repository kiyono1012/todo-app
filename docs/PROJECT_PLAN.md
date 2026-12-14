# プロジェクト計画（マルチエージェント開発）

## 体制と担当範囲（ファイル所有権）

| 担当 | 所有ファイル/ディレクトリ | ブランチ |
|---|---|---|
| PM（メインエージェント） | `docs/`, `README.md`, `docker-compose.yml`, `.gitignore`, 統合作業 | `devin/1797228000-multi-agent-task-app`（統合ブランチ） |
| エージェント1: フロントエンド | `frontend/`（ただし `frontend/src/__tests__/` を除く） | `devin/*-frontend` |
| エージェント2: バックエンド | `backend/`（ただし `backend/tests/` を除く） | `devin/*-backend` |
| エージェント3: テスト | `backend/tests/`, `frontend/src/__tests__/`, `e2e/` | `devin/*-tests` |

- 各サブエージェントは統合ブランチから自分のブランチを切り、**統合ブランチ宛て**に PR を作成する。
- 他担当の所有ファイルは変更しない。必要な変更・仕様変更は PM に報告する。
- 共通仕様は `docs/API_SPEC.md` に従う。

## ポート
- バックエンド: 8000 / フロントエンド開発サーバー: 5173 / Docker のフロントエンド (nginx): 8080

## Docker 構成
- `backend/Dockerfile`: python:3.12-slim、uvicorn で 8000 番、DB は `/app/data/tasks.db`（ボリューム）
- `frontend/Dockerfile`: マルチステージ（node でビルド → nginx 配信）。`frontend/nginx.conf` で `/api` を `http://backend:8000` にプロキシ、SPA のフォールバック
- `docker-compose.yml`（ルート）: `backend` と `frontend` を起動。`http://localhost:8080` でアクセス

## フェーズ
1. PM: 要件整理・API 仕様策定（本ドキュメント）
2. 並行開発: フロントエンド / バックエンド / テスト（仕様ベースでテストを先行作成）
3. PM: 統合（各 PR を統合ブランチへマージ、Docker 起動確認）
4. テスト担当: 統合ブランチで全テスト実行・E2E 検証・不具合報告
5. 担当エージェントによる修正 → 再テスト
6. PM: README 整備・main 宛て PR
