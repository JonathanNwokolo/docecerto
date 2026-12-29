import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePresence } from '../utils/usePresence';

interface ConfirmOptions {
  title: string;
  text?: string;
  /** Says what happens: "Excluir doce", not "OK" */
  action: string;
  cancel?: string;
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Confirm>(() => Promise.resolve(false));

/** Asks before something that cannot be undone. Resolves to true when the person goes ahead. */
export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const [open, setOpen] = useState(false);
  const answer = useRef<((ok: boolean) => void) | null>(null);
  const { mounted, closing } = usePresence(open, 140);

  const confirm = useCallback<Confirm>((next) => {
    answer.current?.(false);
    setOptions(next);
    setOpen(true);
    return new Promise((resolve) => {
      answer.current = resolve;
    });
  }, []);

  const close = useCallback((ok: boolean) => {
    answer.current?.(ok);
    answer.current = null;
    setOpen(false);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {mounted && options && <ConfirmDialog {...options} closing={closing} onAnswer={close} />}
    </ConfirmContext.Provider>
  );
}

function ConfirmDialog({
  title,
  text,
  action,
  cancel = 'Cancelar',
  closing,
  onAnswer,
}: ConfirmOptions & { closing: boolean; onAnswer: (ok: boolean) => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      role="alertdialog"
      aria-labelledby="confirm-title"
      aria-describedby={text ? 'confirm-text' : undefined}
      data-closing={closing || undefined}
      className="confirm"
      onCancel={(e) => {
        e.preventDefault();
        onAnswer(false);
      }}
      onClose={(e) => {
        if (!e.currentTarget.open && !closing) onAnswer(false);
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onAnswer(false);
      }}
    >
      <div className="p-6">
        <h2 id="confirm-title" className="font-display text-xl font-semibold leading-snug text-cocoa">
          {title}
        </h2>
        {text && (
          <p id="confirm-text" className="mt-2 text-sm text-cocoa-secondary">
            {text}
          </p>
        )}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {/* First in the DOM, so it gets the focus: Enter never deletes by accident */}
          <button type="button" className="btn-secondary !h-11 !text-sm" onClick={() => onAnswer(false)}>
            {cancel}
          </button>
          <button type="button" className="btn-danger !h-11 !text-sm" onClick={() => onAnswer(true)}>
            {action}
          </button>
        </div>
      </div>
    </dialog>
  );
}
