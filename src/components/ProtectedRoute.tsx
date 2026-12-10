import React from 'react';
import type {User} from 'firebase/auth';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';

interface ProtectedRouteProps {
  authReady: boolean;
  user: User | null;
  fallback: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Route protection boundary ensuring all principal workspace pages
 * remain inaccessible until the visitor completes Sign-In or Sign-Up.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  authReady,
  user,
  fallback,
  children,
}) => {
  const prefersReducedMotion = useReducedMotion();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F8] flex items-center justify-center p-6">
        <motion.div
          initial={prefersReducedMotion ? false : {opacity: 0, y: 6}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: prefersReducedMotion ? 0 : 0.18}}
          className="flex flex-col items-center gap-3 text-center"
        >
          <div className="w-7 h-7 rounded-full border-2 border-[#DCE0E5] border-t-[#1E2D2A] animate-spin" />
          <span className="font-display text-sm font-medium text-[#5A626A]">
            Verifying session...
          </span>
        </motion.div>
      </div>
    );
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      {!user ? (
        <motion.div
          key="auth-gate"
          initial={prefersReducedMotion ? false : {opacity: 0}}
          animate={{opacity: 1}}
          exit={prefersReducedMotion ? undefined : {opacity: 0}}
          transition={{duration: prefersReducedMotion ? 0 : 0.16}}
        >
          {fallback}
        </motion.div>
      ) : (
        <motion.div
          key={`protected-workspace-${user.uid}`}
          initial={prefersReducedMotion ? false : {opacity: 0}}
          animate={{opacity: 1}}
          exit={prefersReducedMotion ? undefined : {opacity: 0}}
          transition={{duration: prefersReducedMotion ? 0 : 0.18}}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
