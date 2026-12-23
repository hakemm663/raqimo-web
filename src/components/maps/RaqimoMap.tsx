import React, { lazy, Suspense, useState } from "react";
import { TileMap, type MapProps, type TileCircle, type TilePin } from "./TileMap";

export type MapPin = TilePin;
export type MapCircle = TileCircle;

const VectorMap = lazy(() => import("./VectorMap"));
let webGl: boolean | undefined;
const hasWebGl = () => (webGl ??= (() => { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } })());

/**
 * The one map Raqimo uses. Streets and 3D buildings where the device can draw them;
 * the plain picture map when it can't, or when the map service does not answer.
 */
export const RaqimoMap: React.FC<MapProps> = (props) => {
  const [plain, setPlain] = useState(() => !hasWebGl());
  if (plain) return <TileMap {...props} />;
  return (
    <Suspense fallback={<div className={`w-full animate-pulse rounded-2xl bg-white/5 ${props.className ?? "h-72"}`} />}>
      <VectorMap {...props} onFail={() => setPlain(true)} />
    </Suspense>
  );
};
