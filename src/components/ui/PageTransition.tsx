import React from "react";
import { motion, useReducedMotion } from "motion/react";

/**
 * Fades + lifts the screen in whenever `id` changes (tab switch).
 * No exit animation on purpose: the new screen mounts immediately, so there is
 * never a blank flash while a lazy route loads. Honours reduced-motion.
 */
export const PageTransition: React.FC<{ id: string; children: React.ReactNode; className?: string }> = ({ id, children, className }) => {
  const reduce = useReducedMotion();
  return (
    <motion.div
      key={id}
      className={className}
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
};