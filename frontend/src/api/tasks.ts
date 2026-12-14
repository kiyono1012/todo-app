export type TaskStatus = 'todo' | 'in_progress' | 'done';

export interface Task {
  id: number;
  title: string;
  description: string;
  assignee: string;
  due_date: string | null;
  status: TaskStatus;
  created_at: string;
  updated_at: string;
}

/** POST / PUT のリクエストボディ */
export interface TaskInput {
  title: string;
  description?: string;
  assignee?: string;
  due_date?: string | null;
  status?: TaskStatus;
}

export interface ListTasksParams {
  status?: TaskStatus;
  q?: string;
}

const BASE_URL: string = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/+$/, '');

/** API が 2xx 以外を返したときに投げられるエラー */
export class ApiError extends Error {
  status: number;
  detail: unknown;
  /** 422 の `detail[].loc` 末尾（フィールド名）→ `msg` */
  fieldErrors: Record<string, string>;

  constructor(status: number, detail: unknown, message?: string) {
    super(message ?? buildMessage(status, detail));
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.fieldErrors = extractFieldErrors(detail);
  }
}

interface ValidationErrorItem {
  loc?: unknown;
  msg?: unknown;
}

function extractFieldErrors(detail: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  if (!Array.isArray(detail)) return result;
  for (const item of detail as ValidationErrorItem[]) {
    if (!item || !Array.isArray(item.loc) || item.loc.length === 0) continue;
    const field = String(item.loc[item.loc.length - 1]);
    if (!(field in result)) {
      result[field] = typeof item.msg === 'string' ? item.msg : '入力内容が正しくありません';
    }
  }
  return result;
}

function buildMessage(status: number, detail: unknown): string {
  if (typeof detail === 'string' && detail) return detail;
  if (status === 0) return 'サーバーに接続できませんでした。ネットワーク接続を確認してください。';
  if (status === 404) return 'タスクが見つかりません';
  if (status === 422) return '入力内容に誤りがあります';
  if (status >= 500) return 'サーバー内部エラーが発生しました';
  return `エラーが発生しました（ステータス: ${status}）`;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: { ...headers, ...(init.headers as Record<string, string> | undefined) },
    });
  } catch {
    throw new ApiError(0, null);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    const detail =
      data && typeof data === 'object' && 'detail' in (data as Record<string, unknown>)
        ? (data as Record<string, unknown>).detail
        : data;
    throw new ApiError(response.status, detail);
  }

  return data as T;
}

export function listTasks(params: ListTasksParams = {}): Promise<Task[]> {
  const search = new URLSearchParams();
  if (params.status) search.set('status', params.status);
  const q = params.q?.trim();
  if (q) search.set('q', q);
  const query = search.toString();
  return request<Task[]>(`/tasks${query ? `?${query}` : ''}`);
}

export function getTask(id: number): Promise<Task> {
  return request<Task>(`/tasks/${id}`);
}

export function createTask(input: TaskInput): Promise<Task> {
  return request<Task>('/tasks', { method: 'POST', body: JSON.stringify(input) });
}

export function updateTask(id: number, input: TaskInput): Promise<Task> {
  return request<Task>(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(input) });
}

export function updateTaskStatus(id: number, status: TaskStatus): Promise<Task> {
  return request<Task>(`/tasks/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function deleteTask(id: number): Promise<void> {
  await request<void>(`/tasks/${id}`, { method: 'DELETE' });
}
