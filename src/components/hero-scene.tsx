import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// Feel of the scene. Change these, not the models.
const BAG_SPIN = 0.42; // radians per second
const BAG_BOB = 0.07;
const BEAN_COUNT = 18;
const GROUNDS_COUNT = 2400;
const GROUNDS_SPIN = 0.16;
const BAG_W = 1.5;
const BAG_H = 2.3;
const BAG_D = 0.62;

type Palette = { cream: THREE.Color; ink: THREE.Color; cognac: THREE.Color; bean: THREE.Color; grounds: THREE.Color };

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Resolves a colour token from styles.css into a three.js colour, so the scene follows the brand palette. */
function tokenColor(name: string) {
  const color = new THREE.Color();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return color;
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  ctx.fillRect(0, 0, 1, 1);
  const d = ctx.getImageData(0, 0, 1, 1).data;
  return color.setRGB((d[0] ?? 0) / 255, (d[1] ?? 0) / 255, (d[2] ?? 0) / 255, THREE.SRGBColorSpace);
}

const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

function makeBagGeometry() {
  const g = new THREE.BoxGeometry(BAG_W, BAG_H, BAG_D, 24, 40, 8);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = (y + BAG_H / 2) / BAG_H;
    const pinch = 1 - smooth(0.38, 0.9, t) * 0.95; // sealed, flat top
    const belly = 1 + 0.34 * Math.sin(Math.PI * Math.min(t / 0.82, 1)) * (1 - (2 * x / BAG_W) ** 2);
    const foot = 1 - 0.06 * (1 - smooth(0, 0.22, t));
    pos.setX(i, x * foot);
    pos.setZ(i, pos.getZ(i) * pinch * belly);
  }
  g.computeVertexNormals();
  return g;
}

function makeBeanGeometry() {
  const g = new THREE.SphereGeometry(1, 48, 32);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * 0.68;
    let y = pos.getY(i) * 0.46;
    const z = pos.getZ(i);
    if (y > 0) y -= 0.2 * Math.exp(-(x * x) / 0.014) * (1 - 0.55 * z * z); // the crease
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

function makeLabel(p: Palette) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1570;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const hex = (c: THREE.Color) => `#${c.getHexString()}`;
  const font = '"Rethink Sans", system-ui, sans-serif';
  ctx.fillStyle = hex(p.cream);
  ctx.fillRect(0, 0, 1024, 1570);
  ctx.fillStyle = hex(p.cognac);
  ctx.fillRect(0, 1130, 1024, 440);
  ctx.textAlign = 'center';
  ctx.fillStyle = hex(p.ink);
  ctx.font = `700 330px ${font}`;
  ctx.fillText('lugo', 512, 700);
  ctx.font = `500 46px ${font}`;
  ctx.fillText('C  O  F  F  E  E', 512, 800);
  ctx.fillStyle = hex(p.cream);
  ctx.font = `500 58px ${font}`;
  ctx.fillText('A taste of Ethiopia', 512, 1340);
  ctx.font = `400 30px ${font}`;
  ctx.fillText('CONCEPT PACKAGING', 512, 1410);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function Surroundings() {
  const gl = useThree(s => s.gl);
  const scene = useThree(s => s.scene);
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const texture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = texture;
    scene.environmentIntensity = 0.85;
    return () => { scene.environment = null; texture.dispose(); pmrem.dispose(); };
  }, [gl, scene]);
  return null;
}

function Scene({ animate, palette, label, onReady }: { animate: boolean; palette: Palette; label: THREE.Texture | null; onReady: () => void }) {
  const viewport = useThree(s => s.viewport);
  const wide = useThree(s => s.size.width) > 640;
  const bagX = wide ? viewport.width * 0.23 : 0;
  const bagScale = wide ? 1.12 : 0.92;
  const bag = useRef<THREE.Mesh>(null);
  const beans = useRef<THREE.Group>(null);
  const grounds = useRef<THREE.Points>(null);
  const ready = useRef(false);

  const bagGeometry = useMemo(makeBagGeometry, []);
  const beanGeometry = useMemo(makeBeanGeometry, []);
  const bagMaterials = useMemo(() => {
    const paper = new THREE.MeshStandardMaterial({ color: palette.cream, roughness: 0.82 });
    const face = label ? new THREE.MeshStandardMaterial({ map: label, roughness: 0.82 }) : paper;
    return [paper, paper, paper, paper, face, face];
  }, [palette, label]);

  const beanData = useMemo(() => {
    const r = seeded(7);
    return Array.from({ length: BEAN_COUNT }, () => {
      let x = (r() - 0.5) * viewport.width * 0.94;
      const y = (r() - 0.5) * viewport.height * 0.86;
      if (Math.abs(x - bagX) < 1.1 && Math.abs(y) < 1.5) x += x < bagX ? -1.2 : 1.2; // keep the label clear
      return { x, y, z: -1.8 + r() * 3, size: 0.1 + r() * 0.1, phase: r() * Math.PI * 2, speed: 0.4 + r() * 0.5, lift: 0.08 + r() * 0.14, spin: 0.15 + r() * 0.35, tilt: [r() * 6.28, r() * 6.28, r() * 6.28] as const };
    });
  }, [viewport.width, viewport.height, bagX]);

  const groundsGeometry = useMemo(() => {
    const r = seeded(21);
    const gauss = () => (r() + r() + r() - 1.5) / 1.5;
    const points = new Float32Array(GROUNDS_COUNT * 3);
    for (let i = 0; i < GROUNDS_COUNT; i++) {
      const u = r();
      const angle = u * Math.PI * 3.4 + gauss() * 0.08;
      const radius = 1.45 + gauss() * 0.16 + u * 0.25;
      points[i * 3] = Math.cos(angle) * radius;
      points[i * 3 + 1] = -1.25 + u * 2.4 + gauss() * 0.1;
      points[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(points, 3));
    return g;
  }, []);

  // The one stepper: bag, beans and grounds advance here, in that order.
  useFrame(({ clock }) => {
    if (!ready.current) { ready.current = true; onReady(); }
    if (!animate) return;
    const t = clock.elapsedTime;
    if (bag.current) { bag.current.rotation.y = t * BAG_SPIN; bag.current.position.y = Math.sin(t * 0.8) * BAG_BOB; }
    beans.current?.children.forEach((bean, i) => {
      const b = beanData[i];
      if (!b) return;
      bean.position.y = b.y + Math.sin(t * b.speed + b.phase) * b.lift;
      bean.rotation.set(b.tilt[0] + t * b.spin, b.tilt[1] + t * b.spin * 0.6, b.tilt[2]);
    });
    if (grounds.current) { grounds.current.rotation.y = -t * GROUNDS_SPIN; grounds.current.position.y = Math.sin(t * 0.5) * 0.05; }
  });

  return <>
    <Surroundings />
    <directionalLight position={[3, 4, 5]} intensity={1.5} />
    <group position={[bagX, wide ? 0 : 0.1, 0]} scale={bagScale}>
      <mesh ref={bag} geometry={bagGeometry} material={bagMaterials} rotation={[0, -0.45, 0]} />
      <points ref={grounds} geometry={groundsGeometry}>
        <pointsMaterial color={palette.grounds} size={0.03} sizeAttenuation />
      </points>
    </group>
    <group ref={beans}>
      {beanData.map((b, i) => <mesh key={i} geometry={beanGeometry} position={[b.x, b.y, b.z]} rotation={[b.tilt[0], b.tilt[1], b.tilt[2]]} scale={b.size}>
        <meshStandardMaterial color={palette.bean} roughness={0.42} />
      </mesh>)}
    </group>
  </>;
}

export default function HeroScene({ fallbackSrc }: { fallbackSrc: string }) {
  const [ready, setReady] = useState(false);
  const [label, setLabel] = useState<THREE.Texture | null>(null);
  const supported = useMemo(() => { try { return Boolean(document.createElement('canvas').getContext('webgl2')); } catch { return false; } }, []);
  const [animate, setAnimate] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setAnimate(!preference.matches);
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);
  const palette = useMemo<Palette>(() => ({ cream: tokenColor('--roast-raw'), ink: tokenColor('--foreground'), cognac: tokenColor('--primary'), bean: tokenColor('--roast-dark'), grounds: tokenColor('--roast-espresso') }), []);

  useEffect(() => {
    let live = true;
    let made: THREE.Texture | null = null;
    const draw = () => { if (!live) return; made = makeLabel(palette); setLabel(made); };
    document.fonts.load('700 330px "Rethink Sans"').then(draw, draw);
    return () => { live = false; made?.dispose(); };
  }, [palette]);

  const description = 'A Lugo Coffee bag turning slowly, with coffee beans and ground coffee floating around it';
  if (!supported) return <img className="hero-fallback" src={fallbackSrc} alt="Lugo Coffee concept packaging" />;
  return <><button className="scene-motion" onClick={() => setAnimate(!animate)}>{animate ? 'Pause movement' : 'Play movement'}</button><div className="hero-canvas" role="img" aria-label={description} {...(ready ? { 'data-scene-ready': 'true' } : {})}>
    <Canvas dpr={[1, 1.5]} frameloop={animate ? 'always' : 'demand'} camera={{ fov: 35, position: [0, 0, 8], near: 1, far: 30 }} gl={{ alpha: true, antialias: true }}>
      <Scene animate={animate} palette={palette} label={label} onReady={() => setReady(true)} />
    </Canvas>
  </div></>;
}
