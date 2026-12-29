import React, { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** Raqimo's own colours: the blue and the green of the logo. Amber is kept for one meaning: a person is needed. */
export const BLUE = "#1f7bff", CYAN = "#19c3ff", GREEN = "#12f0b8", AMBER = "#ffab2e", INK = "#050d22";
export interface Palette { pale: string; mid: string; deep: string; blue: string; teal: string; amber: string; gold: string; wood: string; ink: string }
export const HOLO: Palette = { pale: "#d3eaff", mid: "#5b95ea", deep: "#2650b4", blue: BLUE, teal: GREEN, amber: CYAN, gold: GREEN, wood: "#3f8dff", ink: "#0a1a44" };
/** The colour of a place on the way from blue (first contact) to green (money). */
export const along = (i: number, n: number) => new THREE.Color(BLUE).lerp(new THREE.Color(CYAN), Math.min(1, (i / Math.max(1, n - 1)) * 2)).lerp(new THREE.Color(GREEN), Math.max(0, (i / Math.max(1, n - 1)) * 2 - 1));
export type V3 = [number, number, number];
/** One clock for every shader. */
export const TIME = { value: 0 };

const VERT = `varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
/** Glass lit from inside: dark body, bright edges that run from blue to green, a fine scan line. */
const HOLO_FRAG = `uniform vec3 uC; uniform vec3 uA; uniform vec3 uB; uniform float uTime; uniform float uGlow; varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){ vec3 n = normalize(vN); vec3 v = normalize(vV); float up = clamp(vW.y / 2.4, 0., 1.);
  float key = max(dot(n, normalize(vec3(-.45,.75,.6))), 0.); float back = max(dot(n, normalize(vec3(.8,.15,-.5))), 0.);
  float rim = pow(1. - max(dot(n, v), 0.), 2.4); float spec = pow(max(dot(reflect(-v, n), normalize(vec3(-.35,.8,.5))), 0.), 26.);
  vec3 edge = mix(uA, uB, up); vec3 c = uC * (.14 + .85 * key) + edge * back * .28 + edge * rim * 1.2 + vec3(.75,.92,1.) * spec * .5 + uC * uGlow;
  c *= .975 + .025 * sin(vW.y * 70. - uTime * 2.2); gl_FragColor = vec4(c, 1.); }`;
const mats = new Map<string, THREE.ShaderMaterial>();
export function holo(c: string, glow = 0): THREE.ShaderMaterial {
  const k = `${c}|${glow}`; let m = mats.get(k);
  if (!m) mats.set(k, (m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: HOLO_FRAG, uniforms: { uC: { value: new THREE.Color(c) }, uA: { value: new THREE.Color(BLUE) }, uB: { value: new THREE.Color(GREEN) }, uTime: TIME, uGlow: { value: glow } } })));
  return m;
}
/** Pure light: adds to what is behind it. */
export const Light: React.FC<{ c: THREE.ColorRepresentation; o?: number; power?: number }> = ({ c, o = 1, power = 1 }) => {
  const color = useMemo(() => new THREE.Color(c).multiplyScalar(power), [c, power]);
  return <meshBasicMaterial color={color} transparent opacity={o} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />;
};

const boxes = new Map<string, THREE.BufferGeometry>();
function roundedBox(s: V3, r: number) {
  const k = `${s}|${r}`; let g = boxes.get(k);
  if (!g) boxes.set(k, (g = new RoundedBoxGeometry(s[0], s[1], s[2], 3, Math.min(r, ...s.map((n) => n / 2.01)))));
  return g;
}
interface Look { c: string; glow?: number }
/** A soft box standing at p (p is the middle of its bottom). */
export const Box: React.FC<Look & { s: V3; p?: V3; r?: number; rot?: V3 }> = ({ s, p = [0, 0, 0], r = 0.07, rot, c, glow }) => (
  <mesh geometry={roundedBox(s, r)} material={holo(c, glow)} position={[p[0], p[1] + s[1] / 2, p[2]]} rotation={rot} dispose={null} />
);
/** A cylinder standing at p; with `lie` it lies along x or z. */
export const Rod: React.FC<Look & { r: number; h: number; p?: V3; lie?: "x" | "z"; top?: number }> = ({ r, h, p = [0, 0, 0], lie, top, c, glow }) => {
  const g = useMemo(() => new THREE.CylinderGeometry(top ?? r, r, h, 40), [r, h, top]);
  return <mesh geometry={g} material={holo(c, glow)} position={lie ? p : [p[0], p[1] + h / 2, p[2]]} rotation={lie === "x" ? [0, 0, Math.PI / 2] : lie === "z" ? [Math.PI / 2, 0, 0] : undefined} dispose={null} />;
};
export const Ball: React.FC<Look & { r: number; p?: V3 }> = ({ r, p = [0, 0, 0], c, glow }) => {
  const g = useMemo(() => new THREE.SphereGeometry(r, 24, 18), [r]);
  return <mesh geometry={g} material={holo(c, glow)} position={p} dispose={null} />;
};
/** A flat outline made thick, with soft edges. Stands up, facing +z. */
export const Cut: React.FC<Look & { shape: THREE.Shape; depth: number; p?: V3; scale?: number; rot?: V3 }> = ({ shape, depth, p = [0, 0, 0], scale = 1, rot, c, glow }) => {
  const g = useMemo(() => { const x = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 4, curveSegments: 16 }); x.translate(0, 0, -depth / 2); return x; }, [shape, depth]);
  return <mesh geometry={g} material={holo(c, glow)} position={p} scale={scale} rotation={rot} dispose={null} />;
};
const line = (pts: [number, number][]) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
export const CHECK = line([[-0.42, 0.02], [-0.27, 0.17], [-0.1, 0], [0.28, 0.4], [0.43, 0.25], [-0.1, -0.3]]);
export const BUBBLE = (() => {
  const s = new THREE.Shape(); const w = 0.85, h = 0.56, r = 0.26;
  s.moveTo(-w + r, -h); s.lineTo(-0.42, -h); s.lineTo(-0.55, -h - 0.34); s.lineTo(-0.05, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r);
  s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
  return s;
})();
/** The Raqimo R with its arrow, traced from public/icon-512.png (512 px box), centred, one unit high. */
export const MARK = (() => {
  const at = (x: number, y: number): [number, number] => [(x - 256) / 328, (262 - y) / 328];
  const s = new THREE.Shape(); const L = (...p: number[][]) => p.forEach(([x, y]) => s.lineTo(...at(x, y)));
  s.moveTo(...at(120, 98)); L([315, 98]); s.bezierCurveTo(...at(372, 98), ...at(412, 142), ...at(412, 202)); s.bezierCurveTo(...at(412, 262), ...at(372, 304), ...at(316, 306));
  L([402, 404], [406, 416], [396, 426], [312, 426], [304, 423], [208, 320], [203, 317], [119, 404], [108, 406], [101, 396], [101, 304]); s.bezierCurveTo(...at(101, 282), ...at(148, 226), ...at(182, 226));
  L([256, 226], [250, 250], [271, 229], [263, 219], [308, 205], [312, 208], [297, 250], [288, 245], [238, 299], [234, 299], [204, 264], [199, 262], [194, 264], [146, 320], [154, 333], [200, 283], [204, 284], [237, 321], [242, 321], [328, 244]);
  s.bezierCurveTo(...at(350, 216), ...at(336, 173), ...at(300, 173)); L([155, 173], [147, 169], [110, 120], [109, 106]); s.closePath(); return s;
})();
/** A coin standing on its edge, facing +z. */
export const Coin: React.FC<{ r?: number; c: string; edge: string }> = ({ r = 0.42, c, edge }) => (
  <group><Rod r={r} h={0.12} lie="z" c={c} glow={0.12} /><Rod r={r * 0.76} h={0.15} lie="z" c={edge} /><Cut shape={MARK} depth={0.02} scale={r * 1.05} p={[0, 0, 0.08]} c="#eafffb" glow={0.5} /></group>
);
