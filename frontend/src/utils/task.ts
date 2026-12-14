import type { TaskStatus } from '../api/tasks';

export const STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: 'todo', label: '未着手' },
  { value: 'in_progress', label: '進行中' },
  { value: 'done', label: '完了' },
];

export const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: '未着手',
  in_progress: '進行中',
  done: '完了',
};

export function isTaskStatus(value: unknown): value is TaskStatus {
  return value === 'todo' || value === 'in_progress' || value === 'done';
}

const TIME_ZONE = 'Asia/Tokyo';

const dateTimeFormatter = new Intl.DateTimeFormat('ja-JP', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

/** ISO 8601 (UTC) の日時文字列を日本時間の「YYYY/MM/DD HH:mm」で返す */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return dateTimeFormatter.format(date);
}

/** `YYYY-MM-DD` を「YYYY/MM/DD」で返す（期限は日付のみなのでタイムゾーン変換しない） */
export function formatDate(date: string | null | undefined): string {
  if (!date) return '-';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  return m ? `${m[1]}/${m[2]}/${m[3]}` : date;
}

/** 日本時間での今日の日付を `YYYY-MM-DD` で返す */
export function todayInJst(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** 期限切れ判定（完了済みは対象外。期限当日は期限切れにしない） */
export function isOverdue(
  task: { due_date: string | null; status: TaskStatus },
  now: Date = new Date(),
): boolean {
  if (!task.due_date || task.status === 'done') return false;
  return task.due_date < todayInJst(now);
}

/** 期限が今日（日本時間）かどうか */
export function isDueToday(
  task: { due_date: string | null; status: TaskStatus },
  now: Date = new Date(),
): boolean {
  if (!task.due_date || task.status === 'done') return false;
  return task.due_date === todayInJst(now);
}

/** 未知のエラーから画面表示用のメッセージを取り出す */
export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return '予期しないエラーが発生しました';
}
