import { Link, useNavigate, useParams } from 'react-router-dom';
import { updateTask, type TaskInput } from '../api/tasks';
import { ErrorState, Loading } from '../components/Feedback';
import { TaskForm } from '../components/TaskForm';
import { parseTaskId, useTask } from '../hooks';
import { NotFoundPage } from './NotFoundPage';

export function TaskEditPage() {
  const params = useParams();
  const id = parseTaskId(params.id);
  const navigate = useNavigate();
  const { task, loading, error, notFound, reload } = useTask(id);

  if (loading) return <Loading />;
  if (notFound) return <NotFoundPage message="タスクが見つかりません" />;
  if (error || !task)
    return <ErrorState message={`タスクを取得できませんでした: ${error ?? ''}`} onRetry={reload} />;

  const handleSubmit = async (input: TaskInput) => {
    const updated = await updateTask(task.id, input);
    navigate(`/tasks/${updated.id}`, { state: { flash: 'タスクを更新しました' } });
  };

  return (
    <section>
      <nav className="breadcrumb" aria-label="パンくずリスト">
        <Link to="/">タスク一覧</Link>
        <span aria-hidden="true"> / </span>
        <Link to={`/tasks/${task.id}`}>タスク詳細</Link>
        <span aria-hidden="true"> / </span>
        <span>編集</span>
      </nav>
      <h1 className="page-title">タスクの編集</h1>
      <TaskForm
        key={task.id}
        initialValues={{
          title: task.title,
          description: task.description ?? '',
          assignee: task.assignee ?? '',
          due_date: task.due_date ?? '',
          status: task.status,
        }}
        submitLabel="更新する"
        onSubmit={handleSubmit}
        onCancel={() => navigate(`/tasks/${task.id}`)}
      />
    </section>
  );
}
