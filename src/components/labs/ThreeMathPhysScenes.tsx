import { useCallback, useState } from 'react';
import type { ComponentType } from 'react';
import type * as ThreeNS from 'three';
import {
  ThreeViewport,
  addCoordinateAxes3D,
  buildParametricSurface,
  makeSpriteLabel,
  viridisRgb01,
} from './ThreeViewport';
import type { ThreeModule } from './ThreeViewport';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function fmt(v: number, digits = 2): string {
  if (!Number.isFinite(v)) return '∞';
  return (Math.abs(v) < 1e-9 ? 0 : v).toFixed(digits);
}

/* ============================================================================
 * 1. yau-kerr-hawking — 3D Kerr Ergosphere, Horizons & Frame-Dragging
 * ========================================================================== */
function Kerr3DScene() {
  const [spin, setSpin] = useState(0.92);
  const [showPenrose, setShowPenrose] = useState(true);

  const rPlus = 1 + Math.sqrt(Math.max(0, 1 - spin * spin));
  const rMinus = 1 - Math.sqrt(Math.max(0, 1 - spin * spin));
  const etaMax = (1 - Math.sqrt((1 + Math.sqrt(Math.max(0, 1 - spin * spin))) / 2)) * 100;

  const buildScene = useCallback(
    (THREE: ThreeModule, scene: ThreeNS.Scene) => {
      // Coordinate axes & spin vector J
      const spinArrow = new THREE.ArrowHelper(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(0, -2.4, 0),
        5.0,
        0x7cc4ff,
        0.26,
        0.13,
      );
      scene.add(spinArrow);
      const jLbl = makeSpriteLabel(THREE, '自旋轴 J', '#9AD0FF', 0.44);
      jLbl.position.set(0.55, 2.7, 0);
      scene.add(jLbl);

      // Inner Cauchy horizon r_-
      if (rMinus > 0.08) {
        const innerGeo = new THREE.SphereGeometry(rMinus, 36, 24);
        const innerMat = new THREE.MeshBasicMaterial({
          color: 0xff6b6b,
          wireframe: true,
          transparent: true,
          opacity: 0.25,
        });
        scene.add(new THREE.Mesh(innerGeo, innerMat));
      }

      // Outer Event Horizon r_+
      const horizonGeo = new THREE.SphereGeometry(rPlus, 48, 32);
      const horizonMat = new THREE.MeshStandardMaterial({
        color: 0x090b12,
        roughness: 0.35,
        metalness: 0.75,
        emissive: 0x172440,
        emissiveIntensity: 0.55,
      });
      const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
      scene.add(horizonMesh);

      // Subtle glowing equatorial horizon ring
      const horRingGeo = new THREE.TorusGeometry(rPlus + 0.015, 0.02, 12, 96);
      const horRingMat = new THREE.MeshBasicMaterial({ color: 0x4ea8ff });
      const horRing = new THREE.Mesh(horRingGeo, horRingMat);
      horRing.rotation.x = Math.PI / 2;
      scene.add(horRing);

      // Translucent Oblate Ergosphere surface r_ergo(theta) = M + sqrt(M^2 - a^2 cos^2 theta)
      const ergoGeo = buildParametricSurface(THREE, 42, 64, (u, v) => {
        const theta = 0.02 + u * (Math.PI - 0.04);
        const phi = v * Math.PI * 2;
        const rE = 1 + Math.sqrt(Math.max(0, 1 - spin * spin * Math.cos(theta) * Math.cos(theta)));
        const x = rE * Math.sin(theta) * Math.cos(phi);
        const y = rE * Math.cos(theta);
        const z = rE * Math.sin(theta) * Math.sin(phi);
        const bulge = clamp((rE - rPlus) / Math.max(0.05, 2 - rPlus), 0, 1);
        const [r, g, b] = viridisRgb01(0.25 + 0.65 * bulge);
        return { x, y, z, r, g, b };
      });
      const ergoMat = new THREE.MeshPhongMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        shininess: 80,
        depthWrite: false,
      });
      scene.add(new THREE.Mesh(ergoGeo, ergoMat));

      // Ergosphere equatorial ring (always r = 2M at theta = pi/2!)
      const ergoRingGeo = new THREE.TorusGeometry(2.0, 0.024, 12, 100);
      const ergoRingMat = new THREE.MeshBasicMaterial({ color: 0xf4b942 });
      const ergoRing = new THREE.Mesh(ergoRingGeo, ergoRingMat);
      ergoRing.rotation.x = Math.PI / 2;
      scene.add(ergoRing);
      const ergoLbl = makeSpriteLabel(THREE, '能层外边界 r=2M', '#FFD275', 0.42);
      ergoLbl.position.set(2.35, 0.25, 0);
      scene.add(ergoLbl);

      // Animated frame-dragging equatorial particles
      const pCount = 180;
      const pRadii = new Float32Array(pCount);
      const pAngles = new Float32Array(pCount);
      const pPos = new Float32Array(pCount * 3);
      const pCol = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) {
        const rad = rPlus + 0.1 + ((i * 0.6180339) % 1) * 2.5;
        const ang = (i / pCount) * Math.PI * 2 * 5;
        pRadii[i] = rad;
        pAngles[i] = ang;
        pPos[i * 3] = rad * Math.cos(ang);
        pPos[i * 3 + 1] = (((i * 17) % 11) - 5) * 0.03;
        pPos[i * 3 + 2] = rad * Math.sin(ang);
        const insideErgo = rad < 2.0;
        pCol[i * 3] = insideErgo ? 1.0 : 0.45;
        pCol[i * 3 + 1] = insideErgo ? 0.78 : 0.78;
        pCol[i * 3 + 2] = insideErgo ? 0.28 : 1.0;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
      const pMat = new THREE.PointsMaterial({ size: 0.08, vertexColors: true, transparent: true, opacity: 0.9 });
      const particles = new THREE.Points(pGeo, pMat);
      scene.add(particles);

      // Optional Penrose splitting trajectories inside ergosphere
      if (showPenrose && spin > 0.15) {
        const splitR = (rPlus + 2.0) * 0.5;
        const splitPt = new THREE.Vector3(splitR, 0, 0);
        const marker = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 16, 16),
          new THREE.MeshBasicMaterial({ color: 0xffffff }),
        );
        marker.position.copy(splitPt);
        scene.add(marker);
        // Incoming E_0
        scene.add(
          new THREE.ArrowHelper(
            new THREE.Vector3(-0.85, 0, -0.52).normalize(),
            new THREE.Vector3(3.1, 0, 0.9),
            1.65,
            0x7ad7f0,
            0.2,
            0.1,
          ),
        );
        // Negative-energy fragment plunging into horizon
        scene.add(
          new THREE.ArrowHelper(
            new THREE.Vector3(-0.78, 0, 0.62).normalize(),
            splitPt,
            Math.max(0.35, splitR - rPlus + 0.12),
            0xff5d5d,
            0.18,
            0.09,
          ),
        );
        // Boosted escaping fragment E_out > E_0
        scene.add(
          new THREE.ArrowHelper(
            new THREE.Vector3(0.65, 0, -0.76).normalize(),
            splitPt,
            1.9,
            0x52e08e,
            0.22,
            0.11,
          ),
        );
        const penLbl = makeSpriteLabel(THREE, 'Penrose 分裂点 (E_out > E_0)', '#7CE6B0', 0.42);
        penLbl.position.set(splitR + 1.15, 0.45, -1.2);
        scene.add(penLbl);
      }

      return {
        onFrame: (_elapsed: number, dt: number) => {
          const posAttr = pGeo.getAttribute('position') as ThreeNS.BufferAttribute;
          for (let i = 0; i < pCount; i++) {
            const r = pRadii[i];
            // Frame-dragging angular velocity omega ~ 2a / r^3
            const omega = (0.35 + (2.4 * spin) / (r * r * r + 0.2)) * dt;
            pAngles[i] -= omega;
            posAttr.setXYZ(i, r * Math.cos(pAngles[i]), posAttr.getY(i), r * Math.sin(pAngles[i]));
          }
          posAttr.needsUpdate = true;
        },
      };
    },
    [spin, rPlus, rMinus, showPenrose],
  );

  return (
    <div className="three-lab-block">
      <ThreeViewport
        buildScene={buildScene}
        rebuildKey={`kerr-${spin.toFixed(3)}-${showPenrose}`}
        height={360}
        cameraPos={[4.3, 2.7, 4.6]}
        backdrop="space"
        badge={`3D Kerr 黑洞 · a/M = ${fmt(spin, 2)} · 彭罗斯上限 ${fmt(etaMax, 1)}%`}
        ariaLabel="3D Kerr 黑洞事件视界、能层外边界与参考系拖拽粒子流交互模型"
      />
      <div className="three-lab-controls">
        <label className="three-slider">
          <span>无量纲自旋 $a/M$ = <strong>{fmt(spin, 2)}</strong></span>
          <input
            type="range"
            min={0}
            max={0.998}
            step={0.01}
            value={spin}
            onChange={(e) => setSpin(parseFloat(e.target.value))}
          />
        </label>
        <button
          type="button"
          className={showPenrose ? 'chip chip--active chip--sm' : 'chip chip--sm'}
          onClick={() => setShowPenrose((v) => !v)}
        >
          {showPenrose ? '已显示 Penrose 能层分裂矢' : '显示 Penrose 分裂矢'}
        </button>
        <span className="three-metric num">
          r₊ = {fmt(rPlus, 2)}M · r₋ = {fmt(rMinus, 2)}M · η_max = {fmt(etaMax, 1)}%
        </span>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. yau-bloch — 3D Bloch Sphere, Rabi Precession & Berry Solid-Angle Cap
 * ========================================================================== */
function Bloch3DScene() {
  const [detuning, setDetuning] = useState(0.55);
  const [rabiFreq, setRabiFreq] = useState(1.2);
  const [showCap, setShowCap] = useState(true);

  const omegaEff = Math.hypot(rabiFreq, detuning);
  const tiltTheta = Math.atan2(rabiFreq, detuning);
  const berrySolidAngle = 2 * Math.PI * (1 - Math.cos(tiltTheta));
  const maxFlip = (rabiFreq * rabiFreq) / (omegaEff * omegaEff);

  const buildScene = useCallback(
    (THREE: ThreeModule, scene: ThreeNS.Scene) => {
      // Translucent Bloch sphere
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(1.6, 48, 36),
        new THREE.MeshPhongMaterial({
          color: 0x3b6ea5,
          transparent: true,
          opacity: 0.16,
          shininess: 90,
          depthWrite: false,
        }),
      );
      scene.add(sphere);

      // Equator & two orthogonal meridian rings
      const ringMat = new THREE.MeshBasicMaterial({ color: 0x567399, transparent: true, opacity: 0.45 });
      for (const rot of [
        [Math.PI / 2, 0, 0],
        [0, 0, 0],
        [0, Math.PI / 2, 0],
      ]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.01, 8, 96), ringMat);
        ring.rotation.set(rot[0], rot[1], rot[2]);
        scene.add(ring);
      }

      addCoordinateAxes3D(THREE, scene, 2.0, ['X |+⟩', 'Z |0⟩', 'Y |+i⟩'], true);
      const southLbl = makeSpriteLabel(THREE, '|1⟩', '#9AD0FF', 0.42);
      southLbl.position.set(0, -1.95, 0);
      scene.add(southLbl);

      // Effective drive field vector Omega_eff in X-Z plane (note: Three.js Y is physics Z!)
      const axisDir = new THREE.Vector3(Math.sin(tiltTheta), Math.cos(tiltTheta), 0).normalize();
      const omegaArrow = new THREE.ArrowHelper(axisDir, new THREE.Vector3(0, 0, 0), 1.95, 0xf4b942, 0.2, 0.1);
      scene.add(omegaArrow);
      const omLbl = makeSpriteLabel(THREE, 'Ω_eff', '#FFD275', 0.44);
      omLbl.position.copy(axisDir.clone().multiplyScalar(2.22));
      scene.add(omLbl);

      // Precession trace starting from |0> = (0, 1, 0) in Three.js coords
      const startVec = new THREE.Vector3(0, 1, 0);
      const tracePts: ThreeNS.Vector3[] = [];
      for (let i = 0; i <= 96; i++) {
        const ang = (i / 96) * Math.PI * 2;
        const v = startVec.clone().applyAxisAngle(axisDir, ang).multiplyScalar(1.61);
        tracePts.push(v);
      }
      const traceGeo = new THREE.BufferGeometry().setFromPoints(tracePts);
      const traceLine = new THREE.Line(traceGeo, new THREE.LineBasicMaterial({ color: 0x52e08e }));
      scene.add(traceLine);

      // Shaded Berry phase solid-angle cap around axisDir
      if (showCap && tiltTheta > 0.05) {
        const capGeo = buildParametricSurface(THREE, 20, 56, (u, v) => {
          const th = u * tiltTheta;
          const ph = v * Math.PI * 2;
          // Local frame around axisDir
          const local = new THREE.Vector3(
            Math.sin(th) * Math.cos(ph),
            Math.cos(th),
            Math.sin(th) * Math.sin(ph),
          );
          const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axisDir);
          local.applyQuaternion(q).multiplyScalar(1.605);
          return { x: local.x, y: local.y, z: local.z, r: 0.32, g: 0.88, b: 0.56 };
        });
        const capMat = new THREE.MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.26,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        scene.add(new THREE.Mesh(capGeo, capMat));
      }

      // Live rotating Bloch state vector r(t)
      const stateArrow = new THREE.ArrowHelper(startVec, new THREE.Vector3(0, 0, 0), 1.6, 0xff6b57, 0.2, 0.1);
      scene.add(stateArrow);
      const tipSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0xff8a75 }),
      );
      scene.add(tipSphere);

      return {
        onFrame: (elapsed: number) => {
          const ang = elapsed * omegaEff * 1.4;
          const cur = startVec.clone().applyAxisAngle(axisDir, ang).normalize();
          stateArrow.setDirection(cur);
          tipSphere.position.copy(cur.clone().multiplyScalar(1.61));
        },
      };
    },
    [tiltTheta, omegaEff, showCap],
  );

  return (
    <div className="three-lab-block">
      <ThreeViewport
        buildScene={buildScene}
        rebuildKey={`bloch-${detuning.toFixed(2)}-${rabiFreq.toFixed(2)}-${showCap}`}
        height={355}
        cameraPos={[3.6, 2.3, 3.8]}
        backdrop="space"
        badge={`3D 布洛赫球 · 最大翻转 ${fmt(maxFlip * 100, 1)}% · 立体角 Ω = ${fmt(berrySolidAngle, 2)} sr`}
        ariaLabel="3D 布洛赫球自旋态矢拉比进动与贝里几何相位立体角交互模型"
      />
      <div className="three-lab-controls">
        <label className="three-slider">
          <span>失谐 Δ = <strong>{fmt(detuning, 2)}</strong></span>
          <input type="range" min={-2.0} max={2.0} step={0.05} value={detuning} onChange={(e) => setDetuning(parseFloat(e.target.value))} />
        </label>
        <label className="three-slider">
          <span>拉比频率 Ω = <strong>{fmt(rabiFreq, 2)}</strong></span>
          <input type="range" min={0.2} max={2.4} step={0.05} value={rabiFreq} onChange={(e) => setRabiFreq(parseFloat(e.target.value))} />
        </label>
        <button
          type="button"
          className={showCap ? 'chip chip--active chip--sm' : 'chip chip--sm'}
          onClick={() => setShowCap((v) => !v)}
        >
          {showCap ? '已显示 Berry 立体角球冠' : '显示 Berry 球冠'}
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. yau-hydrogen — 3D Hydrogen Volumetric Orbital Cloud |psi_{nlm}|^2
 * ========================================================================== */
interface OrbitalPreset {
  id: string;
  label: string;
  n: number;
  l: number;
  m: number;
  rMax: number;
}

const ORBITAL_PRESETS: OrbitalPreset[] = [
  { id: '1s', label: '1s (1,0,0)', n: 1, l: 0, m: 0, rMax: 7 },
  { id: '2s', label: '2s (2,0,0)', n: 2, l: 0, m: 0, rMax: 14 },
  { id: '2p0', label: '2p_z (2,1,0)', n: 2, l: 1, m: 0, rMax: 14 },
  { id: '3s', label: '3s (3,0,0)', n: 3, l: 0, m: 0, rMax: 24 },
  { id: '3p0', label: '3p_z (3,1,0)', n: 3, l: 1, m: 0, rMax: 24 },
  { id: '3d0', label: '3d_{z²} (3,2,0)', n: 3, l: 2, m: 0, rMax: 24 },
  { id: '3d1', label: '3d_{xz} (3,2,1)', n: 3, l: 2, m: 1, rMax: 24 },
  { id: '3d2', label: '3d_{x²-y²} (3,2,2)', n: 3, l: 2, m: 2, rMax: 24 },
  { id: '4f0', label: '4f_{z³} (4,3,0)', n: 4, l: 3, m: 0, rMax: 34 },
];

function assocLaguerre(k: number, alpha: number, x: number): number {
  if (k <= 0) return 1;
  if (k === 1) return 1 + alpha - x;
  let L0 = 1;
  let L1 = 1 + alpha - x;
  for (let i = 2; i <= k; i++) {
    const L2 = ((2 * i - 1 + alpha - x) * L1 - (i - 1 + alpha) * L0) / i;
    L0 = L1;
    L1 = L2;
  }
  return L1;
}

function evalRealHydrogenPsi(n: number, l: number, m: number, x: number, y: number, z: number): number {
  const r = Math.sqrt(x * x + y * y + z * z) + 1e-9;
  const rho = (2 * r) / n;
  const radial = Math.exp(-rho * 0.5) * Math.pow(rho, l) * assocLaguerre(n - l - 1, 2 * l + 1, rho);
  const cosT = z / r;
  const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
  const phi = Math.atan2(y, x);
  let ang = 1;
  if (l === 1 && m === 0) ang = cosT;
  else if (l === 1 && m === 1) ang = sinT * Math.cos(phi);
  else if (l === 2 && m === 0) ang = 3 * cosT * cosT - 1;
  else if (l === 2 && m === 1) ang = sinT * cosT * Math.cos(phi);
  else if (l === 2 && m === 2) ang = sinT * sinT * Math.cos(2 * phi);
  else if (l === 3 && m === 0) ang = 5 * cosT * cosT * cosT - 3 * cosT;
  return radial * ang;
}

function Hydrogen3DScene() {
  const [presetIdx, setPresetIdx] = useState(5); // 3d_{z^2}
  const [cutaway, setCutaway] = useState(false);
  const preset = ORBITAL_PRESETS[presetIdx];

  const buildScene = useCallback(
    (THREE: ThreeModule, scene: ThreeNS.Scene) => {
      addCoordinateAxes3D(THREE, scene, 2.5, ['x', 'z (极轴)', 'y'], true);

      // Nucleus glow dot
      scene.add(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 16, 16),
          new THREE.MeshBasicMaterial({ color: 0xffffff }),
        ),
      );

      // Deterministic PRNG for reproducible importance-sampled 3D probability cloud
      let seed = (preset.n * 7919 + preset.l * 104729 + preset.m * 313 + 17) >>> 0;
      const rand = () => {
        seed = (seed + 0x6d2b79f5) >>> 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };

      // Estimate max |psi|^2 on radial/polar grid
      let maxProb = 1e-12;
      for (let i = 0; i < 6000; i++) {
        const px = (rand() * 2 - 1) * preset.rMax;
        const py = (rand() * 2 - 1) * preset.rMax;
        const pz = (rand() * 2 - 1) * preset.rMax;
        const val = evalRealHydrogenPsi(preset.n, preset.l, preset.m, px, py, pz);
        if (val * val > maxProb) maxProb = val * val;
      }

      const targetPts = 6800;
      const positions = new Float32Array(targetPts * 3);
      const colors = new Float32Array(targetPts * 3);
      const scale = 2.35 / preset.rMax;
      let count = 0;
      let tries = 0;
      const maxTries = 260000;

      while (count < targetPts && tries < maxTries) {
        tries++;
        const px = (rand() * 2 - 1) * preset.rMax;
        const py = (rand() * 2 - 1) * preset.rMax;
        const pz = (rand() * 2 - 1) * preset.rMax;
        if (cutaway && py > 0 && px > 0) continue; // open front octant cutaway
        const psi = evalRealHydrogenPsi(preset.n, preset.l, preset.m, px, py, pz);
        // Gamma-boost slightly (|psi|^1.55) so outer nodal shells stay crisp and visible!
        const prob = Math.pow((psi * psi) / maxProb, 0.78);
        if (rand() < prob) {
          // Physics z -> Three.js Y
          positions[count * 3] = px * scale;
          positions[count * 3 + 1] = pz * scale;
          positions[count * 3 + 2] = py * scale;
          const posSign = psi >= 0;
          const bright = 0.55 + 0.45 * Math.min(1, prob * 1.6);
          if (posSign) {
            colors[count * 3] = 0.22 * bright;
            colors[count * 3 + 1] = 0.72 * bright;
            colors[count * 3 + 2] = 1.0 * bright;
          } else {
            colors[count * 3] = 1.0 * bright;
            colors[count * 3 + 1] = 0.46 * bright;
            colors[count * 3 + 2] = 0.25 * bright;
          }
          count++;
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions.subarray(0, count * 3), 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors.subarray(0, count * 3), 3));
      const mat = new THREE.PointsMaterial({
        size: 0.055,
        vertexColors: true,
        transparent: true,
        opacity: 0.84,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const cloud = new THREE.Points(geo, mat);
      scene.add(cloud);

      return {
        onFrame: (elapsed: number) => {
          cloud.rotation.y = elapsed * 0.22;
        },
      };
    },
    [preset, cutaway],
  );

  return (
    <div className="three-lab-block">
      <ThreeViewport
        buildScene={buildScene}
        rebuildKey={`hydro-${preset.id}-${cutaway}`}
        height={360}
        cameraPos={[3.6, 2.5, 3.8]}
        backdrop="space"
        badge={`3D 氢原子轨道 ${preset.label} · 径向节面 ${preset.n - preset.l - 1} · 角向节面 ${preset.l}（蓝 +ψ / 橙 −ψ）`}
        ariaLabel={`3D 氢原子本征态 ${preset.label} 体积概率云与相位着色交互模型`}
      />
      <div className="three-lab-controls">
        <div className="three-preset-row">
          {ORBITAL_PRESETS.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              className={idx === presetIdx ? 'chip chip--active chip--sm' : 'chip chip--sm'}
              onClick={() => setPresetIdx(idx)}
            >
              {p.id}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={cutaway ? 'chip chip--active chip--sm' : 'chip chip--sm'}
          onClick={() => setCutaway((v) => !v)}
        >
          {cutaway ? '已开启 1/4 剖切（观察内部径向节壳）' : '开启剖切看内部节壳'}
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. yau-poinsot — 3D Dzhanibekov Intermediate-Axis Flip & Inertia Ellipsoid
 * ========================================================================== */
function Poinsot3DScene() {
  const [axisMode, setAxisMode] = useState<'intermediate' | 'major' | 'minor'>('intermediate');

  const buildScene = useCallback(
    (THREE: ThreeModule, scene: ThreeNS.Scene) => {
      const I1 = 1.0;
      const I2 = 2.2;
      const I3 = 3.8;

      const bodyGroup = new THREE.Group();
      scene.add(bodyGroup);

      // 3D T-handle rigid body (visually mirrors the ISS Dzhanibekov wingnut!)
      const stemMat = new THREE.MeshStandardMaterial({ color: 0x5da9e9, metalness: 0.4, roughness: 0.35 });
      const headMat = new THREE.MeshStandardMaterial({ color: 0xf4b942, metalness: 0.45, roughness: 0.3 });
      const tipMat = new THREE.MeshStandardMaterial({ color: 0xef6c57, metalness: 0.35, roughness: 0.35 });

      const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.2, 24), headMat);
      crossBar.rotation.z = Math.PI / 2; // along body X (I1 minimal? wait: mass far along X gives large I2,I3!)
      bodyGroup.add(crossBar);

      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.35, 24), stemMat);
      handle.position.set(0, 0.65, 0); // along body Y (intermediate axis I2)
      bodyGroup.add(handle);

      const tipCap = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 20), tipMat);
      tipCap.position.set(0, 1.35, 0);
      bodyGroup.add(tipCap);

      // Translucent Poinsot inertia ellipsoid scaled as 1/sqrt(I_k)
      const ellipGeo = new THREE.SphereGeometry(1, 32, 24);
      ellipGeo.scale(1.65 / Math.sqrt(I1), 1.65 / Math.sqrt(I2), 1.65 / Math.sqrt(I3));
      const ellipMesh = new THREE.Mesh(
        ellipGeo,
        new THREE.MeshBasicMaterial({
          color: 0x89c4ff,
          wireframe: true,
          transparent: true,
          opacity: 0.22,
        }),
      );
      bodyGroup.add(ellipMesh);

      // Initial body angular velocity omega
      let w1 = axisMode === 'minor' ? 3.2 : 0.08;
      let w2 = axisMode === 'intermediate' ? 3.2 : 0.08;
      let w3 = axisMode === 'major' ? 3.2 : 0.08;

      const quat = new THREE.Quaternion();
      const Lvec = new THREE.Vector3(I1 * w1, I2 * w2, I3 * w3).normalize();
      const lArrow = new THREE.ArrowHelper(Lvec, new THREE.Vector3(0, 0, 0), 2.35, 0x52e08e, 0.22, 0.1);
      scene.add(lArrow);
      const lLbl = makeSpriteLabel(THREE, '守恒角动量 L', '#7CE6B0', 0.42);
      lLbl.position.copy(Lvec.clone().multiplyScalar(2.6));
      scene.add(lLbl);

      const omegaArrow = new THREE.ArrowHelper(
        new THREE.Vector3(w1, w2, w3).normalize(),
        new THREE.Vector3(0, 0, 0),
        1.9,
        0xff6b57,
        0.18,
        0.09,
      );
      scene.add(omegaArrow);

      // Trail of the red handle tip in space frame
      const maxTrail = 240;
      const trailBuf = new Float32Array(maxTrail * 3);
      let trailLen = 0;
      const trailGeo = new THREE.BufferGeometry();
      trailGeo.setAttribute('position', new THREE.BufferAttribute(trailBuf, 3));
      const trailLine = new THREE.Line(
        trailGeo,
        new THREE.LineBasicMaterial({ color: 0xff8a75, transparent: true, opacity: 0.78 }),
      );
      scene.add(trailLine);

      const eulerDeriv = (a: number, b: number, c: number): [number, number, number] => [
        ((I2 - I3) * b * c) / I1,
        ((I3 - I1) * c * a) / I2,
        ((I1 - I2) * a * b) / I3,
      ];

      return {
        onFrame: (_elapsed: number, dt: number) => {
          const sub = 6;
          const h = dt / sub;
          for (let s = 0; s < sub; s++) {
            const [k11, k12, k13] = eulerDeriv(w1, w2, w3);
            const [k21, k22, k23] = eulerDeriv(w1 + 0.5 * h * k11, w2 + 0.5 * h * k12, w3 + 0.5 * h * k13);
            const [k31, k32, k33] = eulerDeriv(w1 + 0.5 * h * k21, w2 + 0.5 * h * k22, w3 + 0.5 * h * k23);
            const [k41, k42, k43] = eulerDeriv(w1 + h * k31, w2 + h * k32, w3 + h * k33);
            w1 += (h / 6) * (k11 + 2 * k21 + 2 * k31 + k41);
            w2 += (h / 6) * (k12 + 2 * k22 + 2 * k32 + k42);
            w3 += (h / 6) * (k13 + 2 * k23 + 2 * k33 + k43);

            // Advance quaternion q_{n+1} = q_n * exp(0.5 * h * omega_body)
            const wNorm = Math.hypot(w1, w2, w3);
            if (wNorm > 1e-8) {
              const dq = new THREE.Quaternion().setFromAxisAngle(
                new THREE.Vector3(w1 / wNorm, w2 / wNorm, w3 / wNorm),
                wNorm * h,
              );
              quat.multiply(dq).normalize();
            }
          }
          bodyGroup.quaternion.copy(quat);

          // Update space-frame omega arrow
          const wSpace = new THREE.Vector3(w1, w2, w3).applyQuaternion(quat).normalize();
          omegaArrow.setDirection(wSpace);

          // Push handle tip position to trail
          const tipSpace = new THREE.Vector3(0, 1.35, 0).applyQuaternion(quat);
          if (trailLen < maxTrail) {
            trailBuf[trailLen * 3] = tipSpace.x;
            trailBuf[trailLen * 3 + 1] = tipSpace.y;
            trailBuf[trailLen * 3 + 2] = tipSpace.z;
            trailLen++;
          } else {
            trailBuf.copyWithin(0, 3);
            trailBuf[(maxTrail - 1) * 3] = tipSpace.x;
            trailBuf[(maxTrail - 1) * 3 + 1] = tipSpace.y;
            trailBuf[(maxTrail - 1) * 3 + 2] = tipSpace.z;
          }
          trailGeo.setDrawRange(0, trailLen);
          (trailGeo.getAttribute('position') as ThreeNS.BufferAttribute).needsUpdate = true;
        },
      };
    },
    [axisMode],
  );

  return (
    <div className="three-lab-block">
      <ThreeViewport
        buildScene={buildScene}
        rebuildKey={`poinsot-${axisMode}`}
        height={355}
        cameraPos={[4.0, 2.6, 4.2]}
        backdrop="space"
        defaultAutoRotate={false}
        badge={
          axisMode === 'intermediate'
            ? '3D 中间轴翻转（Dzhanibekov 效应 · 红端周期性 180° 翻转）'
            : axisMode === 'major'
              ? '3D 绕最大主惯量轴 I₃ 稳定转动'
              : '3D 绕最小主惯量轴 I₁ 稳定转动'
        }
        ariaLabel="3D 三轴刚体欧拉方程实时积分与中间轴 Dzhanibekov 翻转演示"
      />
      <div className="three-lab-controls">
        <button
          type="button"
          className={axisMode === 'intermediate' ? 'chip chip--active chip--sm' : 'chip chip--sm'}
          onClick={() => setAxisMode('intermediate')}
        >
          绕中间轴 I₂（不稳定翻转）
        </button>
        <button
          type="button"
          className={axisMode === 'major' ? 'chip chip--active chip--sm' : 'chip chip--sm'}
          onClick={() => setAxisMode('major')}
        >
          绕最大轴 I₃（稳定）
        </button>
        <button
          type="button"
          className={axisMode === 'minor' ? 'chip chip--active chip--sm' : 'chip chip--sm'}
          onClick={() => setAxisMode('minor')}
        >
          绕最小轴 I₁（稳定）
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. yau-radiation — 3D Relativistic Larmor Headlight Radiation Lobe Surface
 * ========================================================================== */
function Radiation3DScene() {
  const [beta, setBeta] = useState(0.68);
  const [mode, setMode] = useState<'parallel' | 'perp'>('parallel');
  const gamma = 1 / Math.sqrt(Math.max(0.01, 1 - beta * beta));

  const buildScene = useCallback(
    (THREE: ThreeModule, scene: ThreeNS.Scene) => {
      // Velocity vector along +X
      scene.add(new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 0), 2.7, 0x5da9e9, 0.22, 0.1));
      const vLbl = makeSpriteLabel(THREE, '速度 v', '#8CC8FF', 0.42);
      vLbl.position.set(2.95, 0.15, 0);
      scene.add(vLbl);

      // Acceleration vector
      const aDir = mode === 'parallel' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      scene.add(new THREE.ArrowHelper(aDir, new THREE.Vector3(0, 0, 0), 1.45, 0xff6b57, 0.18, 0.09));
      const aLbl = makeSpriteLabel(THREE, '加速 a', '#FF9A8B', 0.4);
      aLbl.position.copy(aDir.clone().multiplyScalar(1.72));
      scene.add(aLbl);

      // Compute peak intensity to normalize radius smoothly into [0, 2.2]
      const evalIntensity = (theta: number, phi: number) => {
        const denom = Math.pow(Math.max(0.03, 1 - beta * Math.cos(theta)), 5);
        if (mode === 'parallel') {
          const s = Math.sin(theta);
          return (s * s) / denom;
        }
        // Transverse acceleration along +Y: cos(alpha) = sin(theta)*cos(phi)
        const cosA = Math.sin(theta) * Math.cos(phi);
        const num = (1 - beta * Math.cos(theta)) ** 2 - (1 - beta * beta) * cosA * cosA;
        return Math.max(0, num) / denom;
      };

      let maxI = 1e-9;
      for (let it = 0; it <= 64; it++) {
        const th = (it / 64) * Math.PI;
        for (let ip = 0; ip <= 32; ip++) {
          const ph = (ip / 32) * Math.PI * 2;
          const val = evalIntensity(th, ph);
          if (val > maxI) maxI = val;
        }
      }

      const lobeGeo = buildParametricSurface(THREE, 56, 64, (u, v) => {
        const theta = u * Math.PI;
        const phi = v * Math.PI * 2;
        const normI = evalIntensity(theta, phi) / maxI;
        // Soft power compression (0.42) keeps both back-lobes and sharp forward headlight visible
        const rad = 2.25 * Math.pow(normI, 0.42);
        const x = rad * Math.cos(theta);
        const y = rad * Math.sin(theta) * Math.cos(phi);
        const z = rad * Math.sin(theta) * Math.sin(phi);
        const [r, g, b] = viridisRgb01(Math.pow(normI, 0.38));
        return { x, y, z, r, g, b };
      });
      const lobeMesh = new THREE.Mesh(
        lobeGeo,
        new THREE.MeshPhongMaterial({
          vertexColors: true,
          side: THREE.DoubleSide,
          shininess: 65,
          transparent: true,
          opacity: 0.9,
        }),
      );
      scene.add(lobeMesh);

      // 1/gamma headlight cone guide
      if (beta > 0.25) {
        const halfAng = Math.min(Math.PI / 3, 1 / gamma);
        const coneLen = 2.4;
        const coneGeo = new THREE.ConeGeometry(coneLen * Math.tan(halfAng), coneLen, 40, 1, true);
        coneGeo.translate(0, -coneLen / 2, 0);
        coneGeo.rotateZ(Math.PI / 2);
        const coneMat = new THREE.MeshBasicMaterial({
          color: 0xf4b942,
          wireframe: true,
          transparent: true,
          opacity: 0.22,
        });
        scene.add(new THREE.Mesh(coneGeo, coneMat));
      }
    },
    [beta, mode, gamma],
  );

  return (
    <div className="three-lab-block">
      <ThreeViewport
        buildScene={buildScene}
        rebuildKey={`rad-${beta.toFixed(2)}-${mode}`}
        height={355}
        cameraPos={[2.9, 2.3, 4.1]}
        backdrop="space"
        badge={`3D 相对论辐射角分布 · β = ${fmt(beta, 2)} · γ = ${fmt(gamma, 2)} · 锥角 1/γ = ${fmt((1 / gamma) * 57.3, 1)}°`}
        ariaLabel="3D 相对论加速电荷拉莫尔辐射瓣与头灯效应曲面交互模型"
      />
      <div className="three-lab-controls">
        <label className="three-slider">
          <span>相对论速度 β = v/c = <strong>{fmt(beta, 2)}</strong></span>
          <input type="range" min={0} max={0.92} step={0.02} value={beta} onChange={(e) => setBeta(parseFloat(e.target.value))} />
        </label>
        <button
          type="button"
          className={mode === 'parallel' ? 'chip chip--active chip--sm' : 'chip chip--sm'}
          onClick={() => setMode('parallel')}
        >
          纵向加速 a ∥ v
        </button>
        <button
          type="button"
          className={mode === 'perp' ? 'chip chip--active chip--sm' : 'chip chip--sm'}
          onClick={() => setMode('perp')}
        >
          横向同步辐射 a ⊥ v
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. yau-killing — 3D Sphere Parallel Transport Holonomy & Killing Flow
 * ========================================================================== */
function Killing3DScene() {
  const [thetaDeg, setThetaDeg] = useState(52);
  const theta0 = (thetaDeg * Math.PI) / 180;
  const deficitDeg = 360 * (1 - Math.cos(theta0));

  const buildScene = useCallback(
    (THREE: ThreeModule, scene: ThreeNS.Scene) => {
      const R = 1.65;
      scene.add(
        new THREE.Mesh(
          new THREE.SphereGeometry(R, 44, 32),
          new THREE.MeshPhongMaterial({
            color: 0x26486e,
            transparent: true,
            opacity: 0.72,
            shininess: 60,
          }),
        ),
      );
      scene.add(
        new THREE.Mesh(
          new THREE.SphereGeometry(R + 0.004, 24, 16),
          new THREE.MeshBasicMaterial({ color: 0x6ea8fe, wireframe: true, transparent: true, opacity: 0.2 }),
        ),
      );

      // Killing rotational axis (d/dphi)
      scene.add(new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -2.0, 0), 4.2, 0x7cc4ff, 0.2, 0.1));
      const kLbl = makeSpriteLabel(THREE, 'Killing 轴 ∂/∂φ', '#9AD0FF', 0.42);
      kLbl.position.set(0.7, 2.25, 0);
      scene.add(kLbl);

      // Shaded enclosed spherical cap (Gauss-Bonnet integral = solid angle = 2pi(1-cos theta0))
      const capGeo = buildParametricSurface(THREE, 18, 60, (u, v) => {
        const th = u * theta0;
        const ph = v * Math.PI * 2;
        return {
          x: (R + 0.015) * Math.sin(th) * Math.cos(ph),
          y: (R + 0.015) * Math.cos(th),
          z: (R + 0.015) * Math.sin(th) * Math.sin(ph),
          r: 0.95,
          g: 0.73,
          b: 0.26,
        };
      });
      scene.add(
        new THREE.Mesh(
          capGeo,
          new THREE.MeshBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.28,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        ),
      );

      // Latitude loop at theta0
      const loopPts: ThreeNS.Vector3[] = [];
      for (let i = 0; i <= 96; i++) {
        const ph = (i / 96) * Math.PI * 2;
        loopPts.push(new THREE.Vector3((R + 0.02) * Math.sin(theta0) * Math.cos(ph), (R + 0.02) * Math.cos(theta0), (R + 0.02) * Math.sin(theta0) * Math.sin(ph)));
      }
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(loopPts), new THREE.LineBasicMaterial({ color: 0xffd275 })));

      // Initial reference tangent vector at phi = 0 (pointing southward along e_theta)
      const p0 = new THREE.Vector3(R * Math.sin(theta0), R * Math.cos(theta0), 0);
      const eTheta0 = new THREE.Vector3(Math.cos(theta0), -Math.sin(theta0), 0);
      const ghostArrow = new THREE.ArrowHelper(eTheta0, p0, 0.85, 0x52e08e, 0.16, 0.08);
      scene.add(ghostArrow);

      // Animated parallel-transported tangent vector V(phi)
      const liveArrow = new THREE.ArrowHelper(eTheta0, p0, 0.9, 0xff6b57, 0.18, 0.09);
      scene.add(liveArrow);
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 14), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      scene.add(bead);

      return {
        onFrame: (elapsed: number) => {
          const phi = (elapsed * 0.95) % (Math.PI * 2);
          const pos = new THREE.Vector3(
            (R + 0.02) * Math.sin(theta0) * Math.cos(phi),
            (R + 0.02) * Math.cos(theta0),
            (R + 0.02) * Math.sin(theta0) * Math.sin(phi),
          );
          const eTheta = new THREE.Vector3(
            Math.cos(theta0) * Math.cos(phi),
            -Math.sin(theta0),
            Math.cos(theta0) * Math.sin(phi),
          );
          const ePhi = new THREE.Vector3(-Math.sin(phi), 0, Math.cos(phi));
          // Exact Levi-Civita parallel transport along latitude theta0: rotates by -phi cos(theta0) in (e_theta, e_phi) frame
          const rot = -phi * Math.cos(theta0);
          const dir = eTheta.multiplyScalar(Math.cos(rot)).add(ePhi.multiplyScalar(Math.sin(rot))).normalize();
          liveArrow.position.copy(pos);
          liveArrow.setDirection(dir);
          bead.position.copy(pos);
        },
      };
    },
    [theta0],
  );

  return (
    <div className="three-lab-block">
      <ThreeViewport
        buildScene={buildScene}
        rebuildKey={`kill-${thetaDeg}`}
        height={355}
        cameraPos={[3.6, 2.7, 3.6]}
        backdrop="space"
        badge={`3D 球面平行移动 · 纬圈 θ₀ = ${thetaDeg}° · 和乐转角 Δφ = ${fmt(deficitDeg, 1)}°`}
        ariaLabel="3D 球面纬圈平行移动与和乐亏角演示"
      />
      <div className="three-lab-controls">
        <label className="three-slider">
          <span>余纬角 θ₀ = <strong>{thetaDeg}°</strong>（90° 为测地赤道）</span>
          <input type="range" min={15} max={90} step={1} value={thetaDeg} onChange={(e) => setThetaDeg(parseInt(e.target.value, 10))} />
        </label>
        <span className="three-metric num">绿矢 = 起点初矢 · 红矢 = 平行移动矢 · 亏角 = {fmt(deficitDeg, 1)}°</span>
      </div>
    </div>
  );
}

/* ============================================================================
 * 7. yau-schwarzschild — 3D Flamm's Paraboloid Gravity Well & Precessing Orbit
 * ========================================================================== */
function Schwarzschild3DScene() {
  const [angMom, setAngMom] = useState(4.05);
  const [ecc, setEcc] = useState(0.28);

  const buildScene = useCallback(
    (THREE: ThreeModule, scene: ThreeNS.Scene) => {
      // Flamm's paraboloid embedding: z(r) = 2*sqrt(2M*(r - 2M)), M = 1, mapped vertically as y
      const rMin = 2.02;
      const rMax = 14.0;
      const scaleR = 0.24;
      const zOf = (r: number) => (2 * Math.sqrt(Math.max(0, 2 * (r - 2))) - 5.2) * scaleR;

      const funnelGeo = buildParametricSurface(THREE, 40, 64, (u, v) => {
        const r = rMin + u * u * (rMax - rMin);
        const phi = v * Math.PI * 2;
        const rad = r * scaleR;
        const [cr, cg, cb] = viridisRgb01(clamp((r - 2) / 11, 0, 1));
        return { x: rad * Math.cos(phi), y: zOf(r), z: rad * Math.sin(phi), r: cr, g: cg, b: cb };
      });
      scene.add(
        new THREE.Mesh(
          funnelGeo,
          new THREE.MeshPhongMaterial({
            vertexColors: true,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.72,
            shininess: 55,
          }),
        ),
      );
      scene.add(
        new THREE.Mesh(
          funnelGeo,
          new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.1 }),
        ),
      );

      // Event Horizon throat r = 2M, Photon sphere r = 3M, ISCO r = 6M
      const addRing = (r: number, color: number, text: string, yOff: number) => {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(r * scaleR, 0.022, 10, 96),
          new THREE.MeshBasicMaterial({ color }),
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = zOf(r) + 0.02;
        scene.add(ring);
        const lbl = makeSpriteLabel(THREE, text, `#${color.toString(16).padStart(6, '0')}`, 0.38);
        lbl.position.set(r * scaleR + 0.35, zOf(r) + yOff, 0);
        scene.add(lbl);
      };
      addRing(2.02, 0x8ea8c3, '视界 r=2M', -0.25);
      addRing(3.0, 0xff5d5d, '光子球 r=3M', 0.25);
      addRing(6.0, 0x52e08e, 'ISCO r=6M', 0.3);

      // Integrate exact Schwarzschild geodesic: d^2u/dphi^2 + u = 1/L^2 + 3 u^2 (M=1, u=1/r)
      const rCirc = 0.5 * (angMom * angMom + Math.sqrt(Math.max(0.01, angMom ** 4 - 12 * angMom * angMom)));
      let uVal = (1 + ecc) / Math.max(4.2, rCirc);
      let duVal = 0;
      const dphi = 0.04;
      const orbitPts: ThreeNS.Vector3[] = [];
      for (let i = 0; i < 650; i++) {
        const phi = i * dphi;
        const r = clamp(1 / Math.max(1e-4, uVal), 2.04, rMax);
        orbitPts.push(new THREE.Vector3(r * scaleR * Math.cos(phi), zOf(r) + 0.05, r * scaleR * Math.sin(phi)));
        if (r <= 2.06 || r >= rMax - 0.1) break;
        const f = (u: number) => 1 / (angMom * angMom) + 3 * u * u - u;
        const k1u = duVal;
        const k1v = f(uVal);
        const k2u = duVal + 0.5 * dphi * k1v;
        const k2v = f(uVal + 0.5 * dphi * k1u);
        const k3u = duVal + 0.5 * dphi * k2v;
        const k3v = f(uVal + 0.5 * dphi * k2u);
        const k4u = duVal + dphi * k3v;
        const k4v = f(uVal + dphi * k3u);
        uVal += (dphi / 6) * (k1u + 2 * k2u + 2 * k3u + k4u);
        duVal += (dphi / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
      }

      const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitPts);
      scene.add(new THREE.Line(orbitGeo, new THREE.LineBasicMaterial({ color: 0xffd275 })));

      const particle = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0xffffff }),
      );
      scene.add(particle);

      return {
        onFrame: (elapsed: number) => {
          if (orbitPts.length === 0) return;
          const idx = Math.floor(elapsed * 48) % orbitPts.length;
          particle.position.copy(orbitPts[idx]);
        },
      };
    },
    [angMom, ecc],
  );

  return (
    <div className="three-lab-block">
      <ThreeViewport
        buildScene={buildScene}
        rebuildKey={`schw-${angMom.toFixed(2)}-${ecc.toFixed(2)}`}
        height={360}
        cameraPos={[4.4, 3.3, 4.8]}
        backdrop="space"
        badge={`3D 史瓦西 Flamm 空间弯曲嵌入井 · L/M = ${fmt(angMom, 2)} · 近日点强进动`}
        ariaLabel="3D 史瓦西 Flamm 抛物面引力井、光子球、ISCO 与广义相对论进动轨道模型"
      />
      <div className="three-lab-controls">
        <label className="three-slider">
          <span>比角动量 L/M = <strong>{fmt(angMom, 2)}</strong>（ISCO 临界 2√3 ≈ 3.46）</span>
          <input type="range" min={3.52} max={5.2} step={0.04} value={angMom} onChange={(e) => setAngMom(parseFloat(e.target.value))} />
        </label>
        <label className="three-slider">
          <span>轨道偏心微扰 = <strong>{fmt(ecc, 2)}</strong></span>
          <input type="range" min={0.05} max={0.42} step={0.02} value={ecc} onChange={(e) => setEcc(parseFloat(e.target.value))} />
        </label>
      </div>
    </div>
  );
}

/* ============================================================================
 * 8. yau-kepler — 3D 2025 Rotating Hoop Bifurcation & 2026 Sliding Pendulum
 * ========================================================================== */
function KeplerHoop3DScene() {
  const [mode, setMode] = useState<'sliding' | 'hoop'>('sliding');
  const [omegaRatio, setOmegaRatio] = useState(1.45);
  const [massRatio, setMassRatio] = useState(1.0); // M/m

  const buildScene = useCallback(
    (THREE: ThreeModule, scene: ThreeNS.Scene) => {
      addCoordinateAxes3D(THREE, scene, 2.3, ['X', 'Y (竖直)', 'Z'], false);

      if (mode === 'hoop') {
        // 2025 Yau P1: Bead on vertical circular hoop rotating at Omega
        const hoopGroup = new THREE.Group();
        scene.add(hoopGroup);
        const R = 1.45;
        const hoop = new THREE.Mesh(
          new THREE.TorusGeometry(R, 0.045, 16, 96),
          new THREE.MeshStandardMaterial({ color: 0x265c8f, metalness: 0.4, roughness: 0.35 }),
        );
        hoopGroup.add(hoop);

        // Equilibrium angle cos(theta*) = 1 / omegaRatio^2
        const thetaEq = omegaRatio > 1 ? Math.acos(1 / (omegaRatio * omegaRatio)) : 0;
        const bead = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 24, 24),
          new THREE.MeshStandardMaterial({ color: 0xb84a27, metalness: 0.25, roughness: 0.35 }),
        );
        hoopGroup.add(bead);

        // Mark bifurcation equilibrium point on hoop
        const eqRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.22, 0.02, 10, 32),
          new THREE.MeshBasicMaterial({ color: 0x2e6f40 }),
        );
        eqRing.position.set(R * Math.sin(thetaEq), -R * Math.cos(thetaEq), 0);
        hoopGroup.add(eqRing);

        return {
          onFrame: (elapsed: number) => {
            hoopGroup.rotation.y = elapsed * omegaRatio * 1.4;
            const osc = 0.2 * Math.cos(elapsed * 2.6);
            const th = clamp(thetaEq + osc, -Math.PI + 0.15, Math.PI - 0.15);
            bead.position.set(R * Math.sin(th), -R * Math.cos(th), 0);
          },
        };
      }

      // 2026 Yau P1: Sliding-pivot conical/planar pendulum on frictionless horizontal rail
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 4.6, 20),
        new THREE.MeshStandardMaterial({ color: 0x6b655b, metalness: 0.5, roughness: 0.4 }),
      );
      rail.rotation.z = Math.PI / 2;
      rail.position.y = 1.25;
      scene.add(rail);

      // Fixed CM vertical dashed reference at X_cm = 0
      const cmLineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 1.55, 0),
        new THREE.Vector3(0, -1.2, 0),
      ]);
      scene.add(new THREE.Line(cmLineGeo, new THREE.LineBasicMaterial({ color: 0x2e6f40 })));

      const block = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.36, 0.36),
        new THREE.MeshStandardMaterial({ color: 0x265c8f, metalness: 0.3, roughness: 0.4 }),
      );
      block.position.y = 1.25;
      scene.add(block);

      const bob = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 24, 24),
        new THREE.MeshStandardMaterial({ color: 0xb84a27, metalness: 0.25, roughness: 0.35 }),
      );
      scene.add(bob);

      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 1.75, 16),
        new THREE.MeshStandardMaterial({ color: 0x1c1b18 }),
      );
      scene.add(rod);

      const L = 1.75;
      const wSmall = Math.sqrt((massRatio + 1) / massRatio) * 1.9;

      return {
        onFrame: (elapsed: number) => {
          const theta = 0.52 * Math.sin(elapsed * wSmall);
          const phi = elapsed * 0.85;
          // Horizontal momentum conservation: (M+m) X + m L sin(theta) cos(phi) = 0
          const xBobRel = L * Math.sin(theta) * Math.cos(phi);
          const zBob = L * Math.sin(theta) * Math.sin(phi);
          const yBob = 1.25 - L * Math.cos(theta);
          const xBlock = -xBobRel / (massRatio + 1);
          const xBob = xBlock + xBobRel;

          block.position.set(xBlock, 1.25, 0);
          bob.position.set(xBob, yBob, zBob);

          const pTop = new THREE.Vector3(xBlock, 1.25, 0);
          const pBot = new THREE.Vector3(xBob, yBob, zBob);
          const mid = pTop.clone().add(pBot).multiplyScalar(0.5);
          const diff = pBot.clone().sub(pTop);
          rod.position.copy(mid);
          rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), diff.clone().normalize());
        },
      };
    },
    [mode, omegaRatio, massRatio],
  );

  return (
    <div className="three-lab-block">
      <ThreeViewport
        buildScene={buildScene}
        rebuildKey={`kepler-${mode}-${omegaRatio.toFixed(2)}-${massRatio.toFixed(2)}`}
        height={350}
        cameraPos={[3.8, 2.3, 4.3]}
        backdrop="paper"
        defaultAutoRotate={false}
        badge={
          mode === 'sliding'
            ? `3D 2026 丘赛 P1 滑移摆 · M/m = ${fmt(massRatio, 1)} · 质心水平守恒 X_CM = 0`
            : `3D 2025 丘赛 P1 旋转圆环分岔 · Ω/Ω_c = ${fmt(omegaRatio, 2)}`
        }
        ariaLabel="3D 滑移单摆与旋转圆环超临界分岔实时力学交互模型"
      />
      <div className="three-lab-controls">
        <button
          type="button"
          className={mode === 'sliding' ? 'chip chip--active chip--sm' : 'chip chip--sm'}
          onClick={() => setMode('sliding')}
        >
          2026 P1 · 滑移圆锥摆
        </button>
        <button
          type="button"
          className={mode === 'hoop' ? 'chip chip--active chip--sm' : 'chip chip--sm'}
          onClick={() => setMode('hoop')}
        >
          2025 P1 · 旋转圆环分岔
        </button>
        {mode === 'sliding' ? (
          <label className="three-slider">
            <span>质量比 M/m = <strong>{fmt(massRatio, 1)}</strong></span>
            <input type="range" min={0.3} max={5.0} step={0.1} value={massRatio} onChange={(e) => setMassRatio(parseFloat(e.target.value))} />
          </label>
        ) : (
          <label className="three-slider">
            <span>角速度比 Ω/√(g/R) = <strong>{fmt(omegaRatio, 2)}</strong></span>
            <input type="range" min={0.4} max={2.5} step={0.05} value={omegaRatio} onChange={(e) => setOmegaRatio(parseFloat(e.target.value))} />
          </label>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
 * 9. yau-multipole — 3D Helmholtz Dual-Coil Magnetic Field Geometry
 * ========================================================================== */
function Helmholtz3DScene() {
  const [dOverR, setDOverR] = useState(1.0);

  const buildScene = useCallback(
    (THREE: ThreeModule, scene: ThreeNS.Scene) => {
      const R = 1.45;
      const halfD = 0.5 * dOverR * R;

      // Two coaxial copper coils along X-axis
      const coilMat = new THREE.MeshStandardMaterial({ color: 0xd97b38, metalness: 0.65, roughness: 0.25 });
      for (const sx of [-halfD, halfD]) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(R, 0.08, 18, 84), coilMat);
        coil.rotation.y = Math.PI / 2;
        coil.position.x = sx;
        scene.add(coil);
      }

      // Compute 3D Biot-Savart magnetic field from two circular current loops
      const biotField = (p: ThreeNS.Vector3): ThreeNS.Vector3 => {
        const B = new THREE.Vector3(0, 0, 0);
        const segs = 36;
        const dPhi = (Math.PI * 2) / segs;
        for (const cx of [-halfD, halfD]) {
          for (let i = 0; i < segs; i++) {
            const ph = i * dPhi;
            const rSrc = new THREE.Vector3(cx, R * Math.cos(ph), R * Math.sin(ph));
            const dl = new THREE.Vector3(0, -R * Math.sin(ph) * dPhi, R * Math.cos(ph) * dPhi);
            const diff = p.clone().sub(rSrc);
            const d2 = diff.lengthSq() + 0.06;
            const d3 = d2 * Math.sqrt(d2);
            B.add(dl.cross(diff).divideScalar(d3));
          }
        }
        return B;
      };

      // Integrate 12 3D magnetic field lines through center plane x = 0
      const offsets: Array<[number, number]> = [
        [0, 0],
        [0.45, 0],
        [-0.45, 0],
        [0, 0.45],
        [0, -0.45],
        [0.9, 0],
        [-0.9, 0],
        [0, 0.9],
        [0, -0.9],
        [0.64, 0.64],
        [-0.64, 0.64],
        [0.64, -0.64],
      ];
      for (const [oy, oz] of offsets) {
        const pts: ThreeNS.Vector3[] = [];
        for (const dirSign of [-1, 1]) {
          const branch: ThreeNS.Vector3[] = [];
          const cur = new THREE.Vector3(0, oy, oz);
          for (let step = 0; step < 52; step++) {
            branch.push(cur.clone());
            const b = biotField(cur);
            const len = b.length();
            if (len < 1e-4 || cur.length() > 3.6) break;
            cur.add(b.multiplyScalar((dirSign * 0.09) / len));
          }
          if (dirSign === -1) pts.push(...branch.reverse());
          else pts.push(...branch.slice(1));
        }
        const isCentral = Math.hypot(oy, oz) < 0.55;
        scene.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(pts),
            new THREE.LineBasicMaterial({
              color: isCentral ? 0x52e08e : 0x5da9e9,
              transparent: true,
              opacity: isCentral ? 0.95 : 0.62,
            }),
          ),
        );
      }

      // Highlight uniform sweet-spot sphere at origin when d/R ≈ 1
      const uniformMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 24, 18),
        new THREE.MeshBasicMaterial({
          color: Math.abs(dOverR - 1) < 0.08 ? 0x52e08e : 0xf4b942,
          transparent: true,
          opacity: 0.22,
        }),
      );
      scene.add(uniformMesh);
    },
    [dOverR],
  );

  return (
    <div className="three-lab-block">
      <ThreeViewport
        buildScene={buildScene}
        rebuildKey={`helm-${dOverR.toFixed(2)}`}
        height={350}
        cameraPos={[3.6, 2.3, 4.1]}
        backdrop="space"
        badge={`3D 亥姆霍兹双线圈磁感线 · 间距 d/R = ${fmt(dOverR, 2)}${Math.abs(dOverR - 1) < 0.06 ? ' · 最平坦均匀场!' : ''}`}
        ariaLabel="3D 亥姆霍兹双线圈实时 Biot-Savart 磁力线分布模型"
      />
      <div className="three-lab-controls">
        <label className="three-slider">
          <span>线圈间距 d/R = <strong>{fmt(dOverR, 2)}</strong>（d/R = 1.00 时 B″(0)=0）</span>
          <input type="range" min={0.4} max={2.0} step={0.05} value={dOverR} onChange={(e) => setDOverR(parseFloat(e.target.value))} />
        </label>
      </div>
    </div>
  );
}

/* ============================================================================
 * 10. yau-topology-entanglement — 3D Chern Number d(k) Skyrmion Sphere Map
 * ========================================================================== */
function TopologyChern3DScene() {
  const [massM, setMassM] = useState(1.0);
  // Qi-Wu-Zhang 2D Chern insulator / chiral p+ip BdG: d(k) = (sin kx, sin ky, m - cos kx - cos ky)
  // C = +1 for 0 < m < 2; C = -1 for -2 < m < 0; C = 0 for |m| > 2
  const chern = Math.abs(massM) > 2 ? 0 : massM > 0 ? 1 : massM < 0 ? -1 : 0;

  const buildScene = useCallback(
    (THREE: ThreeModule, scene: ThreeNS.Scene) => {
      // Reference unit Bloch sphere S^2
      scene.add(
        new THREE.Mesh(
          new THREE.SphereGeometry(1.5, 32, 24),
          new THREE.MeshBasicMaterial({ color: 0x5c7aa6, wireframe: true, transparent: true, opacity: 0.2 }),
        ),
      );
      addCoordinateAxes3D(THREE, scene, 1.9, ['d_x', 'd_z (质量项)', 'd_y'], true);

      // Map Brillouin zone torus T^2 -> S^2 via d_hat(kx, ky)
      const surfGeo = buildParametricSurface(THREE, 48, 48, (u, v) => {
        const kx = (u * 2 - 1) * Math.PI;
        const ky = (v * 2 - 1) * Math.PI;
        const dx = Math.sin(kx);
        const dy = Math.sin(ky);
        const dz = massM - Math.cos(kx) - Math.cos(ky);
        const norm = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6;
        const nx = dx / norm;
        const ny = dy / norm;
        const nz = dz / norm;
        // Radius slight offset from unit sphere so wrapping folds are legible
        const rad = 1.52;
        const [r, g, b] = viridisRgb01((nz + 1) * 0.5);
        return { x: rad * nx, y: rad * nz, z: rad * ny, r, g, b };
      });
      scene.add(
        new THREE.Mesh(
          surfGeo,
          new THREE.MeshPhongMaterial({
            vertexColors: true,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.78,
            shininess: 70,
          }),
        ),
      );

      // Origin singularity dot (when d(k) encloses origin, Chern != 0)
      scene.add(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 16, 16),
          new THREE.MeshBasicMaterial({ color: chern !== 0 ? 0x52e08e : 0xff6b57 }),
        ),
      );
    },
    [massM, chern],
  );

  return (
    <div className="three-lab-block">
      <ThreeViewport
        buildScene={buildScene}
        rebuildKey={`chern-${massM.toFixed(2)}`}
        height={350}
        cameraPos={[3.4, 2.3, 3.6]}
        backdrop="space"
        badge={`3D 拓扑陈数映射 d̂(k) : T² → S² · 质量 m = ${fmt(massM, 2)} · 陈数 C = ${chern > 0 ? '+1' : chern}`}
        ariaLabel="3D 二维拓扑超导与陈绝缘体布里渊区球面缠绕映射"
      />
      <div className="three-lab-controls">
        <label className="three-slider">
          <span>拓扑质量 m = <strong>{fmt(massM, 2)}</strong>（|m| &lt; 2 覆盖全蓝球 C=±1，|m| &gt; 2 露出缺口 C=0）</span>
          <input type="range" min={-2.8} max={2.8} step={0.1} value={massM} onChange={(e) => setMassM(parseFloat(e.target.value))} />
        </label>
      </div>
    </div>
  );
}

export const THREE_SCENES: Record<string, ComponentType> = {
  'yau-kerr-hawking': Kerr3DScene,
  'yau-bloch': Bloch3DScene,
  'yau-hydrogen': Hydrogen3DScene,
  'yau-poinsot': Poinsot3DScene,
  'yau-radiation': Radiation3DScene,
  'yau-killing': Killing3DScene,
  'yau-schwarzschild': Schwarzschild3DScene,
  'yau-kepler': KeplerHoop3DScene,
  'yau-multipole': Helmholtz3DScene,
  'yau-topology-entanglement': TopologyChern3DScene,
};
