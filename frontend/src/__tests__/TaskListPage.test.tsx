import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import {
  ApiError,
  deleteTask,
  listTasks,
  updateTaskStatus,
  type Task,
} from '../api/tasks';

vi.mock('../api/tasks', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api/tasks')>();
  return {
    ...actual,
    listTasks: vi.fn(),
    updateTaskStatus: vi.fn(),
    deleteTask: vi.fn(),
  };
});

const mockedListTasks = vi.mocked(listTasks);
const mockedUpdateTaskStatus = vi.mocked(updateTaskStatus);
const mockedDeleteTask = vi.mocked(deleteTask);

const task1: Task = {
  id: 1,
  title: '設計書レビュー',
  description: 'API仕様の確認',
  assignee: '山田',
  due_date: '2026-12-31',
  status: 'todo',
  created_at: '2026-12-14T06:00:00Z',
  updated_at: '2026-12-14T06:00:00Z',
};

const task2: Task = {
  id: 2,
  title: 'フロントエンド実装',
  description: '一覧画面の作成',
  assignee: '佐藤',
  due_date: null,
  status: 'in_progress',
  created_at: '2026-12-14T07:00:00Z',
  updated_at: '2026-12-14T07:00:00Z',
};

function renderList(initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <App />
    </MemoryRouter>,
  );
}

describe('TaskListPage（タスク一覧画面）', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('タスク一覧（ID・タスク名・担当者・期限・ステータス・件数）を表示する', async () => {
    mockedListTasks.mockResolvedValueOnce([task2, task1]);

    renderList();

    expect(screen.getByRole('status')).toHaveTextContent('読み込み中');

    expect(await screen.findByText('設計書レビュー')).toBeInTheDocument();
    expect(screen.getByText('フロントエンド実装')).toBeInTheDocument();
    expect(screen.getByText('2 件')).toBeInTheDocument();

    const row1 = screen.getByTestId('task-row-1');
    expect(within(row1).getByText('#1')).toBeInTheDocument();
    expect(within(row1).getByText('山田')).toBeInTheDocument();
    expect(within(row1).getByText('2026/12/31')).toBeInTheDocument();
    expect(within(row1).getByText('2026/12/14 15:00')).toBeInTheDocument();
  });

  it('タスクが 0 件の場合は空状態メッセージと新規登録リンクを表示する', async () => {
    mockedListTasks.mockResolvedValueOnce([]);

    renderList();

    expect(await screen.findByText('タスクがまだ登録されていません。')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '最初のタスクを登録する' })).toHaveAttribute(
      'href',
      '/tasks/new',
    );
  });

  it('一覧取得エラー時にアラートと再読み込みボタンを表示し、再読み込みで復旧する', async () => {
    mockedListTasks
      .mockRejectedValueOnce(new ApiError(500, 'サーバー内部エラーが発生しました'))
      .mockResolvedValueOnce([task1]);

    const user = userEvent.setup();
    renderList();

    expect(await screen.findByRole('alert')).toHaveTextContent('サーバー内部エラーが発生しました');
    await user.click(screen.getByRole('button', { name: '再読み込み' }));

    expect(await screen.findByText('設計書レビュー')).toBeInTheDocument();
  });

  it('ステータス絞り込みボタンとキーワード検索で listTasks が呼ばれる', async () => {
    mockedListTasks
      .mockResolvedValueOnce([task2, task1])
      .mockResolvedValueOnce([task1])
      .mockResolvedValueOnce([]);

    const user = userEvent.setup();
    renderList();

    await screen.findByText('設計書レビュー');

    const todoBtn = screen.getByRole('button', { name: '未着手' });
    await user.click(todoBtn);

    await waitFor(() => {
      expect(mockedListTasks).toHaveBeenCalledWith({ status: 'todo', q: undefined });
    });
    expect(todoBtn).toHaveAttribute('aria-pressed', 'true');

    const searchInput = screen.getByLabelText('キーワード検索');
    await user.type(searchInput, '存在しない');

    await waitFor(
      () => {
        expect(mockedListTasks).toHaveBeenCalledWith({ status: 'todo', q: '存在しない' });
      },
      { timeout: 1500 },
    );

    expect(await screen.findByText('条件に一致するタスクがありません。')).toBeInTheDocument();
  });

  it('一覧上のセレクトでステータスを変更できる', async () => {
    mockedListTasks.mockResolvedValueOnce([task1]);
    mockedUpdateTaskStatus.mockResolvedValueOnce({ ...task1, status: 'in_progress' });

    const user = userEvent.setup();
    renderList();

    await screen.findByText('設計書レビュー');

    const select = screen.getByLabelText('「設計書レビュー」のステータスを変更');
    await user.selectOptions(select, 'in_progress');

    await waitFor(() => {
      expect(mockedUpdateTaskStatus).toHaveBeenCalledWith(1, 'in_progress');
    });
    expect(
      await screen.findByText('「設計書レビュー」のステータスを「進行中」に変更しました'),
    ).toBeInTheDocument();
  });

  it('画面内の確認ダイアログでキャンセルおよび削除ができる（window.confirm を使用しない）', async () => {
    mockedListTasks.mockResolvedValueOnce([task1, task2]);
    mockedDeleteTask.mockResolvedValueOnce(undefined);
    const confirmSpy = vi.spyOn(window, 'confirm');

    const user = userEvent.setup();
    renderList();

    await screen.findByText('設計書レビュー');

    // 1回目: キャンセル
    await user.click(screen.getByRole('button', { name: '「設計書レビュー」を削除' }));
    const dialog1 = screen.getByRole('alertdialog');
    expect(dialog1).toHaveTextContent('設計書レビュー');
    await user.click(within(dialog1).getByRole('button', { name: 'キャンセル' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(mockedDeleteTask).not.toHaveBeenCalled();

    // 2回目: 削除実行
    await user.click(screen.getByRole('button', { name: '「設計書レビュー」を削除' }));
    const dialog2 = screen.getByRole('alertdialog');
    await user.click(within(dialog2).getByRole('button', { name: '削除する' }));

    await waitFor(() => {
      expect(mockedDeleteTask).toHaveBeenCalledWith(1);
    });
    expect(await screen.findByText('「設計書レビュー」を削除しました')).toBeInTheDocument();
    expect(screen.queryByTestId('task-row-1')).not.toBeInTheDocument();
    expect(screen.getByTestId('task-row-2')).toBeInTheDocument();
    expect(confirmSpy).not.toHaveBeenCalled();
  });
});
