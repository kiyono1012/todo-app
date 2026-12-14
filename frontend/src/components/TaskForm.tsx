import { useState, type FormEvent } from 'react';
import { ApiError, type TaskInput, type TaskStatus } from '../api/tasks';
import { STATUS_OPTIONS, errorMessage } from '../utils/task';
import {
  EMPTY_FORM_VALUES,
  FIELD_NAMES,
  LIMITS,
  validateTaskForm,
  toTaskInput,
  type FieldErrors,
  type FieldName,
  type TaskFormValues,
} from '../utils/taskForm';

interface Props {
  initialValues?: TaskFormValues;
  submitLabel: string;
  onSubmit: (input: TaskInput) => Promise<void>;
  onCancel: () => void;
}

export function TaskForm({ initialValues = EMPTY_FORM_VALUES, submitLabel, onSubmit, onCancel }: Props) {
  const [values, setValues] = useState<TaskFormValues>(initialValues);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const setField = <K extends FieldName>(name: K, value: TaskFormValues[K]) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleBlur = (name: FieldName) => {
    const fieldError = validateTaskForm(values)[name];
    setErrors((prev) => ({ ...prev, [name]: fieldError }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);

    const clientErrors = validateTaskForm(values);
    if (Object.values(clientErrors).some(Boolean)) {
      setErrors(clientErrors);
      const first = FIELD_NAMES.find((f) => clientErrors[f]);
      if (first) document.getElementById(`task-${first}`)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(toTaskInput(values));
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        const serverErrors: FieldErrors = {};
        const others: string[] = [];
        for (const [field, msg] of Object.entries(err.fieldErrors)) {
          if ((FIELD_NAMES as string[]).includes(field)) serverErrors[field as FieldName] = msg;
          else others.push(msg);
        }
        setErrors(serverErrors);
        setFormError(
          others.length > 0
            ? `入力内容に誤りがあります: ${others.join(' / ')}`
            : '入力内容に誤りがあります。各項目を確認してください。',
        );
      } else {
        setFormError(errorMessage(err));
      }
      setSubmitting(false);
    }
  };

  const describedBy = (name: FieldName, extra?: string) =>
    [errors[name] ? `task-${name}-error` : null, extra].filter(Boolean).join(' ') || undefined;

  const fieldError = (name: FieldName) =>
    errors[name] ? (
      <p id={`task-${name}-error`} className="field-error">
        {errors[name]}
      </p>
    ) : null;

  return (
    <form className="task-form card" onSubmit={handleSubmit} noValidate>
      {formError && (
        <div className="alert alert-error" role="alert">
          {formError}
        </div>
      )}

      <div className="form-field">
        <label htmlFor="task-title">
          タスク名 <span className="required">必須</span>
        </label>
        <input
          id="task-title"
          type="text"
          value={values.title}
          onChange={(e) => setField('title', e.target.value)}
          onBlur={() => handleBlur('title')}
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={describedBy('title', 'task-title-count')}
          aria-required="true"
          placeholder="例: 設計書レビュー"
          autoFocus
        />
        <div className="field-meta">
          {fieldError('title')}
          <span id="task-title-count" className="char-count">
            {values.title.trim().length} / {LIMITS.title}
          </span>
        </div>
      </div>

      <div className="form-field">
        <label htmlFor="task-description">説明</label>
        <textarea
          id="task-description"
          rows={5}
          value={values.description}
          onChange={(e) => setField('description', e.target.value)}
          onBlur={() => handleBlur('description')}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={describedBy('description', 'task-description-count')}
          placeholder="タスクの詳細や補足を入力"
        />
        <div className="field-meta">
          {fieldError('description')}
          <span id="task-description-count" className="char-count">
            {values.description.length} / {LIMITS.description}
          </span>
        </div>
      </div>

      <div className="form-row">
        <div className="form-field">
          <label htmlFor="task-assignee">担当者</label>
          <input
            id="task-assignee"
            type="text"
            value={values.assignee}
            onChange={(e) => setField('assignee', e.target.value)}
            onBlur={() => handleBlur('assignee')}
            aria-invalid={errors.assignee ? true : undefined}
            aria-describedby={describedBy('assignee')}
            placeholder="例: 山田"
          />
          {fieldError('assignee')}
        </div>

        <div className="form-field">
          <label htmlFor="task-due_date">期限</label>
          <input
            id="task-due_date"
            type="date"
            value={values.due_date}
            onChange={(e) => setField('due_date', e.target.value)}
            onBlur={() => handleBlur('due_date')}
            aria-invalid={errors.due_date ? true : undefined}
            aria-describedby={describedBy('due_date')}
          />
          {fieldError('due_date')}
        </div>

        <div className="form-field">
          <label htmlFor="task-status">ステータス</label>
          <select
            id="task-status"
            value={values.status}
            onChange={(e) => setField('status', e.target.value as TaskStatus)}
            aria-invalid={errors.status ? true : undefined}
            aria-describedby={describedBy('status')}
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {fieldError('status')}
        </div>
      </div>

      <div className="form-actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={submitting}>
          キャンセル
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? '保存中…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
