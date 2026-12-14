import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import {
  ApiError,
  createTask,
  getTask,
  updateTask,
  type Task,
} from '../api/tasks';

vi.mock('../api/tasks', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/tasks')>();
  return {
    ...actual,
    createTask: vi.fn(),
    getTask: vi.fn(),
    updateTask: vi.fn(),
  };
});

const mockedCreateTask = vi.mocked(createTask);
const mockedGetTask = vi.mocked(getTask);
const mockedUpdateTask = vi.mocked(updateTask);

const existingTask: Task = {
  id: 10,
  title: '既存タスク',
  description: '既存の説明',
  assignee: '高橋',
  due_date: '2026-12-20',
  status: 'in_progress',
  created_at: '2026-12-14T06:00:00Z',
  updated_at: '2026-12-14T06:00:00Z',
};

function renderRoute(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <App />
    </MemoryRouter>,
  );
}

describe('TaskCreatePage（新規登録画面）', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('必須・任意項目を入力して登録すると詳細画面へ遷移しフラッシュを表示する', async () => {
    const created: Task = {
      id: 42,
      title: '新規タスク',
      description: 'タスクの補足',
      assignee: '山田',
      due_date: '2026-12-31',
      status: 'in_progress',
      created_at: '2026-12-14T08:00:00Z',
      updated_at: '2026-12-14T08:00:00Z',
    };
    mockedCreateTask.mockResolvedValueOnce(created);
    mockedGetTask.mockResolvedValueOnce(created);

    const user = userEvent.setup();
    renderRoute('/tasks/new');

    await user.type(screen.getByLabelText(/タスク名/), '  新規タスク  ');
    await user.type(screen.getByLabelText('説明'), 'タスクの補足');
    await user.type(screen.getByLabelText('担当者'), ' 山田 ');
    fireEvent.change(screen.getByLabelText('期限'), { target: { value: '2026-12-31' } });
    await user.selectOptions(screen.getByLabelText('ステータス'), 'in_progress');
    await user.click(screen.getByRole('button', { name: '登録する' }));

    await waitFor(() => {
      expect(mockedCreateTask).toHaveBeenCalledWith({
        title: '新規タスク',
        description: 'タスクの補足',
        assignee: '山田',
        due_date: '2026-12-31',
        status: 'in_progress',
      });
    });

    expect(await screen.findByText('タスクを登録しました')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '新規タスク' })).toBeInTheDocument();
  });

  it('クライアント側入力チェックで空白タイトル・文字数超過のエラーを表示し送信を止める', async () => {
    const user = userEvent.setup();
    renderRoute('/tasks/new');

    // 空白のみで送信
    await user.type(screen.getByLabelText(/タスク名/), '   ');
    await user.click(screen.getByRole('button', { name: '登録する' }));

    expect(screen.getByText('タスク名を入力してください')).toBeInTheDocument();
    expect(screen.getByLabelText(/タスク名/)).toHaveAttribute('aria-invalid', 'true');
    expect(mockedCreateTask).not.toHaveBeenCalled();

    // 文字数上限超過（title 101 / description 1001 / assignee 51）
    fireEvent.change(screen.getByLabelText(/タスク名/), { target: { value: 'あ'.repeat(101) } });
    fireEvent.change(screen.getByLabelText('説明'), { target: { value: 'い'.repeat(1001) } });
    fireEvent.change(screen.getByLabelText('担当者'), { target: { value: 'う'.repeat(51) } });
    await user.click(screen.getByRole('button', { name: '登録する' }));

    expect(screen.getByText('タスク名は100文字以内で入力してください')).toBeInTheDocument();
    expect(screen.getByText('説明は1000文字以内で入力してください')).toBeInTheDocument();
    expect(screen.getByText('担当者は50文字以内で入力してください')).toBeInTheDocument();
    expect(mockedCreateTask).not.toHaveBeenCalled();
  });

  it('サーバーから 422 レスポンスが返った場合、項目別エラーとフォーム上部アラートを表示する', async () => {
    mockedCreateTask.mockRejectedValueOnce(
      new ApiError(422, [
        { loc: ['body', 'title'], msg: 'タスク名は100文字以内で入力してください', type: 'value_error' },
        { loc: ['body', 'due_date'], msg: '期限に有効な日付を入力してください', type: 'value_error' },
      ]),
    );

    const user = userEvent.setup();
    renderRoute('/tasks/new');

    await user.type(screen.getByLabelText(/タスク名/), '正常に見える入力');
    await user.click(screen.getByRole('button', { name: '登録する' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '入力内容に誤りがあります。各項目を確認してください。',
    );
    expect(screen.getByText('タスク名は100文字以内で入力してください')).toBeInTheDocument();
    expect(screen.getByText('期限に有効な日付を入力してください')).toBeInTheDocument();
    expect(screen.getByLabelText(/タスク名/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('期限')).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('TaskEditPage（編集画面）', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('既存タスクをフォームに初期表示し、更新後に詳細画面へ遷移する', async () => {
    const updatedTask: Task = {
      ...existingTask,
      title: '更新後タスク',
      status: 'done',
      updated_at: '2026-12-14T09:00:00Z',
    };
    mockedGetTask.mockResolvedValueOnce(existingTask).mockResolvedValueOnce(updatedTask);
    mockedUpdateTask.mockResolvedValueOnce(updatedTask);

    const user = userEvent.setup();
    renderRoute('/tasks/10/edit');

    const titleInput = await screen.findByLabelText(/タスク名/);
    expect(titleInput).toHaveValue('既存タスク');
    expect(screen.getByLabelText('説明')).toHaveValue('既存の説明');
    expect(screen.getByLabelText('担当者')).toHaveValue('高橋');
    expect(screen.getByLabelText('期限')).toHaveValue('2026-12-20');
    expect(screen.getByLabelText('ステータス')).toHaveValue('in_progress');

    await user.clear(titleInput);
    await user.type(titleInput, '更新後タスク');
    await user.selectOptions(screen.getByLabelText('ステータス'), 'done');
    await user.click(screen.getByRole('button', { name: '更新する' }));

    await waitFor(() => {
      expect(mockedUpdateTask).toHaveBeenCalledWith(10, {
        title: '更新後タスク',
        description: '既存の説明',
        assignee: '高橋',
        due_date: '2026-12-20',
        status: 'done',
      });
    });

    expect(await screen.findByText('タスクを更新しました')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '更新後タスク' })).toBeInTheDocument();
  });

  it('存在しないタスクの編集画面では 404 メッセージを表示する', async () => {
    mockedGetTask.mockRejectedValueOnce(new ApiError(404, 'タスクが見つかりません'));

    renderRoute('/tasks/999/edit');

    expect(await screen.findByText('タスクが見つかりません')).toBeInTheDocument();
  });
});
