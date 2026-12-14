import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteTask, updateTaskStatus, type TaskStatus } from '../api/tasks';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DueDate } from '../components/DueDate';
import { ErrorState, Loading } from '../components/Feedback';
import { FlashMessage } from '../components/Flash';
import { StatusBadge } from '../components/StatusBadge';
import { StatusSelect } from '../components/StatusSelect';
import { parseTaskId, useFlash, useTask } from '../hooks';
import { STATUS_LABELS, errorMessage, formatDateTime, isOverdue } from '../utils/task';
import { NotFoundPage } from './NotFoundPage';

export function TaskDetailPage() {
  const params = useParams();
  const id = parseTaskId(params.id);
  const navigate = useNavigate();
  const { task, setTask, loading, error, notFound, reload } = useTask(id);
  const [flash, setFlash] = useFlash();
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const closeDelete = useCallback(() => {
    setConfirmOpen(false);
    setDeleteError(null);
  }, []);

  if (loading) return <Loading />;
  if (notFound) return <NotFoundPage message="タスクが見つかりません" />;
  if (error || !task)
    return <ErrorState message={`タスクを取得できませんでした: ${error ?? ''}`} onRetry={reload} />;

  const handleStatusChange = async (status: TaskStatus) => {
    if (status === task.status) return;
    setStatusUpdating(true);
    setActionError(null);
    try {
      const updated = await updateTaskStatus(task.id, status);
      setTask(updated);
      setFlash(`ステータスを「${STATUS_LABELS[updated.status]}」に変更しました`);
    } catch (err) {
      setActionError(`ステータスを変更できませんでした: ${errorMessage(err)}`);
    } finally {
      setStatusUpdating(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteTask(task.id);
      navigate('/', { state: { flash: `「${task.title}」を削除しました` } });
    } catch (err) {
      setDeleteError(`削除できませんでした: ${errorMessage(err)}`);
      setDeleting(false);
    }
  };

  return (
    <section>
      <nav className="breadcrumb" aria-label="パンくずリスト">
        <Link to="/">タスク一覧</Link>
        <span aria-hidden="true"> / </span>
        <span>タスク詳細</span>
      </nav>

      <FlashMessage message={flash} onClose={() => setFlash(null)} />
      {actionError && (
        <div className="alert alert-error" role="alert">
          {actionError}
        </div>
      )}

      <article className={`card task-detail${isOverdue(task) ? ' is-overdue' : ''}`}>
        <header className="task-detail-header">
          <div>
            <p className="task-detail-id">タスクID: #{task.id}</p>
            <h1 className="page-title task-detail-title">{task.title}</h1>
          </div>
          <StatusBadge status={task.status} />
        </header>

        <dl className="detail-list">
          <div>
            <dt>説明</dt>
            <dd className="task-description">
              {task.description ? task.description : <span className="text-muted">なし</span>}
            </dd>
          </div>
          <div>
            <dt>担当者</dt>
            <dd>{task.assignee || <span className="text-muted">未設定</span>}</dd>
          </div>
          <div>
            <dt>期限</dt>
            <dd>
              <DueDate task={task} />
            </dd>
          </div>
          <div>
            <dt>
              <label htmlFor="detail-status">ステータス</label>
            </dt>
            <dd>
              <StatusSelect
                id="detail-status"
                value={task.status}
                label="ステータスを変更"
                disabled={statusUpdating}
                onChange={handleStatusChange}
              />
            </dd>
          </div>
          <div>
            <dt>登録日時</dt>
            <dd>{formatDateTime(task.created_at)}</dd>
          </div>
          <div>
            <dt>更新日時</dt>
            <dd>{formatDateTime(task.updated_at)}</dd>
          </div>
        </dl>

        <div className="form-actions">
          <Link to="/" className="btn btn-ghost">
            一覧に戻る
          </Link>
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={() => {
              setDeleteError(null);
              setConfirmOpen(true);
            }}
          >
            削除
          </button>
          <Link to={`/tasks/${task.id}/edit`} className="btn btn-primary">
            編集
          </Link>
        </div>
      </article>

      <ConfirmDialog
        open={confirmOpen}
        title="タスクの削除"
        message={
          <p>
            「<strong>{task.title}</strong>」を削除しますか？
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
