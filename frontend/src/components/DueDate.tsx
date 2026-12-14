import type { Task } from '../api/tasks';
import { formatDate, isDueToday, isOverdue } from '../utils/task';

interface Props {
  task: Pick<Task, 'due_date' | 'status'>;
}

/** 期限の表示（期限切れ・本日期限を強調） */
export function DueDate({ task }: Props) {
  if (!task.due_date) return <span className="text-muted">未設定</span>;
  const overdue = isOverdue(task);
  const today = isDueToday(task);
  return (
    <span className={`due-date${overdue ? ' is-overdue' : ''}${today ? ' is-due-today' : ''}`}>
      <span>{formatDate(task.due_date)}</span>
      {overdue && <span className="badge badge-overdue">期限切れ</span>}
      {today && <span className="badge badge-due-today">今日まで</span>}
    </span>
  );
}
