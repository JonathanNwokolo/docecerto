import { useEffect, useRef, type ReactNode } from 'react';
import { usePresence } from '../utils/usePresence';

const EXIT_MS = 200;

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  label: string;
  /** Tailwind classes for the panel: max width and padding */
  className: string;
  /** Read-only panels also close with Esc or a click outside. Forms do not, so typing is not lost. */
  dismissible?: boolean;
  children: ReactNode;
}

/** Side panel that slides in from the right and back out. */
export function Drawer(props: DrawerProps) {
  const { mounted, closing } = usePresence(props.open, EXIT_MS);
  return mounted ? <DrawerPanel {...props} closing={closing} /> : null;
}

function DrawerPanel({
  open,
  closing,
  onClose,
  label,
  className,
  dismissible = false,
  children,
}: DrawerProps & { closing: boolean }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  // The page may clear its data when closing: keep the last content while sliding out.
  const lastChildren = useRef(children);
  if (open) lastChildren.current = children;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-label={label}
      data-closing={closing || undefined}
      className="drawer"
      onKeyDown={(e) => {
        // Browsers can skip the cancel event, so Esc is stopped here for forms
        if (e.key === 'Escape' && !dismissible) e.preventDefault();
      }}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        if (dismissible) onClose();
      }}
      onClose={(e) => {
        // Browsers may force a second Esc through: keep the page state in step
        if (e.target === e.currentTarget && !e.currentTarget.open && open) onClose();
      }}
      onClick={(e) => {
        if (dismissible && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`drawer-panel ml-auto h-full w-full overflow-y-auto overscroll-contain border-l border-linen-border bg-linen text-cocoa space-y-6 ${className}`}
      >
        {open ? children : lastChildren.current}
      </div>
    </dialog>
  );
}
