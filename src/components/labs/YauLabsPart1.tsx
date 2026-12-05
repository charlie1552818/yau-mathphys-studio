import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType, MouseEvent as ReactMouseEvent } from 'react';
import { Pause, Play, SkipForward } from 'lucide-react';
import { LabShell } from './LabShell';

export interface LabWidgetProps {
  onJumpToExam?: (problemId: string) => void;
}

const PALETTE = {
  bg: '#F8F6F1',
  panel: '#F2EEE5',
  grid: '#E2DACB',
  border: '#C8BFAF',
  ink: '#1C1B18',
  muted: '#6B655B',
  blue: '#265C8F',
  red: '#B84A27',
  green: '#2E6F40',
  amber: '#9A6B16',
} as const;

const MONO_FONT = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function fmt(val: number, digits = 2): string {
  const rounded = Math.abs(val) < Math.pow(10, -(digits + 1)) ? 0 : val;
  return rounded.toFixed(digits);
}

function clamp(val: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, val));
}

function pointsToPath(pts: ReadonlyArray<readonly [number, number]>): string {
  if (pts.length === 0) return '';
  let d = `M ${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
  for (let i = 1; i < pts.length; i++) {
    d += ` L ${pts[i][0].toFixed(2)} ${pts[i][1].toFixed(2)}`;
  }
  return d;
}

function closedPolygonPath(pts: ReadonlyArray<readonly [number, number]>): string {
  if (pts.length === 0) return '';
  return `${pointsToPath(pts)} Z`;
}

function shoelaceArea(pts: ReadonlyArray<readonly [number, number]>): number {
  const n = pts.length;
  if (n < 3) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    sum += pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1];
  }
  return Math.abs(sum) * 0.5;
}

function polygonPerimeter(pts: ReadonlyArray<readonly [number, number]>): number {
  const n = pts.length;
  if (n < 2) return 0;
  let total = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    total += Math.hypot(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]);
  }
  return total;
}

// ============================================================================
// LAB 1: yau-kepler — Effective-Potential & Kepler Orbit Explorer (RK4 + LRL)
// ============================================================================

interface KeplerSample {
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  ax: number;
  ay: number;
}

function integrateKeplerRK4(
  rMin: number,
  angMom: number,
  delta: number,
  tTotal: number,
  steps: number,
): KeplerSample[] {
  const dt = tTotal / steps;
  const accel = (x: number, y: number): [number, number] => {
    const r2 = Math.max(x * x + y * y, 1e-4);
    const r = Math.sqrt(r2);
    // U(r) = -1/r - delta/r^2 => F = -(1/r^3 + 2*delta/r^4) * r_vec
    const factor = -(1 / (r2 * r) + (2 * delta) / (r2 * r2));
    return [factor * x, factor * y];
  };

  let x = rMin;
  let y = 0;
  let vx = 0;
  let vy = angMom / Math.max(rMin, 0.05);

  const out: KeplerSample[] = [];
  for (let i = 0; i <= steps; i++) {
    const r = Math.max(Math.hypot(x, y), 1e-4);
    const lz = x * vy - y * vx;
    // LRL vector A = p x L - r_hat
    const ax = vy * lz - x / r;
    const ay = -vx * lz - y / r;
    out.push({ t: i * dt, x, y, vx, vy, r, ax, ay });

    if (i === steps) break;
    const [a1x, a1y] = accel(x, y);
    const x2 = x + 0.5 * dt * vx;
    const y2 = y + 0.5 * dt * vy;
    const vx2 = vx + 0.5 * dt * a1x;
    const vy2 = vy + 0.5 * dt * a1y;

    const [a2x, a2y] = accel(x2, y2);
    const x3 = x + 0.5 * dt * vx2;
    const y3 = y + 0.5 * dt * vy2;
    const vx3 = vx + 0.5 * dt * a2x;
    const vy3 = vy + 0.5 * dt * a2y;

    const [a3x, a3y] = accel(x3, y3);
    const x4 = x + dt * vx3;
    const y4 = y + dt * vy3;
    const vx4 = vx + dt * a3x;
    const vy4 = vy + dt * a3y;

    const [a4x, a4y] = accel(x4, y4);
    x += (dt / 6) * (vx + 2 * vx2 + 2 * vx3 + vx4);
    y += (dt / 6) * (vy + 2 * vy2 + 2 * vy3 + vy4);
    vx += (dt / 6) * (a1x + 2 * a2x + 2 * a3x + a4x);
    vy += (dt / 6) * (a1y + 2 * a2y + 2 * a3y + a4y);
  }
  return out;
}

function YauKeplerLab({ onJumpToExam }: LabWidgetProps) {
  const [energy, setEnergy] = useState(-0.32);
  const [angMom, setAngMom] = useState(1.0);
  const [delta, setDelta] = useState(0.0);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [phaseIdx, setPhaseIdx] = useState(0);

  const keplerData = useMemo(() => {
    const lEff2 = Math.max(angMom * angMom - 2 * delta, 0.12);
    const r0 = lEff2; // minimum of U_eff(r) = lEff2/(2r^2) - 1/r
    const uMin = -1 / (2 * lEff2);
    const forbidden = energy < uMin + 0.004;
    const eSim = forbidden ? uMin + 0.005 : energy;
    const disc = Math.max(0, 1 + 2 * eSim * lEff2);
    const eccEff = Math.sqrt(disc);
    const rMin = (1 - eccEff) / (2 * Math.abs(eSim));
    const rMax = (1 + eccEff) / (2 * Math.abs(eSim));
    const radialPeriod = 2 * Math.PI * Math.pow(2 * Math.abs(eSim), -1.5);
    const revs = Math.abs(delta) < 1e-4 ? 1.5 : 3.2;
    const tTotal = Math.min(radialPeriod * revs, 110);
    const steps = clamp(Math.ceil(tTotal / 0.025), 720, 1800);
    const samples = integrateKeplerRK4(rMin, angMom, delta, tTotal, steps);
    const precessionDeg = (2 * Math.PI * (angMom / Math.sqrt(lEff2) - 1) * 180) / Math.PI;
    return {
      lEff2,
      r0,
      uMin,
      forbidden,
      eSim,
      eccEff,
      rMin,
      rMax,
      samples,
      precessionDeg,
    };
  }, [energy, angMom, delta]);

  useEffect(() => {
    setPhaseIdx(0);
  }, [energy, angMom, delta]);

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastTs = performance.now();
    const total = keplerData.samples.length;
    const tick = (ts: number) => {
      const dtMs = Math.min(ts - lastTs, 50);
      lastTs = ts;
      const stepAdvance = Math.max(1, Math.round((dtMs / 16.67) * 3));
      setPhaseIdx((prev) => (prev + stepAdvance) % total);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, keplerData.samples.length]);

  const cur = keplerData.samples[phaseIdx % keplerData.samples.length] ?? keplerData.samples[0];
  const lrlMag = Math.hypot(cur.ax, cur.ay);
  const lrlAngleDeg = (Math.atan2(cur.ay, cur.ax) * 180) / Math.PI;

  // Left Panel: U_eff(r) plot (x: 16..328, y: 20..286)
  const potBox = { x0: 54, x1: 318, y0: 32, y1: 274 };
  const rPlotMax = Math.max(4.5, Math.min(8.5, keplerData.rMax * 1.28));
  const uPlotMin = Math.min(-0.95, keplerData.uMin * 1.22);
  const uPlotMax = 0.55;
  const mapR = (r: number) => potBox.x0 + ((r - 0.1) / (rPlotMax - 0.1)) * (potBox.x1 - potBox.x0);
  const mapU = (u: number) =>
    potBox.y1 - ((clamp(u, uPlotMin, uPlotMax) - uPlotMin) / (uPlotMax - uPlotMin)) * (potBox.y1 - potBox.y0);

  const potCurvePath = useMemo(() => {
    const pts: Array<[number, number]> = [];
    const n = 160;
    for (let i = 0; i <= n; i++) {
      const r = 0.12 + (i / n) * (rPlotMax - 0.12);
      const u = keplerData.lEff2 / (2 * r * r) - 1 / r;
      if (u <= uPlotMax + 0.08 && u >= uPlotMin - 0.05) {
        pts.push([mapR(r), mapU(u)]);
      }
    }
    return pointsToPath(pts);
  }, [keplerData.lEff2, rPlotMax, uPlotMin]);

  // Right Panel: 2D Orbit + LRL vector (center at cx=504, cy=156)
  const orbCx = 504;
  const orbCy = 156;
  const orbRadiusPx = 122;
  const orbScale = orbRadiusPx / Math.max(keplerData.rMax * 1.12, 1.4);
  const mapOrbX = (x: number) => orbCx + x * orbScale;
  const mapOrbY = (y: number) => orbCy - y * orbScale;

  const orbitPath = useMemo(() => {
    const stride = Math.max(1, Math.floor(keplerData.samples.length / 420));
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < keplerData.samples.length; i += stride) {
      const s = keplerData.samples[i];
      pts.push([mapOrbX(s.x), mapOrbY(s.y)]);
    }
    return pointsToPath(pts);
  }, [keplerData.samples, orbScale]);

  const lrlTipScale = 86;
  const lrlTrailPath = useMemo(() => {
    const stride = Math.max(1, Math.floor(keplerData.samples.length / 260));
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < keplerData.samples.length; i += stride) {
      const s = keplerData.samples[i];
      pts.push([orbCx + s.ax * lrlTipScale, orbCy - s.ay * lrlTipScale]);
    }
    return pointsToPath(pts);
  }, [keplerData.samples]);

  const handleReset = () => {
    setEnergy(-0.32);
    setAngMom(1.0);
    setDelta(0.0);
    setPhaseIdx(0);
    setPlaying(!prefersReducedMotion());
  };

  const stateSummary = keplerData.forbidden
    ? `E = ${fmt(energy)} < U_eff,min = ${fmt(keplerData.uMin)}（经典禁区，轨道按圆轨道极限演示）`
    : `E = ${fmt(energy)} | L = ${fmt(angMom)} | δ = ${fmt(delta)} | r_min = ${fmt(keplerData.rMin)}, r_max = ${fmt(keplerData.rMax)} | |A| = ${fmt(lrlMag)}, ∠A = ${fmt(lrlAngleDeg, 1)}° | 每圈进动 Δφ = ${fmt(keplerData.precessionDeg, 1)}°`;

  return (
    <LabShell
      labId="yau-kepler"
      title="有效势阱、开普勒轨道与 LRL 矢量守恒"
      subtitle={"探索 $U_{\\text{eff}}(r) = \\frac{L^2}{2r^2} - \\frac{1}{r} - \\frac{\\delta}{r^2}$ 的转折点与拉普拉斯-龙格-楞次（LRL）矢量进动"}
      moduleTag="模块一 · 经典力学 · 中心力场"
      prediction={{
        question:
          '在纯开普勒势 $-1/r$ 中加入微小 $1/r^3$ 径向微扰力（对应势能 $U(r) = -1/r - \\delta/r^2$，$\\delta \\neq 0$）后，角动量 $\\mathbf{L}$ 与 LRL 矢量 $\\mathbf{A} = \\mathbf{p}\\times\\mathbf{L} - \\hat{\\mathbf{r}}$ 谁仍然守恒？',
        options: [
          '两者都守恒，轨道仍保持严格闭合椭圆',
          '$\\mathbf{L}$ 仍守恒，但 $\\mathbf{A}$ 不再守恒并缓慢进动，轨道变为不闭合玫瑰线（rosette）',
          '$\\mathbf{L}$ 不再守恒，但 $\\mathbf{A}$ 保持严格恒定',
          '两者同时破缺，粒子必然坠入中心奇点',
        ],
        correctIndex: 1,
        explanation:
          '任何中心势 $U(r)$ 均保持 $SO(3)$ 旋转对称性，故角动量 $\\mathbf{L}$ 严格守恒；但 LRL 矢量 $\\mathbf{A}$ 源于纯 $1/r$ 势特有的隐藏 $SO(4)$ 对称性（Bertrand 定理）。一旦 $\\delta \\neq 0$，隐藏对称性破缺，$\\mathbf{A}$ 随近日点同步进动。',
      }}
      experimentPrompt={"先保持 $\\delta = 0$ 观察 LRL 矢量 $\\mathbf{A}$（红棕色箭头）是否纹丝不动；再将 $\\delta$ 调至 $+0.08$ 或 $-0.08$，观察 $\\mathbf{A}$ 的端点如何扫出圆弧、轨道如何进动，以及左图有效势阱转折点 $[r_{\\min}, r_{\\max}]$ 如何同步伸缩。"}
      equations={[
        `$U_{\\text{eff}}(r) = \\frac{L^2 - 2\\delta}{2r^2} - \\frac{1}{r},\\quad U_{\\text{eff},\\min} = ${fmt(keplerData.uMin, 3)}$`,
        `$r_{\\min} = ${fmt(keplerData.rMin, 2)},\\; r_{\\max} = ${fmt(keplerData.rMax, 2)},\\; e_{\\text{eff}} = ${fmt(keplerData.eccEff, 3)}$`,
        `$\\mathbf{A} = \\mathbf{p}\\times\\mathbf{L} - \\hat{\\mathbf{r}},\\quad |\\mathbf{A}| = ${fmt(lrlMag, 3)},\\; \\Delta\\varphi = 2\\pi\\left(\\frac{L}{\\sqrt{L^2-2\\delta}} - 1\\right) = ${fmt(keplerData.precessionDeg, 1)}^\\circ$`,
      ]}
      stateSummary={stateSummary}
      examProblemId="yau-w-26-1"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={
        <>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>总能量 E</span>
              <span className="lab-slider__val">{fmt(energy)}</span>
            </div>
            <input
              type="range"
              min={-0.62}
              max={-0.12}
              step={0.01}
              value={energy}
              onChange={(e) => setEnergy(Number(e.target.value))}
            />
          </label>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>角动量 L</span>
              <span className="lab-slider__val">{fmt(angMom)}</span>
            </div>
            <input
              type="range"
              min={0.78}
              max={1.35}
              step={0.01}
              value={angMom}
              onChange={(e) => setAngMom(Number(e.target.value))}
            />
          </label>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>1/r³ 微扰 δ</span>
              <span className="lab-slider__val">{delta >= 0 ? `+${fmt(delta)}` : fmt(delta)}</span>
            </div>
            <input
              type="range"
              min={-0.12}
              max={0.12}
              step={0.01}
              value={delta}
              onChange={(e) => setDelta(Number(e.target.value))}
            />
          </label>
          <div className="btn-group" style={{ alignItems: 'center' }}>
            <button
              type="button"
              className={`btn btn--xs ${playing ? 'btn--primary' : 'btn--secondary'}`}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
              <span>{playing ? '暂停演化' : '继续演化'}</span>
            </button>
            <button
              type="button"
              className="btn btn--xs btn--ghost"
              onClick={() => setDelta(0)}
            >
              清零微扰 δ=0
            </button>
          </div>
        </>
      }
    >
      <svg viewBox="0 0 680 310" width="680" height="310" role="img" aria-label="有效势与开普勒轨道及LRL矢量图">
        <defs>
          <marker id="kepler-lrl-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill={PALETTE.red} />
          </marker>
        </defs>

        <rect x="0" y="0" width="680" height="310" fill={PALETTE.bg} />

        {/* Left panel: Effective potential */}
        <rect x="12" y="12" width="320" height="286" fill={PALETTE.panel} stroke={PALETTE.border} strokeWidth="1" />
        <text x="24" y="27" fontSize="11.5" fontWeight="700" fill={PALETTE.ink}>
          有效势 U_eff(r) 与经典转折点
        </text>

        {/* Zero energy axis */}
        <line x1={potBox.x0} y1={mapU(0)} x2={potBox.x1} y2={mapU(0)} stroke={PALETTE.border} strokeDasharray="3 3" />
        {/* Axes */}
        <line x1={potBox.x0} y1={potBox.y0} x2={potBox.x0} y2={potBox.y1} stroke={PALETTE.ink} strokeWidth="1.2" />
        <line x1={potBox.x0} y1={potBox.y1} x2={potBox.x1} y2={potBox.y1} stroke={PALETTE.ink} strokeWidth="1.2" />

        {/* Shaded classically allowed interval */}
        {!keplerData.forbidden && (
          <rect
            x={mapR(keplerData.rMin)}
            y={mapU(keplerData.eSim)}
            width={Math.max(2, mapR(keplerData.rMax) - mapR(keplerData.rMin))}
            height={Math.max(2, potBox.y1 - mapU(keplerData.eSim))}
            fill={PALETTE.blue}
            opacity="0.09"
          />
        )}

        {/* Potential curve */}
        <path d={potCurvePath} fill="none" stroke={PALETTE.blue} strokeWidth="2.2" />

        {/* Energy line */}
        <line
          x1={potBox.x0}
          y1={mapU(energy)}
          x2={potBox.x1}
          y2={mapU(energy)}
          stroke={keplerData.forbidden ? PALETTE.red : PALETTE.green}
          strokeWidth="1.5"
          strokeDasharray="5 3"
        />
        <text
          x={potBox.x1 - 4}
          y={mapU(energy) - 5}
          textAnchor="end"
          fontSize="10"
          fontFamily={MONO_FONT}
          fill={keplerData.forbidden ? PALETTE.red : PALETTE.green}
        >
          E = {fmt(energy)}
        </text>

        {/* Turning points r_min, r_max */}
        {!keplerData.forbidden && (
          <>
            <line
              x1={mapR(keplerData.rMin)}
              y1={mapU(keplerData.eSim)}
              x2={mapR(keplerData.rMin)}
              y2={potBox.y1}
              stroke={PALETTE.green}
              strokeDasharray="2 2"
            />
            <line
              x1={mapR(keplerData.rMax)}
              y1={mapU(keplerData.eSim)}
              x2={mapR(keplerData.rMax)}
              y2={potBox.y1}
              stroke={PALETTE.green}
              strokeDasharray="2 2"
            />
            <circle cx={mapR(keplerData.rMin)} cy={mapU(keplerData.eSim)} r="4" fill={PALETTE.green} />
            <circle cx={mapR(keplerData.rMax)} cy={mapU(keplerData.eSim)} r="4" fill={PALETTE.green} />
            <text
              x={mapR(keplerData.rMin)}
              y={potBox.y1 + 13}
              textAnchor="middle"
              fontSize="9.5"
              fontFamily={MONO_FONT}
              fill={PALETTE.green}
            >
              r_min
            </text>
            <text
              x={Math.min(potBox.x1 - 12, mapR(keplerData.rMax))}
              y={potBox.y1 + 13}
              textAnchor="middle"
              fontSize="9.5"
              fontFamily={MONO_FONT}
              fill={PALETTE.green}
            >
              r_max
            </text>
          </>
        )}

        {/* Instantaneous radial position bouncing along energy chord */}
        <circle
          cx={mapR(clamp(cur.r, 0.12, rPlotMax))}
          cy={mapU(keplerData.eSim)}
          r="5"
          fill={PALETTE.red}
          stroke={PALETTE.bg}
          strokeWidth="1.5"
        />

        {/* Axis labels */}
        <text x={potBox.x0 - 6} y={mapU(0) + 3} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>
          0
        </text>
        <text x={potBox.x0 - 6} y={mapU(keplerData.uMin) + 3} textAnchor="end" fontSize="9" fontFamily={MONO_FONT} fill={PALETTE.muted}>
          {fmt(keplerData.uMin, 2)}
        </text>
        <text x={potBox.x1 - 4} y={potBox.y1 - 6} textAnchor="end" fontSize="10" fill={PALETTE.muted}>
          径向距离 r
        </text>

        {/* Right panel: 2D RK4 Orbit + LRL Vector */}
        <rect x="344" y="12" width="324" height="286" fill={PALETTE.panel} stroke={PALETTE.border} strokeWidth="1" />
        <text x="356" y="27" fontSize="11.5" fontWeight="700" fill={PALETTE.ink}>
          RK4 轨道与瞬时 LRL 矢量 A(t)
        </text>

        {/* Crosshair at force center */}
        <line x1={orbCx - 135} y1={orbCy} x2={orbCx + 135} y2={orbCy} stroke={PALETTE.grid} strokeWidth="1" />
        <line x1={orbCx} y1={orbCy - 122} x2={orbCx} y2={orbCy + 122} stroke={PALETTE.grid} strokeWidth="1" />

        {/* LRL tip trajectory (collapses to a dot at delta=0, sweeps arc when delta!=0) */}
        <path d={lrlTrailPath} fill="none" stroke={PALETTE.red} strokeWidth="1.2" strokeDasharray="3 2" opacity="0.55" />

        {/* Full RK4 orbit */}
        <path d={orbitPath} fill="none" stroke={PALETTE.blue} strokeWidth="1.6" opacity="0.82" />

        {/* Force center */}
        <circle cx={orbCx} cy={orbCy} r="5.5" fill={PALETTE.ink} />
        <text x={orbCx + 8} y={orbCy + 13} fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>
          O
        </text>

        {/* Radius vector to particle */}
        <line
          x1={orbCx}
          y1={orbCy}
          x2={mapOrbX(cur.x)}
          y2={mapOrbY(cur.y)}
          stroke={PALETTE.muted}
          strokeWidth="1"
          strokeDasharray="3 2"
        />

        {/* Instantaneous LRL vector A */}
        {lrlMag > 0.015 && (
          <line
            x1={orbCx}
            y1={orbCy}
            x2={orbCx + cur.ax * lrlTipScale}
            y2={orbCy - cur.ay * lrlTipScale}
            stroke={PALETTE.red}
            strokeWidth="2.4"
            markerEnd="url(#kepler-lrl-arrow)"
          />
        )}

        {/* Orbiting particle */}
        <circle cx={mapOrbX(cur.x)} cy={mapOrbY(cur.y)} r="5.5" fill={PALETTE.blue} stroke={PALETTE.bg} strokeWidth="1.6" />

        {/* Legend pill */}
        <g transform="translate(356, 275)">
          <line x1="0" y1="0" x2="14" y2="0" stroke={PALETTE.blue} strokeWidth="2" />
          <text x="18" y="3.5" fontSize="10" fill={PALETTE.ink}>RK4 轨迹</text>
          <line x1="78" y1="0" x2="92" y2="0" stroke={PALETTE.red} strokeWidth="2.2" />
          <text x="96" y="3.5" fontSize="10" fill={PALETTE.red}>
            LRL 矢量 A {Math.abs(delta) < 1e-4 ? '(严格锁定)' : '(进动中)'}
          </text>
        </g>
      </svg>
    </LabShell>
  );
}

// ============================================================================
// LAB 2: yau-poincare — Phase Portraits, Poincaré Section & Liouville Blob
// ============================================================================

type PoincarePreset = 'pendulum' | 'duffing' | 'henon';

interface Pt2D {
  q: number;
  p: number;
}

const BLOB_VERTICES = 24;

function makeCircleBlob(cq: number, cp: number, radius: number, pScale = 1): Pt2D[] {
  const out: Pt2D[] = [];
  for (let i = 0; i < BLOB_VERTICES; i++) {
    const th = (2 * Math.PI * i) / BLOB_VERTICES;
    out.push({ q: cq + radius * Math.cos(th), p: cp + radius * pScale * Math.sin(th) });
  }
  return out;
}

function leapfrog1D(preset: 'pendulum' | 'duffing', pt: Pt2D, dt: number): Pt2D {
  const force = (q: number) => (preset === 'pendulum' ? -Math.sin(q) : q - q * q * q);
  const pHalf = pt.p + 0.5 * dt * force(pt.q);
  const qNext = pt.q + dt * pHalf;
  const pNext = pHalf + 0.5 * dt * force(qNext);
  return { q: qNext, p: pNext };
}

function henonHillPx2(y: number, py: number, energy: number): number {
  return 2 * energy - py * py - y * y + (2 / 3) * y * y * y;
}

/** Symplectic Stormer-Verlet 1 Poincaré return on x=0, px>0 for Hénon–Heiles */
function henonPoincareReturn(y0: number, py0: number, energy: number): Pt2D | null {
  const px2 = henonHillPx2(y0, py0, energy);
  if (px2 <= 1e-7) return null;
  let x = 0;
  let y = y0;
  let px = Math.sqrt(px2);
  let py = py0;
  const dt = 0.022;

  const stepSV = (h: number) => {
    const fx1 = -x - 2 * x * y;
    const fy1 = -y - x * x + y * y;
    const pxh = px + 0.5 * h * fx1;
    const pyh = py + 0.5 * h * fy1;
    x += h * pxh;
    y += h * pyh;
    const fx2 = -x - 2 * x * y;
    const fy2 = -y - x * x + y * y;
    px = pxh + 0.5 * h * fx2;
    py = pyh + 0.5 * h * fy2;
  };

  for (let step = 0; step < 2600; step++) {
    const xPrev = x;
    const yPrev = y;
    const pxPrev = px;
    const pyPrev = py;
    stepSV(dt);
    if (x * x + y * y > 16) return null;
    if (step > 4 && xPrev < 0 && x >= 0 && px > 0) {
      const alpha = -xPrev / Math.max(x - xPrev, 1e-12);
      // Refine crossing with fractional symplectic step from previous state
      x = xPrev;
      y = yPrev;
      px = pxPrev;
      py = pyPrev;
      stepSV(alpha * dt);
      return { q: y, p: py };
    }
  }
  return null;
}

function computeHenonSectionDots(energy: number, seeds: ReadonlyArray<Pt2D>, crossingsPerSeed: number): Pt2D[] {
  const dots: Pt2D[] = [];
  for (const seed of seeds) {
    let cur: Pt2D | null = seed;
    if (henonHillPx2(cur.q, cur.p, energy) <= 1e-5) continue;
    dots.push(cur);
    for (let k = 0; k < crossingsPerSeed; k++) {
      const next = henonPoincareReturn(cur.q, cur.p, energy);
      if (!next) break;
      dots.push(next);
      cur = next;
    }
  }
  return dots;
}

function YauPoincareLab({ onJumpToExam }: LabWidgetProps) {
  const [preset, setPreset] = useState<PoincarePreset>('pendulum');
  const [blobRadius, setBlobRadius] = useState(0.28);
  const [henonEnergy, setHenonEnergy] = useState(0.115);
  const [playing, setPlaying] = useState(false);

  const defaultSeed = useCallback((p: PoincarePreset): Pt2D => {
    if (p === 'pendulum') return { q: 1.45, p: 0.9 };
    if (p === 'duffing') return { q: 0.72, p: 0.35 };
    return { q: 0.14, p: 0.0 };
  }, []);

  const [seedCenter, setSeedCenter] = useState<Pt2D>(() => defaultSeed('pendulum'));
  const [blob, setBlob] = useState<Pt2D[]>(() => makeCircleBlob(1.45, 0.9, 0.28));
  const [area0, setArea0] = useState<number>(() =>
    shoelaceArea(makeCircleBlob(1.45, 0.9, 0.28).map((v) => [v.q, v.p] as const)),
  );
  const [perim0, setPerim0] = useState<number>(() =>
    polygonPerimeter(makeCircleBlob(1.45, 0.9, 0.28).map((v) => [v.q, v.p] as const)),
  );
  const [stepCount, setStepCount] = useState(0);
  const [history, setHistory] = useState<Array<{ step: number; areaRatio: number; perimRatio: number }>>([
    { step: 0, areaRatio: 1, perimRatio: 1 },
  ]);
  const [seededOrbit, setSeededOrbit] = useState<Pt2D[]>([]);

  const resetBlobAt = useCallback(
    (p: PoincarePreset, center: Pt2D, rad: number, eHenon: number) => {
      const effRad = p === 'henon' ? rad * 0.2 : rad;
      let cx = center.q;
      let cy = center.p;
      if (p === 'henon' && henonHillPx2(cx, cy, eHenon) < 0.008) {
        cx = 0.12;
        cy = 0;
      }
      const nextBlob = makeCircleBlob(cx, cy, effRad, p === 'duffing' ? 0.65 : 1);
      const pts = nextBlob.map((v) => [v.q, v.p] as const);
      setSeedCenter({ q: cx, p: cy });
      setBlob(nextBlob);
      setArea0(Math.max(shoelaceArea(pts), 1e-8));
      setPerim0(Math.max(polygonPerimeter(pts), 1e-8));
      setStepCount(0);
      setHistory([{ step: 0, areaRatio: 1, perimRatio: 1 }]);

      if (p === 'henon') {
        setSeededOrbit(computeHenonSectionDots(eHenon, [{ q: cx, p: cy }], 48));
      } else {
        const traj: Pt2D[] = [{ q: cx, p: cy }];
        let cur = { q: cx, p: cy };
        for (let i = 0; i < 240; i++) {
          cur = leapfrog1D(p, cur, 0.05);
          traj.push(cur);
        }
        setSeededOrbit(traj);
      }
    },
    [],
  );

  useEffect(() => {
    const c = defaultSeed(preset);
    resetBlobAt(preset, c, blobRadius, henonEnergy);
    setPlaying(false);
  }, [preset, defaultSeed, resetBlobAt, blobRadius, henonEnergy]);

  const advanceOneStep = useCallback(() => {
    setBlob((prev) => {
      let next: Pt2D[];
      if (preset === 'henon') {
        const mapped = prev.map((v) => henonPoincareReturn(v.q, v.p, henonEnergy));
        if (mapped.some((m) => m === null)) {
          return prev;
        }
        next = mapped as Pt2D[];
      } else {
        next = prev.map((v) => {
          let cur = v;
          for (let sub = 0; sub < 3; sub++) {
            cur = leapfrog1D(preset, cur, 0.045);
          }
          return cur;
        });
      }
      const pts = next.map((v) => [v.q, v.p] as const);
      const aRatio = shoelaceArea(pts) / Math.max(area0, 1e-8);
      const pRatio = polygonPerimeter(pts) / Math.max(perim0, 1e-8);
      setStepCount((s) => {
        const ns = s + 1;
        setHistory((h) => [...h.slice(-59), { step: ns, areaRatio: aRatio, perimRatio: pRatio }]);
        return ns;
      });
      return next;
    });
  }, [preset, henonEnergy, area0, perim0]);

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastTs = performance.now();
    const intervalMs = preset === 'henon' ? 380 : 38;
    const tick = (ts: number) => {
      if (ts - lastTs >= intervalMs) {
        lastTs = ts;
        advanceOneStep();
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, preset, advanceOneStep]);

  // Phase canvas bounds
  const bounds = useMemo(() => {
    if (preset === 'pendulum') return { qMin: -Math.PI * 1.15, qMax: Math.PI * 1.15, pMin: -2.8, pMax: 2.8 };
    if (preset === 'duffing') return { qMin: -1.85, qMax: 1.85, pMin: -1.4, pMax: 1.4 };
    return { qMin: -0.62, qMax: 0.92, pMin: -0.65, pMax: 0.65 };
  }, [preset]);

  const box = { x0: 44, x1: 424, y0: 30, y1: 274 };
  const mapQ = useCallback(
    (q: number) => box.x0 + ((q - bounds.qMin) / (bounds.qMax - bounds.qMin)) * (box.x1 - box.x0),
    [bounds],
  );
  const mapP = useCallback(
    (p: number) => box.y1 - ((p - bounds.pMin) / (bounds.pMax - bounds.pMin)) * (box.y1 - box.y0),
    [bounds],
  );

  // Background phase portrait curves or Hénon–Heiles Poincaré dots
  const backgroundVisual = useMemo(() => {
    if (preset === 'pendulum') {
      const paths: string[] = [];
      const energies = [-0.8, -0.4, 0.2, 0.85, 1.0, 1.55, 2.35];
      for (const E of energies) {
        const upper: Array<[number, number]> = [];
        const lower: Array<[number, number]> = [];
        for (let i = 0; i <= 140; i++) {
          const q = bounds.qMin + (i / 140) * (bounds.qMax - bounds.qMin);
          const p2 = 2 * (E + Math.cos(q));
          if (p2 >= 0) {
            const p = Math.sqrt(p2);
            upper.push([mapQ(q), mapP(p)]);
            lower.push([mapQ(q), mapP(-p)]);
          } else {
            if (upper.length > 1) paths.push(pointsToPath(upper));
            if (lower.length > 1) paths.push(pointsToPath(lower));
            upper.length = 0;
            lower.length = 0;
          }
        }
        if (upper.length > 1) paths.push(pointsToPath(upper));
        if (lower.length > 1) paths.push(pointsToPath(lower));
      }
      return { kind: 'curves' as const, paths, dots: [] as Pt2D[], hillPath: '' };
    }
    if (preset === 'duffing') {
      const paths: string[] = [];
      const energies = [-0.21, -0.12, -0.02, 0.0, 0.14, 0.42, 0.78];
      for (const E of energies) {
        const upper: Array<[number, number]> = [];
        const lower: Array<[number, number]> = [];
        for (let i = 0; i <= 150; i++) {
          const q = bounds.qMin + (i / 150) * (bounds.qMax - bounds.qMin);
          const p2 = 2 * (E + 0.5 * q * q - 0.25 * q * q * q * q);
          if (p2 >= 0) {
            const p = Math.sqrt(p2);
            upper.push([mapQ(q), mapP(p)]);
            lower.push([mapQ(q), mapP(-p)]);
          } else {
            if (upper.length > 1) paths.push(pointsToPath(upper));
            if (lower.length > 1) paths.push(pointsToPath(lower));
            upper.length = 0;
            lower.length = 0;
          }
        }
        if (upper.length > 1) paths.push(pointsToPath(upper));
        if (lower.length > 1) paths.push(pointsToPath(lower));
      }
      return { kind: 'curves' as const, paths, dots: [] as Pt2D[], hillPath: '' };
    }
    // Hénon–Heiles background Poincaré dots + Hill boundary
    const seeds: Pt2D[] = [
      { q: 0.0, p: 0.0 },
      { q: 0.15, p: 0.0 },
      { q: 0.3, p: 0.0 },
      { q: -0.15, p: 0.0 },
      { q: -0.32, p: 0.0 },
      { q: 0.0, p: 0.22 },
      { q: 0.22, p: 0.18 },
      { q: -0.1, p: 0.28 },
    ];
    const dots = computeHenonSectionDots(henonEnergy, seeds, 36);
    const hillTop: Array<[number, number]> = [];
    const hillBot: Array<[number, number]> = [];
    for (let i = 0; i <= 120; i++) {
      const y = bounds.qMin + (i / 120) * (bounds.qMax - bounds.qMin);
      const py2 = 2 * henonEnergy - y * y + (2 / 3) * y * y * y;
      if (py2 >= 0) {
        const py = Math.sqrt(py2);
        hillTop.push([mapQ(y), mapP(py)]);
        hillBot.unshift([mapQ(y), mapP(-py)]);
      }
    }
    const hillPath = hillTop.length > 2 ? closedPolygonPath([...hillTop, ...hillBot]) : '';
    return { kind: 'henon' as const, paths: [] as string[], dots, hillPath };
  }, [preset, henonEnergy, bounds, mapQ, mapP]);

  const handleCanvasClick = (e: ReactMouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * 680;
    const sy = ((e.clientY - rect.top) / rect.height) * 310;
    if (sx < box.x0 || sx > box.x1 || sy < box.y0 || sy > box.y1) return;
    const q = bounds.qMin + ((sx - box.x0) / (box.x1 - box.x0)) * (bounds.qMax - bounds.qMin);
    const p = bounds.pMax - ((sy - box.y0) / (box.y1 - box.y0)) * (bounds.pMax - bounds.pMin);
    if (preset === 'henon' && henonHillPx2(q, p, henonEnergy) <= 0.002) return;
    setPlaying(false);
    resetBlobAt(preset, { q, p }, blobRadius, henonEnergy);
  };

  const curArea = shoelaceArea(blob.map((v) => [v.q, v.p] as const));
  const curPerim = polygonPerimeter(blob.map((v) => [v.q, v.p] as const));
  const relAreaErr = (curArea - area0) / Math.max(area0, 1e-8);
  const perimRatio = curPerim / Math.max(perim0, 1e-8);

  // Wrap pendulum visually for display if center drifts far
  const blobPolyPts = blob.map((v) => [mapQ(v.q), mapP(v.p)] as const);
  const seededPath = preset !== 'henon' ? pointsToPath(seededOrbit.map((v) => [mapQ(v.q), mapP(v.p)] as const)) : '';

  // Right metrics chart: Area ratio vs Perimeter ratio
  const mBox = { x0: 468, x1: 654, y0: 54, y1: 256 };
  const maxStep = Math.max(20, history[history.length - 1]?.step ?? 20);
  const maxPerimPlot = Math.max(3.0, ...history.map((h) => h.perimRatio));
  const areaLinePath = pointsToPath(
    history.map((h) => [
      mBox.x0 + (h.step / maxStep) * (mBox.x1 - mBox.x0),
      mBox.y1 - (clamp(h.areaRatio, 0, maxPerimPlot) / maxPerimPlot) * (mBox.y1 - mBox.y0),
    ]),
  );
  const perimLinePath = pointsToPath(
    history.map((h) => [
      mBox.x0 + (h.step / maxStep) * (mBox.x1 - mBox.x0),
      mBox.y1 - (clamp(h.perimRatio, 0, maxPerimPlot) / maxPerimPlot) * (mBox.y1 - mBox.y0),
    ]),
  );
  const yOne = mBox.y1 - (1 / maxPerimPlot) * (mBox.y1 - mBox.y0);

  const handleReset = () => {
    setPreset('pendulum');
    setBlobRadius(0.28);
    setHenonEnergy(0.115);
    setPlaying(false);
    resetBlobAt('pendulum', defaultSeed('pendulum'), 0.28, 0.115);
  };

  const presetLabel = preset === 'pendulum' ? '单摆' : preset === 'duffing' ? '双势阱 Duffing' : 'Hénon–Heiles 庞加莱截面';

  return (
    <LabShell
      labId="yau-poincare"
      title="相图、庞加莱截面与刘维尔相空间守恒"
      subtitle={"辛蛙跳积分（Symplectic Leapfrog）追踪 24 顶点刘维尔团块的拉丝形变与面积守恒 $\\Delta A/A_0 \\approx 0$"}
      moduleTag="模块一 · 经典力学 · 哈密顿相空间"
      prediction={{
        question:
          '在保守哈密顿系统的相空间 $(q, p)$ 中，一块圆形系综区域在非线性流（如单摆分界线附近）中被拉扯成细长丝带后，其相空间面积 $A(t)$ 会如何变化？',
        options: [
          '随着团块被压扁成细丝，相空间面积不断收缩趋近于零',
          '因非线性轨道发散，相空间面积随时间呈指数膨胀',
          '面积严格守恒（$\\Delta A / A_0 = 0$），细丝拉长的同时宽度同比变窄',
          '只在简谐振子中守恒，在非线性单摆和双势阱中不守恒',
        ],
        correctIndex: 2,
        explanation:
          '刘维尔定理指出哈密顿流满足 $\\nabla\\cdot\\mathbf{v}_{\\text{phase}} = \\frac{\\partial\\dot q}{\\partial q}+\\frac{\\partial\\dot p}{\\partial p} = 0$，相空间流不可压缩！因此团块周长 $L(t)$ 可以剧烈拉伸成细丝，但包围面积 $A(t)$ 严格守恒。',
      }}
      experimentPrompt="在左侧相图上**直接点击**任意位置重新投放轨道与 24 顶点刘维尔团块（试试点击单摆或 Duffing 的双曲鞍点/分界线附近！），点击「播放」或「单步」，观察右图绿线 $A(t)/A_0$ 与红线周长 $L(t)/L_0$ 的鲜明对比。"
      equations={[
        preset === 'pendulum'
          ? `$H(q,p) = \\frac{1}{2}p^2 - \\cos q,\\quad \\frac{\\mathrm{d}A}{\\mathrm{d}t} = 0$`
          : preset === 'duffing'
            ? `$H(q,p) = \\frac{1}{2}p^2 - \\frac{1}{2}q^2 + \\frac{1}{4}q^4,\\quad \\dot{q}=p,\\;\\dot{p}=q-q^3$`
            : `$H = \\frac{1}{2}(p_x^2+p_y^2+x^2+y^2) + x^2y - \\frac{1}{3}y^3,\\quad E = ${fmt(henonEnergy, 3)}$`,
        `$\\frac{\\Delta A}{A_0} = ${fmt(relAreaErr * 100, 2)}\\%,\\quad \\frac{L(t)}{L_0} = ${fmt(perimRatio, 2)}\\times,\\quad \\text{步数 } n = ${stepCount}$`,
      ]}
      stateSummary={`${presetLabel} | 种子 (${fmt(seedCenter.q)}, ${fmt(seedCenter.p)}) | 步数 n=${stepCount} | ΔA/A₀ = ${fmt(relAreaErr * 100, 2)}% | 周长伸长 ${fmt(perimRatio, 2)}×`}
      examProblemId="yau-w-25-1"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={
        <>
          <div className="btn-group" style={{ gridColumn: '1 / -1', flexWrap: 'wrap' }}>
            {(['pendulum', 'duffing', 'henon'] as const).map((key) => (
              <button
                key={key}
                type="button"
                className={`btn btn--xs ${preset === key ? 'btn--primary' : 'btn--secondary'}`}
                onClick={() => setPreset(key)}
              >
                {key === 'pendulum' ? '单摆 Pendulum' : key === 'duffing' ? '双势阱 Duffing' : 'Hénon–Heiles 截面'}
              </button>
            ))}
            <button
              type="button"
              className={`btn btn--xs ${playing ? 'btn--primary' : 'btn--secondary'}`}
              onClick={() => setPlaying((v) => !v)}
            >
              {playing ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
              <span>{playing ? '暂停' : '播放'}</span>
            </button>
            <button type="button" className="btn btn--xs btn--secondary" onClick={advanceOneStep}>
              <SkipForward size={13} aria-hidden="true" />
              <span>单步推进</span>
            </button>
          </div>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>24 顶点团块半径 r₀</span>
              <span className="lab-slider__val">{fmt(blobRadius)}</span>
            </div>
            <input
              type="range"
              min={0.14}
              max={0.44}
              step={0.02}
              value={blobRadius}
              onChange={(e) => setBlobRadius(Number(e.target.value))}
            />
          </label>
          {preset === 'henon' && (
            <label className="lab-slider">
              <div className="lab-slider__top">
                <span>Hénon–Heiles 能量 E（逃逸阈值 1/6≈0.167）</span>
                <span className="lab-slider__val">{fmt(henonEnergy, 3)}</span>
              </div>
              <input
                type="range"
                min={0.06}
                max={0.155}
                step={0.005}
                value={henonEnergy}
                onChange={(e) => setHenonEnergy(Number(e.target.value))}
              />
            </label>
          )}
        </>
      }
    >
      <svg
        viewBox="0 0 680 310"
        width="680"
        height="310"
        onClick={handleCanvasClick}
        style={{ cursor: 'crosshair' }}
        role="img"
        aria-label="哈密顿相图、庞加莱截面与刘维尔团块面积守恒演化"
      >
        <defs>
          <clipPath id="poincare-clip">
            <rect x={box.x0} y={box.y0} width={box.x1 - box.x0} height={box.y1 - box.y0} />
          </clipPath>
        </defs>
        <rect x="0" y="0" width="680" height="310" fill={PALETTE.bg} />

        {/* Left phase canvas */}
        <rect x="12" y="12" width="424" height="286" fill={PALETTE.panel} stroke={PALETTE.border} strokeWidth="1" />
        <text x="24" y="25" fontSize="11" fontWeight="700" fill={PALETTE.ink}>
          {preset === 'henon'
            ? '庞加莱截面 (x=0, p_x>0) · 点击投放轨道与团块'
            : `${presetLabel}相空间 (q, p) · 点击相图任意处投放`}
        </text>

        <rect x={box.x0} y={box.y0} width={box.x1 - box.x0} height={box.y1 - box.y0} fill={PALETTE.bg} stroke={PALETTE.border} />

        {/* Origin axes */}
        <line x1={box.x0} y1={mapP(0)} x2={box.x1} y2={mapP(0)} stroke={PALETTE.grid} strokeWidth="1" />
        <line x1={mapQ(0)} y1={box.y0} x2={mapQ(0)} y2={box.y1} stroke={PALETTE.grid} strokeWidth="1" />

        <g clipPath="url(#poincare-clip)">
          {backgroundVisual.kind === 'curves' &&
            backgroundVisual.paths.map((d, idx) => (
              <path
                key={idx}
                d={d}
                fill="none"
                stroke={PALETTE.muted}
                strokeWidth="1"
                opacity="0.45"
              />
            ))}

          {backgroundVisual.kind === 'henon' && (
            <>
              {backgroundVisual.hillPath && (
                <path d={backgroundVisual.hillPath} fill="none" stroke={PALETTE.ink} strokeWidth="1.2" strokeDasharray="4 3" opacity="0.55" />
              )}
              {backgroundVisual.dots.map((d, idx) => (
                <circle key={idx} cx={mapQ(d.q)} cy={mapP(d.p)} r="1.45" fill={PALETTE.muted} opacity="0.72" />
              ))}
              {seededOrbit.map((d, idx) => (
                <circle key={idx} cx={mapQ(d.q)} cy={mapP(d.p)} r="2.2" fill={PALETTE.blue} opacity="0.9" />
              ))}
            </>
          )}

          {preset !== 'henon' && seededPath && (
            <path d={seededPath} fill="none" stroke={PALETTE.blue} strokeWidth="1.5" strokeDasharray="4 2" opacity="0.85" />
          )}

          {/* 24-vertex Liouville Blob */}
          <path
            d={closedPolygonPath(blobPolyPts)}
            fill={PALETTE.red}
            fillOpacity="0.24"
            stroke={PALETTE.red}
            strokeWidth="2"
          />
          {blobPolyPts.map(([vx, vy], idx) => (
            <circle key={idx} cx={vx} cy={vy} r="1.8" fill={PALETTE.red} />
          ))}
        </g>

        <text x={box.x1 - 4} y={box.y1 + 14} textAnchor="end" fontSize="10" fontFamily={MONO_FONT} fill={PALETTE.muted}>
          {preset === 'henon' ? 'y' : 'q'}
        </text>
        <text x={box.x0 - 6} y={box.y0 + 10} textAnchor="end" fontSize="10" fontFamily={MONO_FONT} fill={PALETTE.muted}>
          {preset === 'henon' ? 'p_y' : 'p'}
        </text>

        {/* Right panel: Liouville Conservation Monitor */}
        <rect x="446" y="12" width="222" height="286" fill={PALETTE.panel} stroke={PALETTE.border} strokeWidth="1" />
        <text x="458" y="27" fontSize="11.5" fontWeight="700" fill={PALETTE.ink}>
          刘维尔面积 vs 周长拉丝
        </text>

        <line x1={mBox.x0} y1={mBox.y0} x2={mBox.x0} y2={mBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />
        <line x1={mBox.x0} y1={mBox.y1} x2={mBox.x1} y2={mBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />
        <line x1={mBox.x0} y1={yOne} x2={mBox.x1} y2={yOne} stroke={PALETTE.green} strokeDasharray="3 3" opacity="0.6" />
        <text x={mBox.x0 - 4} y={yOne + 3} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.green}>
          1.0
        </text>

        <path d={perimLinePath} fill="none" stroke={PALETTE.red} strokeWidth="2" />
        <path d={areaLinePath} fill="none" stroke={PALETTE.green} strokeWidth="2.3" />

        <g transform="translate(460, 276)">
          <line x1="0" y1="0" x2="12" y2="0" stroke={PALETTE.green} strokeWidth="2.3" />
          <text x="16" y="3.5" fontSize="9.5" fill={PALETTE.green}>面积 A/A₀</text>
          <line x1="88" y1="0" x2="100" y2="0" stroke={PALETTE.red} strokeWidth="2" />
          <text x="104" y="3.5" fontSize="9.5" fill={PALETTE.red}>周长 L/L₀</text>
        </g>
        <text x="462" y="46" fontSize="10" fontFamily={MONO_FONT} fill={PALETTE.muted}>
          ΔA/A₀ = {fmt(relAreaErr * 100, 2)}% · L/L₀ = {fmt(perimRatio, 2)}×
        </text>
      </svg>
    </LabShell>
  );
}

// ============================================================================
// LAB 3: yau-poinsot — Rigid-Body Euler Equations & Tennis-Racket Instability
// ============================================================================

type PrincipalAxisChoice = 'axis1' | 'axis2' | 'axis3';

interface OmegaSample {
  t: number;
  w1: number;
  w2: number;
  w3: number;
}

function integrateEulerRK4(
  i1: number,
  i2: number,
  i3: number,
  w0: readonly [number, number, number],
  tTotal: number,
  steps: number,
): OmegaSample[] {
  const dt = tTotal / steps;
  const deriv = (w1: number, w2: number, w3: number): [number, number, number] => [
    ((i2 - i3) / i1) * w2 * w3,
    ((i3 - i1) / i2) * w3 * w1,
    ((i1 - i2) / i3) * w1 * w2,
  ];
  let [w1, w2, w3] = w0;
  const out: OmegaSample[] = [];
  for (let k = 0; k <= steps; k++) {
    out.push({ t: k * dt, w1, w2, w3 });
    if (k === steps) break;
    const [k1x, k1y, k1z] = deriv(w1, w2, w3);
    const [k2x, k2y, k2z] = deriv(w1 + 0.5 * dt * k1x, w2 + 0.5 * dt * k1y, w3 + 0.5 * dt * k1z);
    const [k3x, k3y, k3z] = deriv(w1 + 0.5 * dt * k2x, w2 + 0.5 * dt * k2y, w3 + 0.5 * dt * k2z);
    const [k4x, k4y, k4z] = deriv(w1 + dt * k3x, w2 + dt * k3y, w3 + dt * k3z);
    w1 += (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
    w2 += (dt / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
    w3 += (dt / 6) * (k1z + 2 * k2z + 2 * k3z + k4z);
  }
  return out;
}

function YauPoinsotLab({ onJumpToExam }: LabWidgetProps) {
  const [i1, setI1] = useState(1.0);
  const [i3, setI3] = useState(3.2);
  const i2 = 2.0;
  const [axisChoice, setAxisChoice] = useState<PrincipalAxisChoice>('axis2');
  const [eps, setEps] = useState(0.08);
  const [yawDeg, setYawDeg] = useState(34);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [idx, setIdx] = useState(0);

  const sim = useMemo(() => {
    const raw: [number, number, number] =
      axisChoice === 'axis1'
        ? [1, eps, eps * 0.7]
        : axisChoice === 'axis2'
          ? [eps, 1, eps * 0.8]
          : [eps * 0.7, eps, 1];
    // Normalize so 2T = I1 w1^2 + I2 w2^2 + I3 w3^2 = 2.0
    const twoT = i1 * raw[0] * raw[0] + i2 * raw[1] * raw[1] + i3 * raw[2] * raw[2];
    const scale = Math.sqrt(2.0 / twoT);
    const w0: [number, number, number] = [raw[0] * scale, raw[1] * scale, raw[2] * scale];
    const tTotal = 36;
    const steps = 1100;
    const samples = integrateEulerRK4(i1, i2, i3, w0, tTotal, steps);
    const l2 = i1 * i1 * w0[0] * w0[0] + i2 * i2 * w0[1] * w0[1] + i3 * i3 * w0[2] * w0[2];
    const a1 = Math.sqrt(2.0 / i1);
    const a2 = Math.sqrt(2.0 / i2);
    const a3 = Math.sqrt(2.0 / i3);
    return { samples, a1, a2, a3, lMag: Math.sqrt(l2), tTotal };
  }, [i1, i2, i3, axisChoice, eps]);

  useEffect(() => {
    setIdx(0);
  }, [i1, i3, axisChoice, eps]);

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastTs = performance.now();
    const total = sim.samples.length;
    const tick = (ts: number) => {
      const dtMs = Math.min(ts - lastTs, 50);
      lastTs = ts;
      const adv = Math.max(1, Math.round((dtMs / 16.67) * 2.5));
      setIdx((p) => (p + adv) % total);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, sim.samples.length]);

  // 2.5D orthographic camera projection
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (22 * Math.PI) / 180;
  const cx = 186;
  const cy = 158;
  const projScale = 76;

  const project3D = useCallback(
    (x: number, y: number, z: number): { sx: number; sy: number; depth: number } => {
      const x1 = x * Math.cos(yaw) - y * Math.sin(yaw);
      const y1 = x * Math.sin(yaw) + y * Math.cos(yaw);
      const z2 = z * Math.cos(pitch) - y1 * Math.sin(pitch);
      const depth = z * Math.sin(pitch) + y1 * Math.cos(pitch);
      return { sx: cx + x1 * projScale, sy: cy - z2 * projScale, depth };
    },
    [yaw, pitch],
  );

  // Ellipsoid wireframe meridians & parallels
  const wireframe = useMemo(() => {
    const frontPaths: string[] = [];
    const backPaths: string[] = [];
    const addLoop = (pts3d: Array<[number, number, number]>) => {
      let curFront: Array<[number, number]> = [];
      let curBack: Array<[number, number]> = [];
      for (const [x, y, z] of pts3d) {
        const p = project3D(x, y, z);
        if (p.depth >= 0) {
          if (curBack.length > 1) backPaths.push(pointsToPath(curBack));
          curBack = [];
          curFront.push([p.sx, p.sy]);
        } else {
          if (curFront.length > 1) frontPaths.push(pointsToPath(curFront));
          curFront = [];
          curBack.push([p.sx, p.sy]);
        }
      }
      if (curFront.length > 1) frontPaths.push(pointsToPath(curFront));
      if (curBack.length > 1) backPaths.push(pointsToPath(curBack));
    };

    // 3 principal great ellipses
    const n = 72;
    const eq: Array<[number, number, number]> = [];
    const m1: Array<[number, number, number]> = [];
    const m2: Array<[number, number, number]> = [];
    for (let k = 0; k <= n; k++) {
      const th = (2 * Math.PI * k) / n;
      eq.push([sim.a1 * Math.cos(th), sim.a2 * Math.sin(th), 0]);
      m1.push([sim.a1 * Math.cos(th), 0, sim.a3 * Math.sin(th)]);
      m2.push([0, sim.a2 * Math.cos(th), sim.a3 * Math.sin(th)]);
    }
    addLoop(eq);
    addLoop(m1);
    addLoop(m2);

    // Saddle separatrix ellipses on ellipsoid: (I2-I1)I1 w1^2 = (I3-I2)I3 w3^2
    const sepFront: string[] = [];
    const sepBack: string[] = [];
    const rRatio = Math.sqrt(((i2 - i1) * i1) / Math.max((i3 - i2) * i3, 1e-6));
    for (const sign of [1, -1]) {
      let cf: Array<[number, number]> = [];
      let cb: Array<[number, number]> = [];
      for (let k = 0; k <= n; k++) {
        const th = (2 * Math.PI * k) / n;
        const w2v = sim.a2 * Math.cos(th);
        const rem = Math.max(0, 2.0 - i2 * w2v * w2v);
        const denom = i1 + i3 * rRatio * rRatio;
        const w1v = Math.sqrt(rem / denom) * Math.sin(th);
        const w3v = sign * rRatio * w1v;
        const p = project3D(w1v, w2v, w3v);
        if (p.depth >= 0) {
          if (cb.length > 1) sepBack.push(pointsToPath(cb));
          cb = [];
          cf.push([p.sx, p.sy]);
        } else {
          if (cf.length > 1) sepFront.push(pointsToPath(cf));
          cf = [];
          cb.push([p.sx, p.sy]);
        }
      }
      if (cf.length > 1) sepFront.push(pointsToPath(cf));
      if (cb.length > 1) sepBack.push(pointsToPath(cb));
    }

    return { frontPaths, backPaths, sepFront, sepBack };
  }, [sim.a1, sim.a2, sim.a3, i1, i2, i3, project3D]);

  // Polhode depth-split path
  const polhode = useMemo(() => {
    const front: string[] = [];
    const back: string[] = [];
    let cf: Array<[number, number]> = [];
    let cb: Array<[number, number]> = [];
    const stride = 2;
    for (let k = 0; k < sim.samples.length; k += stride) {
      const s = sim.samples[k];
      const p = project3D(s.w1, s.w2, s.w3);
      if (p.depth >= 0) {
        if (cb.length > 1) back.push(pointsToPath(cb));
        cb = [];
        cf.push([p.sx, p.sy]);
      } else {
        if (cf.length > 1) front.push(pointsToPath(cf));
        cf = [];
        cb.push([p.sx, p.sy]);
      }
    }
    if (cf.length > 1) front.push(pointsToPath(cf));
    if (cb.length > 1) back.push(pointsToPath(cb));
    return { front, back };
  }, [sim.samples, project3D]);

  const cur = sim.samples[idx % sim.samples.length] ?? sim.samples[0];
  const curProj = project3D(cur.w1, cur.w2, cur.w3);
  const oProj = project3D(0, 0, 0);
  const e1Tip = project3D(sim.a1 * 1.18, 0, 0);
  const e2Tip = project3D(0, sim.a2 * 1.18, 0);
  const e3Tip = project3D(0, 0, sim.a3 * 1.18);

  // Right time-series chart: w1, w2, w3 vs t
  const tsBox = { x0: 392, x1: 656, y0: 44, y1: 256 };
  const wMaxPlot = Math.max(sim.a1, sim.a2, sim.a3) * 1.08;
  const mapT = (t: number) => tsBox.x0 + (t / sim.tTotal) * (tsBox.x1 - tsBox.x0);
  const mapW = (w: number) => tsBox.y1 - ((w + wMaxPlot) / (2 * wMaxPlot)) * (tsBox.y1 - tsBox.y0);

  const wPaths = useMemo(() => {
    const p1: Array<[number, number]> = [];
    const p2: Array<[number, number]> = [];
    const p3: Array<[number, number]> = [];
    for (let k = 0; k < sim.samples.length; k += 4) {
      const s = sim.samples[k];
      const tx = mapT(s.t);
      p1.push([tx, mapW(s.w1)]);
      p2.push([tx, mapW(s.w2)]);
      p3.push([tx, mapW(s.w3)]);
    }
    return { p1: pointsToPath(p1), p2: pointsToPath(p2), p3: pointsToPath(p3) };
  }, [sim.samples, wMaxPlot]);

  const curTKin = 0.5 * (i1 * cur.w1 * cur.w1 + i2 * cur.w2 * cur.w2 + i3 * cur.w3 * cur.w3);
  const axisStatus =
    axisChoice === 'axis2'
      ? '中间主轴 I₂（双曲鞍点：周期性 180° 翻转失稳！）'
      : axisChoice === 'axis1'
        ? '最小主轴 I₁（稳定闭环极迹）'
        : '最大主轴 I₃（稳定闭环极迹）';

  const handleReset = () => {
    setI1(1.0);
    setI3(3.2);
    setAxisChoice('axis2');
    setEps(0.08);
    setYawDeg(34);
    setIdx(0);
    setPlaying(!prefersReducedMotion());
  };

  return (
    <LabShell
      labId="yau-poinsot"
      title="刚体欧拉方程、潘索椭球与网球拍失稳"
      subtitle={"RK4 积分自由刚体欧拉方程，在惯量椭球 $I_1\\omega_1^2 + I_2\\omega_2^2 + I_3\\omega_3^2 = 2T$ 上绘制本体极迹（Polhode）"}
      moduleTag="模块一 · 经典力学 · 刚体动力学"
      prediction={{
        question:
          '无外力矩自由刚体的三个主转动惯量满足 $I_1 < I_2 < I_3$。若初始自旋角速度贴近哪根主轴，微小横向扰动会指数增长并导致周期性翻转（Tennis-Racket / Dzhanibekov 效应）？',
        options: [
          '最小转动惯量主轴 $I_1$，因为惯性最小最易偏转',
          '中间转动惯量主轴 $I_2$，因为能量椭球与角动量球在此处交成双曲鞍点',
          '最大转动惯量主轴 $I_3$，因为同等角速度下角动量最大',
          '三根惯量主轴均为定常解，因此在无空气阻力时全部线性稳定',
        ],
        correctIndex: 1,
        explanation:
          '线性化欧拉方程给出 $\\ddot\\delta = \\frac{(I_2-I_1)(I_3-I_2)}{I_1 I_3}\\omega_2^2 \\delta$。由于 $I_1 < I_2 < I_3$，绕主轴 $2$ 时系数严格为正，扰动指数增长并沿潘索椭球上的分界线翻转至 $-\\hat{\\mathbf{e}}_2$ 后再周期性翻回！',
      }}
      experimentPrompt={"在「主轴 1」「主轴 2（中间轴）」「主轴 3」之间切换，对比左图潘索椭球上的极迹闭合形态与右图 $\\omega_2(t)$ 是否在正负之间周期性翻转；可拖动视角旋转观察 $I_2$ 处的鞍点分界线。"}
      equations={[
        `$I_1\\dot\\omega_1 = (I_2-I_3)\\omega_2\\omega_3,\\; I_2\\dot\\omega_2 = (I_3-I_1)\\omega_3\\omega_1,\\; I_3\\dot\\omega_3 = (I_1-I_2)\\omega_1\\omega_2$`,
        `$I_1=${fmt(i1, 1)} < I_2=${fmt(i2, 1)} < I_3=${fmt(i3, 1)},\\quad T = ${fmt(curTKin, 3)},\\; |\\mathbf{L}| = ${fmt(sim.lMag, 3)}$`,
        `$\\boldsymbol{\\omega}(t) = (${fmt(cur.w1)},\\; ${fmt(cur.w2)},\\; ${fmt(cur.w3)})$`,
      ]}
      stateSummary={`${axisStatus} | T = ${fmt(curTKin, 3)}（守恒）| ω(t) = (${fmt(cur.w1)}, ${fmt(cur.w2)}, ${fmt(cur.w3)})`}
      examProblemId="yau-w-25-1"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={
        <>
          <div className="btn-group" style={{ gridColumn: '1 / -1', flexWrap: 'wrap' }}>
            {([
              ['axis1', '绕主轴 1 (最小 I₁ · 稳定)'],
              ['axis2', '绕主轴 2 (中间 I₂ · 翻转失稳!)'],
              ['axis3', '绕主轴 3 (最大 I₃ · 稳定)'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`btn btn--xs ${axisChoice === key ? 'btn--primary' : 'btn--secondary'}`}
                onClick={() => setAxisChoice(key)}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className="btn btn--xs btn--ghost"
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
              <span>{playing ? '暂停' : '播放'}</span>
            </button>
          </div>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>主惯量 I₁（固定 I₂ = 2.0）</span>
              <span className="lab-slider__val">{fmt(i1, 1)}</span>
            </div>
            <input type="range" min={0.6} max={1.6} step={0.1} value={i1} onChange={(e) => setI1(Number(e.target.value))} />
          </label>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>主惯量 I₃（固定 I₂ = 2.0）</span>
              <span className="lab-slider__val">{fmt(i3, 1)}</span>
            </div>
            <input type="range" min={2.4} max={4.0} step={0.1} value={i3} onChange={(e) => setI3(Number(e.target.value))} />
          </label>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>初始横向扰动 ε</span>
              <span className="lab-slider__val">{fmt(eps, 2)}</span>
            </div>
            <input type="range" min={0.02} max={0.22} step={0.01} value={eps} onChange={(e) => setEps(Number(e.target.value))} />
          </label>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>椭球方位视角 φ</span>
              <span className="lab-slider__val">{yawDeg}°</span>
            </div>
            <input type="range" min={-160} max={160} step={4} value={yawDeg} onChange={(e) => setYawDeg(Number(e.target.value))} />
          </label>
        </>
      }
    >
      <svg viewBox="0 0 680 310" width="680" height="310" role="img" aria-label="潘索惯量椭球与欧拉方程角速度演化">
        <defs>
          <marker id="poinsot-omega-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill={PALETTE.red} />
          </marker>
        </defs>
        <rect x="0" y="0" width="680" height="310" fill={PALETTE.bg} />

        {/* Left 2.5D Poinsot Ellipsoid */}
        <rect x="12" y="12" width="348" height="286" fill={PALETTE.panel} stroke={PALETTE.border} strokeWidth="1" />
        <text x="24" y="27" fontSize="11.5" fontWeight="700" fill={PALETTE.ink}>
          2.5D 潘索惯量椭球与本体极迹 (Polhode)
        </text>

        {/* Back wireframe & separatrix */}
        {wireframe.backPaths.map((d, i) => (
          <path key={`bw-${i}`} d={d} fill="none" stroke={PALETTE.border} strokeWidth="1" strokeDasharray="3 3" opacity="0.65" />
        ))}
        {wireframe.sepBack.map((d, i) => (
          <path key={`sb-${i}`} d={d} fill="none" stroke={PALETTE.amber} strokeWidth="1" strokeDasharray="3 3" opacity="0.45" />
        ))}

        {/* Back polhode */}
        {polhode.back.map((d, i) => (
          <path key={`pb-${i}`} d={d} fill="none" stroke={PALETTE.red} strokeWidth="1.6" strokeDasharray="3 2" opacity="0.45" />
        ))}

        {/* Principal axes */}
        <line x1={oProj.sx} y1={oProj.sy} x2={e1Tip.sx} y2={e1Tip.sy} stroke={PALETTE.blue} strokeWidth="1.3" />
        <line x1={oProj.sx} y1={oProj.sy} x2={e2Tip.sx} y2={e2Tip.sy} stroke={PALETTE.red} strokeWidth="1.3" />
        <line x1={oProj.sx} y1={oProj.sy} x2={e3Tip.sx} y2={e3Tip.sy} stroke={PALETTE.green} strokeWidth="1.3" />
        <text x={e1Tip.sx + 4} y={e1Tip.sy + 3} fontSize="10.5" fontFamily={MONO_FONT} fontWeight="700" fill={PALETTE.blue}>e₁</text>
        <text x={e2Tip.sx + 4} y={e2Tip.sy + 3} fontSize="10.5" fontFamily={MONO_FONT} fontWeight="700" fill={PALETTE.red}>e₂</text>
        <text x={e3Tip.sx + 4} y={e3Tip.sy - 3} fontSize="10.5" fontFamily={MONO_FONT} fontWeight="700" fill={PALETTE.green}>e₃</text>

        {/* Front wireframe & separatrix */}
        {wireframe.frontPaths.map((d, i) => (
          <path key={`fw-${i}`} d={d} fill="none" stroke={PALETTE.ink} strokeWidth="1.05" opacity="0.42" />
        ))}
        {wireframe.sepFront.map((d, i) => (
          <path key={`sf-${i}`} d={d} fill="none" stroke={PALETTE.amber} strokeWidth="1.2" strokeDasharray="4 2" opacity="0.72" />
        ))}

        {/* Front polhode */}
        {polhode.front.map((d, i) => (
          <path key={`pf-${i}`} d={d} fill="none" stroke={PALETTE.red} strokeWidth="2.3" />
        ))}

        {/* Instantaneous omega vector */}
        <line
          x1={oProj.sx}
          y1={oProj.sy}
          x2={curProj.sx}
          y2={curProj.sy}
          stroke={PALETTE.red}
          strokeWidth="2.2"
          markerEnd="url(#poinsot-omega-arrow)"
        />
        <circle cx={curProj.sx} cy={curProj.sy} r="4.5" fill={PALETTE.red} stroke={PALETTE.bg} strokeWidth="1.3" />

        <text x="24" y="286" fontSize="9.5" fill={PALETTE.muted}>
          虚线金弧为中间主轴鞍点分界线；红线为 RK4 极迹
        </text>

        {/* Right panel: omega_1, omega_2, omega_3(t) */}
        <rect x="370" y="12" width="298" height="286" fill={PALETTE.panel} stroke={PALETTE.border} strokeWidth="1" />
        <text x="382" y="27" fontSize="11.5" fontWeight="700" fill={PALETTE.ink}>
          本体角速度分量 ω₁(t), ω₂(t), ω₃(t)
        </text>

        <line x1={tsBox.x0} y1={mapW(0)} x2={tsBox.x1} y2={mapW(0)} stroke={PALETTE.grid} strokeWidth="1" />
        <line x1={tsBox.x0} y1={tsBox.y0} x2={tsBox.x0} y2={tsBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />
        <line x1={tsBox.x0} y1={tsBox.y1} x2={tsBox.x1} y2={tsBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />

        <path d={wPaths.p1} fill="none" stroke={PALETTE.blue} strokeWidth="1.7" />
        <path d={wPaths.p2} fill="none" stroke={PALETTE.red} strokeWidth="2.2" />
        <path d={wPaths.p3} fill="none" stroke={PALETTE.green} strokeWidth="1.7" />

        {/* Live time cursor */}
        <line x1={mapT(cur.t)} y1={tsBox.y0} x2={mapT(cur.t)} y2={tsBox.y1} stroke={PALETTE.ink} strokeWidth="1" strokeDasharray="3 2" opacity="0.6" />
        <circle cx={mapT(cur.t)} cy={mapW(cur.w1)} r="3.5" fill={PALETTE.blue} />
        <circle cx={mapT(cur.t)} cy={mapW(cur.w2)} r="4" fill={PALETTE.red} />
        <circle cx={mapT(cur.t)} cy={mapW(cur.w3)} r="3.5" fill={PALETTE.green} />

        <text x={tsBox.x0 - 5} y={mapW(0) + 3} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>0</text>
        <text x={tsBox.x1} y={tsBox.y1 + 14} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>t</text>

        <g transform="translate(388, 282)">
          <line x1="0" y1="0" x2="12" y2="0" stroke={PALETTE.blue} strokeWidth="2" />
          <text x="16" y="3.5" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.blue}>ω₁</text>
          <line x1="48" y1="0" x2="60" y2="0" stroke={PALETTE.red} strokeWidth="2.2" />
          <text x="64" y="3.5" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.red}>ω₂(中间轴)</text>
          <line x1="138" y1="0" x2="150" y2="0" stroke={PALETTE.green} strokeWidth="2" />
          <text x="154" y="3.5" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.green}>ω₃</text>
        </g>
      </svg>
    </LabShell>
  );
}

// ============================================================================
// LAB 4: yau-images — Field-Line, Equipotential & Method-of-Images Sandbox
// ============================================================================

type ImagesPreset = 'plane' | 'sphere' | 'dipole';

interface ChargeSource {
  x: number;
  y: number;
  q: number;
  isImage: boolean;
}

/** Marching squares contour extraction returning list of SVG line segments */
function extractContourPath(
  nx: number,
  ny: number,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  grid: Float64Array,
  mask: Uint8Array,
  level: number,
  mapX: (x: number) => number,
  mapY: (y: number) => number,
): string {
  const dx = (xMax - xMin) / nx;
  const dy = (yMax - yMin) / ny;
  const segs: string[] = [];

  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const idx00 = j * (nx + 1) + i;
      const idx10 = idx00 + 1;
      const idx11 = (j + 1) * (nx + 1) + i + 1;
      const idx01 = (j + 1) * (nx + 1) + i;
      if (mask[idx00] || mask[idx10] || mask[idx11] || mask[idx01]) continue;

      const v0 = grid[idx00] - level;
      const v1 = grid[idx10] - level;
      const v2 = grid[idx11] - level;
      const v3 = grid[idx01] - level;
      if (!Number.isFinite(v0) || !Number.isFinite(v1) || !Number.isFinite(v2) || !Number.isFinite(v3)) continue;

      const x0 = xMin + i * dx;
      const y0 = yMin + j * dy;
      const pts: Array<[number, number]> = [];
      const interp = (a: number, b: number) => a / (a - b);

      if ((v0 > 0) !== (v1 > 0)) pts.push([x0 + interp(v0, v1) * dx, y0]);
      if ((v1 > 0) !== (v2 > 0)) pts.push([x0 + dx, y0 + interp(v1, v2) * dy]);
      if ((v2 > 0) !== (v3 > 0)) pts.push([x0 + (1 - interp(v2, v3)) * dx, y0 + dy]);
      if ((v3 > 0) !== (v0 > 0)) pts.push([x0, y0 + (1 - interp(v3, v0)) * dy]);

      if (pts.length === 2) {
        segs.push(
          `M ${mapX(pts[0][0]).toFixed(1)} ${mapY(pts[0][1]).toFixed(1)} L ${mapX(pts[1][0]).toFixed(1)} ${mapY(pts[1][1]).toFixed(1)}`,
        );
      } else if (pts.length === 4) {
        segs.push(
          `M ${mapX(pts[0][0]).toFixed(1)} ${mapY(pts[0][1]).toFixed(1)} L ${mapX(pts[1][0]).toFixed(1)} ${mapY(pts[1][1]).toFixed(1)} M ${mapX(pts[2][0]).toFixed(1)} ${mapY(pts[2][1]).toFixed(1)} L ${mapX(pts[3][0]).toFixed(1)} ${mapY(pts[3][1]).toFixed(1)}`,
        );
      }
    }
  }
  return segs.join(' ');
}

function YauImagesLab({ onJumpToExam }: LabWidgetProps) {
  const [preset, setPreset] = useState<ImagesPreset>('sphere');
  const [dOverR, setDOverR] = useState(2.0);
  const R = 1.0;

  const box = { x0: 20, x1: 454, y0: 26, y1: 288 };
  const world = { xMin: -2.6, xMax: 4.1, yMin: -2.02, yMax: 2.02 };
  const mapX = (x: number) => box.x0 + ((x - world.xMin) / (world.xMax - world.xMin)) * (box.x1 - box.x0);
  const mapY = (y: number) => box.y1 - ((y - world.yMin) / (world.yMax - world.yMin)) * (box.y1 - box.y0);

  const physics = useMemo(() => {
    const sources: ChargeSource[] =
      preset === 'plane'
        ? [
            { x: dOverR, y: 0, q: 1.0, isImage: false },
            { x: -dOverR, y: 0, q: -1.0, isImage: true },
          ]
        : preset === 'sphere'
          ? [
              { x: dOverR, y: 0, q: 1.0, isImage: false },
              { x: (R * R) / dOverR, y: 0, q: -R / dOverR, isImage: true },
            ]
          : [
              { x: dOverR * 0.55, y: 0, q: 1.0, isImage: false },
              { x: -dOverR * 0.55, y: 0, q: -1.0, isImage: false },
            ];

    const evalV = (x: number, y: number): number => {
      let v = 0;
      for (const s of sources) {
        const dist = Math.hypot(x - s.x, y - s.y);
        if (dist < 0.06) return s.q > 0 ? 15 : -15;
        v += s.q / dist;
      }
      return v;
    };

    const evalE = (x: number, y: number): [number, number] => {
      let ex = 0;
      let ey = 0;
      for (const s of sources) {
        const dx = x - s.x;
        const dy = y - s.y;
        const r2 = dx * dx + dy * dy;
        if (r2 < 1e-4) continue;
        const inv = s.q / (r2 * Math.sqrt(r2));
        ex += inv * dx;
        ey += inv * dy;
      }
      return [ex, ey];
    };

    const inConductor = (x: number, y: number): boolean => {
      if (preset === 'plane') return x < 0;
      if (preset === 'sphere') return x * x + y * y < R * R;
      return false;
    };

    // Equipotential grid via marching squares
    const nx = 76;
    const ny = 48;
    const grid = new Float64Array((nx + 1) * (ny + 1));
    const mask = new Uint8Array((nx + 1) * (ny + 1));
    for (let j = 0; j <= ny; j++) {
      const y = world.yMin + (j / ny) * (world.yMax - world.yMin);
      for (let i = 0; i <= nx; i++) {
        const x = world.xMin + (i / nx) * (world.xMax - world.xMin);
        const idx = j * (nx + 1) + i;
        mask[idx] = inConductor(x, y) ? 1 : 0;
        grid[idx] = evalV(x, y);
      }
    }

    const posLevels = [0.16, 0.36, 0.72, 1.35, 2.5];
    const contourLevels = preset === 'dipole' ? [...posLevels, ...posLevels.map((v) => -v)] : posLevels;
    const contours = contourLevels.map((lvl) => ({
      lvl,
      d: extractContourPath(nx, ny, world.xMin, world.xMax, world.yMin, world.yMax, grid, mask, lvl, mapX, mapY),
    }));

    // Electric field streamlines launched from +q
    const realPos = sources[0];
    const streamlines: string[] = [];
    const nRays = 18;
    const ds = 0.045;
    for (let k = 0; k < nRays; k++) {
      const ang = ((k + 0.5) * 2 * Math.PI) / nRays;
      let x = realPos.x + 0.1 * Math.cos(ang);
      let y = realPos.y + 0.1 * Math.sin(ang);
      const pts: Array<[number, number]> = [[mapX(x), mapY(y)]];
      for (let step = 0; step < 210; step++) {
        const [ex1, ey1] = evalE(x, y);
        const m1 = Math.hypot(ex1, ey1);
        if (m1 < 1e-5) break;
        const xm = x + 0.5 * ds * (ex1 / m1);
        const ym = y + 0.5 * ds * (ey1 / m1);
        const [ex2, ey2] = evalE(xm, ym);
        const m2 = Math.hypot(ex2, ey2);
        if (m2 < 1e-5) break;
        x += ds * (ex2 / m2);
        y += ds * (ey2 / m2);

        if (preset === 'plane' && x <= 0) {
          pts.push([mapX(0), mapY(y)]);
          break;
        }
        if (preset === 'sphere' && x * x + y * y <= R * R) {
          const rr = Math.hypot(x, y);
          pts.push([mapX((x / rr) * R), mapY((y / rr) * R)]);
          break;
        }
        if (preset === 'dipole' && Math.hypot(x - sources[1].x, y - sources[1].y) < 0.1) {
          pts.push([mapX(sources[1].x), mapY(sources[1].y)]);
          break;
        }
        pts.push([mapX(x), mapY(y)]);
        if (x < world.xMin - 0.3 || x > world.xMax + 0.3 || y < world.yMin - 0.3 || y > world.yMax + 0.3) break;
      }
      streamlines.push(pointsToPath(pts));
    }

    // Force magnitude |F| in units q^2 / (4 pi eps0 R^2)
    const forceMag =
      preset === 'plane'
        ? 1 / (4 * dOverR * dOverR)
        : preset === 'sphere'
          ? (R * dOverR) / Math.pow(dOverR * dOverR - R * R, 2)
          : 1 / Math.pow(dOverR * 1.1, 2);

    const qPrime = sources[1].q;
    const rPrime = sources[1].x;

    // Force vs d/R curve for right inset
    const fCurve: Array<[number, number]> = [];
    const fBox = { x0: 492, x1: 656, y0: 66, y1: 248 };
    const fMaxPlot = 3.5;
    for (let i = 0; i <= 80; i++) {
      const dd = 1.3 + (i / 80) * (3.5 - 1.3);
      const fv =
        preset === 'plane'
          ? 1 / (4 * dd * dd)
          : preset === 'sphere'
            ? dd / Math.pow(dd * dd - 1, 2)
            : 1 / Math.pow(dd * 1.1, 2);
      const fx = fBox.x0 + ((dd - 1.3) / (3.5 - 1.3)) * (fBox.x1 - fBox.x0);
      const fy = fBox.y1 - (Math.min(fv, fMaxPlot) / fMaxPlot) * (fBox.y1 - fBox.y0);
      fCurve.push([fx, fy]);
    }
    const curFx = fBox.x0 + ((dOverR - 1.3) / (3.5 - 1.3)) * (fBox.x1 - fBox.x0);
    const curFy = fBox.y1 - (Math.min(forceMag, fMaxPlot) / fMaxPlot) * (fBox.y1 - fBox.y0);

    return { sources, contours, streamlines, forceMag, qPrime, rPrime, fCurvePath: pointsToPath(fCurve), curFx, curFy, fBox };
  }, [preset, dOverR]);

  const handleReset = () => {
    setPreset('sphere');
    setDOverR(2.0);
  };

  const sphereRx = ((R) / (world.xMax - world.xMin)) * (box.x1 - box.x0);
  const sphereRy = ((R) / (world.yMax - world.yMin)) * (box.y1 - box.y0);

  return (
    <LabShell
      labId="yau-images"
      title="电场线、等势面与镜像法沙盒"
      subtitle="实时绘制真实电荷 $+q$、镜像电荷 $q'$、电场流线与严格落在导体边界上的 $V=0$ 等势面"
      moduleTag="模块二 · 电动力学 · 静电边值问题"
      prediction={{
        question:
          '将点电荷 $+q$ 置于半径为 $R$ 的**接地导体球**外距球心 $d$ 处（$d > R$），用镜像法等效球外电场时，球内镜像电荷 $q\'$ 的电荷量与位置分别是？',
        options: [
          '$q\' = -q$，位于球心 $r\' = 0$ 处',
          '$q\' = -q$，位于关于球面对称的 $r\' = 2R - d$ 处',
          '$q\' = -q\\frac{R}{d}$，位于球面反演点 $r\' = \\frac{R^2}{d}$ 处（既不等量也不等距）',
          '$q\' = -q\\frac{d}{R}$，位于 $r\' = \\frac{R^2}{d}$ 处',
        ],
        correctIndex: 2,
        explanation:
          '由阿波罗尼斯圆（Kelvin 反演）性质，只有当 $q\' = -qR/d$ 且 $r\' = R^2/d$ 时，两点电荷在球面 $r=R$ 处电势才能处处严格抵消为 $V \\equiv 0$；由唯一性定理，球外真实电场即由此确定。',
      }}
      experimentPrompt={"拖动距离比 $d/R$ 靠近导体球边界（$d/R \\to 1.3$），观察镜像电荷 $q'$ 如何向球面逼近、电荷量逼近 $-q$、电场线如何始终垂直终止在绿色 $V=0$ 导体表面，以及右图镜像吸引力如何急剧发散。"}
      equations={[
        preset === 'sphere'
          ? `$q' = -q\\frac{R}{d} = ${fmt(physics.qPrime, 3)}q,\\quad r' = \\frac{R^2}{d} = ${fmt(physics.rPrime, 3)}R$`
          : preset === 'plane'
            ? `$q' = -q,\\quad x' = -d = ${fmt(-dOverR, 2)}R,\\quad V(x=0) \\equiv 0$`
            : `$q_+ = +q,\\; q_- = -q,\\quad V(x=0) \\equiv 0\\text{（镜像平面的对称延拓）}$`,
        preset === 'sphere'
          ? `$F_{\\text{img}} = -\\frac{q^2 R d}{4\\pi\\varepsilon_0 (d^2 - R^2)^2} \\implies |\\tilde{F}| = ${fmt(physics.forceMag, 3)}$`
          : preset === 'plane'
            ? `$F_{\\text{img}} = -\\frac{q^2}{4\\pi\\varepsilon_0 (2d)^2} \\implies |\\tilde{F}| = ${fmt(physics.forceMag, 3)}$`
            : `$|F_{+-}| = \\frac{q^2}{4\\pi\\varepsilon_0 d_{\\text{sep}}^2} \\implies |\\tilde{F}| = ${fmt(physics.forceMag, 3)}$`,
      ]}
      stateSummary={`${preset === 'sphere' ? '接地导体球' : preset === 'plane' ? '接地平面' : '电偶极子'} | d/R = ${fmt(dOverR)} | q' = ${fmt(physics.qPrime)}q @ r' = ${fmt(physics.rPrime)}R | 吸引镜像力 |F̃| = ${fmt(physics.forceMag, 3)}`}
      examProblemId="yau-w-25-bi"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={
        <>
          <div className="btn-group" style={{ gridColumn: '1 / -1', flexWrap: 'wrap' }}>
            {([
              ['plane', '接地导体平面'],
              ['sphere', '接地导体球'],
              ['dipole', '电偶极子'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`btn btn--xs ${preset === key ? 'btn--primary' : 'btn--secondary'}`}
                onClick={() => setPreset(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>电荷距离 d / R</span>
              <span className="lab-slider__val">{fmt(dOverR)}</span>
            </div>
            <input
              type="range"
              min={1.3}
              max={3.5}
              step={0.05}
              value={dOverR}
              onChange={(e) => setDOverR(Number(e.target.value))}
            />
          </label>
        </>
      }
    >
      <svg viewBox="0 0 680 310" width="680" height="310" role="img" aria-label="镜像法电场线、等势线与镜像力曲线">
        <defs>
          <pattern id="conductor-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" stroke={PALETTE.border} strokeWidth="1.4" />
          </pattern>
          <clipPath id="images-clip">
            <rect x={box.x0} y={box.y0} width={box.x1 - box.x0} height={box.y1 - box.y0} />
          </clipPath>
          <marker id="img-force-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill={PALETTE.red} />
          </marker>
        </defs>
        <rect x="0" y="0" width="680" height="310" fill={PALETTE.bg} />

        {/* Left field canvas */}
        <rect x="12" y="12" width="450" height="286" fill={PALETTE.panel} stroke={PALETTE.border} strokeWidth="1" />
        <text x="22" y="23" fontSize="11" fontWeight="700" fill={PALETTE.ink}>
          电场流线（蓝）、等势线（灰）与 V=0 边界（绿）
        </text>

        <rect x={box.x0} y={box.y0} width={box.x1 - box.x0} height={box.y1 - box.y0} fill={PALETTE.bg} stroke={PALETTE.border} />

        <g clipPath="url(#images-clip)">
          {/* Conductor geometry & V=0 boundary */}
          {preset === 'plane' && (
            <>
              <rect x={box.x0} y={box.y0} width={mapX(0) - box.x0} height={box.y1 - box.y0} fill="url(#conductor-hatch)" />
              <line x1={mapX(0)} y1={box.y0} x2={mapX(0)} y2={box.y1} stroke={PALETTE.green} strokeWidth="2.8" />
              <text x={mapX(0) + 6} y={box.y0 + 16} fontSize="10" fontWeight="700" fontFamily={MONO_FONT} fill={PALETTE.green}>
                V = 0
              </text>
            </>
          )}
          {preset === 'sphere' && (
            <>
              <ellipse cx={mapX(0)} cy={mapY(0)} rx={sphereRx} ry={sphereRy} fill="url(#conductor-hatch)" stroke={PALETTE.green} strokeWidth="2.8" />
              <text x={mapX(0) - 18} y={mapY(0) - sphereRy - 6} fontSize="10" fontWeight="700" fontFamily={MONO_FONT} fill={PALETTE.green}>
                V = 0 (r=R)
              </text>
            </>
          )}
          {preset === 'dipole' && (
            <>
              <line x1={mapX(0)} y1={box.y0} x2={mapX(0)} y2={box.y1} stroke={PALETTE.green} strokeWidth="2.2" strokeDasharray="6 3" />
              <text x={mapX(0) + 6} y={box.y0 + 16} fontSize="10" fontWeight="700" fontFamily={MONO_FONT} fill={PALETTE.green}>
                V = 0 中垂面
              </text>
            </>
          )}

          {/* Equipotentials */}
          {physics.contours.map((c) => (
            <path
              key={c.lvl}
              d={c.d}
              fill="none"
              stroke={c.lvl > 0 ? PALETTE.amber : PALETTE.muted}
              strokeWidth="1.05"
              strokeDasharray="3 2"
              opacity="0.72"
            />
          ))}

          {/* Streamlines */}
          {physics.streamlines.map((d, i) => (
            <path key={i} d={d} fill="none" stroke={PALETTE.blue} strokeWidth="1.25" opacity="0.82" />
          ))}

          {/* Attractive image force vector on +q */}
          <line
            x1={mapX(physics.sources[0].x)}
            y1={mapY(0)}
            x2={mapX(physics.sources[0].x) - clamp(26 + physics.forceMag * 28, 28, 86)}
            y2={mapY(0)}
            stroke={PALETTE.red}
            strokeWidth="2.4"
            markerEnd="url(#img-force-arrow)"
          />
          <text
            x={mapX(physics.sources[0].x) - 24}
            y={mapY(0) - 10}
            textAnchor="end"
            fontSize="10"
            fontWeight="700"
            fill={PALETTE.red}
          >
            F_img
          </text>

          {/* Real & image charges */}
          {physics.sources.map((s, idx) => (
            <g key={idx}>
              <circle
                cx={mapX(s.x)}
                cy={mapY(s.y)}
                r={s.isImage ? 6.5 : 7.5}
                fill={s.isImage ? PALETTE.bg : s.q > 0 ? PALETTE.red : PALETTE.blue}
                stroke={s.q > 0 ? PALETTE.red : PALETTE.blue}
                strokeWidth="2"
                strokeDasharray={s.isImage ? '3 2' : undefined}
              />
              <text
                x={mapX(s.x)}
                y={mapY(s.y) + 3.5}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fill={s.isImage ? PALETTE.blue : PALETTE.bg}
              >
                {s.q > 0 ? '+' : '−'}
              </text>
              <text
                x={mapX(s.x)}
                y={mapY(s.y) + 19}
                textAnchor="middle"
                fontSize="9.5"
                fontFamily={MONO_FONT}
                fill={s.isImage ? PALETTE.muted : PALETTE.ink}
              >
                {s.isImage ? `q'=${fmt(s.q, 2)}q` : s.q > 0 ? '+q' : '-q'}
              </text>
            </g>
          ))}
        </g>

        {/* Right panel: Attractive force vs d/R */}
        <rect x="472" y="12" width="196" height="286" fill={PALETTE.panel} stroke={PALETTE.border} strokeWidth="1" />
        <text x="484" y="28" fontSize="11.5" fontWeight="700" fill={PALETTE.ink}>
          镜像吸引力 |F̃| vs d/R
        </text>
        <line x1={physics.fBox.x0} y1={physics.fBox.y0} x2={physics.fBox.x0} y2={physics.fBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />
        <line x1={physics.fBox.x0} y1={physics.fBox.y1} x2={physics.fBox.x1} y2={physics.fBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />
        <path d={physics.fCurvePath} fill="none" stroke={PALETTE.red} strokeWidth="2.1" />
        <line x1={physics.curFx} y1={physics.curFy} x2={physics.curFx} y2={physics.fBox.y1} stroke={PALETTE.red} strokeDasharray="2 2" />
        <circle cx={physics.curFx} cy={physics.curFy} r="4.5" fill={PALETTE.red} stroke={PALETTE.bg} strokeWidth="1.4" />

        <text x={physics.fBox.x0} y={physics.fBox.y1 + 14} fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>1.3</text>
        <text x={physics.fBox.x1} y={physics.fBox.y1 + 14} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>3.5</text>
        <text x={(physics.fBox.x0 + physics.fBox.x1) / 2} y={physics.fBox.y1 + 26} textAnchor="middle" fontSize="9.5" fill={PALETTE.muted}>
          距离比 d/R
        </text>
        <text x="484" y="50" fontSize="10" fontFamily={MONO_FONT} fill={PALETTE.red}>
          |F̃| = {fmt(physics.forceMag, 3)}
        </text>
      </svg>
    </LabShell>
  );
}

// ============================================================================
// LAB 5: yau-multipole — Multipole Expansion Slider & Legendre Residual
// ============================================================================

function legendreP(l: number, x: number): number {
  if (l === 0) return 1;
  if (l === 1) return x;
  if (l === 2) return 0.5 * (3 * x * x - 1);
  if (l === 3) return 0.5 * (5 * x * x * x - 3 * x);
  return 1;
}

function YauMultipoleLab({ onJumpToExam }: LabWidgetProps) {
  const [rOverR, setROverR] = useState(1.8);
  const [asym, setAsym] = useState(0.4);

  const data = useMemo(() => {
    // Axisymmetric charge config: q1 = +1 at z1 = +1.0, q2 = -(1 - asym) at z2 = -0.65
    const charges = [
      { z: 1.0, q: 1.0 },
      { z: -0.65, q: -(1.0 - asym) },
    ];
    const m0 = charges.reduce((acc, c) => acc + c.q, 0);
    const m1 = charges.reduce((acc, c) => acc + c.q * c.z, 0);
    const m2 = charges.reduce((acc, c) => acc + c.q * c.z * c.z, 0);
    const m3 = charges.reduce((acc, c) => acc + c.q * c.z * c.z * c.z, 0);

    const n = 120;
    const rows: Array<{
      theta: number;
      exact: number;
      v0: number;
      v1: number;
      v2: number;
      err2: number;
      octTerm: number;
    }> = [];

    let sqExact = 0;
    let sqErr0 = 0;
    let sqErr1 = 0;
    let sqErr2 = 0;

    for (let i = 0; i <= n; i++) {
      const theta = (i / n) * Math.PI;
      const c = Math.cos(theta);
      let exact = 0;
      for (const ch of charges) {
        exact += ch.q / Math.sqrt(rOverR * rOverR + ch.z * ch.z - 2 * rOverR * ch.z * c);
      }
      const v0 = m0 / rOverR;
      const v1 = v0 + (m1 / (rOverR * rOverR)) * legendreP(1, c);
      const v2 = v1 + (m2 / Math.pow(rOverR, 3)) * legendreP(2, c);
      const err2 = exact - v2;
      const octTerm = (m3 / Math.pow(rOverR, 4)) * legendreP(3, c);
      rows.push({ theta, exact, v0, v1, v2, err2, octTerm });

      sqExact += exact * exact;
      sqErr0 += (exact - v0) * (exact - v0);
      sqErr1 += (exact - v1) * (exact - v1);
      sqErr2 += err2 * err2;
    }

    const rmsBase = Math.sqrt(sqExact / (n + 1)) || 1;
    const rel0 = (Math.sqrt(sqErr0 / (n + 1)) / rmsBase) * 100;
    const rel1 = (Math.sqrt(sqErr1 / (n + 1)) / rmsBase) * 100;
    const rel2 = (Math.sqrt(sqErr2 / (n + 1)) / rmsBase) * 100;

    return { rows, m0, m1, m2, m3, rel0, rel1, rel2 };
  }, [rOverR, asym]);

  // Left chart: V(theta)
  const vBox = { x0: 50, x1: 332, y0: 40, y1: 256 };
  const vVals = data.rows.flatMap((r) => [r.exact, r.v0, r.v1, r.v2]);
  const vMin = Math.min(-0.2, ...vVals) * 1.12;
  const vMax = Math.max(0.5, ...vVals) * 1.12;
  const mapThL = (th: number) => vBox.x0 + (th / Math.PI) * (vBox.x1 - vBox.x0);
  const mapV = (v: number) => vBox.y1 - ((v - vMin) / Math.max(vMax - vMin, 1e-4)) * (vBox.y1 - vBox.y0);

  // Right chart: Error Delta V_2(theta) vs octupole P_3(cos theta)
  const eBox = { x0: 394, x1: 658, y0: 40, y1: 256 };
  const eAmp = Math.max(0.002, ...data.rows.map((r) => Math.max(Math.abs(r.err2), Math.abs(r.octTerm)))) * 1.2;
  const mapThR = (th: number) => eBox.x0 + (th / Math.PI) * (eBox.x1 - eBox.x0);
  const mapE = (val: number) => eBox.y1 - ((val + eAmp) / (2 * eAmp)) * (eBox.y1 - eBox.y0);

  const handleReset = () => {
    setROverR(1.8);
    setAsym(0.4);
  };

  return (
    <LabShell
      labId="yau-multipole"
      title="多极展开截断与勒让德误差谱"
      subtitle={"对比轴对称电荷分布的精确电势 $V(\\theta)$ 与单极（$\\ell=0$）、偶极（$\\ell\\le 1$）、四极（$\\ell\\le 2$）部分和"}
      moduleTag="模块二 · 电动力学 · 多极展开"
      prediction={{
        question:
          '将观测距离 $r/R$ 从 $1.3$ 逐渐拉远到 $4.0$ 时，保留到四极项的截断残差 $\\Delta V_2(\\theta) = V_{\\text{exact}} - V^{(\\le 2)}$ 按什么幂律衰减？其角度波形最接近哪阶勒让德多项式？',
        options: [
          '按 $1/r^2$ 衰减，角度波形接近 $P_1(\\cos\\theta)$',
          '按 $1/r^3$ 衰减，角度波形接近 $P_2(\\cos\\theta)$',
          '按 $1/r^4$ 衰减，角度波形呈现八极 $P_3(\\cos\\theta)$ 的三节点形态',
          '误差与 $r/R$ 无关，仅取决于净电荷不对称度',
        ],
        correctIndex: 2,
        explanation:
          '当 $r > R$ 时，轴对称多极展开为 $V(r,\\theta) = \\sum_{\\ell=0}^\\infty \\frac{M_\\ell}{r^{\\ell+1}}P_\\ell(\\cos\\theta)$。截断至 $\\ell=2$ 后，首项主导误差恰为 $\\ell=3$ 八极项 $\\frac{M_3}{r^4}P_3(\\cos\\theta)$，按 $1/r^4$ 急速衰减且带有 $3$ 个零点。',
      }}
      experimentPrompt={"拖动观测距离 $r/R$ 从 $1.2$ 增至 $6.0$，观察左图各阶部分和如何逐级贴合黑线 $V_{\\text{exact}}(\\theta)$；再把不对称度 $\\eta$ 调至 $0$，观察单极项（虚灰线）如何瞬间归零而四极项依然关键！"}
      equations={[
        `$V(r,\\theta) = \\sum_{\\ell=0}^{\\infty} \\frac{M_\\ell}{r^{\\ell+1}} P_\\ell(\\cos\\theta),\\quad M_0=${fmt(data.m0, 2)},\\; M_1=${fmt(data.m1, 2)},\\; M_2=${fmt(data.m2, 2)}$`,
        `$\\text{相对 RMS 误差：}\\ell=0:\\;${fmt(data.rel0, 1)}\\%,\\quad \\ell\\le 1:\\;${fmt(data.rel1, 1)}\\%,\\quad \\ell\\le 2:\\;${fmt(data.rel2, 2)}\\%$`,
      ]}
      stateSummary={`r/R = ${fmt(rOverR)} | 电荷不对称度 η = ${fmt(asym)} | 相对误差: 单极 ${fmt(data.rel0, 1)}% → +偶极 ${fmt(data.rel1, 1)}% → +四极 ${fmt(data.rel2, 2)}%`}
      examProblemId="yau-w-26-2"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={
        <>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>观测距离 r / R</span>
              <span className="lab-slider__val">{fmt(rOverR)}</span>
            </div>
            <input type="range" min={1.2} max={6.0} step={0.05} value={rOverR} onChange={(e) => setROverR(Number(e.target.value))} />
          </label>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>净电荷不对称度 η（η=0 为电中性）</span>
              <span className="lab-slider__val">{fmt(asym)}</span>
            </div>
            <input type="range" min={0.0} max={1.2} step={0.05} value={asym} onChange={(e) => setAsym(Number(e.target.value))} />
          </label>
        </>
      }
    >
      <svg viewBox="0 0 680 310" width="680" height="310" role="img" aria-label="多极展开部分和与勒让德误差曲线">
        <rect x="0" y="0" width="680" height="310" fill={PALETTE.bg} />

        {/* Left panel: Exact vs multipole partial sums */}
        <rect x="12" y="12" width="332" height="286" fill={PALETTE.panel} stroke={PALETTE.border} strokeWidth="1" />
        <text x="24" y="27" fontSize="11.5" fontWeight="700" fill={PALETTE.ink}>
          精确电势 V(θ) vs 多极部分和
        </text>
        <line x1={vBox.x0} y1={mapV(0)} x2={vBox.x1} y2={mapV(0)} stroke={PALETTE.grid} strokeWidth="1" />
        <line x1={vBox.x0} y1={vBox.y0} x2={vBox.x0} y2={vBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />
        <line x1={vBox.x0} y1={vBox.y1} x2={vBox.x1} y2={vBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />

        <path d={pointsToPath(data.rows.map((r) => [mapThL(r.theta), mapV(r.v0)]))} fill="none" stroke={PALETTE.muted} strokeWidth="1.4" strokeDasharray="4 3" />
        <path d={pointsToPath(data.rows.map((r) => [mapThL(r.theta), mapV(r.v1)]))} fill="none" stroke={PALETTE.blue} strokeWidth="1.8" />
        <path d={pointsToPath(data.rows.map((r) => [mapThL(r.theta), mapV(r.v2)]))} fill="none" stroke={PALETTE.green} strokeWidth="1.9" />
        <path d={pointsToPath(data.rows.map((r) => [mapThL(r.theta), mapV(r.exact)]))} fill="none" stroke={PALETTE.ink} strokeWidth="2.3" />

        <text x={vBox.x0} y={vBox.y1 + 14} fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>0</text>
        <text x={(vBox.x0 + vBox.x1) / 2} y={vBox.y1 + 14} textAnchor="middle" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>π/2</text>
        <text x={vBox.x1} y={vBox.y1 + 14} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>π (θ)</text>

        <g transform="translate(22, 284)">
          <line x1="0" y1="0" x2="12" y2="0" stroke={PALETTE.ink} strokeWidth="2.2" />
          <text x="15" y="3" fontSize="9.5" fill={PALETTE.ink}>Exact</text>
          <line x1="56" y1="0" x2="68" y2="0" stroke={PALETTE.muted} strokeWidth="1.5" strokeDasharray="3 2" />
          <text x="71" y="3" fontSize="9.5" fill={PALETTE.muted}>ℓ=0</text>
          <line x1="104" y1="0" x2="116" y2="0" stroke={PALETTE.blue} strokeWidth="1.8" />
          <text x="119" y="3" fontSize="9.5" fill={PALETTE.blue}>ℓ≤1</text>
          <line x1="152" y1="0" x2="164" y2="0" stroke={PALETTE.green} strokeWidth="1.9" />
          <text x="167" y="3" fontSize="9.5" fill={PALETTE.green}>ℓ≤2</text>
        </g>

        {/* Right panel: Legendre P_3 residual error curve */}
        <rect x="356" y="12" width="312" height="286" fill={PALETTE.panel} stroke={PALETTE.border} strokeWidth="1" />
        <text x="368" y="27" fontSize="11.5" fontWeight="700" fill={PALETTE.ink}>
          四极截断残差 ΔV₂(θ) 与 P₃(cos θ) 拟合
        </text>
        <line x1={eBox.x0} y1={mapE(0)} x2={eBox.x1} y2={mapE(0)} stroke={PALETTE.grid} strokeWidth="1" />
        <line x1={eBox.x0} y1={eBox.y0} x2={eBox.x0} y2={eBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />
        <line x1={eBox.x0} y1={eBox.y1} x2={eBox.x1} y2={eBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />

        <path d={pointsToPath(data.rows.map((r) => [mapThR(r.theta), mapE(r.octTerm)]))} fill="none" stroke={PALETTE.blue} strokeWidth="1.7" strokeDasharray="5 3" />
        <path d={pointsToPath(data.rows.map((r) => [mapThR(r.theta), mapE(r.err2)]))} fill="none" stroke={PALETTE.red} strokeWidth="2.2" />

        <text x={eBox.x0 - 4} y={mapE(0) + 3} textAnchor="end" fontSize="9" fontFamily={MONO_FONT} fill={PALETTE.muted}>0</text>
        <text x={eBox.x0 - 4} y={eBox.y0 + 7} textAnchor="end" fontSize="8.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>+{fmt(eAmp, 3)}</text>
        <text x={eBox.x0} y={eBox.y1 + 14} fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>0</text>
        <text x={(eBox.x0 + eBox.x1) / 2} y={eBox.y1 + 14} textAnchor="middle" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>π/2</text>
        <text x={eBox.x1} y={eBox.y1 + 14} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>π</text>

        <g transform="translate(368, 284)">
          <line x1="0" y1="0" x2="14" y2="0" stroke={PALETTE.red} strokeWidth="2.2" />
          <text x="18" y="3" fontSize="9.5" fill={PALETTE.red}>残差 ΔV₂(θ)</text>
          <line x1="112" y1="0" x2="126" y2="0" stroke={PALETTE.blue} strokeWidth="1.7" strokeDasharray="4 2" />
          <text x="130" y="3" fontSize="9.5" fill={PALETTE.blue}>(M₃/r⁴) P₃(cos θ)</text>
        </g>
      </svg>
    </LabShell>
  );
}

// ============================================================================
// LAB 6: yau-radiation — Oscillating Dipole Radiation & Retarded Wavefronts
// ============================================================================

function YauRadiationLab({ onJumpToExam }: LabWidgetProps) {
  const [omega, setOmega] = useState(1.6);
  const [p0, setP0] = useState(1.0);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [time, setTime] = useState(0);

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (ts: number) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      setTime((t) => (t + dt * 1.4) % 1000);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing]);

  const cSpeed = 36; // px/unit-time
  const wavelengthPx = (2 * Math.PI * cSpeed) / omega;
  const larmorPower = p0 * p0 * Math.pow(omega, 4); // normalized so omega=1, p0=1 => P=1
  const dipoleShift = 13 * Math.cos(omega * time) * (0.65 + 0.35 * p0);

  // Left panel: Retarded wavefront shells (center 192, 160, radius <= 130)
  const wCx = 192;
  const wCy = 160;
  const maxR = 128;

  const wavefrontArcs = useMemo(() => {
    const segs: Array<{ d: string; color: string; opacity: number; width: number }> = [];
    const halfLam = wavelengthPx * 0.5;
    const phasePx = (time * cSpeed) % wavelengthPx;
    const nAngular = 32;
    for (let k = -1; k < Math.ceil(maxR / halfLam) + 2; k++) {
      const r = phasePx + k * halfLam;
      if (r < 14 || r > maxR) continue;
      const isPositiveCrest = ((k % 2) + 2) % 2 === 0;
      const atten = Math.max(0.22, 1 - (r / maxR) * 0.65);
      for (let j = 0; j < nAngular; j++) {
        const th1 = (j / nAngular) * 2 * Math.PI;
        const th2 = ((j + 1) / nAngular) * 2 * Math.PI;
        const thMid = 0.5 * (th1 + th2);
        // theta measured from vertical z-axis: sin(theta) = |sin(thMid)| where th=0 is +z (top)
        const sinTh = Math.abs(Math.sin(thMid));
        if (sinTh < 0.14) continue;
        const x1 = wCx + r * Math.sin(th1);
        const y1 = wCy - r * Math.cos(th1);
        const x2 = wCx + r * Math.sin(th2);
        const y2 = wCy - r * Math.cos(th2);
        segs.push({
          d: `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`,
          color: isPositiveCrest ? PALETTE.blue : PALETTE.red,
          opacity: clamp(sinTh * atten * (0.45 + 0.45 * (p0 / 2)), 0.12, 0.92),
          width: 1.0 + 1.8 * sinTh * Math.min(1.4, (p0 * omega) / 2),
        });
      }
    }
    return segs;
  }, [wavelengthPx, time, p0, omega]);

  // Right-top polar sin^2(theta) lobe (center 526, 118)
  const pCx = 526;
  const pCy = 116;
  const refLobeR = 66;
  const liveLobeR = clamp(refLobeR * Math.pow(larmorPower / Math.pow(1.6, 4), 0.25), 22, 92);

  const makeLobePath = (maxRad: number) => {
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= 120; i++) {
      const th = (i / 120) * 2 * Math.PI; // th=0 is +z
      const rad = maxRad * Math.pow(Math.sin(th), 2);
      pts.push([pCx + rad * Math.sin(th), pCy - rad * Math.cos(th)]);
    }
    return closedPolygonPath(pts);
  };

  // Right-bottom quartic Larmor curve P(w) = p0^2 * w^4
  const lBox = { x0: 416, x1: 650, y0: 204, y1: 274 };
  const pMaxPlot = Math.max(25, p0 * p0 * Math.pow(3.0, 4) * 1.02);
  const larmorCurve = useMemo(() => {
    const pts: Array<[number, number]> = [];
    for (let i = 0; i <= 60; i++) {
      const w = 0.8 + (i / 60) * (3.0 - 0.8);
      const pw = p0 * p0 * Math.pow(w, 4);
      pts.push([
        lBox.x0 + ((w - 0.8) / (3.0 - 0.8)) * (lBox.x1 - lBox.x0),
        lBox.y1 - (Math.min(pw, pMaxPlot) / pMaxPlot) * (lBox.y1 - lBox.y0),
      ]);
    }
    return pointsToPath(pts);
  }, [p0, pMaxPlot]);
  const curLx = lBox.x0 + ((omega - 0.8) / (3.0 - 0.8)) * (lBox.x1 - lBox.x0);
  const curLy = lBox.y1 - (Math.min(larmorPower, pMaxPlot) / pMaxPlot) * (lBox.y1 - lBox.y0);

  const handleReset = () => {
    setOmega(1.6);
    setP0(1.0);
    setPlaying(!prefersReducedMotion());
  };

  return (
    <LabShell
      labId="yau-radiation"
      title="振荡电偶极子辐射图样与推迟波前"
      subtitle={"推迟时间 $t_r = t - r/c$ 波前传播、$\\sin^2\\theta$ 极坐标辐射瓣与拉莫尔功率 $P \\propto p_0^2\\omega^4$"}
      moduleTag="模块二 · 电动力学 · 电磁辐射"
      prediction={{
        question:
          '保持振荡电偶极矩振幅 $p_0$ 不变，将角频率 $\\omega$ 加倍（$\\omega \\to 2\\omega$），远场总辐射功率 $\\langle P \\rangle$ 变为原来的多少倍？偶极子轴线方向（$\\theta = 0$）辐射如何？',
        options: [
          '总功率变为 $4$ 倍；轴线方向辐射最强',
          '总功率变为 $8$ 倍；全空间各向同性辐射',
          '总功率变为 $16$ 倍（$\\propto p_0^2 \\omega^4$）；偶极子轴线方向辐射严格为零（$\\propto \\sin^2\\theta$）',
          '总功率变为 $2$ 倍；轴线与赤道方向强度相同',
        ],
        correctIndex: 2,
        explanation:
          '远场辐射电场 $E_\\theta \\propto \\ddot{p}(t_r)\\sin\\theta/r \\propto p_0\\omega^2\\sin\\theta/r$，坡印亭能流 $\\langle S \\rangle \\propto E_\\theta^2 \\propto p_0^2\\omega^4\\sin^2\\theta$。因此频率加倍使功率激增 $2^4=16$ 倍，且沿 $\\theta=0,\\pi$ 轴线完全无辐射。',
      }}
      experimentPrompt={"将频率 $\\omega$ 从 $1.0$ 逐步调至 $2.0$，同时对比左图推迟波前波长 $\\lambda = 2\\pi c/\\omega$ 的压缩、轴线处的辐射零点，以及右下角拉莫尔功率曲线 $P \\propto \\omega^4$ 的 $16\\times$ 陡峭跃升。"}
      equations={[
        `$\\left\\langle \\frac{\\mathrm{d}P}{\\mathrm{d}\\Omega} \\right\\rangle = \\frac{\\mu_0 p_0^2 \\omega^4}{32\\pi^2 c}\\sin^2\\theta,\\quad \\langle P \\rangle = \\frac{\\mu_0 p_0^2 \\omega^4}{12\\pi c}$`,
        `$\\omega = ${fmt(omega)},\\; p_0 = ${fmt(p0)} \\implies \\tilde{P} = p_0^2\\omega^4 = ${fmt(larmorPower, 2)}\\;(\\text{相对 }\\omega=1,p_0=1)$`,
      ]}
      stateSummary={`ω = ${fmt(omega)} | p₀ = ${fmt(p0)} | 相对拉莫尔功率 P̃ = p₀²ω⁴ = ${fmt(larmorPower, 2)} | 赤道 θ=90° 最强，轴线 θ=0° 零辐射`}
      examProblemId="yau-w-26-2"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={
        <>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>角频率 ω</span>
              <span className="lab-slider__val">{fmt(omega)}</span>
            </div>
            <input type="range" min={0.8} max={3.0} step={0.05} value={omega} onChange={(e) => setOmega(Number(e.target.value))} />
          </label>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>偶极矩振幅 p₀</span>
              <span className="lab-slider__val">{fmt(p0)}</span>
            </div>
            <input type="range" min={0.4} max={2.0} step={0.05} value={p0} onChange={(e) => setP0(Number(e.target.value))} />
          </label>
          <div className="btn-group" style={{ alignItems: 'center' }}>
            <button
              type="button"
              className={`btn btn--xs ${playing ? 'btn--primary' : 'btn--secondary'}`}
              onClick={() => setPlaying((v) => !v)}
            >
              {playing ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
              <span>{playing ? '暂停波前' : '播放波前'}</span>
            </button>
          </div>
        </>
      }
    >
      <svg viewBox="0 0 680 310" width="680" height="310" role="img" aria-label="振荡偶极子推迟波前与sin²θ辐射图样">
        <rect x="0" y="0" width="680" height="310" fill={PALETTE.bg} />

        {/* Left panel: Retarded wavefronts */}
        <rect x="12" y="12" width="360" height="286" fill={PALETTE.panel} stroke={PALETTE.border} strokeWidth="1" />
        <text x="24" y="27" fontSize="11.5" fontWeight="700" fill={PALETTE.ink}>
          推迟时间波前 E_θ(t − r/c) · 轴线 θ=0 为零
        </text>

        <circle cx={wCx} cy={wCy} r={maxR} fill={PALETTE.bg} stroke={PALETTE.border} />
        <line x1={wCx} y1={wCy - maxR} x2={wCx} y2={wCy + maxR} stroke={PALETTE.grid} strokeDasharray="3 3" />
        <line x1={wCx - maxR} y1={wCy} x2={wCx + maxR} y2={wCy} stroke={PALETTE.grid} strokeDasharray="3 3" />

        {wavefrontArcs.map((seg, i) => (
          <path key={i} d={seg.d} fill="none" stroke={seg.color} strokeWidth={seg.width} opacity={seg.opacity} strokeLinecap="round" />
        ))}

        {/* Oscillating dipole antenna */}
        <line x1={wCx} y1={wCy - dipoleShift} x2={wCx} y2={wCy + dipoleShift} stroke={PALETTE.ink} strokeWidth="2.4" />
        <circle cx={wCx} cy={wCy - dipoleShift} r="4.5" fill={PALETTE.red} />
        <circle cx={wCx} cy={wCy + dipoleShift} r="4.5" fill={PALETTE.blue} />
        <text x={wCx + 6} y={wCy - maxR + 12} fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>z (θ=0 零辐射)</text>
        <text x={wCx + maxR - 4} y={wCy - 6} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>θ=90°</text>

        {/* Right panel: Polar sin^2(theta) lobes + Larmor P ~ w^4 */}
        <rect x="384" y="12" width="284" height="286" fill={PALETTE.panel} stroke={PALETTE.border} strokeWidth="1" />
        <text x="396" y="27" fontSize="11.5" fontWeight="700" fill={PALETTE.ink}>
          极坐标辐射瓣 sin²θ 与拉莫尔功率
        </text>

        {/* Polar grid */}
        <circle cx={pCx} cy={pCy} r={refLobeR} fill="none" stroke={PALETTE.grid} strokeDasharray="2 2" />
        <line x1={pCx - 96} y1={pCy} x2={pCx + 96} y2={pCy} stroke={PALETTE.grid} />
        <line x1={pCx} y1={pCy - 68} x2={pCx} y2={pCy + 68} stroke={PALETTE.grid} />

        {/* Reference lobe */}
        <path d={makeLobePath(refLobeR)} fill="none" stroke={PALETTE.muted} strokeWidth="1.1" strokeDasharray="3 3" />
        {/* Live lobe */}
        <path d={makeLobePath(liveLobeR)} fill={PALETTE.red} fillOpacity="0.2" stroke={PALETTE.red} strokeWidth="2.2" />
        <circle cx={pCx} cy={pCy} r="3" fill={PALETTE.ink} />
        <text x={pCx + 6} y={pCy - 56} fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>p(t) 轴</text>

        {/* Bottom-right Larmor P ~ p0^2 w^4 sparkline */}
        <text x="396" y="196" fontSize="10" fontWeight="700" fill={PALETTE.blue}>
          Larmor 功率 P̃ = p₀²ω⁴ = {fmt(larmorPower, 2)}
        </text>
        <line x1={lBox.x0} y1={lBox.y0} x2={lBox.x0} y2={lBox.y1} stroke={PALETTE.ink} strokeWidth="1" />
        <line x1={lBox.x0} y1={lBox.y1} x2={lBox.x1} y2={lBox.y1} stroke={PALETTE.ink} strokeWidth="1" />
        <path d={larmorCurve} fill="none" stroke={PALETTE.blue} strokeWidth="2" />
        <line x1={curLx} y1={curLy} x2={curLx} y2={lBox.y1} stroke={PALETTE.red} strokeDasharray="2 2" />
        <circle cx={curLx} cy={curLy} r="4" fill={PALETTE.red} stroke={PALETTE.bg} strokeWidth="1.2" />
        <text x={lBox.x0} y={lBox.y1 + 13} fontSize="9" fontFamily={MONO_FONT} fill={PALETTE.muted}>0.8</text>
        <text x={lBox.x1} y={lBox.y1 + 13} textAnchor="end" fontSize="9" fontFamily={MONO_FONT} fill={PALETTE.muted}>3.0 (ω)</text>
      </svg>
    </LabShell>
  );
}

// ============================================================================
// LAB 7: yau-partition — Partition-Function & Schottky-Anomaly Explorer
// ============================================================================

type SpectrumKind = 'two-level' | 'oscillator' | 'rotor';

interface ThermoPoint {
  tau: number;
  cv: number;
  entropy: number;
  meanE: number;
  pops: number[];
}

function evalThermoSpectrum(kind: SpectrumKind, tau: number): ThermoPoint {
  const tSafe = Math.max(tau, 0.04);
  const beta = 1 / tSafe;

  if (kind === 'two-level') {
    const e = Math.exp(-beta);
    const Z = 1 + e;
    const p1 = e / Z;
    const p0 = 1 / Z;
    const cv = (beta * beta * e) / (Z * Z);
    const entropy = Math.log(Z) + beta * p1;
    return { tau: tSafe, cv, entropy, meanE: p1, pops: [p0, p1] };
  }

  if (kind === 'oscillator') {
    const e = Math.exp(-beta);
    const oneMinus = Math.max(1 - e, 1e-12);
    const cv = (beta * beta * e) / (oneMinus * oneMinus);
    const meanE = 0.5 + e / oneMinus;
    const entropy = (beta * e) / oneMinus - Math.log(oneMinus);
    const pops: number[] = [];
    for (let n = 0; n < 6; n++) {
      pops.push(oneMinus * Math.exp(-beta * n));
    }
    return { tau: tSafe, cv, entropy, meanE, pops };
  }

  // 3D rigid rotor: E_J = J(J+1), g_J = 2J+1
  let Z = 0;
  let sumE = 0;
  let sumE2 = 0;
  const weights: number[] = [];
  for (let j = 0; j <= 75; j++) {
    const g = 2 * j + 1;
    const ej = j * (j + 1);
    const w = g * Math.exp(-beta * ej);
    if (j < 6) weights.push(w);
    if (w < 1e-16 && j > 6) break;
    Z += w;
    sumE += w * ej;
    sumE2 += w * ej * ej;
  }
  const meanE = sumE / Z;
  const meanE2 = sumE2 / Z;
  const cv = beta * beta * Math.max(0, meanE2 - meanE * meanE);
  const entropy = Math.log(Z) + beta * meanE;
  return { tau: tSafe, cv, entropy, meanE, pops: weights.map((w) => w / Z) };
}

function YauPartitionLab({ onJumpToExam }: LabWidgetProps) {
  const [spectrum, setSpectrum] = useState<SpectrumKind>('two-level');
  const [tau, setTau] = useState(0.42);

  const curves = useMemo(() => {
    const pts: ThermoPoint[] = [];
    const n = 140;
    for (let i = 0; i <= n; i++) {
      const t = 0.06 + (i / n) * (5.0 - 0.06);
      pts.push(evalThermoSpectrum(spectrum, t));
    }
    const cur = evalThermoSpectrum(spectrum, tau);
    return { pts, cur };
  }, [spectrum, tau]);

  const cBox = { x0: 48, x1: 332, y0: 42, y1: 256 };
  const cvMaxPlot = spectrum === 'two-level' ? 0.56 : 1.25;
  const mapTauL = (t: number) => cBox.x0 + ((t - 0.06) / (5.0 - 0.06)) * (cBox.x1 - cBox.x0);
  const mapCv = (cv: number) => cBox.y1 - (clamp(cv, 0, cvMaxPlot) / cvMaxPlot) * (cBox.y1 - cBox.y0);

  const sBox = { x0: 394, x1: 658, y0: 42, y1: 184 };
  const sMaxPlot = spectrum === 'two-level' ? 0.85 : spectrum === 'oscillator' ? 2.8 : 3.6;
  const mapTauR = (t: number) => sBox.x0 + ((t - 0.06) / (5.0 - 0.06)) * (sBox.x1 - sBox.x0);
  const mapS = (s: number) => sBox.y1 - (clamp(s, 0, sMaxPlot) / sMaxPlot) * (sBox.y1 - sBox.y0);

  const schottkyTau = 0.4168;
  const schottkyCv = 0.4392;
  const rotorPeakTau = 0.81;
  const rotorPeakCv = evalThermoSpectrum('rotor', rotorPeakTau).cv;

  const handleReset = () => {
    setSpectrum('two-level');
    setTau(0.42);
  };

  const specName =
    spectrum === 'two-level' ? '二能级系统' : spectrum === 'oscillator' ? '量子谐振子' : '三维刚性转子';

  return (
    <LabShell
      labId="yau-partition"
      title="配分函数、热容与肖特基反常峰值"
      subtitle="比较二能级、量子谐振子与刚性转子的 $C_V(T)$、熵 $S(T)$ 与能级玻尔兹曼布居"
      moduleTag="模块三 · 热力学与统计物理 · 正则系综"
      prediction={{
        question:
          '二能级系统（能隙 $\\Delta$）在高温极限 $k_B T \\gg \\Delta$ 下的定容热容 $C_V(T)$ 趋向何值？为何会出现肖特基反常（Schottky anomaly）峰值？',
        options: [
          '单调趋向经典能均分值 $\\frac{1}{2}k_B$，不会出现峰值',
          '单调趋向 $k_B$，因为有两个独立量子态',
          '趋向 $0$；能谱有上界使高温下布居饱和于 $1:1$，内能不再随 $T$ 增长，故在 $k_B T \\approx 0.417\\Delta$ 形成峰值后回落',
          '随温度发散，因为高温激发态概率趋向 $1$',
        ],
        correctIndex: 2,
        explanation:
          '低温 $k_B T \\ll \\Delta$ 时激发态被冻结（$C_V \\sim \\beta^2 e^{-\\beta}\\to 0$）；高温 $k_B T \\gg \\Delta$ 时上下能级布居趋于等概率 $1/2$，内能饱和于 $\\Delta/2$，故 $C_V = \\partial\\langle E\\rangle/\\partial T \\to 0$。两者之间必在 $k_B T \\approx 0.417\\Delta$ 出现肖特基反常峰！',
      }}
      experimentPrompt={"在二能级下把温度拖到 $k_B T/\\Delta \\approx 0.42$ 验证肖特基峰，再升至 $5.0$ 观察右下角布居条逼近 $50\\%/50\\%$ 与熵逼近 $\\ln 2$；然后切换「量子谐振子」和「刚性转子」，看高温热容如何逼近经典能均分 $1\\,k_B$（刚性转子甚至在 $0.81\\Delta$ 处先超调至 $1.10\\,k_B$！）。"}
      equations={[
        spectrum === 'two-level'
          ? `$Z = 1 + \\mathrm{e}^{-\\Delta/(k_B T)},\\quad \\frac{C_V}{k_B} = \\left(\\frac{\\beta\\Delta}{2\\cosh(\\beta\\Delta/2)}\\right)^2,\\quad S_{\\infty} = k_B\\ln 2$`
          : spectrum === 'oscillator'
            ? `$Z = \\frac{\\mathrm{e}^{-\\beta\\Delta/2}}{1-\\mathrm{e}^{-\\beta\\Delta}},\\quad \\frac{C_V}{k_B} = \\left(\\frac{\\beta\\Delta/2}{\\sinh(\\beta\\Delta/2)}\\right)^2 \\xrightarrow{T\\to\\infty} 1$`
            : `$Z = \\sum_{J=0}^{\\infty} (2J+1)\\mathrm{e}^{-\\beta\\Delta J(J+1)},\\quad \\frac{C_V}{k_B} \\xrightarrow{T\\to\\infty} 1\\;(\\text{2 转动自由度能均分})$`,
        `$\\frac{k_B T}{\\Delta} = ${fmt(tau)},\\quad \\frac{C_V}{k_B} = ${fmt(curves.cur.cv, 3)},\\quad \\frac{S}{k_B} = ${fmt(curves.cur.entropy, 3)},\\quad \\frac{\\langle E\\rangle}{\\Delta} = ${fmt(curves.cur.meanE, 3)}$`,
      ]}
      stateSummary={`${specName} | k_B T/Δ = ${fmt(tau)} | C_V/k_B = ${fmt(curves.cur.cv, 3)} | S/k_B = ${fmt(curves.cur.entropy, 3)} | 基态布居 p₀ = ${fmt(curves.cur.pops[0] * 100, 1)}%`}
      examProblemId="yau-w-23-4"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={
        <>
          <div className="btn-group" style={{ gridColumn: '1 / -1', flexWrap: 'wrap' }}>
            {([
              ['two-level', '二能级 (Schottky)'],
              ['oscillator', '量子谐振子 (QHO)'],
              ['rotor', '三维刚性转子'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`btn btn--xs ${spectrum === key ? 'btn--primary' : 'btn--secondary'}`}
                onClick={() => setSpectrum(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>无量纲温度 k_B T / Δ</span>
              <span className="lab-slider__val">{fmt(tau)}</span>
            </div>
            <input type="range" min={0.1} max={5.0} step={0.02} value={tau} onChange={(e) => setTau(Number(e.target.value))} />
          </label>
        </>
      }
    >
      <svg viewBox="0 0 680 310" width="680" height="310" role="img" aria-label="热容肖特基反常峰值与熵及能级布居图">
        <rect x="0" y="0" width="680" height="310" fill={PALETTE.bg} />

        {/* Left panel: C_V(T) */}
        <rect x="12" y="12" width="332" height="286" fill={PALETTE.panel} stroke={PALETTE.border} strokeWidth="1" />
        <text x="24" y="27" fontSize="11.5" fontWeight="700" fill={PALETTE.ink}>
          定容热容 C_V(T) / k_B 与能均分极限
        </text>
        <line x1={cBox.x0} y1={cBox.y0} x2={cBox.x0} y2={cBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />
        <line x1={cBox.x0} y1={cBox.y1} x2={cBox.x1} y2={cBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />

        {/* High-T equipartition asymptote */}
        {spectrum !== 'two-level' && (
          <>
            <line x1={cBox.x0} y1={mapCv(1.0)} x2={cBox.x1} y2={mapCv(1.0)} stroke={PALETTE.green} strokeDasharray="4 3" />
            <text x={cBox.x1 - 4} y={mapCv(1.0) - 5} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.green}>
              经典能均分 C_V = 1.0 k_B
            </text>
          </>
        )}

        <path d={pointsToPath(curves.pts.map((p) => [mapTauL(p.tau), mapCv(p.cv)]))} fill="none" stroke={PALETTE.blue} strokeWidth="2.3" />

        {/* Mark Schottky peak or Rotor overshoot */}
        {spectrum === 'two-level' && (
          <>
            <line x1={mapTauL(schottkyTau)} y1={mapCv(schottkyCv)} x2={mapTauL(schottkyTau)} y2={cBox.y1} stroke={PALETTE.red} strokeDasharray="3 2" />
            <circle cx={mapTauL(schottkyTau)} cy={mapCv(schottkyCv)} r="4" fill={PALETTE.bg} stroke={PALETTE.red} strokeWidth="2" />
            <text x={mapTauL(schottkyTau) + 8} y={mapCv(schottkyCv) + 3} fontSize="9.5" fontWeight="700" fill={PALETTE.red}>
              Schottky 峰 (0.417Δ, 0.439k_B)
            </text>
          </>
        )}
        {spectrum === 'rotor' && (
          <>
            <circle cx={mapTauL(rotorPeakTau)} cy={mapCv(rotorPeakCv)} r="3.8" fill={PALETTE.bg} stroke={PALETTE.amber} strokeWidth="2" />
            <text x={mapTauL(rotorPeakTau) + 8} y={mapCv(rotorPeakCv) - 4} fontSize="9.5" fontWeight="700" fill={PALETTE.amber}>
              量子超调 1.10 k_B
            </text>
          </>
        )}

        {/* Current T marker */}
        <line x1={mapTauL(tau)} y1={cBox.y0} x2={mapTauL(tau)} y2={cBox.y1} stroke={PALETTE.red} strokeWidth="1" strokeDasharray="2 2" opacity="0.6" />
        <circle cx={mapTauL(tau)} cy={mapCv(curves.cur.cv)} r="5" fill={PALETTE.red} stroke={PALETTE.bg} strokeWidth="1.4" />

        <text x={cBox.x0 - 5} y={cBox.y1 + 3} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>0</text>
        <text x={cBox.x0 - 5} y={cBox.y0 + 6} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>{fmt(cvMaxPlot, 2)}</text>
        <text x={cBox.x1} y={cBox.y1 + 14} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>5.0 (k_B T / Δ)</text>

        {/* Right top panel: Entropy S(T) */}
        <rect x="356" y="12" width="312" height="286" fill={PALETTE.panel} stroke={PALETTE.border} strokeWidth="1" />
        <text x="368" y="27" fontSize="11.5" fontWeight="700" fill={PALETTE.ink}>
          熵 S(T) / k_B 与当前能级布居 p_n
        </text>
        <line x1={sBox.x0} y1={sBox.y0} x2={sBox.x0} y2={sBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />
        <line x1={sBox.x0} y1={sBox.y1} x2={sBox.x1} y2={sBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />

        {spectrum === 'two-level' && (
          <>
            <line x1={sBox.x0} y1={mapS(Math.LN2)} x2={sBox.x1} y2={mapS(Math.LN2)} stroke={PALETTE.green} strokeDasharray="4 3" />
            <text x={sBox.x1 - 4} y={mapS(Math.LN2) - 4} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.green}>
              ln 2 ≈ 0.693
            </text>
          </>
        )}

        <path d={pointsToPath(curves.pts.map((p) => [mapTauR(p.tau), mapS(p.entropy)]))} fill="none" stroke={PALETTE.green} strokeWidth="2.2" />
        <circle cx={mapTauR(tau)} cy={mapS(curves.cur.entropy)} r="4.5" fill={PALETTE.red} stroke={PALETTE.bg} strokeWidth="1.3" />
        <text x={sBox.x0 - 4} y={sBox.y0 + 6} textAnchor="end" fontSize="9" fontFamily={MONO_FONT} fill={PALETTE.muted}>{fmt(sMaxPlot, 1)}</text>

        {/* Bottom-right Boltzmann occupancy bar chart */}
        <text x="372" y="206" fontSize="10" fontWeight="700" fill={PALETTE.ink}>
          当前温度玻尔兹曼布居分布 p_n
        </text>
        {curves.cur.pops.map((prob, idx) => {
          const bx = 374 + idx * 46;
          const barH = clamp(prob, 0, 1) * 58;
          return (
            <g key={idx}>
              <rect x={bx} y={272 - barH} width="28" height={Math.max(1.5, barH)} fill={idx === 0 ? PALETTE.blue : PALETTE.red} opacity="0.82" />
              <text x={bx + 14} y={272 - barH - 4} textAnchor="middle" fontSize="8.5" fontFamily={MONO_FONT} fill={PALETTE.ink}>
                {fmt(prob * 100, 0)}%
              </text>
              <text x={bx + 14} y="286" textAnchor="middle" fontSize="9" fontFamily={MONO_FONT} fill={PALETTE.muted}>
                {spectrum === 'rotor' ? `J=${idx}` : `n=${idx}`}
              </text>
            </g>
          );
        })}
      </svg>
    </LabShell>
  );
}

// ============================================================================
// LAB 8: yau-ising — 2D Ising Monte Carlo Simulator (28x28 Lattice + Onsager)
// ============================================================================

const ISING_L = 28;
const ISING_TC = 2 / Math.log(1 + Math.SQRT2); // ≈ 2.269185

function onsagerMagnetization(temp: number): number {
  if (temp >= ISING_TC) return 0;
  const s = Math.sinh(2 / temp);
  const val = 1 - Math.pow(s, -4);
  return val > 0 ? Math.pow(val, 0.125) : 0;
}

function meanFieldMagnetization(temp: number): number {
  if (temp >= 4.0) return 0;
  let m = 0.99;
  for (let i = 0; i < 65; i++) {
    m = Math.tanh((4 * m) / temp);
  }
  return Math.max(0, m);
}

function runMetropolisSweeps(spins: Int8Array, temp: number, sweeps: number): void {
  const L = ISING_L;
  const N = L * L;
  const beta = 1 / Math.max(temp, 0.05);
  const exp4 = Math.exp(-4 * beta);
  const exp8 = Math.exp(-8 * beta);

  for (let s = 0; s < sweeps; s++) {
    for (let k = 0; k < N; k++) {
      const idx = (Math.random() * N) | 0;
      const x = idx % L;
      const y = (idx / L) | 0;
      const spin = spins[idx];
      const up = spins[((y - 1 + L) % L) * L + x];
      const dn = spins[((y + 1) % L) * L + x];
      const lf = spins[y * L + ((x - 1 + L) % L)];
      const rt = spins[y * L + ((x + 1) % L)];
      const dE = 2 * spin * (up + dn + lf + rt);
      if (dE <= 0) {
        spins[idx] = -spin;
      } else if (dE === 4) {
        if (Math.random() < exp4) spins[idx] = -spin;
      } else if (dE === 8) {
        if (Math.random() < exp8) spins[idx] = -spin;
      }
    }
  }
}

function measureLattice(spins: Int8Array): { absM: number; energyPerSpin: number } {
  const L = ISING_L;
  const N = L * L;
  let sumS = 0;
  let sumE = 0;
  for (let y = 0; y < L; y++) {
    for (let x = 0; x < L; x++) {
      const s = spins[y * L + x];
      sumS += s;
      const rt = spins[y * L + ((x + 1) % L)];
      const dn = spins[((y + 1) % L) * L + x];
      sumE -= s * (rt + dn);
    }
  }
  return { absM: Math.abs(sumS) / N, energyPerSpin: sumE / N };
}

function drawIsingCanvas(canvas: HTMLCanvasElement | null, spins: Int8Array): void {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const L = ISING_L;
  const cell = canvas.width / L;
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < L; y++) {
    for (let x = 0; x < L; x++) {
      ctx.fillStyle = spins[y * L + x] > 0 ? PALETTE.blue : '#D98E6B';
      ctx.fillRect(x * cell + 0.4, y * cell + 0.4, cell - 0.8, cell - 0.8);
    }
  }
}

function YauIsingLab({ onJumpToExam }: LabWidgetProps) {
  const [temp, setTemp] = useState(2.1);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [liveAbsM, setLiveAbsM] = useState(0.84);
  const [liveEnergy, setLiveEnergy] = useState(-1.62);
  const [sweepTotal, setSweepTotal] = useState(0);
  const [measuredPts, setMeasuredPts] = useState<Array<{ temp: number; m: number }>>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spinsRef = useRef<Int8Array>(new Int8Array(ISING_L * ISING_L));
  const tempRef = useRef<number>(temp);
  const mBufRef = useRef<number[]>([]);
  const frameCounterRef = useRef<number>(0);

  tempRef.current = temp;

  const initLattice = useCallback((mode: 'cold' | 'hot', tInit: number) => {
    const arr = spinsRef.current;
    for (let i = 0; i < arr.length; i++) {
      arr[i] = mode === 'cold' ? 1 : Math.random() < 0.5 ? 1 : -1;
    }
    runMetropolisSweeps(arr, tInit, 35);
    const meas = measureLattice(arr);
    mBufRef.current = [meas.absM];
    setLiveAbsM(meas.absM);
    setLiveEnergy(meas.energyPerSpin);
    setSweepTotal(35);
    drawIsingCanvas(canvasRef.current, arr);
  }, []);

  useEffect(() => {
    initLattice('cold', 2.1);
  }, [initLattice]);

  // Reset rolling buffer when temperature changes so live |M| adapts rapidly
  useEffect(() => {
    mBufRef.current = [];
  }, [temp]);

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    const tick = () => {
      const tCur = tempRef.current;
      runMetropolisSweeps(spinsRef.current, tCur, 2);
      drawIsingCanvas(canvasRef.current, spinsRef.current);
      frameCounterRef.current += 1;

      if (frameCounterRef.current % 4 === 0) {
        const meas = measureLattice(spinsRef.current);
        const buf = mBufRef.current;
        buf.push(meas.absM);
        if (buf.length > 20) buf.shift();
        const avgM = buf.reduce((a, b) => a + b, 0) / buf.length;
        setLiveAbsM(avgM);
        setLiveEnergy(meas.energyPerSpin);
        setSweepTotal((s) => s + 8);
        if (buf.length >= 10 && frameCounterRef.current % 36 === 0) {
          setMeasuredPts((prev) => [...prev.slice(-21), { temp: tCur, m: avgM }]);
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing]);

  const handleStep10 = () => {
    runMetropolisSweeps(spinsRef.current, temp, 10);
    drawIsingCanvas(canvasRef.current, spinsRef.current);
    const meas = measureLattice(spinsRef.current);
    setLiveAbsM(meas.absM);
    setLiveEnergy(meas.energyPerSpin);
    setSweepTotal((s) => s + 10);
    setMeasuredPts((prev) => [...prev.slice(-21), { temp, m: meas.absM }]);
  };

  const handleReset = () => {
    setTemp(2.1);
    setMeasuredPts([]);
    initLattice('cold', 2.1);
    setPlaying(!prefersReducedMotion());
  };

  // SVG Magnetization comparison curves
  const chart = useMemo(() => {
    const cBox = { x0: 44, x1: 368, y0: 34, y1: 204 };
    const mapT = (t: number) => cBox.x0 + ((t - 0.8) / (4.0 - 0.8)) * (cBox.x1 - cBox.x0);
    const mapM = (m: number) => cBox.y1 - clamp(m, 0, 1.04) * (cBox.y1 - cBox.y0);
    const onsPts: Array<[number, number]> = [];
    const mfPts: Array<[number, number]> = [];
    const n = 140;
    for (let i = 0; i <= n; i++) {
      const t = 0.8 + (i / n) * (4.0 - 0.8);
      onsPts.push([mapT(t), mapM(onsagerMagnetization(t))]);
      mfPts.push([mapT(t), mapM(meanFieldMagnetization(t))]);
    }
    return {
      cBox,
      mapT,
      mapM,
      onsPath: pointsToPath(onsPts),
      mfPath: pointsToPath(mfPts),
    };
  }, []);

  const onsNow = onsagerMagnetization(temp);
  const mfNow = meanFieldMagnetization(temp);

  return (
    <LabShell
      labId="yau-ising"
      title="二维伊辛模型蒙特卡洛相变模拟"
      subtitle="28×28 周期边界方格晶格实时 Metropolis 扫描，对比实测 $|M|$、Onsager 严格解与平均场理论"
      moduleTag="模块三 · 统计物理 · 临界现象与相变"
      prediction={{
        question:
          '二维方格伊辛模型（配位数 $z=4$）的平均场临界温度为 $T_c^{\\text{MF}} = 4J/k_B$。与 Onsager 严格解 $T_c = \\frac{2J}{k_B\\ln(1+\\sqrt{2})} \\approx 2.269\\,J/k_B$ 相比，为什么平均场显著高估了 $T_c$？',
        options: [
          '平均场忽略了二维空间热涨落与长程自旋关联，过度稳定有序相；严格解临界指数 $\\beta = 1/8$ 也比平均场 $\\beta = 1/2$ 陡峭得多',
          '平均场低估了 $T_c$，因为低维热涨落反而增强铁磁有序',
          '二维伊辛模型在平均场下已经严格精确，差异仅来自晶格尺寸有限',
          '二维方格晶格不存在有限温度相变，$T_c = 0$',
        ],
        correctIndex: 0,
        explanation:
          '平均场将邻近自旋替换为全局均值 $\\langle s\\rangle$，抹平了低维强烈的畴壁激发与临界涨落，因而把 $T_c$ 高估了约 $76\\%$（$4.0$ vs $2.269$）。在临界点 $T_c \\approx 2.269$ 附近，真实晶格呈现跨尺度的分形自旋畴团簇！',
      }}
      experimentPrompt="将温度 $T/J$ 依次调至 $1.5$（铁磁单色畴）、$2.27$（临界分形团簇剧烈涨落）、$3.2$（顺磁无序雪花），观察右侧实测红点如何紧贴绿线 Onsager 严格解，而非虚线平均场预言。"
      equations={[
        `$H = -J\\sum_{\\langle i,j\\rangle} s_i s_j,\\quad T_c^{\\text{Onsager}} = \\frac{2J}{k_B\\ln(1+\\sqrt{2})} \\approx 2.269\\,J/k_B,\\quad T_c^{\\text{MF}} = 4J/k_B$`,
        `$M_{\\text{Onsager}}(T) = \\left[1 - \\sinh^{-4}\\!\\left(\\frac{2J}{k_B T}\\right)\\right]^{1/8} = ${fmt(onsNow, 3)},\\quad M_{\\text{MF}} = ${fmt(mfNow, 3)},\\quad |M|_{\\text{MC}} = ${fmt(liveAbsM, 3)}$`,
      ]}
      stateSummary={`28×28 Metropolis (周期边界) | T/J = ${fmt(temp)} (T_c≈2.269) | 实测 |M| = ${fmt(liveAbsM, 3)} vs Onsager ${fmt(onsNow, 3)} vs MF ${fmt(mfNow, 3)} | E/N = ${fmt(liveEnergy, 2)}J | 扫描 ${sweepTotal} 次`}
      examProblemId="yau-w-25-bh"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={
        <>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>温度 T / J（Onsager 临界点 T_c ≈ 2.269）</span>
              <span className="lab-slider__val">{fmt(temp)}</span>
            </div>
            <input type="range" min={0.8} max={4.0} step={0.02} value={temp} onChange={(e) => setTemp(Number(e.target.value))} />
          </label>
          <div className="btn-group" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn--xs ${playing ? 'btn--primary' : 'btn--secondary'}`}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
              <span>{playing ? '暂停扫描' : '运行 MC'}</span>
            </button>
            <button type="button" className="btn btn--xs btn--secondary" onClick={handleStep10}>
              <SkipForward size={13} aria-hidden="true" />
              <span>+10 Sweeps</span>
            </button>
            <button type="button" className="btn btn--xs btn--ghost" onClick={() => setTemp(2.27)}>
              跳至 T_c
            </button>
            <button type="button" className="btn btn--xs btn--ghost" onClick={() => initLattice('cold', temp)}>
              冷启动 (全↑)
            </button>
            <button type="button" className="btn btn--xs btn--ghost" onClick={() => initLattice('hot', temp)}>
              热启动 (随机)
            </button>
          </div>
        </>
      }
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '14px',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
        }}
      >
        {/* Left: Real-time 28x28 HTML5 Canvas */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '6px',
            padding: '10px',
            background: PALETTE.panel,
            border: `1px solid ${PALETTE.border}`,
          }}
        >
          <div style={{ fontSize: '11.5px', fontWeight: 700, color: PALETTE.ink }}>
            28×28 自旋晶格（蓝 ↑ / 陶红 ↓）
          </div>
          <canvas
            ref={canvasRef}
            width={224}
            height={224}
            style={{
              width: '224px',
              height: '224px',
              border: `1px solid ${PALETTE.ink}`,
              imageRendering: 'pixelated',
            }}
            aria-label={`二维伊辛模型 28x28 自旋构型，当前温度 T/J=${fmt(temp)}，磁化强度 ${fmt(liveAbsM)}`}
          />
          <div style={{ fontSize: '10.5px', fontFamily: MONO_FONT, color: PALETTE.muted }}>
            |M|={fmt(liveAbsM, 3)} · E/N={fmt(liveEnergy, 2)}J
          </div>
        </div>

        {/* Right: SVG Onsager vs Mean-Field vs Live MC */}
        <svg viewBox="0 0 388 264" width="388" height="264" role="img" aria-label="Onsager严格解、平均场与实时蒙特卡洛磁化强度对比图">
          <rect x="0" y="0" width="388" height="264" fill={PALETTE.panel} stroke={PALETTE.border} strokeWidth="1" />
          <text x="14" y="20" fontSize="11.5" fontWeight="700" fill={PALETTE.ink}>
            自发磁化强度 |M(T)|：MC 实测 vs Onsager vs 平均场
          </text>

          <line x1={chart.cBox.x0} y1={chart.cBox.y0} x2={chart.cBox.x0} y2={chart.cBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />
          <line x1={chart.cBox.x0} y1={chart.cBox.y1} x2={chart.cBox.x1} y2={chart.cBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />

          {/* Critical temperature vertical marker */}
          <line
            x1={chart.mapT(ISING_TC)}
            y1={chart.cBox.y0}
            x2={chart.mapT(ISING_TC)}
            y2={chart.cBox.y1}
            stroke={PALETTE.green}
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />
          <text
            x={chart.mapT(ISING_TC) + 4}
            y={chart.cBox.y0 + 11}
            fontSize="9.5"
            fontFamily={MONO_FONT}
            fontWeight="700"
            fill={PALETTE.green}
          >
            T_c≈2.269
          </text>

          {/* Mean-Field curve */}
          <path d={chart.mfPath} fill="none" stroke={PALETTE.muted} strokeWidth="1.7" strokeDasharray="5 3" />
          {/* Onsager exact curve */}
          <path d={chart.onsPath} fill="none" stroke={PALETTE.green} strokeWidth="2.3" />

          {/* Historical MC sampled points */}
          {measuredPts.map((pt, idx) => (
            <circle
              key={idx}
              cx={chart.mapT(pt.temp)}
              cy={chart.mapM(pt.m)}
              r="2.6"
              fill={PALETTE.bg}
              stroke={PALETTE.red}
              strokeWidth="1.3"
              opacity="0.72"
            />
          ))}

          {/* Current live MC dot */}
          <line x1={chart.mapT(temp)} y1={chart.cBox.y0} x2={chart.mapT(temp)} y2={chart.cBox.y1} stroke={PALETTE.red} strokeDasharray="2 2" opacity="0.45" />
          <circle cx={chart.mapT(temp)} cy={chart.mapM(liveAbsM)} r="5.2" fill={PALETTE.red} stroke={PALETTE.bg} strokeWidth="1.5" />

          {/* Axes ticks */}
          <text x={chart.cBox.x0 - 5} y={chart.cBox.y1 + 3} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>0</text>
          <text x={chart.cBox.x0 - 5} y={chart.mapM(1.0) + 3} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>1.0</text>
          <text x={chart.cBox.x0} y={chart.cBox.y1 + 14} fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>0.8</text>
          <text x={chart.mapT(2.0)} y={chart.cBox.y1 + 14} textAnchor="middle" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>2.0</text>
          <text x={chart.mapT(3.0)} y={chart.cBox.y1 + 14} textAnchor="middle" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>3.0</text>
          <text x={chart.cBox.x1} y={chart.cBox.y1 + 14} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>4.0 (T/J)</text>

          {/* Legend */}
          <g transform="translate(18, 244)">
            <line x1="0" y1="0" x2="14" y2="0" stroke={PALETTE.green} strokeWidth="2.3" />
            <text x="18" y="3.5" fontSize="9.5" fill={PALETTE.green}>Onsager 严格解</text>
            <line x1="112" y1="0" x2="126" y2="0" stroke={PALETTE.muted} strokeWidth="1.7" strokeDasharray="4 2" />
            <text x="130" y="3.5" fontSize="9.5" fill={PALETTE.muted}>平均场 MF</text>
            <circle cx="206" cy="0" r="4" fill={PALETTE.red} />
            <text x="215" y="3.5" fontSize="9.5" fill={PALETTE.red}>实时 MC |M|</text>
          </g>
        </svg>
      </div>
    </LabShell>
  );
}

// ============================================================================
// LAB 9: yau-quantum-gas — Quantum Gases (BE / FD / MB) & 3D BEC Explorer
// ============================================================================

const ZETA_3_2 = 2.612375348685;
const ZETA_1_2 = -1.4603545088;
const ZETA_M1_2 = -0.2078862249;

/** Polylogarithm Li_{3/2}(exp(-alpha)) for alpha >= 0 */
function polylog32FromAlpha(alpha: number): number {
  if (alpha <= 0) return ZETA_3_2;
  if (alpha < 0.08) {
    // Robinson asymptotic expansion accurate to <1e-5 near alpha -> 0+
    return ZETA_3_2 - 2 * Math.sqrt(Math.PI * alpha) + ZETA_1_2 * alpha + 0.5 * ZETA_M1_2 * alpha * alpha;
  }
  const z = Math.exp(-alpha);
  let sum = 0;
  let zk = z;
  for (let k = 1; k <= 120; k++) {
    const term = zk / (k * Math.sqrt(k));
    sum += term;
    if (term < 1e-10) break;
    zk *= z;
  }
  return sum;
}

/** Exact dimensionless chemical potential mu/(k_B T_c) of 3D ideal Bose gas */
function exactBoseMuOverTc(tRatio: number): number {
  if (tRatio <= 1.0) return 0;
  const target = ZETA_3_2 * Math.pow(tRatio, -1.5);
  let lo = 0;
  let hi = 24;
  for (let i = 0; i < 42; i++) {
    const mid = 0.5 * (lo + hi);
    if (polylog32FromAlpha(mid) > target) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const alpha = 0.5 * (lo + hi);
  return -tRatio * alpha;
}

function YauQuantumGasLab({ onJumpToExam }: LabWidgetProps) {
  const [tRatio, setTRatio] = useState(0.75);
  const [mu, setMu] = useState(-0.08);

  const exactMuBE = useMemo(() => exactBoseMuOverTc(tRatio), [tRatio]);
  const condensateFrac = tRatio < 1 ? Math.max(0, 1 - Math.pow(tRatio, 1.5)) : 0;

  // Left panel: occupation n(eps) vs eps/(k_B T_c) in [0.02, 4.0]
  const occBox = { x0: 46, x1: 332, y0: 42, y1: 256 };
  const epsMax = 4.0;
  const nMaxPlot = 3.2;
  const mapEps = (e: number) => occBox.x0 + (e / epsMax) * (occBox.x1 - occBox.x0);
  const mapN = (n: number) => occBox.y1 - (clamp(n, 0, nMaxPlot) / nMaxPlot) * (occBox.y1 - occBox.y0);

  // Bose-Einstein requires mu_BE <= 0 for non-negative occupation at eps >= 0
  const muBEPlot = Math.min(mu, -0.015);
  const muIsPositive = mu > -0.015;

  const occCurves = useMemo(() => {
    const bePts: Array<[number, number]> = [];
    const fdPts: Array<[number, number]> = [];
    const mbPts: Array<[number, number]> = [];
    const steps = 140;
    for (let i = 0; i <= steps; i++) {
      const eps = 0.02 + (i / steps) * (epsMax - 0.02);
      const xFD = (eps - mu) / tRatio;
      const xBE = (eps - muBEPlot) / tRatio;
      const nFD = 1 / (Math.exp(clamp(xFD, -40, 40)) + 1);
      const nMB = Math.exp(clamp(-xFD, -40, 20));
      const nBE = 1 / Math.max(Math.exp(clamp(xBE, 1e-5, 40)) - 1, 1e-5);
      if (nBE <= nMaxPlot * 1.15) bePts.push([mapEps(eps), mapN(nBE)]);
      fdPts.push([mapEps(eps), mapN(nFD)]);
      if (nMB <= nMaxPlot * 1.15) mbPts.push([mapEps(eps), mapN(nMB)]);
    }
    return {
      be: pointsToPath(bePts),
      fd: pointsToPath(fdPts),
      mb: pointsToPath(mbPts),
    };
  }, [tRatio, mu, muBEPlot]);

  // Right panel: 3D BEC condensate fraction N_0/N and exact -mu_BE(T)/(k_B T_c)
  const becBox = { x0: 394, x1: 646, y0: 42, y1: 256 };
  const mapTR = (t: number) => becBox.x0 + ((t - 0.2) / (2.2 - 0.2)) * (becBox.x1 - becBox.x0);
  const mapFrac = (f: number) => becBox.y1 - clamp(f, 0, 1.05) * (becBox.y1 - becBox.y0);
  const muNegMax = 2.4;
  const mapNegMu = (negMu: number) => becBox.y1 - (clamp(negMu, 0, muNegMax) / muNegMax) * (becBox.y1 - becBox.y0);

  const becCurves = useMemo(() => {
    const fracPts: Array<[number, number]> = [];
    const areaPts: Array<[number, number]> = [[mapTR(0.2), becBox.y1]];
    const muPts: Array<[number, number]> = [];
    const n = 120;
    for (let i = 0; i <= n; i++) {
      const t = 0.2 + (i / n) * (2.2 - 0.2);
      const frac = t < 1 ? 1 - Math.pow(t, 1.5) : 0;
      const negMu = -exactBoseMuOverTc(t);
      fracPts.push([mapTR(t), mapFrac(frac)]);
      if (t <= 1.02) areaPts.push([mapTR(Math.min(t, 1)), mapFrac(frac)]);
      muPts.push([mapTR(t), mapNegMu(negMu)]);
    }
    areaPts.push([mapTR(1.0), becBox.y1]);
    return {
      fracPath: pointsToPath(fracPts),
      areaPath: closedPolygonPath(areaPts),
      muPath: pointsToPath(muPts),
    };
  }, []);

  const handleSyncMu = () => {
    setMu(Number(clamp(exactMuBE, -2.0, -0.02).toFixed(2)));
  };

  const handleReset = () => {
    setTRatio(0.75);
    setMu(-0.08);
  };

  return (
    <LabShell
      labId="yau-quantum-gas"
      title="量子气体分布与三维玻色-爱因斯坦凝聚 (BEC)"
      subtitle={"同屏对比 BE / FD / MB 占据数 $n(\\varepsilon)$ 与三维 BEC 凝聚分数 $N_0/N = \\max(0, 1-(T/T_c)^{3/2})$"}
      moduleTag="模块三 · 统计物理 · 量子简并气体"
      prediction={{
        question:
          '在三维理想玻色气体中，当温度冷却到临界温度 $T_c$ 以下时，化学势 $\\mu(T)$ 与基态凝聚分数 $N_0/N$ 表现出何种特征？',
        options: [
          '化学势 $\\mu$ 穿过零变为正值，激发态粒子数随 $T$ 线性衰减',
          '化学势钉扎于 $\\mu \\to 0^-$，激发态最大容纳数为 $N_{\\text{ex}}/N = (T/T_c)^{3/2}$，多余粒子宏观占据基态：$N_0/N = 1 - (T/T_c)^{3/2}$',
          '所有玻色子在 $T = T_c$ 处瞬间跳变跌入基态（$N_0/N$ 阶跃至 $1$）',
          '与费米子一样，泡利不相容阻止多个粒子占据同一基态',
        ],
        correctIndex: 1,
        explanation:
          '玻色分布要求 $\\mu \\le 0$（否则基态占据数发散为负）。当 $T \\le T_c$ 时 $\\mu \\to 0^-$，由三维态密度 $g(\\varepsilon) \\propto \\varepsilon^{1/2}$ 算得激发态上限 $N_{\\text{ex}} = N(T/T_c)^{3/2}$，剩余份额宏观凝聚于 $\\varepsilon=0$ 基态！',
      }}
      experimentPrompt={"先将 $\\mu$ 推向 $0^-$（或点击「同步至 3D 玻色平衡态」），观察左图蓝线 BE 在 $\\varepsilon \\to 0^+$ 处急剧发散而绿线 FD 严格受泡利上限 $n \\le 1$ 压制；再将 $\\mu$ 调正（如 $+1.0$）看低温费米台阶，并拖动 $T/T_c$ 跨过 $1.0$ 观察右图 $\\mu \\to 0^-$ 钉扎转折！"}
      equations={[
        `$n_{\\text{BE/FD}}(\\varepsilon) = \\frac{1}{\\mathrm{e}^{(\\varepsilon - \\mu)/(k_B T)} \\mp 1},\\quad n_{\\text{MB}}(\\varepsilon) = \\mathrm{e}^{-(\\varepsilon - \\mu)/(k_B T)}$`,
        `$\\frac{N_0}{N} = \\max\\!\\left(0,\\; 1 - \\left(\\frac{T}{T_c}\\right)^{3/2}\\right) = ${fmt(condensateFrac * 100, 1)}\\%,\\quad \\frac{\\mu_{\\text{BE}}(T)}{k_B T_c} = ${tRatio <= 1 ? '0^-' : fmt(exactMuBE, 3)}$`,
      ]}
      stateSummary={`T/T_c = ${fmt(tRatio)} | 手动 μ/(k_B T_c) = ${fmt(mu)} | 3D 玻色平衡态: N₀/N = ${fmt(condensateFrac * 100, 1)}%, μ_BE/(k_B T_c) = ${tRatio <= 1 ? '0⁻ (凝聚钉扎)' : fmt(exactMuBE, 3)}`}
      examProblemId="yau-w-23-4"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={
        <>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>温度比 T / T_c</span>
              <span className="lab-slider__val">{fmt(tRatio)}</span>
            </div>
            <input type="range" min={0.2} max={2.2} step={0.02} value={tRatio} onChange={(e) => setTRatio(Number(e.target.value))} />
          </label>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>化学势 μ / (k_B T_c)</span>
              <span className="lab-slider__val">{fmt(mu)}</span>
            </div>
            <input type="range" min={-2.0} max={1.2} step={0.02} value={mu} onChange={(e) => setMu(Number(e.target.value))} />
          </label>
          <div className="btn-group" style={{ alignItems: 'center' }}>
            <button type="button" className="btn btn--xs btn--secondary" onClick={handleSyncMu}>
              同步 μ 至 3D 玻色平衡态
            </button>
          </div>
        </>
      }
    >
      <svg viewBox="0 0 680 310" width="680" height="310" role="img" aria-label="BE/FD/MB占据数曲线与3D BEC凝聚分数图">
        <rect x="0" y="0" width="680" height="310" fill={PALETTE.bg} />

        {/* Left panel: Occupation numbers */}
        <rect x="12" y="12" width="332" height="286" fill={PALETTE.panel} stroke={PALETTE.border} strokeWidth="1" />
        <text x="24" y="27" fontSize="11.5" fontWeight="700" fill={PALETTE.ink}>
          占据数分布 n(ε)：BE vs FD vs MB
        </text>
        <line x1={occBox.x0} y1={occBox.y0} x2={occBox.x0} y2={occBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />
        <line x1={occBox.x0} y1={occBox.y1} x2={occBox.x1} y2={occBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />

        {/* Pauli limit n = 1 */}
        <line x1={occBox.x0} y1={mapN(1.0)} x2={occBox.x1} y2={mapN(1.0)} stroke={PALETTE.green} strokeDasharray="3 3" opacity="0.65" />
        <text x={occBox.x1 - 4} y={mapN(1.0) - 4} textAnchor="end" fontSize="9" fontFamily={MONO_FONT} fill={PALETTE.green}>
          泡利上限 n = 1
        </text>

        {/* Positive chemical potential marker for Fermi edge */}
        {mu > 0.05 && mu < epsMax && (
          <>
            <line x1={mapEps(mu)} y1={occBox.y0} x2={mapEps(mu)} y2={occBox.y1} stroke={PALETTE.amber} strokeDasharray="3 2" />
            <text x={mapEps(mu) + 4} y={occBox.y0 + 12} fontSize="9" fontFamily={MONO_FONT} fill={PALETTE.amber}>
              ε=μ (费米边)
            </text>
          </>
        )}

        <path d={occCurves.mb} fill="none" stroke={PALETTE.muted} strokeWidth="1.6" strokeDasharray="5 3" />
        <path d={occCurves.fd} fill="none" stroke={PALETTE.green} strokeWidth="2.2" />
        <path d={occCurves.be} fill="none" stroke={PALETTE.blue} strokeWidth="2.3" />

        {muIsPositive && (
          <text x={occBox.x0 + 6} y={occBox.y0 + 26} fontSize="9" fill={PALETTE.blue}>
            注：玻色子要求 μ≤0，蓝线按 μ=0⁻ 绘制
          </text>
        )}

        <text x={occBox.x0 - 5} y={occBox.y1 + 3} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>0</text>
        <text x={occBox.x0 - 5} y={mapN(1.0) + 3} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>1</text>
        <text x={occBox.x0 - 5} y={mapN(3.0) + 3} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>3</text>
        <text x={occBox.x1} y={occBox.y1 + 14} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>
          ε / (k_B T_c)
        </text>

        <g transform="translate(24, 284)">
          <line x1="0" y1="0" x2="12" y2="0" stroke={PALETTE.blue} strokeWidth="2.2" />
          <text x="16" y="3" fontSize="9.5" fill={PALETTE.blue}>BE 玻色</text>
          <line x1="74" y1="0" x2="86" y2="0" stroke={PALETTE.green} strokeWidth="2.2" />
          <text x="90" y="3" fontSize="9.5" fill={PALETTE.green}>FD 费米</text>
          <line x1="148" y1="0" x2="160" y2="0" stroke={PALETTE.muted} strokeWidth="1.6" strokeDasharray="4 2" />
          <text x="164" y="3" fontSize="9.5" fill={PALETTE.muted}>MB 经典</text>
        </g>

        {/* Right panel: 3D BEC condensate fraction & -mu(T) */}
        <rect x="356" y="12" width="312" height="286" fill={PALETTE.panel} stroke={PALETTE.border} strokeWidth="1" />
        <text x="368" y="27" fontSize="11.5" fontWeight="700" fill={PALETTE.ink}>
          3D BEC 凝聚分数 N₀/N 与化学势钉扎 μ→0⁻
        </text>
        <line x1={becBox.x0} y1={becBox.y0} x2={becBox.x0} y2={becBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />
        <line x1={becBox.x0} y1={becBox.y1} x2={becBox.x1} y2={becBox.y1} stroke={PALETTE.ink} strokeWidth="1.1" />

        {/* Shaded BEC condensate region */}
        <path d={becCurves.areaPath} fill={PALETTE.blue} opacity="0.11" />

        {/* T = T_c vertical marker */}
        <line x1={mapTR(1.0)} y1={becBox.y0} x2={mapTR(1.0)} y2={becBox.y1} stroke={PALETTE.green} strokeDasharray="4 3" />
        <text x={mapTR(1.0) + 4} y={becBox.y0 + 12} fontSize="9.5" fontFamily={MONO_FONT} fontWeight="700" fill={PALETTE.green}>
          T = T_c
        </text>

        {/* Curves */}
        <path d={becCurves.fracPath} fill="none" stroke={PALETTE.blue} strokeWidth="2.3" />
        <path d={becCurves.muPath} fill="none" stroke={PALETTE.red} strokeWidth="2" strokeDasharray="5 3" />

        {/* Current T/T_c line & markers */}
        <line x1={mapTR(tRatio)} y1={becBox.y0} x2={mapTR(tRatio)} y2={becBox.y1} stroke={PALETTE.ink} strokeWidth="1" strokeDasharray="2 2" opacity="0.55" />
        <circle cx={mapTR(tRatio)} cy={mapFrac(condensateFrac)} r="4.8" fill={PALETTE.blue} stroke={PALETTE.bg} strokeWidth="1.4" />
        <circle cx={mapTR(tRatio)} cy={mapNegMu(-exactMuBE)} r="4.2" fill={PALETTE.red} stroke={PALETTE.bg} strokeWidth="1.3" />

        <text x={becBox.x0 - 5} y={becBox.y1 + 3} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>0</text>
        <text x={becBox.x0 - 5} y={mapFrac(1.0) + 3} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.blue}>1.0</text>
        <text x={becBox.x0} y={becBox.y1 + 14} fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>0.2</text>
        <text x={mapTR(1.0)} y={becBox.y1 + 14} textAnchor="middle" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.green}>1.0</text>
        <text x={becBox.x1} y={becBox.y1 + 14} textAnchor="end" fontSize="9.5" fontFamily={MONO_FONT} fill={PALETTE.muted}>2.2 (T/T_c)</text>

        <g transform="translate(368, 284)">
          <line x1="0" y1="0" x2="14" y2="0" stroke={PALETTE.blue} strokeWidth="2.3" />
          <text x="18" y="3" fontSize="9.5" fill={PALETTE.blue}>凝聚分数 N₀/N</text>
          <line x1="112" y1="0" x2="126" y2="0" stroke={PALETTE.red} strokeWidth="2" strokeDasharray="4 2" />
          <text x="130" y="3" fontSize="9.5" fill={PALETTE.red}>−μ_BE/(k_B T_c) (T≤T_c 钉扎0)</text>
        </g>
      </svg>
    </LabShell>
  );
}

// ============================================================================
// EXPORT REGISTRY (Modules 1–3, 9 Labs)
// ============================================================================

export const YAU_LABS_PART1: Record<string, ComponentType<LabWidgetProps>> = {
  'yau-kepler': YauKeplerLab,
  'yau-poincare': YauPoincareLab,
  'yau-poinsot': YauPoinsotLab,
  'yau-images': YauImagesLab,
  'yau-multipole': YauMultipoleLab,
  'yau-radiation': YauRadiationLab,
  'yau-partition': YauPartitionLab,
  'yau-ising': YauIsingLab,
  'yau-quantum-gas': YauQuantumGasLab,
};
