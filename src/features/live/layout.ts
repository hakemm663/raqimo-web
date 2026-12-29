import * as THREE from "three";

export const DISC = 1.45;
export const isWide = (width: number, n: number) => width >= n * 142;
export const tagWidth = (width: number) => (width < 480 ? 138 : 150);
export const TAG_H = 50;

export interface Plan { spots: THREE.Vector3[]; curve: THREE.CatmullRomCurve3; core: THREE.Vector3; size: number }
/** Wide: the places hang in a bow around the Raqimo core. Narrow: they wind down below it. Arabic starts at the right. */
export function planFor(n: number, wide: boolean, isAr: boolean): Plan {
  const flip = isAr ? -1 : 1; const last = Math.max(1, n - 1);
  const spots = Array.from({ length: n }, (_, i) => {
    if (!wide) return new THREE.Vector3((i % 2 ? 1 : -1) * 2.35 * flip, 0, i * 3.7);
    const u = (i / last) * 2 - 1;
    return new THREE.Vector3(u * last * 2.35 * flip, Math.abs(u) * 0.5, 3.4 - u * u * 6.4);
  });
  const core = wide ? new THREE.Vector3(0, 3.5, -6.5) : new THREE.Vector3(0, 2.4, -5.6);
  return { spots, curve: new THREE.CatmullRomCurve3(spots, false, "catmullrom", 0.5), core, size: wide ? 3.7 : 2.7 };
}
export function heightFor(width: number, n: number, wide: boolean): number {
  if (wide) return Math.round(Math.max(440, Math.min(660, width * (n > 5 ? 0.47 : 0.52))));
  return Math.round((Math.min(width, 520) / 8.4) * ((n - 1) * 2.62 + 7.4) + TAG_H);
}
/** Under the front edge of a place, where its tag hangs. */
export const anchorOf = (s: THREE.Vector3) => new THREE.Vector3(s.x, s.y - 0.45, s.z + DISC);

/** Moves the camera until every place, tag and the core is inside the picture, in the middle. */
export function fit(cam: THREE.PerspectiveCamera, plan: Plan, w: number, h: number, wide: boolean) {
  const dir = new THREE.Vector3(0, wide ? 0.42 : 1.02, 1).normalize(); const tag = tagWidth(w) / 2; const { spots, core, size } = plan;
  const pts = spots.flatMap((s) => [[-DISC, 0, 0], [DISC, 0, 0], [0, 2.7, 0]].map(([x, y, z]) => new THREE.Vector3(s.x + x, s.y + y, s.z + z)));
  pts.push(new THREE.Vector3(0, core.y + size * 0.74, core.z), new THREE.Vector3(-size * 1.2, core.y, core.z), new THREE.Vector3(size * 1.2, core.y, core.z));
  const target = new THREE.Vector3(); let dist = 40; const v = new THREE.Vector3();
  cam.aspect = w / h; cam.fov = wide ? 28 : 22; cam.near = 0.5; cam.far = 500; cam.updateProjectionMatrix();
  const place = () => { cam.position.copy(target).addScaledVector(dir, dist); cam.lookAt(target); cam.updateMatrixWorld(true); };
  const px = (p: THREE.Vector3) => { v.copy(p).project(cam); return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h]; };
  place();
  for (let i = 0; i < 20; i++) {
    let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
    for (const p of pts) { const [x, y] = px(p); l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
    for (const s of spots) { const [x, y] = px(anchorOf(s)); l = Math.min(l, x - tag); r = Math.max(r, x + tag); b = Math.max(b, y + TAG_H + 8); }
    const perPx = (2 * dist * Math.tan((cam.fov * Math.PI) / 360)) / h;
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    target.addScaledVector(right, ((l + r) / 2 - w / 2) * perPx).addScaledVector(up, -((t + b) / 2 - h / 2) * perPx);
    dist = Math.max(8, dist * Math.max(0.75, Math.min(1.4, Math.max((r - l) / (w - 20), (b - t) / (h - 16))))); place();
  }
  return target;
}
