import React from 'react';
import {AlertTriangle, CheckCircle2, Info, X} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  tone: ToastTone;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
  dismissLabel?: string;
}

/**
 * Accessible bottom-right notification stack for non-blocking feedback.
 */
export const ToastContainer: React.FC<ToastContainerProps> = ({
  toasts,
  onDismiss,
  dismissLabel = 'Dismiss',
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="no-print fixed bottom-5 right-5 z-[60] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const toneClasses =
            toast.tone === 'error'
              ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
              : toast.tone === 'success'
                ? 'bg-[#1E2D2A] border-[#1E2D2A] text-white'
                : 'bg-white border-[#DCE0E5] text-[#171A1D]';

          const iconColor =
            toast.tone === 'error'
              ? 'text-[#B91C1C]'
              : toast.tone === 'success'
                ? 'text-[#9EC4B8]'
                : 'text-[#1E2D2A]';

          return (
            <motion.div
              key={toast.id}
              layout={!prefersReducedMotion}
              role={toast.tone === 'error' ? 'alert' : 'status'}
              initial={prefersReducedMotion ? false : {opacity: 0, y: 12, scale: 0.96}}
              animate={{opacity: 1, y: 0, scale: 1}}
              exit={prefersReducedMotion ? undefined : {opacity: 0, y: 8, scale: 0.96}}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.18,
                ease: [0.16, 1, 0.3, 1],
              }}
              className={`pointer-events-auto flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 shadow-lg text-xs font-medium ${toneClasses}`}
            >
              {toast.tone === 'error' ? (
                <AlertTriangle className={`w-4 h-4 shrink-0 ${iconColor}`} aria-hidden="true" />
              ) : toast.tone === 'success' ? (
                <CheckCircle2 className={`w-4 h-4 shrink-0 ${iconColor}`} aria-hidden="true" />
              ) : (
                <Info className={`w-4 h-4 shrink-0 ${iconColor}`} aria-hidden="true" />
              )}

              <span className="flex-1 min-w-0 leading-snug">{toast.message}</span>

              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onAction?.();
                    onDismiss(toast.id);
                  }}
                  className={`shrink-0 underline underline-offset-2 font-semibold cursor-pointer ${
                    toast.tone === 'success' ? 'text-white' : 'text-[#1E2D2A]'
                  }`}
                >
                  {toast.actionLabel}
                </button>
              )}

              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label={dismissLabel}
                className={`p-1 rounded-md shrink-0 cursor-pointer transition-opacity hover:opacity-80 ${
                  toast.tone === 'success' ? 'text-white/80' : 'text-[#5A626A]'
                }`}
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
