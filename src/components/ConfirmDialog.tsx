import React, {useEffect} from 'react';
import {AlertTriangle, X} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  isBusy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Reusable accessible confirmation modal used for destructive actions
 * such as deleting a saved business card.
 */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive = true,
  isBusy = false,
  onConfirm,
  onCancel,
}) => {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isBusy) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isBusy, onCancel]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="confirm-backdrop"
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: prefersReducedMotion ? 0 : 0.14}}
          className="fixed inset-0 z-50 bg-[#171A1D]/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            if (!isBusy) onCancel();
          }}
        >
          <motion.div
            key="confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            aria-describedby="confirm-dialog-desc"
            initial={prefersReducedMotion ? {opacity: 1} : {opacity: 0, scale: 0.96, y: 8}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={prefersReducedMotion ? {opacity: 0} : {opacity: 0, scale: 0.96, y: 8}}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.16,
              ease: [0.16, 1, 0.3, 1],
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-[#E2E6EA] rounded-2xl p-6 shadow-xl flex flex-col gap-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                    destructive
                      ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#B91C1C]'
                      : 'bg-[#F4F6F7] border-[#E2E6EA] text-[#1E2D2A]'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="confirm-dialog-title"
                    className="font-display text-base font-semibold text-[#171A1D]"
                  >
                    {title}
                  </h2>
                  <p
                    id="confirm-dialog-desc"
                    className="mt-1.5 text-xs text-[#5A626A] leading-relaxed"
                  >
                    {description}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isBusy}
                onClick={onCancel}
                aria-label={cancelLabel}
                className="p-1.5 rounded-lg text-[#5A626A] hover:text-[#171A1D] hover:bg-[#F4F6F7] disabled:opacity-50 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={onCancel}
                className="px-4 py-2 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={onConfirm}
                className={`px-4 py-2 rounded-lg text-xs font-medium text-white disabled:opacity-50 transition-colors cursor-pointer ${
                  destructive
                    ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                    : 'bg-[#1E2D2A] hover:bg-[#2B3F3B]'
                }`}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
