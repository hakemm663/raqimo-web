import React, { lazy, Suspense, useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Scene } from "./Scene";
import type { SceneProps } from "./Scene3D";

const Scene3D = lazy(() => import("./Scene3D"));

/** 3D needs WebGL 2 and a device that is not very weak; the person can also have asked to save data. */
let can: boolean | null = null;
function can3D(): boolean {
  if (can !== null) return can;
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if ((n.deviceMemory ?? 8) <= 1 || n.connection?.saveData) return (can = false);
  try { const gl = document.createElement("canvas").getContext("webgl2"); can = !!gl; gl?.getExtension("WEBGL_lose_context")?.loseContext(); } catch { can = false; }
  return can;
}
/** If the 3D part cannot load or fails, the drawn picture takes its place. */
class Safe extends React.Component<{ instead: React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.instead : this.props.children; }
}

export const SceneBox: React.FC<Omit<SceneProps, "still" | "width">> = (props) => {
  const box = useRef<HTMLDivElement>(null); const [width, setWidth] = useState(0); const still = !!useReducedMotion();
  // The space it really has decides the layout, not the window: the side menu can be open.
  useLayoutEffect(() => { const el = box.current; if (!el) return; setWidth(el.clientWidth); const o = new ResizeObserver(() => setWidth(el.clientWidth)); o.observe(el); return () => o.disconnect(); }, []);
  const drawn = <Scene {...props} tall={width < 768} />;
  return (
    <div ref={box} className="w-full" style={{ minHeight: 360 }}>
      {width > 0 && (can3D() ? <Safe instead={drawn}><Suspense fallback={<div className="grid min-h-[360px] place-items-center" aria-hidden="true"><span className="size-10 animate-spin rounded-full border-2 border-cyan-500/20 border-t-cyan-400" /></div>}><Scene3D {...props} still={still} width={width} /></Suspense></Safe> : drawn)}
    </div>
  );
};
