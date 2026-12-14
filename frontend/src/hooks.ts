import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ApiError, getTask, type Task } from './api/tasks';
import { errorMessage } from './utils/task';

/** URL パラメータの ID 文字列を正の整数に変換（不正なら null） */
export function parseTaskId(raw: string | undefined): number | null {
  if (!raw || !/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

interface UseTaskResult {
  task: Task | null;
  setTask: (task: Task) => void;
  loading: boolean;
  error: string | null;
  notFound: boolean;
  reload: () => void;
}

/** タスク 1 件を取得する */
export function useTask(id: number | null): UseTaskResult {
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(id !== null);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(id === null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (id === null) {
      setTask(null);
      setLoading(false);
      setNotFound(true);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setNotFound(false);
    getTask(id)
      .then((data) => {
        if (!cancelled) setTask(data);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && (err.status === 404 || err.status === 422)) setNotFound(true);
        else setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  return { task, setTask, loading, error, notFound, reload };
}

export interface FlashState {
  flash?: string;
}

/**
 * 画面遷移時に `navigate(path, { state: { flash: '...' } })` で渡されたメッセージを
 * 取り出して表示用に保持する。
 */
export function useFlash(): [string | null, (message: string | null) => void] {
  const location = useLocation();
  const navigate = useNavigate();
  const incoming = (location.state as FlashState | null)?.flash ?? null;
  const [message, setMessage] = useState<string | null>(incoming);

  useEffect(() => {
    if (incoming) {
      setMessage(incoming);
      // 再読み込みや戻る操作で同じメッセージが再表示されないよう state を消す
      navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
    }
  }, [incoming, location.pathname, location.search, navigate]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(null), 5000);
    return () => window.clearTimeout(timer);
  }, [message]);

  return [message, setMessage];
}
