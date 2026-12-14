interface FlashMessageProps {
  message: string | null;
  onClose: () => void;
}

export function FlashMessage({ message, onClose }: FlashMessageProps) {
  if (!message) return null;
  return (
    <div className="flash" role="status" aria-live="polite">
      <span>{message}</span>
      <button type="button" className="flash-close" aria-label="メッセージを閉じる" onClick={onClose}>
        ×
      </button>
    </div>
  );
}
