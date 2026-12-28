import React, { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { animate } from "animejs";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { BLUE, CYAN, GREEN, INK, Light, MARK, TIME } from "./kit";

/** Deep space: a slow cloud in Raqimo's blue and green, and stars. Made by the graphics chip, no pictures. */
export const Sky: React.FC = () => {
  const cloud = useMemo(() => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uTime: TIME, uA: { value: new THREE.Color("#0b3fae") }, uB: { value: new THREE.Color("#078a72") }, uI: { value: new THREE.Color("#020714") } },
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: `uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform vec3 uI; varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
      float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float f(vec3 p){ float a = 0., s = .5; for(int i=0;i<5;i++){ a += s*n(p); p *= 2.05; s *= .5; } return a; }
      void main(){ vec3 p = normalize(vP); float a = f(p*3.2 + uTime*.006); float b = f(p*4.1 + 9. - uTime*.005);
        vec3 c = uI + uA * smoothstep(.47,.95,a) * .5 + uB * smoothstep(.52,.95,b) * .5; gl_FragColor = vec4(c, 1.); }` }), []);
  const [stars, starMat] = useMemo(() => {
    const N = 2600, p = new Float32Array(N * 3), s = new Float32Array(N); let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < N; i++) { const v = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(110 + rnd() * 50); p.set([v.x, v.y, v.z], i * 3); s[i] = rnd(); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aS", new THREE.BufferAttribute(s, 1));
    return [g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: TIME },
      vertexShader: "attribute float aS; uniform float uTime; varying float vA; varying float vS; void main(){ vS = aS; vA = .35 + .65*pow(aS,3.) * (.75+.25*sin(uTime*(.5+aS*1.5)+aS*90.)); gl_PointSize = 1.7 + pow(aS,9.)*5.5; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: "varying float vA; varying float vS; void main(){ float d = length(gl_PointCoord-.5); vec3 c = mix(vec3(.55,.75,1.), vec3(.6,1.,.9), step(.7, fract(vS*13.))); gl_FragColor = vec4(c*1.1, vA*smoothstep(.5,.05,d)); }" })] as const;
  }, []);
  return <><mesh material={cloud} renderOrder={-2}><sphereGeometry args={[180, 32, 24]} /></mesh><points geometry={stars} material={starMat} /></>;
};

const markMat = () => new THREE.ShaderMaterial({ uniforms: { uTime: TIME, uP: { value: 0 } },
  vertexShader: "varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vP = position; vec4 w = modelMatrix*vec4(position,1.); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }",
  fragmentShader: `uniform float uTime; uniform float uP; varying vec3 vN; varying vec3 vV; varying vec3 vP;
    void main(){ vec3 n = normalize(vN), v = normalize(vV); float t = clamp((vP.x+.48)/.96 + vP.y*.12, 0., 1.);
      vec3 c = mix(vec3(.004,.10,1.), vec3(0.,.52,1.), smoothstep(0.,.45,t)); c = mix(c, vec3(0.,1.,.68), smoothstep(.45,1.,t));
      float key = .5 + .5*max(dot(n, normalize(vec3(-.3,.6,.8))),0.); float rim = pow(1.-max(dot(n,v),0.),2.); float sweep = smoothstep(.06,0.,abs(fract(vP.x*.5 - vP.y*.35 - uTime*.09)-.5));
      gl_FragColor = vec4(c*(key*(.92+uP)) + c*rim*.55 + sweep*vec3(.10,.16,.18), 1.); }` });

/** The heart of the scene: the Raqimo mark in its orbits. It lights up when something arrives anywhere. */
export const Core: React.FC<{ at: THREE.Vector3; size: number; still: boolean; beat: string }> = ({ at, size, still, beat }) => {
  const mark = useRef<THREE.Group>(null); const rings = useRef<THREE.Group>(null); const dust = useRef<THREE.Points>(null);
  const mat = useMemo(markMat, []);
  const geo = useMemo(() => { const g = new THREE.ExtrudeGeometry(MARK, { depth: 0.13, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.02, bevelSegments: 4, curveSegments: 28 }); g.translate(0, 0, -0.065); return g; }, []);
  const belt = useMemo(() => {
    const N = 900, p = new Float32Array(N * 3), c = new Float32Array(N * 3); const a = new THREE.Color(BLUE), b = new THREE.Color(GREEN), m = new THREE.Color(); let r = 11; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < N; i++) { const t = rnd() * Math.PI * 2, d = 1.12 + Math.pow(rnd(), 1.6) * 0.5; p.set([Math.cos(t) * d, (rnd() - 0.5) * 0.035, Math.sin(t) * d], i * 3); m.copy(a).lerp(b, 0.5 + 0.5 * Math.cos(t)); c.set([m.r, m.g, m.b], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("color", new THREE.BufferAttribute(c, 3)); return g;
  }, []);
  useFrame((s) => {
    if (still) return; const t = s.clock.elapsedTime;
    if (mark.current) { mark.current.rotation.y = Math.sin(t * 0.5) * 0.32; mark.current.position.y = Math.sin(t * 0.8) * 0.03; }
    if (dust.current) dust.current.rotation.y = t * 0.06;
    rings.current?.children.forEach((r, i) => { r.rotation.z = t * (0.22 - i * 0.12) + i; });
  });
  useEffect(() => { if (!beat || still) return; const a = animate(mat.uniforms.uP, { value: [1.1, 0], duration: 1100, ease: "outQuad" }); return () => { a.pause(); mat.uniforms.uP.value = 0; }; }, [beat, still, mat]);
  return (
    <group position={at} scale={size}>
      <group ref={mark}><mesh geometry={geo} material={mat} /></group>
      <group rotation={[0.22, 0, -0.16]}>
        <points ref={dust} geometry={belt}><pointsMaterial size={0.026} vertexColors transparent opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} sizeAttenuation /></points>
        <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.06, 0.005, 8, 160]} /><Light c={CYAN} o={0.9} /></mesh>
      </group>
      <group ref={rings}>
        {([[1.22, BLUE, 1.2, 0.35], [1.34, GREEN, 1.86, -0.42]] as const).map(([r, c, tx, ty]) => (
          <group key={r} rotation={[tx, ty, 0]}><mesh><torusGeometry args={[r, 0.0035, 6, 180]} /><Light c={c} o={0.55} /></mesh><mesh position={[r, 0, 0]}><sphereGeometry args={[0.028, 16, 12]} /><Light c={c} power={2.2} /></mesh></group>
        ))}
      </group>
    </group>
  );
};

/** Real bloom: bright edges spill light, as in a dark room. */
export const Glow: React.FC = () => {
  const { gl, scene, camera, size, viewport } = useThree();
  const composer = useMemo(() => {
    const c = new EffectComposer(gl, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    c.addPass(new RenderPass(scene, camera)); c.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.7, 0.72)); c.addPass(new OutputPass()); return c;
  }, [gl, scene, camera]);
  useEffect(() => { composer.setPixelRatio(viewport.dpr); composer.setSize(size.width, size.height); }, [composer, size.width, size.height, viewport.dpr]);
  useEffect(() => () => { composer.passes.forEach((p) => p.dispose()); composer.dispose(); }, [composer]);
  useFrame((s, dt) => { TIME.value = s.clock.elapsedTime; composer.render(dt); }, 1);
  return null;
};
export const SPACE = INK;
