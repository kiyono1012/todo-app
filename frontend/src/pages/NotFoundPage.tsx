import { Link } from 'react-router-dom';

interface Props {
  message?: string;
}

export function NotFoundPage({ message = 'ページが見つかりません' }: Props) {
  return (
    <section className="state state-empty">
      <h1 className="page-title">{message}</h1>
      <p>URL を確認するか、タスク一覧に戻ってください。</p>
      <Link to="/" className="btn btn-primary">
        タスク一覧へ戻る
      </Link>
    </section>
  );
}
