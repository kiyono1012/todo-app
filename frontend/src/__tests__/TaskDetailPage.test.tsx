import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import {
  ApiError,
  deleteTask,
  getTask,
  listTasks,
  updateTaskStatus,
  type Task,
} from '../api/tasks';

vi.mock('../api/tasks', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/tasks')>();
  return {
    ...actual,
    getTask: vi.fn(),
    listTasks: vi.fn(),
    updateTaskStatus: vi.fn(),
    deleteTask: vi.fn(),
  };
});

const mockedGetTask = vi.mocked(getTask);
const mockedListTasks = vi.mocked(listTasks);
const mockedUpdateTaskStatus = vi.mocked(updateTaskStatus);
const mockedDeleteTask = vi.mocked(deleteTask);

const sampleTask: Task = {
  id: 7,
  title: 'テスト計画作成',
  description: 'E2Eシナリオを整理する',
  assignee: '鈴木',
  due_date: '2026-12-28',
  status: 'todo',
  created_at: '2026-12-14T06:00:00Z',
  updated_at: '2026-12-14T06:00:00Z',
};

function renderDetail(path = '/tasks/7') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('TaskDetailPage（タスク詳細画面）', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('タスクの全項目（ID・タスク名・説明・担当者・期限・ステータス・日時）を表示する', async () => {
    mockedGetTask.mockResolvedValueOnce(sampleTask);

    renderDetail();

    expect(await screen.findByRole('heading', { name: 'テスト計画作成' })).toBeInTheDocument();
    expect(screen.getByText('タスクID: #7')).toBeInTheDocument();
    expect(screen.getByText('E2Eシナリオを整理する')).toBeInTheDocument();
    expect(screen.getByText('鈴木')).toBeInTheDocument();
    expect(screen.getByText('2026/12/28')).toBeInTheDocument();
    expect(screen.getAllByText('2026/12/14 15:00')).toHaveLength(2);
    expect(screen.getByLabelText('ステータスを変更')).toHaveValue('todo');
    expect(screen.getByRole('link', { name: '編集' })).toHaveAttribute('href', '/tasks/7/edit');
  });

  it('詳細画面からステータスを変更できる', async () => {
    mockedGetTask.mockResolvedValueOnce(sampleTask);
    mockedUpdateTaskStatus.mockResolvedValueOnce({ ...sampleTask, status: 'done' });

    const user = userEvent.setup();
    renderDetail();

    await screen.findByRole('heading', { name: 'テスト計画作成' });

    await user.selectOptions(screen.getByLabelText('ステータスを変更'), 'done');

    await waitFor(() => {
      expect(mockedUpdateTaskStatus).toHaveBeenCalledWith(7, 'done');
    });
    expect(await screen.findByText('ステータスを「完了」に変更しました')).toBeInTheDocument();
  });

  it('画面内確認ダイアログで削除すると一覧画面に遷移してフラッシュを表示する', async () => {
    mockedGetTask.mockResolvedValueOnce(sampleTask);
    mockedDeleteTask.mockResolvedValueOnce(undefined);
    mockedListTasks.mockResolvedValueOnce([]);

    const user = userEvent.setup();
    renderDetail();

    await screen.findByRole('heading', { name: 'テスト計画作成' });

    await user.click(screen.getByRole('button', { name: '削除' }));
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveTextContent('テスト計画作成');

    await user.click(within(dialog).getByRole('button', { name: '削除する' }));

    await waitFor(() => {
      expect(mockedDeleteTask).toHaveBeenCalledWith(7);
    });
    expect(await screen.findByText('「テスト計画作成」を削除しました')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'タスク一覧' })).toBeInTheDocument();
  });

  it('存在しないタスクの場合は 404 メッセージを表示する', async () => {
    mockedGetTask.mockRejectedValueOnce(new ApiError(404, 'タスクが見つかりません'));

    renderDetail('/tasks/999');

    expect(await screen.findByText('タスクが見つかりません')).toBeInTheDocument();
  });
});
