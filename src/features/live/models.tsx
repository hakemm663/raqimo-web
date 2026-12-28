import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { Ball, Box, BUBBLE, CHECK, Coin, Cut, Rod, type Palette, type V3 } from "./kit";
import type { LiveMove, Place } from "./model";

/** One model for each place. `busy` = something is really there now: only then do its parts work. */
interface ModelProps { c: Palette; busy: boolean }
type Tick = (g: THREE.Group, t: number, dt: number) => void;
const Part: React.FC<{ on: boolean; tick: Tick; p?: V3; children: React.ReactNode }> = ({ on, tick, p, children }) => {
  const ref = useRef<THREE.Group>(null);
  useFrame((s, dt) => { if (on && ref.current) tick(ref.current, s.clock.elapsedTime, Math.min(dt, 0.05)); });
  return <group position={p}><group ref={ref}>{children}</group></group>;
};
const Carton: React.FC<{ c: Palette; s?: number; p?: V3 }> = ({ c, s = 0.5, p }) => (
  <group position={p}><Box s={[s, s * 0.85, s]} c={c.wood} r={0.04} /><Box s={[s * 0.24, s * 0.87, s * 1.01]} c={c.pale} r={0.01} /></group>
);

const Chat: React.FC<ModelProps> = ({ c, busy }) => (
  <>
    <Part on={busy} tick={(g, t) => { g.position.y = Math.sin(t * 1.8) * 0.05; }}>
      <Cut shape={BUBBLE} depth={0.3} p={[-0.12, 1.28, 0.1]} c={c.blue} />
      {[-0.42, 0, 0.42].map((x, i) => <Part key={x} on={busy} p={[x - 0.12, 1.3, 0.34]} tick={(g, t) => { g.position.y = Math.max(0, Math.sin(t * 4 - i * 0.7)) * 0.13; }}><Ball r={0.115} c={c.pale} /></Part>)}
    </Part>
    <Cut shape={BUBBLE} depth={0.22} scale={0.55} p={[0.75, 0.62, 0.75]} c={c.teal} />
  </>
);
const Approval: React.FC<ModelProps> = ({ c, busy }) => (
  <>
    <Rod r={0.75} h={0.16} c={c.deep} /><Rod r={0.56} h={0.14} p={[0, 0.16, 0]} c={c.pale} />
    <Part on={busy} p={[0, 1.18, 0]} tick={(g, t) => { g.rotation.y = Math.sin(t * 1.3) * 0.28; g.position.y = Math.sin(t * 1.8) * 0.05; }}>
      <Rod r={0.84} h={0.22} lie="z" c={busy ? c.amber : c.teal} /><Rod r={0.67} h={0.27} lie="z" c={c.pale} />
      <Cut shape={CHECK} depth={0.12} p={[0, -0.05, 0.16]} scale={1.05} c={busy ? c.amber : c.teal} />
    </Part>
  </>
);
const Stock: React.FC<ModelProps> = ({ c }) => (
  <group position={[0, 0, -0.1]}>
    {[-1, 1].flatMap((x) => [-0.35, 0.35].map((z) => <Box key={`${x}${z}`} s={[0.09, 2, 0.09]} p={[x, 0, z]} c={c.deep} r={0.03} />))}
    {[0.12, 0.8, 1.48].map((y) => <Box key={y} s={[2.12, 0.08, 0.84]} p={[0, y, 0]} c={c.mid} r={0.03} />)}
    <Box s={[0.55, 0.46, 0.55]} p={[-0.62, 0.2, 0]} c={c.blue} /><Carton c={c} s={0.52} p={[0.06, 0.2, 0]} /><Box s={[0.46, 0.36, 0.5]} p={[0.66, 0.2, 0]} c={c.teal} />
    <Carton c={c} s={0.5} p={[-0.58, 0.88, 0]} /><Box s={[0.62, 0.4, 0.5]} p={[0.42, 0.88, 0]} c={c.blue} /><Box s={[0.5, 0.36, 0.5]} p={[-0.3, 1.56, 0]} c={c.teal} /><Carton c={c} s={0.42} p={[0.45, 1.56, 0]} />
  </group>
);
const Packing: React.FC<ModelProps> = ({ c, busy }) => (
  <>
    <Box s={[2.5, 0.3, 0.92]} p={[0, 0.34, 0.25]} c={c.deep} r={0.14} /><Box s={[2.36, 0.06, 0.74]} p={[0, 0.62, 0.25]} c={c.ink} r={0.03} />
    {[-0.95, 0.95].map((x) => <Box key={x} s={[0.16, 0.36, 0.7]} p={[x, 0, 0.25]} c={c.mid} r={0.05} />)}
    {[0, 1, 2].map((i) => <Part key={i} on={busy} p={[-0.8 + i * 0.8, 0.68, 0.25]} tick={(g, t) => { const x = ((t * 0.35 + i * 0.8) % 2.4) - 1.2; g.position.x = x + 0.8 - i * 0.8; g.scale.setScalar(Math.min(1, (1.2 - Math.abs(x)) * 5)); }}><Carton c={c} s={0.46} /></Part>)}
    <Box s={[0.75, 1.5, 0.2]} p={[0, 0, -0.55]} c={c.pale} /><Box s={[0.75, 0.24, 1.15]} p={[0, 1.42, -0.08]} c={c.blue} r={0.1} />
  </>
);
const Kitchen: React.FC<ModelProps> = ({ c, busy }) => (
  <>
    <Box s={[2.1, 0.85, 1.15]} c={c.pale} r={0.1} /><Box s={[2.16, 0.08, 1.2]} p={[0, 0.85, 0]} c={c.ink} r={0.03} /><Box s={[1.1, 0.44, 0.06]} p={[0, 0.2, 0.58]} c={c.deep} r={0.03} /><Box s={[1.1, 0.06, 0.1]} p={[0, 0.7, 0.62]} c={c.mid} r={0.02} />
    <Rod r={0.38} h={0.42} p={[-0.48, 0.95, 0]} c={c.blue} /><Rod r={0.4} h={0.07} p={[-0.48, 1.36, 0]} c={c.pale} /><Ball r={0.08} p={[-0.48, 1.48, 0]} c={c.ink} />
    <Rod r={0.38} top={0.44} h={0.13} p={[0.52, 0.95, 0]} c={c.ink} /><Box s={[0.09, 0.07, 0.62]} p={[0.52, 1, 0.66]} c={c.wood} r={0.03} /><Ball r={0.13} p={[0.46, 1.09, 0.03]} c={c.gold} /><Ball r={0.1} p={[0.66, 1.08, -0.08]} c={c.amber} />
    {busy && [0, 1, 2].map((i) => <Part key={i} on p={[-0.48, 1.55, 0]} tick={(g, t) => { const k = (t * 0.45 + i / 3) % 1; g.position.set(Math.sin(k * 5 + i) * 0.1, k * 0.9, 0); g.scale.setScalar(Math.sin(k * Math.PI)); }}><Ball r={0.11} c={c.pale} /></Part>)}
  </>
);
const Quote: React.FC<ModelProps> = ({ c, busy }) => (
  <>
    <Box s={[1.25, 1.75, 0.08]} p={[-0.32, 0.06, -0.38]} rot={[0, 0, 0.09]} c={c.mid} r={0.03} />
    <Box s={[1.3, 1.8, 0.1]} p={[-0.02, 0.04, -0.12]} c={c.pale} r={0.04} /><Box s={[1.02, 0.24, 0.05]} p={[-0.02, 1.42, -0.06]} c={c.blue} r={0.02} />
    {[1.17, 0.95, 0.73].map((y, i) => <Box key={y} s={[[0.98, 0.8, 0.9][i], 0.08, 0.04]} p={[-0.02 - [0, 0.09, 0.04][i], y, -0.06]} c={c.mid} r={0.015} />)}<Box s={[0.42, 0.17, 0.05]} p={[0.26, 0.34, -0.06]} c={c.teal} r={0.02} />
    <Part on={busy} p={[0.82, 0.1, 0.42]} tick={(g, t) => { g.position.y = Math.abs(Math.sin(t * 1.6)) * 0.1; }}>
      <group rotation={[0.2, 0, -0.42]}><Rod r={0.09} h={1.05} p={[0, 0.2, 0]} c={c.amber} /><Rod r={0.015} top={0.09} h={0.2} c={c.wood} /><Rod r={0.092} h={0.14} p={[0, 1.22, 0]} c={c.blue} /></group>
    </Part>
  </>
);
const Workshop: React.FC<ModelProps> = ({ c }) => (
  <>
    <Box s={[1.5, 0.34, 1.05]} p={[-0.1, 0.18, 0.1]} c={c.blue} r={0.13} /><Box s={[1.1, 0.24, 0.9]} p={[-0.1, 0.46, 0.18]} c={c.pale} r={0.11} /><Box s={[1.5, 1.15, 0.32]} p={[-0.1, 0.3, -0.45]} c={c.blue} r={0.15} />
    {[-0.8, 0.6].map((x) => <Box key={x} s={[0.28, 0.66, 1.1]} p={[x, 0.18, 0.1]} c={c.blue} r={0.13} />)}{[-0.75, 0.55].flatMap((x) => [-0.4, 0.55].map((z) => <Rod key={`${x}${z}`} r={0.05} h={0.2} p={[x, 0, z]} c={c.wood} />))}
    {[0, 1, 2].map((i) => <Box key={i} s={[0.3, 0.1, 1.5]} p={[1.15, i * 0.11, 0.05 * i]} c={c.wood} r={0.02} />)}
  </>
);
const Work: React.FC<ModelProps> = ({ c, busy }) => (
  <>
    <Box s={[2.3, 0.12, 1.4]} p={[0, 0.5, 0.05]} c={c.wood} r={0.05} />{[-1, 1].flatMap((x) => [-0.5, 0.6].map((z) => <Rod key={`${x}${z}`} r={0.055} h={0.5} p={[x, 0, z]} c={c.deep} />))}
    <Box s={[1.45, 0.08, 0.86]} p={[-0.1, 0.62, 0.18]} c={c.mid} r={0.04} /><Box s={[1.2, 0.02, 0.44]} p={[-0.1, 0.7, 0.1]} c={c.ink} r={0.01} />
    <group position={[-0.1, 0.68, -0.26]} rotation={[-0.2, 0, 0]}>
      <Box s={[1.45, 1, 0.08]} c={c.mid} r={0.05} /><Box s={[1.3, 0.85, 0.03]} p={[0, 0.07, 0.04]} c={c.ink} r={0.02} />
      {[0.26, 0.42, 0.34, 0.6].map((h, i) => <Part key={i} on={busy} p={[-0.42 + i * 0.28, 0.16, 0.07]} tick={(g, t) => { g.scale.y = 0.85 + Math.sin(t * 2 + i) * 0.15; }}><Box s={[0.17, h, 0.03]} c={i % 2 ? c.teal : c.blue} glow={0.5} r={0.015} /></Part>)}
    </group>
    <Rod r={0.13} h={0.26} p={[0.92, 0.62, 0.3]} c={c.amber} />
  </>
);
const Delivery: React.FC<ModelProps> = ({ c, busy }) => (
  <Part on={busy} tick={(g, t) => { g.position.y = Math.abs(Math.sin(t * 7)) * 0.025; g.rotation.z = Math.sin(t * 3.5) * 0.008; }}>
    <Box s={[1.5, 1.15, 1.05]} p={[-0.42, 0.24, 0]} c={c.pale} r={0.1} /><Box s={[1.52, 0.2, 1.07]} p={[-0.42, 0.62, 0]} c={c.teal} r={0.03} />
    <Box s={[0.82, 0.86, 1.02]} p={[0.72, 0.24, 0]} c={c.blue} r={0.16} /><Box s={[0.1, 0.36, 0.84]} p={[1.09, 0.66, 0]} c={c.ink} r={0.04} /><Box s={[0.42, 0.33, 1.06]} p={[0.78, 0.68, 0]} c={c.ink} r={0.05} />
    {[-0.34, 0.34].map((z) => <Ball key={z} r={0.08} p={[1.12, 0.45, z]} c={c.gold} glow={0.9} />)}
    {[-0.8, 0.7].flatMap((x) => [-0.5, 0.5].map((z) => <group key={`${x}${z}`}><Rod r={0.27} h={0.2} lie="z" p={[x, 0.27, z]} c={c.ink} /><Rod r={0.13} h={0.23} lie="z" p={[x, 0.27, z]} c={c.mid} /></group>))}
  </Part>
);
const Money: React.FC<ModelProps> = ({ c, busy }) => (
  <>
    {([[-0.72, -0.2, 6], [-0.05, -0.5, 9], [0.62, -0.25, 4]] as const).map(([x, z, n]) => Array.from({ length: n }, (_, i) => <Rod key={`${x}${i}`} r={0.33} h={0.095} p={[x + Math.sin(i * 2.1) * 0.02, i * 0.105, z]} c={i % 2 ? c.gold : c.amber} />))}
    {[0, 1, 2].map((i) => <Box key={i} s={[1.1, 0.1, 0.58]} p={[-0.35 + i * 0.03, i * 0.11, 0.68]} c={c.teal} r={0.03} />)}<Box s={[0.24, 0.35, 0.6]} p={[-0.32, 0, 0.68]} c={c.pale} r={0.02} />
    <Part on={busy} p={[0.8, 0.52, 0.62]} tick={(g, _t, dt) => { g.rotation.y += dt * 1.6; }}><Coin c={c.gold} edge={c.amber} r={0.46} /></Part>
  </>
);
/** A three-quarter look towards the middle. The van follows the line, also when it runs right to left. */
export const facing = (p: Place, x: number, isAr: boolean) => (p === "delivery" ? (isAr ? Math.PI + 0.45 : 0.45) : x < 0 ? 0.42 : -0.42);
export const MODELS: Record<Place, React.FC<ModelProps>> = { chat: Chat, approval: Approval, stock: Stock, packing: Packing, kitchen: Kitchen, quote: Quote, workshop: Workshop, work: Work, delivery: Delivery, money: Money };

/** What travels along the road: a message, a paper, a carton, a coin. */
export const Traveller: React.FC<{ kind: LiveMove["kind"]; c: Palette }> = ({ kind, c }) => {
  if (kind === "payment") return <group position={[0, 0.5, 0]}><Coin c={c.gold} edge={c.amber} r={0.5} /></group>;
  if (kind === "message") return <Cut shape={BUBBLE} depth={0.24} scale={0.62} p={[0, 0.6, 0]} c={c.blue} glow={0.25} />;
  if (kind === "approval") return <group position={[0, 0.5, 0]}><Rod r={0.48} h={0.16} lie="z" c={c.amber} glow={0.25} /><Cut shape={CHECK} depth={0.05} p={[0, -0.03, 0.1]} scale={0.7} c={c.pale} /></group>;
  if (kind === "quote" || kind === "project") return <group><Box s={[0.72, 0.95, 0.09]} c={c.pale} r={0.04} /><Box s={[0.54, 0.14, 0.04]} p={[0, 0.7, 0.05]} c={c.blue} r={0.01} /><Box s={[0.5, 0.06, 0.04]} p={[0, 0.5, 0.05]} c={c.mid} r={0.01} /><Box s={[0.5, 0.06, 0.04]} p={[0, 0.34, 0.05]} c={c.mid} r={0.01} /></group>;
  return <Carton c={c} s={0.72} />;
};
