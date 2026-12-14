import type { TaskStatus } from '../api/tasks';
import { STATUS_LABELS } from '../utils/task';

interface Props {
  status: TaskStatus;
}

export function StatusBadge({ status }: Props) {
  return (
    <span className={`badge badge-status badge-${status}`} data-status={status}>
      {STATUS_LABELS[status]}
    </span>
  );
}
