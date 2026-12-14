import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  deleteTask,
  listTasks,
  updateTaskStatus,
  type Task,
  type TaskStatus,
} from '../api/tasks';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DueDate } from '../components/DueDate';
import { ErrorState, Loading } from '../components/Feedback';
import { FlashMessage } from '../components/Flash';
import { StatusBadge } from '../components/StatusBadge';
import { StatusSelect } from '../components/StatusSelect';
import { useFlash } from '../hooks';
import {
  STATUS_LABELS,
  STATUS_OPTIONS,
  errorMessage,
  formatDateTime,
  isOverdue,
  isTaskStatus,
} from '../utils/task';

const SEARCH_DEBOUNCE_MS = 300;

export function TaskListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawStatus = searchParams.get('status');
  const statusFilter: TaskStatus | undefined = isTaskStatus(rawStatus) ? rawStatus : undefined;
  const query = searchParams.get('q') ?? '';

  const [keyword, setKeyword] = useState(query);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [updatingIds, setUpdatingIds] = useState<Set<number>>(new Set());
  const [rowError, setRowError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [flash, setFlash] = useFlash();
  const requestSeq = useRef(0);

  const updateParams = useCallback(
    (next: { status?: TaskStatus; q?: string }) => {
      const params = new URLSearchParams();
      if (next.status) params.set('status', next.status);
      if (next.q?.trim()) params.set('q', next.q.trim());
      setSearchParams(params, { replace: true });
    },
    [setSearchParams],
  );

  // URL 側が（戻る操作などで）変わった場合は入力欄に反映
  useEffect(() => {
    setKeyword(query);
  }, [query]);

  // キーワード入力はデバウンスして URL に反映
  useEffect(() => {
    if (keyword.trim() === query.trim()) return;
    const timer = window.setTimeout(() => {
      updateParams({ status: statusFilter, q: keyword });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [keyword, query, statusFilter, updateParams]);

  useEffect(() => {
    const seq = ++requestSeq.current;
    setLoading(true);
    setError(null);
    listTasks({ status: statusFilter, q: query || undefined })
      .then((data) => {
        if (seq === requestSeq.current) setTasks(data);
      })
      .catch((err: unknown) => {
        if (seq === requestSeq.current) setError(errorMessage(err));
      })
      .finally(() => {
        if (seq === requestSeq.current) setLoading(false);
      });
  }, [statusFilter, query, reloadKey]);

  const reload = () => setReloadKey((k) => k + 1);

  const handleStatusChange = async (task: Task, status: TaskStatus) => {
    if (task.status === status) return;
    setRowError(null);
    setUpdatingIds((prev) => new Set(prev).add(task.id));
    try {
      const updated = await updateTaskStatus(task.id, status);
      setTasks((prev) =>
        prev
          .map((t) => (t.id === updated.id ? updated : t))
          .filter((t) => !statusFilter || t.status === statusFilter),
      );
      setFlash(`「${updated.title}」のステータスを「${STATUS_LABELS[updated.status]}」に変更しました`);
    } catch (err) {
      setRowError(`ステータスを変更できませんでした: ${errorMessage(err)}`);
    } finally {
      setUpdatingIds((prev) => {
        const next = new Set(prev);
        next.delete(task.id);
        return next;
      });
    }
  };

  const openDelete = (task: Task) => {
    setDeleteError(null);
    setDeleteTarget(task);
  };

  const closeDelete = useCallback(() => {
    setDeleteTarget(null);
    setDeleteError(null);
  }, []);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteTask(deleteTarget.id);
      setTasks((prev) => prev.filter((t) => t.id !== deleteTarget.id));
      setFlash(`「${deleteTarget.title}」を削除しました`);
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(`削除できませんでした: ${errorMessage(err)}`);
    } finally {
      setDeleting(false);
    }
  };

  const isFiltered = Boolean(statusFilter || query);

  return (
    <section>
      <div className="page-header">
        <h1 className="page-title">タスク一覧</h1>
        <Link to="/tasks/new" className="btn btn-primary">
          ＋ 新規登録
        </Link>
      </div>

      <FlashMessage message={flash} onClose={() => setFlash(null)} />

      <div className="toolbar card" role="search">
        <div className="filter-group" role="group" aria-label="ステータスで絞り込み">
          <button
            type="button"
            className={`filter-btn${!statusFilter ? ' is-active' : ''}`}
            aria-pressed={!statusFilter}
            onClick={() => updateParams({ q: query })}
          >
            すべて
          </button>
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`filter-btn filter-btn-${opt.value}${statusFilter === opt.value ? ' is-active' : ''}`}
              aria-pressed={statusFilter === opt.value}
              onClick={() => updateParams({ status: opt.value, q: query })}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="search-box">
          <label htmlFor="task-search" className="visually-hidden">
            キーワード検索
          </label>
          <input
            id="task-search"
            type="search"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="タスク名・説明・担当者で検索"
          />
        </div>
      </div>

      {rowError && (
        <div className="alert alert-error" role="alert">
          {rowError}
        </div>
      )}

      {loading && tasks.length === 0 ? (
        <Loading />
      ) : error ? (
        <ErrorState message={`タスク一覧を取得できませんでした: ${error}`} onRetry={reload} />
      ) : tasks.length === 0 ? (
        <div className="state state-empty">
          {isFiltered ? (
            <>
              <p>条件に一致するタスクがありません。</p>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setKeyword('');
                  updateParams({});
                }}
              >
                絞り込みを解除
              </button>
            </>
          ) : (
            <>
              <p>タスクがまだ登録されていません。</p>
              <Link to="/tasks/new" className="btn btn-primary">
                最初のタスクを登録する
              </Link>
            </>
          )}
        </div>
      ) : (
        <>
          <p className="result-count" aria-live="polite">
            {tasks.length} 件{loading && <span className="text-muted">（更新中…）</span>}
          </p>
          <div className="table-wrapper card">
            <table className="task-table">
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">タスク名</th>
                  <th scope="col">担当者</th>
                  <th scope="col">期限</th>
                  <th scope="col">ステータス</th>
                  <th scope="col">登録日時</th>
                  <th scope="col">
                    <span className="visually-hidden">操作</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((task) => (
                  <tr
                    key={task.id}
                    className={`task-row${isOverdue(task) ? ' is-overdue' : ''}${task.status === 'done' ? ' is-done' : ''}`}
                    data-testid={`task-row-${task.id}`}
                  >
                    <td data-label="ID" className="cell-id">
                      #{task.id}
                    </td>
                    <td data-label="タスク名" className="cell-title">
                      <Link to={`/tasks/${task.id}`} className="task-title-link">
                        {task.title}
                      </Link>
                    </td>
                    <td data-label="担当者">
                      {task.assignee || <span className="text-muted">未設定</span>}
                    </td>
                    <td data-label="期限">
                      <DueDate task={task} />
                    </td>
                    <td data-label="ステータス">
                      <div className="status-cell">
                        <StatusBadge status={task.status} />
                        <StatusSelect
                          value={task.status}
                          label={`「${task.title}」のステータスを変更`}
                          disabled={updatingIds.has(task.id)}
                          onChange={(s) => handleStatusChange(task, s)}
                        />
                      </div>
                    </td>
                    <td data-label="登録日時" className="cell-date">
                      {formatDateTime(task.created_at)}
                    </td>
                    <td className="cell-actions">
                      <Link
                        to={`/tasks/${task.id}`}
                        className="btn btn-small btn-ghost"
                        aria-label={`「${task.title}」の詳細`}
                      >
                        詳細
                      </Link>
                      <Link
                        to={`/tasks/${task.id}/edit`}
                        className="btn btn-small btn-secondary"
                        aria-label={`「${task.title}」を編集`}
                      >
                        編集
                      </Link>
                      <button
                        type="button"
                        className="btn btn-small btn-danger-outline"
                        aria-label={`「${task.title}」を削除`}
                        onClick={() => openDelete(task)}
                      >
                        削除
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        title="タスクの削除"
        message={
          <p>
            「<strong>{deleteTarget?.title}</strong>」を削除しますか？
            <br />
            この操作は取り消せません。
          </p>
        }
        busy={deleting}
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={closeDelete}
      />
    </section>
  );
}
