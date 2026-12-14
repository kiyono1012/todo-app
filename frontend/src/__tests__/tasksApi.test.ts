import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  createTask,
  deleteTask,
  getTask,
  listTasks,
  updateTask,
  updateTaskStatus,
  type Task,
  type TaskInput,
  type TaskStatus,
} from '../api/tasks';

const sampleTask: Task = {
  id: 1,
  title: '設計書レビュー',
  description: 'API仕様の確認',
  assignee: '山田',
  due_date: '2026-12-31',
  status: 'todo',
  created_at: '2026-12-14T06:00:00Z',
  updated_at: '2026-12-14T06:00:00Z',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function getHeader(headers: HeadersInit | undefined, name: string): string | null {
  if (!headers) return null;
  if (headers instanceof Headers) {
    return headers.get(name);
  }
  const lower = name.toLowerCase();
  if (Array.isArray(headers)) {
    const found = headers.find(([k]) => k.toLowerCase() === lower);
    return found ? found[1] : null;
  }
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lower) {
      return v;
    }
  }
  return null;
}

describe('tasks API クライアント', () => {
  let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;

  beforeEach(() => {
    fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('listTasks', () => {
    it('パラメータなしで GET /api/tasks を呼び出しタスク一覧を返す', async () => {
      fetchMock.mockResolvedValueOnce(jsonResponse([sampleTask]));

      const result = await listTasks();

      expect(result).toEqual([sampleTask]);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [rawUrl, init] = fetchMock.mock.calls[0];
      const url = new URL(String(rawUrl), 'http://localhost');
      expect(url.pathname).toBe('/api/tasks');
      expect(url.search).toBe('');
      expect((init?.method ?? 'GET').toUpperCase()).toBe('GET');
    });

    it('status と q のクエリパラメータを正しく付与して GET /api/tasks を呼び出す', async () => {
      fetchMock.mockResolvedValueOnce(jsonResponse([sampleTask]));

      const status: TaskStatus = 'in_progress';
      await listTasks({ status, q: '設計 レビュー' });

      const [rawUrl, init] = fetchMock.mock.calls[0];
      const url = new URL(String(rawUrl), 'http://localhost');
      expect(url.pathname).toBe('/api/tasks');
      expect(url.searchParams.get('status')).toBe('in_progress');
      expect(url.searchParams.get('q')).toBe('設計 レビュー');
      expect((init?.method ?? 'GET').toUpperCase()).toBe('GET');
    });

    it('undefined のパラメータはクエリ文字列に含めない', async () => {
      fetchMock.mockResolvedValueOnce(jsonResponse([]));

      await listTasks({ status: undefined, q: undefined });

      const [rawUrl] = fetchMock.mock.calls[0];
      const url = new URL(String(rawUrl), 'http://localhost');
      expect(url.pathname).toBe('/api/tasks');
      expect(url.searchParams.has('status')).toBe(false);
      expect(url.searchParams.has('q')).toBe(false);
    });
  });

  describe('getTask', () => {
    it('GET /api/tasks/{id} を呼び出しタスク詳細を返す', async () => {
      fetchMock.mockResolvedValueOnce(jsonResponse(sampleTask));

      const result = await getTask(1);

      expect(result).toEqual(sampleTask);
      const [rawUrl, init] = fetchMock.mock.calls[0];
      const url = new URL(String(rawUrl), 'http://localhost');
      expect(url.pathname).toBe('/api/tasks/1');
      expect((init?.method ?? 'GET').toUpperCase()).toBe('GET');
    });
  });

  describe('createTask', () => {
    it('POST /api/tasks に JSON ボディを送信して作成したタスクを返す', async () => {
      const input: TaskInput = {
        title: '設計書レビュー',
        description: 'API仕様の確認',
        assignee: '山田',
        due_date: '2026-12-31',
        status: 'todo',
      };
      fetchMock.mockResolvedValueOnce(jsonResponse(sampleTask, 201));

      const result = await createTask(input);

      expect(result).toEqual(sampleTask);
      const [rawUrl, init] = fetchMock.mock.calls[0];
      const url = new URL(String(rawUrl), 'http://localhost');
      expect(url.pathname).toBe('/api/tasks');
      expect(init?.method?.toUpperCase()).toBe('POST');
      expect(getHeader(init?.headers, 'content-type')).toContain('application/json');
      expect(JSON.parse(String(init?.body))).toEqual(input);
    });
  });

  describe('updateTask', () => {
    it('PUT /api/tasks/{id} に JSON ボディを送信して更新後のタスクを返す', async () => {
      const input: TaskInput = {
        title: '設計書レビュー（更新）',
        description: '更新後の説明',
        assignee: '佐藤',
        due_date: null,
        status: 'in_progress',
      };
      const updated: Task = {
        ...sampleTask,
        ...input,
        updated_at: '2026-12-14T07:00:00Z',
      };
      fetchMock.mockResolvedValueOnce(jsonResponse(updated, 200));

      const result = await updateTask(1, input);

      expect(result).toEqual(updated);
      const [rawUrl, init] = fetchMock.mock.calls[0];
      const url = new URL(String(rawUrl), 'http://localhost');
      expect(url.pathname).toBe('/api/tasks/1');
      expect(init?.method?.toUpperCase()).toBe('PUT');
      expect(getHeader(init?.headers, 'content-type')).toContain('application/json');
      expect(JSON.parse(String(init?.body))).toEqual(input);
    });
  });

  describe('updateTaskStatus', () => {
    it('PATCH /api/tasks/{id}/status に { status } を送信して更新後のタスクを返す', async () => {
      const updated: Task = { ...sampleTask, status: 'done' };
      fetchMock.mockResolvedValueOnce(jsonResponse(updated, 200));

      const result = await updateTaskStatus(1, 'done');

      expect(result).toEqual(updated);
      const [rawUrl, init] = fetchMock.mock.calls[0];
      const url = new URL(String(rawUrl), 'http://localhost');
      expect(url.pathname).toBe('/api/tasks/1/status');
      expect(init?.method?.toUpperCase()).toBe('PATCH');
      expect(getHeader(init?.headers, 'content-type')).toContain('application/json');
      expect(JSON.parse(String(init?.body))).toEqual({ status: 'done' });
    });
  });

  describe('deleteTask', () => {
    it('DELETE /api/tasks/{id} を呼び出し 204 レスポンスで void を返す', async () => {
      fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));

      const result = await deleteTask(1);

      expect(result).toBeUndefined();
      const [rawUrl, init] = fetchMock.mock.calls[0];
      const url = new URL(String(rawUrl), 'http://localhost');
      expect(url.pathname).toBe('/api/tasks/1');
      expect(init?.method?.toUpperCase()).toBe('DELETE');
    });
  });

  describe('エラーハンドリング (ApiError)', () => {
    it('404 レスポンスで status と detail を持つ ApiError を throw する', async () => {
      fetchMock.mockResolvedValueOnce(
        jsonResponse({ detail: 'タスクが見つかりません' }, 404)
      );

      let caught: unknown;
      try {
        await getTask(999);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(Error);
      expect(caught).toBeInstanceOf(ApiError);
      const apiErr = caught as ApiError;
      expect(apiErr.status).toBe(404);
      expect(apiErr.detail).toBe('タスクが見つかりません');
      expect(apiErr.fieldErrors).toEqual({});
    });

    it('422 レスポンスの loc 末尾をキーとした fieldErrors を組み立てて ApiError を throw する', async () => {
      const detail = [
        {
          loc: ['body', 'title'],
          msg: 'タスク名は1〜100文字で入力してください',
          type: 'value_error',
        },
        {
          loc: ['body', 'due_date'],
          msg: '日付の形式が正しくありません',
          type: 'date_parsing',
        },
      ];
      fetchMock.mockResolvedValueOnce(jsonResponse({ detail }, 422));

      let caught: unknown;
      try {
        await createTask({
          title: '',
          description: '',
          assignee: '',
          due_date: 'invalid',
          status: 'todo',
        });
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ApiError);
      const apiErr = caught as ApiError;
      expect(apiErr.status).toBe(422);
      expect(apiErr.detail).toEqual(detail);
      expect(apiErr.fieldErrors).toEqual({
        title: 'タスク名は1〜100文字で入力してください',
        due_date: '日付の形式が正しくありません',
      });
    });

    it('500 レスポンスで ApiError を throw する', async () => {
      fetchMock.mockResolvedValueOnce(
        jsonResponse({ detail: 'サーバー内部エラーが発生しました' }, 500)
      );

      await expect(listTasks()).rejects.toMatchObject({
        status: 500,
        detail: 'サーバー内部エラーが発生しました',
        fieldErrors: {},
      });
    });

    it('JSON でないエラーレスポンスでも ApiError を throw する', async () => {
      fetchMock.mockResolvedValueOnce(
        new Response('Bad Gateway', {
          status: 502,
          headers: { 'Content-Type': 'text/plain' },
        })
      );

      let caught: unknown;
      try {
        await deleteTask(1);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(ApiError);
      const apiErr = caught as ApiError;
      expect(apiErr.status).toBe(502);
      expect(apiErr.fieldErrors).toEqual({});
    });

    it('updateTask / updateTaskStatus / deleteTask も非 2xx で ApiError を throw する', async () => {
      fetchMock
        .mockResolvedValueOnce(jsonResponse({ detail: 'タスクが見つかりません' }, 404))
        .mockResolvedValueOnce(jsonResponse({ detail: 'タスクが見つかりません' }, 404))
        .mockResolvedValueOnce(jsonResponse({ detail: 'タスクが見つかりません' }, 404));

      await expect(
        updateTask(999, {
          title: 'x',
          description: '',
          assignee: '',
          due_date: null,
          status: 'todo',
        })
      ).rejects.toBeInstanceOf(ApiError);

      await expect(updateTaskStatus(999, 'done')).rejects.toBeInstanceOf(ApiError);
      await expect(deleteTask(999)).rejects.toBeInstanceOf(ApiError);
    });
  });
});
