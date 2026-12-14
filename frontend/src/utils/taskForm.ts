import type { TaskInput, TaskStatus } from '../api/tasks';
import { STATUS_OPTIONS } from './task';

export interface TaskFormValues {
  title: string;
  description: string;
  assignee: string;
  due_date: string;
  status: TaskStatus;
}

export type FieldName = keyof TaskFormValues;
export type FieldErrors = Partial<Record<FieldName, string>>;

export const EMPTY_FORM_VALUES: TaskFormValues = {
  title: '',
  description: '',
  assignee: '',
  due_date: '',
  status: 'todo',
};

export const LIMITS = {
  title: 100,
  description: 1000,
  assignee: 50,
} as const;

export const FIELD_NAMES: FieldName[] = ['title', 'description', 'assignee', 'due_date', 'status'];

function isValidDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

/** クライアント側の入力チェック（API 仕様の制約に準拠） */
export function validateTaskForm(values: TaskFormValues): FieldErrors {
  const errors: FieldErrors = {};
  const title = values.title.trim();
  if (!title) errors.title = 'タスク名を入力してください';
  else if (title.length > LIMITS.title)
    errors.title = `タスク名は${LIMITS.title}文字以内で入力してください`;

  if (values.description.length > LIMITS.description)
    errors.description = `説明は${LIMITS.description}文字以内で入力してください`;

  if (values.assignee.trim().length > LIMITS.assignee)
    errors.assignee = `担当者は${LIMITS.assignee}文字以内で入力してください`;

  if (values.due_date && !isValidDate(values.due_date))
    errors.due_date = '期限は正しい日付（YYYY-MM-DD）で入力してください';

  if (!STATUS_OPTIONS.some((o) => o.value === values.status))
    errors.status = 'ステータスを選択してください';

  return errors;
}

export function toTaskInput(values: TaskFormValues): TaskInput {
  return {
    title: values.title.trim(),
    description: values.description,
    assignee: values.assignee.trim(),
    due_date: values.due_date || null,
    status: values.status,
  };
}
