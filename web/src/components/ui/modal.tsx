import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  theme?: 'light' | 'dark';
}

export function Modal({
  open,
  onClose,
  eyebrow,
  title,
  children,
  footer,
  theme = 'light',
}: ModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const prevActive =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const dialog = dialogRef.current;
    const getFocusable = () =>
      dialog
        ? Array.from(
            dialog.querySelectorAll<HTMLElement>(
              'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )
          )
        : [];

    const initialFocusable = getFocusable();
    if (initialFocusable.length > 0) {
      initialFocusable[0].focus();
    } else {
      dialog?.focus();
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }

      if (e.key === 'Tab' && dialog) {
        const focusable = getFocusable();
        if (focusable.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement;

        if (e.shiftKey) {
          if (
            active === first ||
            active === dialog ||
            !dialog.contains(active)
          ) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (active === last || !dialog.contains(active)) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      if (
        prevActive &&
        prevActive !== document.body &&
        document.contains(prevActive)
      ) {
        prevActive.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  const isDark = theme === 'dark';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-[24px] bg-black/60 backdrop-blur-[20px]"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'w-full max-w-[640px] max-h-[85vh] overflow-y-auto rounded-[18px] p-[32px] max-[640px]:p-[24px] border text-left outline-none',
          isDark
            ? 'bg-[#272729] text-[#ffffff] border-white/[0.12]'
            : 'bg-[#ffffff] text-[#1d1d1f] border-[#e0e0e0]'
        )}
      >
        <div className="flex items-start justify-between gap-[16px]">
          <div>
            {eyebrow && (
              <p
                className={cn(
                  'typo-fine-print font-mono uppercase tracking-[0.04em] m-0 mb-[8px]',
                  isDark ? 'text-[#2997ff]' : 'text-[#0066cc]'
                )}
              >
                {eyebrow}
              </p>
            )}
            <h3
              id={titleId}
              className={cn(
                'typo-lead font-semibold m-0',
                isDark ? 'text-[#ffffff]' : 'text-[#1d1d1f]'
              )}
            >
              {title}
            </h3>
          </div>

          <Button
            type="button"
            variant="iconCircular"
            size="icon"
            onClick={onClose}
            aria-label="모달 닫기"
            className="shrink-0"
          >
            <X className="w-[18px] h-[18px]" />
          </Button>
        </div>

        <div className="mt-[24px]">{children}</div>

        {footer && (
          <div
            className={cn(
              'mt-[24px] pt-[17px] border-t flex flex-wrap items-center justify-between gap-[12px]',
              isDark ? 'border-white/[0.08]' : 'border-[#e0e0e0]'
            )}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

interface PlusTriggerButtonProps {
  onClick: () => void;
  label: string;
  className?: string;
}

export function PlusTriggerButton({
  onClick,
  label,
  className,
}: PlusTriggerButtonProps) {
  return (
    <Button
      type="button"
      variant="iconCircular"
      size="icon"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={label}
      title={label}
      className={cn('shrink-0', className)}
    >
      <Plus className="w-[20px] h-[20px]" strokeWidth={2.25} />
    </Button>
  );
}
