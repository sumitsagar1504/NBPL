"use client";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
export function HeroContent({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className="hero-content"
      initial={false}
      animate={reduced ? undefined : { y: [5, 0] }}
      transition={{ duration: 0.28 }}
    >
      {children}
    </motion.div>
  );
}
