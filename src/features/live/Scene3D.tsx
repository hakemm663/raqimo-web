import React, { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { animate, createTimeline, spring, stagger } from "animejs";
import "animejs/adapters/three";
import { along, AMBER, BLUE, CYAN, GREEN, HOLO, holo, Light, TIME } from "./kit";
import { anchorOf, DISC, fit, heightFor, isWide, planFor, type Plan } from "./layout";
import { facing, MODELS, Traveller } from "./models";
import { route, type LiveMove, type LivePlace, type Place } from "./model";
import { PlaceTag } from "./PlaceTag";
import { Core, Glow, Sky } from "./space";

export interface SceneProps { places: LivePlace[]; move: LiveMove | null; onMoved: () => void; onOpen: (p: Place) => void; isAr: boolean; still: boolean; width: number }

const beamMat = (c: THREE.Color) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: c }, uO: { value: 0.2 }, uTime: TIME },
  vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
  fragmentShader: "uniform vec3 uC; uniform float uO; uniform float uTime; varying vec2 vU; void main(){ float a = pow(clamp(1.-vU.y, 0., 1.), 2.6) * (.8+.2*sin(vU.x*188.)); gl_FragColor = vec4(uC, a*uO); }" });

/** One place: a floating disc with a ring of light, a beam, and its model as a hologram. */
const Station: React.FC<{ p: LivePlace; at: THREE.Vector3; colour: THREE.Color; still: boolean; hover: boolean; landing: string; isAr: boolean; onHover: (on: boolean) => void; onOpen: () => void; root: (g: THREE.Group | null) => void }> = ({ p, at, colour, still, hover, landing, isAr, onHover, onOpen, root }) => {
  const body = useRef<THREE.Group>(null); const dial = useRef<THREE.Mesh>(null); const invalidate = useThree((s) => s.invalidate);
  const need = p.needsYou > 0; const Model = MODELS[p.key]; const c = useMemo(() => (need ? new THREE.Color(AMBER) : colour), [need, colour]);
  const beam = useMemo(() => beamMat(c), [c]); const base = need ? 0.26 : p.count ? 0.17 : 0.08;
  useEffect(() => { beam.uniforms.uO.value = base; invalidate(); return () => beam.dispose(); }, [beam, base, invalidate]);
  useEffect(() => {
    if (still || !body.current) return;
    const a = animate(body.current, { y: hover ? 0.32 : 0, duration: 420, ease: spring({ bounce: 0.35, duration: 420 }) }), b = animate(beam.uniforms.uO, { value: hover ? 0.75 : base, duration: 260 });
    return () => { a.pause(); b.pause(); };
  }, [hover, still, beam, base]);
  useEffect(() => {
    const g = body.current; if (!g || !landing || still) return;
    const a = createTimeline().add(g, { y: -0.3, duration: 110, ease: "outQuad" }).add(g, { y: 0, duration: 760, ease: spring({ bounce: 0.6, duration: 760 }) }).add(beam.uniforms.uO, { value: [1.3, base], duration: 1000, ease: "outQuad" }, 0);
    return () => { a.pause(); g.position.y = 0; beam.uniforms.uO.value = base; };
  }, [landing]); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((s, dt) => { if (!still && p.count > 0 && dial.current) dial.current.rotation.z += dt * (need ? 0.5 : 0.22); });
  return (
    <group position={at}><group ref={root}><group ref={body} onClick={(e) => { e.stopPropagation(); onOpen(); }} onPointerOver={(e) => { e.stopPropagation(); onHover(true); }} onPointerOut={() => onHover(false)}>
      <mesh position={[0, -0.13, 0]} material={holo("#0c2352")} dispose={null}><cylinderGeometry args={[DISC, DISC * 0.94, 0.2, 72]} /></mesh>
      <mesh position={[0, -0.42, 0]} material={holo("#081a40")} dispose={null}><cylinderGeometry args={[DISC * 0.8, DISC * 0.28, 0.4, 48]} /></mesh>
      <mesh position={[0, -0.66, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[DISC * 0.27, 32]} /><Light c={c} power={1.6} /></mesh>
      <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[DISC * 0.985, 0.028, 10, 96]} /><Light c={c} power={need || hover ? 1.5 : 1.15} /></mesh>
      <mesh ref={dial} position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[DISC * 0.8, DISC * 0.85, 48, 1, 0, Math.PI * 1.45]} /><Light c={c} o={0.6} /></mesh>
      <mesh position={[0, -0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[DISC * 0.78, 48]} /><Light c={c} o={0.045} /></mesh>
      <mesh position={[0, 1.2, 0]} material={beam}><cylinderGeometry args={[DISC * 1.06, DISC * 0.95, 2.4, 64, 1, true]} /></mesh>
      <group position={[0, 0.12, 0]} rotation={[0, facing(p.key, at.x, isAr), 0]} scale={0.92}><Model c={HOLO} busy={!still && p.count > 0} /></group>
    </group></group></group>
  );
};

/** The line of energy between the places. Quiet on its own; the part behind a traveller shines. */
const Line: React.FC<{ plan: Plan; head: { u: { value: number }; from: { value: number }; on: { value: number } } }> = ({ plan, head }) => {
  const [tube, haze, mat, soft] = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(plan.spots.map((s) => s.clone().setY(s.y - 0.2)), false, "catmullrom", 0.5);
    const make = (o: number) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: new THREE.Color(BLUE) }, uM: { value: new THREE.Color(CYAN) }, uB: { value: new THREE.Color(GREEN) }, uU: head.u, uF: head.from, uOn: head.on, uO: { value: o } },
      vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: `uniform vec3 uA; uniform vec3 uM; uniform vec3 uB; uniform float uU; uniform float uF; uniform float uOn; uniform float uO; varying vec2 vU;
        void main(){ vec3 c = vU.x < .5 ? mix(uA,uM,vU.x*2.) : mix(uM,uB,vU.x*2.-1.); float lo = min(uU,uF), hi = max(uU,uF); float in_ = step(lo,vU.x)*step(vU.x,hi); float tail = in_ * exp(-abs(vU.x-uU)*7.) * uOn; gl_FragColor = vec4(c*(1.+tail*2.4), uO*(.55+tail*1.6)); }` });
    // Tube parameter = curve parameter (not length), so it matches the traveller.
    const g = (r: number) => { const t = new THREE.TubeGeometry(curve, 220, r, 8, false); const p = t.attributes.uv as THREE.BufferAttribute; const L = curve.getLengths(400), all = L[L.length - 1]; for (let i = 0; i <= 220; i++) { const d = (i / 220) * all; let k = 0; while (k < 400 && L[k + 1] < d) k++; const f = L[k + 1] > L[k] ? (d - L[k]) / (L[k + 1] - L[k]) : 0; for (let j = 0; j <= 8; j++) p.setX(i * 9 + j, Math.min(1, (k + f) / 400)); } return t; };
    return [g(0.03), g(0.13), make(1), make(0.16)] as const;
  }, [plan, head]);
  return <><mesh geometry={tube} material={mat} /><mesh geometry={haze} material={soft} /></>;
};

const LEG = 820;
/** What really happened, flying as a comet: along the line, or in from space when it starts here. */
const Comet: React.FC<{ move: LiveMove; plan: Plan; stops: number[]; still: boolean; head: { u: { value: number }; from: { value: number }; on: { value: number } }; onLand: () => void; onDone: () => void }> = ({ move, plan, stops, still, head, onLand, onDone }) => {
  const body = useRef<THREE.Group>(null); const waves = useRef<(THREE.Mesh | null)[]>([]); const trail = useRef<THREE.Points>(null); const past = useRef<THREE.Vector3[]>([]);
  const calls = useRef({ onLand, onDone }); calls.current = { onLand, onDone };
  const { spots, curve } = plan; const last = spots.length - 1; const end = spots[stops[stops.length - 1]];
  const colour = move.kind === "payment" ? GREEN : move.kind === "approval" ? AMBER : move.kind === "message" ? BLUE : CYAN;
  const N = 46; const [geo, mat] = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute("aK", new THREE.BufferAttribute(Float32Array.from({ length: N }, (_, i) => 1 - i / N), 1));
    return [g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color(colour) }, uD: { value: Math.min(2, window.devicePixelRatio || 1) } }, vertexShader: "attribute float aK; uniform float uD; varying float vK; void main(){ vK = aK; vec4 m = modelViewMatrix*vec4(position,1.); gl_PointSize = uD*aK*620./-m.z; gl_Position = projectionMatrix*m; }", fragmentShader: "uniform vec3 uC; varying float vK; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(uC*1.5, pow(vK,1.6)*.42*smoothstep(.5,0.,d)); }" })] as const; }, [colour]);
  useEffect(() => {
    const g = body.current; if (still || !g) return;
    const a = stops[0] / last, b = stops[stops.length - 1] / last; const legs = stops.length - 1; const s = { k: 0, up: 0 }; const v = new THREE.Vector3();
    const start = new THREE.Vector3(end.x * 1.5 + (end.x < 0 ? -7 : 7), 7.5, end.z - 13); const bend = new THREE.Vector3(end.x * 1.1, 6, end.z - 3);
    const put = () => {
      if (legs) { const t = a + (b - a) * s.k; curve.getPoint(t, v); g.position.set(v.x, v.y + 0.7 + s.up * 1.75 + Math.abs(Math.sin(t * last * Math.PI)) * 0.55 * s.up, v.z); head.u.value = t; }
      else { const k = s.k, q = 1 - k; g.position.set(q * q * start.x + 2 * q * k * bend.x + k * k * end.x, q * q * start.y + 2 * q * k * bend.y + k * k * (end.y + 2.2), q * q * start.z + 2 * q * k * bend.z + k * k * end.z); }
    };
    past.current = []; head.from.value = a; head.u.value = a; head.on.value = legs ? 1 : 0; put();
    const tl = createTimeline({ onUpdate: put, onComplete: () => { head.on.value = 0; calls.current.onDone(); } });
    tl.add(g, { scale: [0.001, 1], duration: 380, ease: "outBack" }, 0).add(s, { up: 1, duration: legs ? 420 : 10, ease: "outCubic" }, 0).add(s, { k: 1, duration: legs ? legs * LEG : 1150, ease: legs ? "inOutCubic" : "outCubic" }, legs ? 260 : 0)
      .call(() => calls.current.onLand(), "+=60").add(g, { scale: 0.001, duration: 300, ease: "inBack" }, "<<").add(s, { up: 0, duration: 300, ease: "inQuad" }, "<<").add(head.on, { value: 0, duration: 700 }, "<<");
    waves.current.forEach((w, i) => { if (w) tl.add(w, { scale: [0.3, 1.9 + i * 0.7], opacity: [0.95 - i * 0.3, 0], duration: 850, ease: "outExpo" }, `<<+=${40 + i * 70}`); });
    return () => { tl.pause(); head.on.value = 0; };
  }, [move.id, still]); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((st) => {
    const g = body.current; if (!g || still) return; g.rotation.y = move.kind === "payment" ? st.clock.elapsedTime * 4 : Math.sin(st.clock.elapsedTime * 3) * 0.35;
    const p = geo.attributes.position as THREE.BufferAttribute; past.current.unshift(g.position.clone()); past.current.length = Math.min(past.current.length, N);
    for (let i = 0; i < N; i++) { const q = past.current[Math.min(i, past.current.length - 1)]; p.setXYZ(i, q.x, q.y + 0.4, q.z - 0.1); } p.needsUpdate = true; if (trail.current) trail.current.visible = g.scale.x > 0.02;
  });
  if (still) return <group position={[end.x, end.y + 2.4, end.z]}><Traveller kind={move.kind} c={HOLO} /></group>;
  return (
    <>
      <group ref={body} scale={0.001}><Traveller kind={move.kind} c={HOLO} /><mesh position={[0, 0.45, 0]}><sphereGeometry args={[0.72, 24, 18]} /><Light c={colour} o={0.13} /></mesh></group>
      <points ref={trail} geometry={geo} material={mat} frustumCulled={false} />
      {[0, 1].map((i) => <mesh key={i} ref={(m) => { waves.current[i] = m; }} position={[end.x, end.y + 0.06, end.z]} rotation={[-Math.PI / 2, 0, 0]} scale={0.001}><ringGeometry args={[1.0, 1.05, 72]} /><Light c={colour} o={0} power={1.8} /></mesh>)}
    </>
  );
};

/** Keeps the camera on the scene, drifts a little with the pointer, and hangs each tag under its place. */
const Rig: React.FC<{ plan: Plan; still: boolean; wide: boolean; tags: React.RefObject<(HTMLDivElement | null)[]> }> = ({ plan, still, wide, tags }) => {
  const { camera, size, invalidate } = useThree(); const target = useRef(new THREE.Vector3()); const home = useRef(new THREE.Vector3()); const sway = useRef({ x: 0, y: 0 }); const v = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => { target.current = fit(camera as THREE.PerspectiveCamera, plan, size.width, size.height, wide); home.current.copy(camera.position); invalidate(); }, [camera, plan, wide, size.width, size.height, invalidate]);
  useFrame((s) => {
    if (!still) {
      sway.current.x += (s.pointer.x - sway.current.x) * 0.04; sway.current.y += (s.pointer.y - sway.current.y) * 0.04; const d = home.current.distanceTo(target.current);
      camera.position.copy(home.current); camera.position.x += sway.current.x * d * 0.03; camera.position.y += sway.current.y * d * 0.016; camera.lookAt(target.current); camera.updateMatrixWorld();
    }
    plan.spots.forEach((p, i) => { const el = tags.current[i]; if (!el) return; v.copy(anchorOf(p)).project(camera); el.style.transform = `translate(-50%, 6px) translate(${(((v.x + 1) / 2) * size.width).toFixed(1)}px, ${(((1 - v.y) / 2) * size.height).toFixed(1)}px)`; el.style.opacity = "1"; });
  });
  return null;
};
/** The places light up one after the other when the page opens. */
const Entrance: React.FC<{ roots: React.RefObject<(THREE.Group | null)[]>; still: boolean; layout: string }> = ({ roots, still, layout }) => {
  useEffect(() => {
    const all = roots.current.filter((g): g is THREE.Group => !!g); if (still || !all.length) return;
    const a = animate(all, { scale: [0.001, 1], y: [-2.4, 0], delay: stagger(95), ease: spring({ bounce: 0.3, duration: 700 }) });
    return () => { a.pause(); all.forEach((g) => { g.scale.setScalar(1); g.position.y = 0; }); };
  }, [roots, still, layout]);
  return null;
};

const Scene3D: React.FC<SceneProps> = ({ places, move, onMoved, onOpen, isAr, still, width }) => {
  const n = places.length, wide = isWide(width, n), keys = places.map((p) => p.key).join();
  const plan = useMemo(() => planFor(n, wide, isAr), [n, wide, isAr]); const colours = useMemo(() => places.map((_, i) => along(i, n)), [n]); // eslint-disable-line react-hooks/exhaustive-deps
  const [hover, setHover] = useState<Place | null>(null); const [seen, setSeen] = useState(true); const [landing, setLanding] = useState<{ place: Place; id: string } | null>(null);
  const tags = useRef<(HTMLDivElement | null)[]>([]); const roots = useRef<(THREE.Group | null)[]>([]); const box = useRef<HTMLDivElement>(null);
  const head = useMemo(() => ({ u: { value: 0 }, from: { value: 0 }, on: { value: 0 } }), []);
  // Off screen: stop drawing and save the battery.
  useEffect(() => { const o = new IntersectionObserver(([e]) => setSeen(e.isIntersecting)); if (box.current) o.observe(box.current); return () => o.disconnect(); }, []);
  const stops = useMemo(() => (move ? route(places.map((p) => p.key), move.from, move.to).map((k) => places.findIndex((p) => p.key === k)) : []), [move, keys]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={box} className="relative w-full" data-scene="3d" data-moving={move?.id ?? ""} style={{ height: heightFor(width, n, wide), cursor: hover ? "pointer" : undefined }}>
      <Canvas aria-hidden="true" className="rq-live-canvas !absolute inset-0" dpr={[1, 1.6]} frameloop={still ? "demand" : seen ? "always" : "never"} style={{ touchAction: "pan-y" }} gl={{ antialias: false, alpha: false, powerPreference: "high-performance", toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1 }}>
        <Sky /><Core at={plan.core} size={plan.size} still={still} beat={landing?.id ?? ""} /><Line plan={plan} head={head} />
        {places.map((p, i) => <Station key={p.key} p={p} at={plan.spots[i]} colour={colours[i]} still={still} hover={hover === p.key} landing={landing?.place === p.key ? landing.id : ""} isAr={isAr} root={(g) => { roots.current[i] = g; }} onHover={(on) => setHover((h) => (on ? p.key : h === p.key ? null : h))} onOpen={() => onOpen(p.key)} />)}
        {move && stops.length > 0 && <Comet key={move.id} move={move} plan={plan} stops={stops} still={still} head={head} onLand={() => setLanding({ place: move.to, id: move.id })} onDone={onMoved} />}
        <Entrance roots={roots} still={still} layout={`${wide}${isAr}${keys}`} /><Rig plan={plan} still={still} wide={wide} tags={tags} /><Glow />
      </Canvas>
      {places.map((p, i) => (
        <div key={p.key} ref={(el) => { tags.current[i] = el; }} dir={isAr ? "rtl" : "ltr"} className="absolute left-0 top-0 opacity-0 transition-opacity duration-500">
          <PlaceTag place={p} isAr={isAr} small={width < 480} colour={`#${colours[i].getHexString()}`} onOpen={() => onOpen(p.key)} onHover={(on) => setHover(on ? p.key : null)} />
        </div>
      ))}
    </div>
  );
};
export default Scene3D;
