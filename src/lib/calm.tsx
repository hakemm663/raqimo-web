import React from "react";

/**
 * For lazy(): a page that uses `motion`, inside the setting that follows the person's
 * "reduce motion" choice. Kept here so pages without animations never download the library.
 */
export async function calm<P extends object>(load: () => Promise<React.ComponentType<P>>): Promise<{ default: React.FC<P> }> {
  const [Page, { MotionConfig }] = await Promise.all([load(), import("motion/react")]);
  return { default: (props) => <MotionConfig reducedMotion="user"><Page {...props} /></MotionConfig> };
}
