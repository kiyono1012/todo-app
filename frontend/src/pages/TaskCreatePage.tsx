import { Link, useNavigate } from 'react-router-dom';
import { createTask, type TaskInput } from '../api/tasks';
import { TaskForm } from '../components/TaskForm';

export function TaskCreatePage() {
  const navigate = useNavigate();

  const handleSubmit = async (input: TaskInput) => {
    const created = await createTask(input);
    navigate(`/tasks/${created.id}`, { state: { flash: 'タスクを登録しました' } });
  };

  return (
    <section>
      <nav className="breadcrumb" aria-label="パンくずリスト">
        <Link to="/">タスク一覧</Link>
        <span aria-hidden="true"> / </span>
        <span>新規登録</span>
      </nav>
      <h1 className="page-title">タスクの新規登録</h1>
      <TaskForm submitLabel="登録する" onSubmit={handleSubmit} onCancel={() => navigate('/')} />
    </section>
  );
}
