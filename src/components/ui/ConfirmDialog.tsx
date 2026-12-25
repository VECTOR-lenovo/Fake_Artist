import { useEffect, useId, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  variant = 'danger',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.returnValue = '';
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      const val = dialog.returnValue;
      dialog.returnValue = '';
      if (val === 'confirm') {
        onConfirm();
      } else {
        onCancel();
      }
    };

    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onConfirm, onCancel]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="m-auto w-[min(92vw,26rem)] rounded-3xl border border-violet-500/30 bg-obsidian-850 p-6 text-slate-100 shadow-card open:block"
    >
      <div className="flex items-start gap-4">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
            variant === 'danger'
              ? 'bg-rose-500/15 text-rose-400'
              : 'bg-violet-500/15 text-violet-400'
          }`}
        >
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 id={titleId} className="font-display text-lg font-bold text-white">
            {title}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{description}</p>
        </div>
      </div>

      <form method="dialog" className="mt-6 flex items-center justify-end gap-3">
        <button
          type="submit"
          value="cancel"
          autoFocus
          className="rounded-xl border border-slate-700 bg-obsidian-800 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:border-slate-500 hover:bg-obsidian-700"
        >
          {cancelLabel}
        </button>
        <button
          type="submit"
          value="confirm"
          className={`rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-md ${
            variant === 'danger'
              ? 'bg-rose-600 hover:bg-rose-500'
              : 'bg-violet-600 hover:bg-violet-500'
          }`}
        >
          {confirmLabel}
        </button>
      </form>
    </dialog>
  );
}
