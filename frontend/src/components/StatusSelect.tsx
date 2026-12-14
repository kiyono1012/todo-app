import type { TaskStatus } from '../api/tasks';
import { STATUS_OPTIONS } from '../utils/task';

interface Props {
  value: TaskStatus;
  onChange: (status: TaskStatus) => void;
  disabled?: boolean;
  label: string;
  id?: string;
}

/** ステータス変更用セレクトボックス（現在のステータス色で表示） */
export function StatusSelect({ value, onChange, disabled, label, id }: Props) {
  return (
    <select
      id={id}
      className={`status-select status-select-${value}`}
      value={value}
      aria-label={label}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value as TaskStatus)}
    >
      {STATUS_OPTIONS.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}
