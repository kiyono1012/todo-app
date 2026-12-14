import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = process.env.E2E_SCREENSHOT_DIR;

test.describe('タスク管理アプリ E2E テスト', () => {
  test('CRUD 一連のフロー（登録 → 一覧/検索/絞り込み → 詳細 → 編集 → ステータス変更 → 削除）', async ({
    page,
  }) => {
    const suffix = Date.now();
    const initialTitle = `E2E検証タスク_${suffix}`;
    const updatedTitle = `E2E更新済みタスク_${suffix}`;

    // 1. 一覧画面から新規登録画面へ遷移
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'タスク一覧' })).toBeVisible();
    await page.getByRole('link', { name: '＋ 新規登録' }).click();
    await expect(page).toHaveURL(/\/tasks\/new$/);
    await expect(page.getByRole('heading', { name: 'タスクの新規登録' })).toBeVisible();

    // 2. 新規登録
    await page.getByLabel(/タスク名/).fill(initialTitle);
    await page.getByLabel('説明').fill('Playwright による E2E テストの説明文');
    await page.getByLabel('担当者').fill('山田太郎');
    await page.getByLabel('期限').fill('2026-12-31');
    await page.getByLabel('ステータス').selectOption('todo');
    await page.getByRole('button', { name: '登録する' }).click();

    // 3. 詳細画面へ遷移し全項目を確認
    await expect(page).toHaveURL(/\/tasks\/\d+$/);
    const detailUrl = page.url();
    const taskId = detailUrl.split('/').pop()!;
    await expect(page.getByText('タスクを登録しました')).toBeVisible();
    await expect(page.getByRole('heading', { name: initialTitle })).toBeVisible();
    await expect(page.getByText(`タスクID: #${taskId}`)).toBeVisible();
    await expect(page.getByText('Playwright による E2E テストの説明文')).toBeVisible();
    await expect(page.getByText('山田太郎')).toBeVisible();
    await expect(page.getByText('2026/12/31')).toBeVisible();

    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: `${SCREENSHOT_DIR}/01_detail_created.png`, fullPage: true });
    }

    // 4. 一覧へ戻り、検索・ステータス絞り込みを確認
    await page.getByRole('link', { name: '一覧に戻る' }).click();
    await expect(page).toHaveURL(/\/$/);
    const row = page.getByTestId(`task-row-${taskId}`);
    await expect(row).toBeVisible();
    await expect(row).toContainText(initialTitle);
    await expect(row).toContainText('山田太郎');

    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: `${SCREENSHOT_DIR}/02_list.png`, fullPage: true });
    }

    // キーワード検索
    const searchInput = page.getByLabel('キーワード検索');
    await searchInput.fill(String(suffix));
    await expect(row).toBeVisible();

    // ステータス絞り込み（完了に切り替えると対象タスクは非表示）
    await page.getByRole('button', { name: '完了' }).click();
    await expect(row).toBeHidden();
    await page.getByRole('button', { name: '未着手' }).click();
    await expect(row).toBeVisible();
    await page.getByRole('button', { name: 'すべて' }).click();
    await searchInput.fill('');

    // 5. 編集画面へ遷移して全項目更新
    await page.getByRole('link', { name: `「${initialTitle}」を編集` }).click();
    await expect(page).toHaveURL(new RegExp(`/tasks/${taskId}/edit$`));
    await expect(page.getByRole('heading', { name: 'タスクの編集' })).toBeVisible();

    await page.getByLabel(/タスク名/).fill(updatedTitle);
    await page.getByLabel('説明').fill('編集後の説明文');
    await page.getByLabel('担当者').fill('佐藤花子');
    await page.getByLabel('期限').fill('2027-01-15');
    await page.getByRole('button', { name: '更新する' }).click();

    await expect(page).toHaveURL(new RegExp(`/tasks/${taskId}$`));
    await expect(page.getByText('タスクを更新しました')).toBeVisible();
    await expect(page.getByRole('heading', { name: updatedTitle })).toBeVisible();
    await expect(page.getByText('編集後の説明文')).toBeVisible();
    await expect(page.getByText('佐藤花子')).toBeVisible();
    await expect(page.getByText('2027/01/15')).toBeVisible();

    // 6. 詳細画面でのステータス変更（未着手 → 進行中）
    await page.getByLabel('ステータスを変更').selectOption('in_progress');
    await expect(page.getByText('ステータスを「進行中」に変更しました')).toBeVisible();

    // 7. 一覧画面でのステータス変更（進行中 → 完了）
    await page.getByRole('link', { name: '一覧に戻る' }).click();
    const updatedRow = page.getByTestId(`task-row-${taskId}`);
    await expect(updatedRow).toBeVisible();
    await page.getByLabel(`「${updatedTitle}」のステータスを変更`).selectOption('done');
    await expect(
      page.getByText(`「${updatedTitle}」のステータスを「完了」に変更しました`),
    ).toBeVisible();

    // 8. 画面内確認ダイアログで削除（キャンセル → 削除実行）
    await page.getByRole('button', { name: `「${updatedTitle}」を削除` }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(updatedTitle);

    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: `${SCREENSHOT_DIR}/03_delete_dialog.png`, fullPage: true });
    }

    await dialog.getByRole('button', { name: 'キャンセル' }).click();
    await expect(dialog).toBeHidden();
    await expect(updatedRow).toBeVisible();

    await page.getByRole('button', { name: `「${updatedTitle}」を削除` }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: '削除する' }).click();

    await expect(page.getByText(`「${updatedTitle}」を削除しました`)).toBeVisible();
    await expect(updatedRow).toBeHidden();

    // 9. 削除後に詳細 URL へ直接アクセスすると 404 画面が表示される
    await page.goto(`/tasks/${taskId}`);
    await expect(page.getByText('タスクが見つかりません')).toBeVisible();
  });

  test('新規登録フォームの入力チェックとサーバー 422 項目別エラー表示', async ({ page }) => {
    await page.goto('/tasks/new');

    // 1. 空白のみのタスク名でクライアント側入力チェックエラー
    await page.getByLabel(/タスク名/).fill('   ');
    await page.getByRole('button', { name: '登録する' }).click();
    await expect(page.getByText('タスク名を入力してください')).toBeVisible();
    await expect(page.getByLabel(/タスク名/)).toHaveAttribute('aria-invalid', 'true');

    // 2. 文字数上限超過（タスク名 101文字）
    await page.getByLabel(/タスク名/).fill('あ'.repeat(101));
    await page.getByRole('button', { name: '登録する' }).click();
    await expect(page.getByText('タスク名は100文字以内で入力してください')).toBeVisible();

    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: `${SCREENSHOT_DIR}/04_validation_error.png`, fullPage: true });
    }

    // 3. サーバー 422 レスポンス時の項目別エラー表示
    await page.route('**/api/tasks', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 422,
          contentType: 'application/json',
          body: JSON.stringify({
            detail: [
              {
                loc: ['body', 'due_date'],
                msg: '期限に有効な日付を入力してください',
                type: 'value_error',
              },
            ],
          }),
        });
      } else {
        await route.continue();
      }
    });

    await page.getByLabel(/タスク名/).fill('422表示確認タスク');
    await page.getByRole('button', { name: '登録する' }).click();
    await expect(page.getByRole('alert')).toContainText('入力内容に誤りがあります');
    await expect(page.getByText('期限に有効な日付を入力してください')).toBeVisible();
    await expect(page.getByLabel('期限')).toHaveAttribute('aria-invalid', 'true');
  });

  test('Docker 実環境 API の正常系・異常系（404 / 422 日本語メッセージ）', async ({ request }) => {
    // ヘルスチェック
    const health = await request.get('/api/health');
    expect(health.status()).toBe(200);
    expect(await health.json()).toEqual({ status: 'ok' });

    // 422: 空白タイトル（日本語 msg）
    const res422 = await request.post('/api/tasks', { data: { title: '   ' } });
    expect(res422.status()).toBe(422);
    const body422 = await res422.json();
    expect(body422.detail[0].loc.at(-1)).toBe('title');
    expect(body422.detail[0].msg).toMatch(/[ぁ-んァ-ヶ一-龥]/);

    // 404: 存在しない ID
    const res404 = await request.get('/api/tasks/999999');
    expect(res404.status()).toBe(404);
    expect(await res404.json()).toEqual({ detail: 'タスクが見つかりません' });

    // 422: 非整数 ID
    const resBadId = await request.get('/api/tasks/abc');
    expect(resBadId.status()).toBe(422);
  });
});
