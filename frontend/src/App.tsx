import { Link, Route, Routes } from 'react-router-dom';
import { NotFoundPage } from './pages/NotFoundPage';
import { TaskCreatePage } from './pages/TaskCreatePage';
import { TaskDetailPage } from './pages/TaskDetailPage';
import { TaskEditPage } from './pages/TaskEditPage';
import { TaskListPage } from './pages/TaskListPage';

/** ルーティング定義。Router（BrowserRouter / MemoryRouter）は呼び出し側で用意する */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<TaskListPage />} />
      <Route path="/tasks/new" element={<TaskCreatePage />} />
      <Route path="/tasks/:id" element={<TaskDetailPage />} />
      <Route path="/tasks/:id/edit" element={<TaskEditPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default function App() {
  return (
    <div className="app">
      <header className="app-header">
        <div className="container app-header-inner">
          <Link to="/" className="app-logo">
            <span className="app-logo-mark" aria-hidden="true">
              ✓
            </span>
            タスク管理
          </Link>
        </div>
      </header>
      <main className="container app-main">
        <AppRoutes />
      </main>
    </div>
  );
}
