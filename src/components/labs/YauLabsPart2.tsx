import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { LabShell } from './LabShell';

export interface LabWidgetProps {
  onJumpToExam?: (problemId: string) => void;
}

const PAL = {
  paper: '#F8F6F1',
  paperAlt: '#F0ECE2',
  ink: '#1C1B18',
  blue: '#265C8F',
  rust: '#B84A27',
  green: '#2E6F40',
  muted: '#6B655B',
  grid: '#DED8CA',
  border: '#C9C2B3',
  amber: '#9A6B16',
} as const;

const FONT_MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace";
const FONT_SANS = "'Noto Sans SC', system-ui, -apple-system, sans-serif";

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function fmt(v: number, digits = 2): string {
  if (!Number.isFinite(v)) return '∞';
  const cleaned = Math.abs(v) < 1e-10 ? 0 : v;
  return cleaned.toFixed(digits);
}

function fmtSigned(v: number, digits = 2): string {
  const cleaned = Math.abs(v) < 1e-10 ? 0 : v;
  return `${cleaned >= 0 ? '+' : ''}${cleaned.toFixed(digits)}`;
}

/* ============================================================================
 * Pure TypeScript Numerical Physics Kernels
 * ============================================================================ */

/** In-place radix-2 Cooley-Tukey FFT (N must be a power of 2). */
function fftRadix2(re: Float64Array, im: Float64Array, invert: boolean): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    while ((j & bit) !== 0) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const ang = ((invert ? 2 : -2) * Math.PI) / len;
    const wLenRe = Math.cos(ang);
    const wLenIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const vRe = re[i + j + half] * wRe - im[i + j + half] * wIm;
        const vIm = re[i + j + half] * wIm + im[i + j + half] * wRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const nextWRe = wRe * wLenRe - wIm * wLenIm;
        wIm = wRe * wLenIm + wIm * wLenRe;
        wRe = nextWRe;
      }
    }
  }
  if (invert) {
    const invN = 1 / n;
    for (let i = 0; i < n; i++) {
      re[i] *= invN;
      im[i] *= invN;
    }
  }
}

/** Deterministic PRNG (Mulberry32) for reproducible importance-sampled orbitals. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Generate a smooth sinusoidal SVG path for photon wavy propagators. */
function buildWavyPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  amplitude = 5.5,
  cycles = 5
): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1e-4) return `M ${x1} ${y1}`;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const steps = Math.max(24, Math.round(cycles * 12));
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const s = t * len;
    const off = Math.sin(t * cycles * 2 * Math.PI) * amplitude * Math.sin(Math.PI * clamp(t * 8, 0, 1)) * Math.sin(Math.PI * clamp((1 - t) * 8, 0, 1));
    const px = x1 + ux * s + nx * off;
    const py = y1 + uy * s + ny * off;
    pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
  }
  return pts.join(' ');
}

/** Generate a wavy photon arc between two points with perpendicular sag. */
function buildWavyArcPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  sag: number,
  amplitude = 4.5,
  cycles = 6
): string {
  const mx = 0.5 * (x1 + x2);
  const my = 0.5 * (y1 + y2);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const cx = mx + nx * sag;
  const cy = my + ny * sag;
  const steps = Math.max(36, Math.round(cycles * 14));
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const omt = 1 - t;
    const bx = omt * omt * x1 + 2 * omt * t * cx + t * t * x2;
    const by = omt * omt * y1 + 2 * omt * t * cy + t * t * y2;
    const tx = 2 * omt * (cx - x1) + 2 * t * (x2 - cx);
    const ty = 2 * omt * (cy - y1) + 2 * t * (y2 - cy);
    const tLen = Math.hypot(tx, ty) || 1;
    const lnx = -ty / tLen;
    const lny = tx / tLen;
    const env = Math.sin(Math.PI * clamp(t * 9, 0, 1)) * Math.sin(Math.PI * clamp((1 - t) * 9, 0, 1));
    const off = Math.sin(t * cycles * 2 * Math.PI) * amplitude * env;
    pts.push(`${i === 0 ? 'M' : 'L'} ${(bx + lnx * off).toFixed(1)} ${(by + lny * off).toFixed(1)}`);
  }
  return pts.join(' ');
}

/* ============================================================================
 * LAB 1: yau-wavepacket — 1D Split-Step Fourier Wave-Packet Propagator
 * ============================================================================ */

type WavePreset = 'free' | 'step' | 'barrier' | 'double-delta';

const WP_N = 128;
const WP_L = 28.0;
const WP_DX = WP_L / WP_N;
const WP_DT = 0.014;
const WP_X0 = -6.8;
const WP_SIGMA0 = 1.15;
const WP_TMAX = 5.4;

function buildWavePotential(preset: WavePreset, v0: number): Float64Array {
  const V = new Float64Array(WP_N);
  for (let i = 0; i < WP_N; i++) {
    const x = -WP_L / 2 + i * WP_DX;
    if (preset === 'free') {
      V[i] = 0;
    } else if (preset === 'step') {
      // Smoothly drop off near the far right boundary to avoid periodic wrap artifact
      V[i] = x >= 0 && x < 11.2 ? v0 : 0;
    } else if (preset === 'barrier') {
      V[i] = x >= -0.2 && x <= 1.3 ? v0 : 0;
    } else {
      // Double narrow delta-like barriers at x = -1.2 and x = +1.2
      const g1 = Math.exp(-Math.pow((x + 1.2) / 0.24, 2));
      const g2 = Math.exp(-Math.pow((x - 1.2) / 0.24, 2));
      V[i] = 1.35 * v0 * (g1 + g2);
    }
  }
  return V;
}

interface WaveSimState {
  re: Float64Array;
  im: Float64Array;
  t: number;
}

function createInitialWave(k0: number): WaveSimState {
  const re = new Float64Array(WP_N);
  const im = new Float64Array(WP_N);
  let normSq = 0;
  for (let i = 0; i < WP_N; i++) {
    const x = -WP_L / 2 + i * WP_DX;
    const env = Math.exp(-Math.pow(x - WP_X0, 2) / (4 * WP_SIGMA0 * WP_SIGMA0));
    const phase = k0 * x;
    re[i] = env * Math.cos(phase);
    im[i] = env * Math.sin(phase);
    normSq += (re[i] * re[i] + im[i] * im[i]) * WP_DX;
  }
  const invNorm = 1 / Math.sqrt(normSq);
  for (let i = 0; i < WP_N; i++) {
    re[i] *= invNorm;
    im[i] *= invNorm;
  }
  return { re, im, t: 0 };
}

function YauWavePacketLab({ onJumpToExam }: LabWidgetProps) {
  const [preset, setPreset] = useState<WavePreset>('barrier');
  const [k0, setK0] = useState(3.1);
  const [v0, setV0] = useState(5.6);
  const [playing, setPlaying] = useState(true);
  const [frameTick, setFrameTick] = useState(0);

  const simRef = useRef<WaveSimState>(createInitialWave(3.1));
  const potRef = useRef<Float64Array>(buildWavePotential('barrier', 5.6));

  // Precompute FFT wavenumbers k^2/2
  const kSqHalf = useMemo(() => {
    const arr = new Float64Array(WP_N);
    for (let j = 0; j < WP_N; j++) {
      const m = j < WP_N / 2 ? j : j - WP_N;
      const k = (2 * Math.PI * m) / WP_L;
      arr[j] = 0.5 * k * k;
    }
    return arr;
  }, []);

  const resetWave = useCallback(
    (nextPreset = preset, nextK0 = k0, nextV0 = v0) => {
      potRef.current = buildWavePotential(nextPreset, nextV0);
      simRef.current = createInitialWave(nextK0);
      setFrameTick((c) => c + 1);
    },
    [preset, k0, v0]
  );

  // Re-initialize cleanly when preset or momentum changes
  useEffect(() => {
    potRef.current = buildWavePotential(preset, v0);
    simRef.current = createInitialWave(k0);
    setFrameTick((c) => c + 1);
  }, [preset, k0, v0]);

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    const stepOnce = () => {
      const st = simRef.current;
      const V = potRef.current;
      const { re, im } = st;
      // 2 Strang split-steps per frame
      for (let sub = 0; sub < 2; sub++) {
        // Half-step potential
        for (let i = 0; i < WP_N; i++) {
          const ang = -0.5 * V[i] * WP_DT;
          const c = Math.cos(ang);
          const s = Math.sin(ang);
          const nr = re[i] * c - im[i] * s;
          const ni = re[i] * s + im[i] * c;
          re[i] = nr;
          im[i] = ni;
        }
        // Forward FFT -> kinetic step -> Inverse FFT
        fftRadix2(re, im, false);
        for (let j = 0; j < WP_N; j++) {
          const ang = -kSqHalf[j] * WP_DT;
          const c = Math.cos(ang);
          const s = Math.sin(ang);
          const nr = re[j] * c - im[j] * s;
          const ni = re[j] * s + im[j] * c;
          re[j] = nr;
          im[j] = ni;
        }
        fftRadix2(re, im, true);
        // Half-step potential
        for (let i = 0; i < WP_N; i++) {
          const ang = -0.5 * V[i] * WP_DT;
          const c = Math.cos(ang);
          const s = Math.sin(ang);
          const nr = re[i] * c - im[i] * s;
          const ni = re[i] * s + im[i] * c;
          re[i] = nr;
          im[i] = ni;
        }
        st.t += WP_DT;
      }
      if (st.t >= WP_TMAX) {
        simRef.current = createInitialWave(k0);
      }
      setFrameTick((c) => (c + 1) % 1000000);
      rafId = window.requestAnimationFrame(stepOnce);
    };
    rafId = window.requestAnimationFrame(stepOnce);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [playing, kSqHalf, k0]);

  const handleReset = () => {
    setPreset('barrier');
    setK0(3.1);
    setV0(5.6);
    setPlaying(true);
    resetWave('barrier', 3.1, 5.6);
  };

  // Compute live observables from current grid state
  const metrics = useMemo(() => {
    void frameTick;
    const { re, im, t } = simRef.current;
    const V = potRef.current;
    const prob = new Float64Array(WP_N);
    let norm = 0;
    let meanX = 0;
    let meanX2 = 0;
    let probLeft = 0;
    let probRight = 0;
    const splitRight = preset === 'barrier' ? 1.3 : preset === 'double-delta' ? 1.65 : 0.0;
    const splitLeft = preset === 'barrier' ? -0.2 : preset === 'double-delta' ? -1.65 : 0.0;

    for (let i = 0; i < WP_N; i++) {
      const x = -WP_L / 2 + i * WP_DX;
      const p = re[i] * re[i] + im[i] * im[i];
      prob[i] = p;
      const w = p * WP_DX;
      norm += w;
      meanX += x * w;
      meanX2 += x * x * w;
      if (x < splitLeft) probLeft += w;
      if (x > splitRight) probRight += w;
    }
    const sigmaX = Math.sqrt(Math.max(0, meanX2 - meanX * meanX));
    const E0 = 0.5 * k0 * k0;
    return { prob, re, V, t, norm, meanX, sigmaX, T: probRight, R: probLeft, E0 };
  }, [frameTick, preset, k0]);

  // SVG layout
  const W = 660;
  const H = 290;
  const padL = 46;
  const padR = 46;
  const padT = 26;
  const padB = 36;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const xMin = -12.5;
  const xMax = 12.5;
  const pMax = 0.45;
  const vMax = 14.0;

  const sx = (x: number) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
  const syP = (p: number) => padT + plotH - clamp(p / pMax, 0, 1.05) * plotH;
  const syV = (v: number) => padT + plotH - clamp(v / vMax, 0, 1.02) * plotH;

  let probPath = '';
  let probArea = '';
  let reWavePath = '';
  let potPath = '';
  let potArea = '';
  let started = false;
  let firstX = 0;
  let lastX = 0;

  for (let i = 0; i < WP_N; i++) {
    const x = -WP_L / 2 + i * WP_DX;
    if (x < xMin || x > xMax) continue;
    const px = sx(x);
    const py = syP(metrics.prob[i]);
    const ry = padT + plotH - 0.16 * plotH - clamp(metrics.re[i], -0.8, 0.8) * 0.16 * plotH;
    const vy = syV(metrics.V[i]);
    if (!started) {
      started = true;
      firstX = px;
      probPath = `M ${px.toFixed(1)} ${py.toFixed(1)}`;
      reWavePath = `M ${px.toFixed(1)} ${ry.toFixed(1)}`;
      potPath = `M ${px.toFixed(1)} ${vy.toFixed(1)}`;
    } else {
      probPath += ` L ${px.toFixed(1)} ${py.toFixed(1)}`;
      reWavePath += ` L ${px.toFixed(1)} ${ry.toFixed(1)}`;
      potPath += ` L ${px.toFixed(1)} ${vy.toFixed(1)}`;
    }
    lastX = px;
  }
  const baseY = padT + plotH;
  probArea = `${probPath} L ${lastX.toFixed(1)} ${baseY} L ${firstX.toFixed(1)} ${baseY} Z`;
  potArea = `${potPath} L ${lastX.toFixed(1)} ${baseY} L ${firstX.toFixed(1)} ${baseY} Z`;

  const presetLabelMap: Record<WavePreset, string> = {
    free: '自由波包展宽',
    step: '阶跃势反射',
    barrier: '方势垒隧穿',
    'double-delta': '双 δ 共振隧穿',
  };

  const stateSummary = `模式: ${presetLabelMap[preset]} | t = ${fmt(metrics.t, 2)} | ⟨x⟩ = ${fmtSigned(metrics.meanX, 2)} | σ_x = ${fmt(metrics.sigmaX, 2)} | 透射 T = ${(metrics.T * 100).toFixed(1)}% | 反射 R = ${(metrics.R * 100).toFixed(1)}%`;

  const equations = [
    `$\\mathrm{i}\\partial_t \\psi(x,t) = \\left(-\\frac{1}{2}\\partial_x^2 + V(x)\\right)\\psi(x,t) \\;\\;(\\hbar=m=1)$`,
    `$E_0 = \\frac{k_0^2}{2} = ${fmt(metrics.E0, 2)},\\quad V_0 = ${fmt(v0, 2)},\\quad \\langle x\\rangle = ${fmtSigned(metrics.meanX, 2)},\\quad \\sigma_x = ${fmt(metrics.sigmaX, 2)}$`,
    `$T = \\int_{x > x_R} |\\psi|^2\\,\\mathrm{d}x = ${(metrics.T * 100).toFixed(1)}\\%,\\quad R = \\int_{x < x_L} |\\psi|^2\\,\\mathrm{d}x = ${(metrics.R * 100).toFixed(1)}\\%,\\quad \\|\\psi\\|^2 = ${fmt(metrics.norm, 3)}$`,
  ];

  const controls = (
    <>
      <div style={{ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', justifyContent: 'space-between' }}>
        <div className="btn-group" style={{ flexWrap: 'wrap', gap: 6 }}>
          {(['free', 'step', 'barrier', 'double-delta'] as WavePreset[]).map((p) => (
            <button
              key={p}
              type="button"
              className={`btn btn--xs ${preset === p ? 'btn--primary' : 'btn--secondary'}`}
              onClick={() => setPreset(p)}
            >
              {presetLabelMap[p]}
            </button>
          ))}
        </div>
        <div className="btn-group" style={{ gap: 6 }}>
          <button
            type="button"
            className="btn btn--xs btn--accent-outline"
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
            <span>{playing ? '暂停' : '播放'}</span>
          </button>
          <button
            type="button"
            className="btn btn--xs btn--ghost"
            onClick={() => resetWave(preset, k0, v0)}
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>重发波包</span>
          </button>
        </div>
      </div>
      <label className="lab-slider">
        <div className="lab-slider__top">
          <span>入射动量 k₀（动能 E₀ = k₀²/2 = {fmt(0.5 * k0 * k0, 2)}）</span>
          <span className="lab-slider__val">{fmt(k0, 2)}</span>
        </div>
        <input
          type="range"
          min={1.2}
          max={4.8}
          step={0.1}
          value={k0}
          onChange={(e) => setK0(parseFloat(e.target.value))}
        />
      </label>
      <label className="lab-slider">
        <div className="lab-slider__top">
          <span>势垒高度 V₀（经典禁戒阈值 E₀ &lt; V₀）</span>
          <span className="lab-slider__val">{fmt(v0, 2)}</span>
        </div>
        <input
          type="range"
          min={0.5}
          max={11.5}
          step={0.25}
          value={v0}
          onChange={(e) => setV0(parseFloat(e.target.value))}
        />
      </label>
    </>
  );

  return (
    <LabShell
      labId="yau-wavepacket"
      title="一维量子波包演化器（Split-Step FFT）"
      subtitle={"在 $N=128$ 网格上用二阶 Strang 分步傅里叶变换（纯 TS Radix-2 FFT）实时求解含时薛定谔方程，观察展宽、阶跃反射、势垒隧穿与双 $\\delta$ 共振。"}
      moduleTag="模块 4 · 量子力学"
      prediction={{
        question: '当能量 $E_0 = k_0^2/2$ 严格大于阶跃势高度 $V_0$（经典粒子应 $100\\%$ 越过台阶）时，量子波包撞击阶跃势会发生什么？',
        options: [
          '与经典力学相同：反射率 $R = 0$，波包全部透射过去',
          '仍有非零反射波包（$R > 0$），因台阶两侧波数 $k_1 \\neq k_2$ 引起波阻抗失配',
          '波包被完全反射（$R = 1$），因为势能存在不连续跳变',
          '波包会在台阶处停止运动并形成束缚态',
        ],
        correctIndex: 1,
        explanation:
          '量子力学中即便 $E_0 > V_0$，由于台阶两侧波数 $k_1=\\sqrt{2E_0}$ 与 $k_2=\\sqrt{2(E_0-V_0)}$ 不同，波函数及其导数连续条件强制给出非零反射系数 $R = \\left(\\frac{k_1-k_2}{k_1+k_2}\\right)^2 > 0$。',
      }}
      experimentPrompt="切换到「阶跃势反射」并调节 $k_0$ 使 $E_0 > V_0$，观察向左弹回的反射子波；再切换到「方势垒隧穿」将 $V_0$ 调至高于 $E_0$，以及在「双 δ 共振隧穿」中扫描 $k_0$ 寻找共振透射极大！"
      equations={equations}
      stateSummary={stateSummary}
      examProblemId="yau-w-22-1"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={controls}
    >
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxWidth: 680 }} role="img" aria-label="一维量子波包演化图">
        <rect x={0} y={0} width={W} height={H} fill={PAL.paper} />
        {/* Grid lines */}
        {[-10, -5, 0, 5, 10].map((xg) => (
          <g key={xg}>
            <line x1={sx(xg)} y1={padT} x2={sx(xg)} y2={baseY} stroke={PAL.grid} strokeDasharray={xg === 0 ? '3 3' : undefined} />
            <text x={sx(xg)} y={baseY + 15} textAnchor="middle" fontSize={10} fontFamily={FONT_MONO} fill={PAL.muted}>
              {xg}
            </text>
          </g>
        ))}
        {[0, 0.15, 0.3, 0.45].map((pg) => (
          <g key={pg}>
            <line x1={padL} y1={syP(pg)} x2={W - padR} y2={syP(pg)} stroke={PAL.grid} strokeOpacity={0.7} />
            <text x={padL - 6} y={syP(pg) + 3} textAnchor="end" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.blue}>
              {pg.toFixed(2)}
            </text>
          </g>
        ))}
        {/* Right axis ticks for V(x) */}
        {[0, 4, 8, 12].map((vg) => (
          <text key={vg} x={W - padR + 6} y={syV(vg) + 3} textAnchor="start" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.rust}>
            {vg}
          </text>
        ))}

        {/* Incident energy reference line */}
        <line
          x1={padL}
          y1={syV(metrics.E0)}
          x2={W - padR}
          y2={syV(metrics.E0)}
          stroke={PAL.green}
          strokeWidth={1.2}
          strokeDasharray="5 4"
        />
        <text x={W - padR - 4} y={syV(metrics.E0) - 4} textAnchor="end" fontSize={10} fontFamily={FONT_MONO} fill={PAL.green}>
          E₀ = {fmt(metrics.E0, 2)}
        </text>

        {/* Potential profile */}
        {preset !== 'free' && (
          <>
            <path d={potArea} fill={PAL.rust} fillOpacity={0.14} />
            <path d={potPath} fill="none" stroke={PAL.rust} strokeWidth={1.8} />
          </>
        )}

        {/* Real part subtle oscillation */}
        <path d={reWavePath} fill="none" stroke={PAL.blue} strokeOpacity={0.28} strokeWidth={1} />

        {/* Probability density |psi(x,t)|^2 */}
        <path d={probArea} fill={PAL.blue} fillOpacity={0.22} />
        <path d={probPath} fill="none" stroke={PAL.blue} strokeWidth={2.2} />

        {/* Mean position <x> marker */}
        {metrics.meanX >= xMin && metrics.meanX <= xMax && (
          <g>
            <line x1={sx(metrics.meanX)} y1={padT} x2={sx(metrics.meanX)} y2={baseY} stroke={PAL.ink} strokeWidth={1.1} strokeDasharray="2 3" />
            <circle cx={sx(metrics.meanX)} cy={baseY} r={3.5} fill={PAL.ink} />
            <text x={sx(metrics.meanX)} y={padT - 6} textAnchor="middle" fontSize={10} fontFamily={FONT_MONO} fill={PAL.ink}>
              ⟨x⟩={fmt(metrics.meanX, 1)}
            </text>
          </g>
        )}

        {/* Frame border & axis labels */}
        <rect x={padL} y={padT} width={plotW} height={plotH} fill="none" stroke={PAL.border} strokeWidth={1.2} />
        <text x={padL + plotW / 2} y={H - 5} textAnchor="middle" fontSize={10.5} fontFamily={FONT_SANS} fill={PAL.ink}>
          位置 x（无量纲自然单位 ℏ = m = 1）
        </text>
        <text x={14} y={padT + plotH / 2} textAnchor="middle" fontSize={10} fontFamily={FONT_MONO} fill={PAL.blue} transform={`rotate(-90 14 ${padT + plotH / 2})`}>
          |ψ(x,t)|²
        </text>
        <text x={W - 12} y={padT + plotH / 2} textAnchor="middle" fontSize={10} fontFamily={FONT_MONO} fill={PAL.rust} transform={`rotate(90 ${W - 12} ${padT + plotH / 2})`}>
          V(x)
        </text>

        {/* Legend pills */}
        <g transform={`translate(${padL + 8}, ${padT + 8})`}>
          <rect x={0} y={0} width={220} height={22} rx={3} fill={PAL.paper} fillOpacity={0.9} stroke={PAL.grid} />
          <line x1={8} y1={11} x2={22} y2={11} stroke={PAL.blue} strokeWidth={2.2} />
          <text x={26} y={14.5} fontSize={10} fontFamily={FONT_MONO} fill={PAL.ink}>|ψ|²</text>
          <line x1={62} y1={11} x2={76} y2={11} stroke={PAL.rust} strokeWidth={1.8} />
          <text x={80} y={14.5} fontSize={10} fontFamily={FONT_MONO} fill={PAL.ink}>V(x)</text>
          <text x={122} y={14.5} fontSize={10} fontFamily={FONT_MONO} fill={PAL.green}>
            T={(metrics.T * 100).toFixed(0)}% R={(metrics.R * 100).toFixed(0)}%
          </text>
        </g>
      </svg>
    </LabShell>
  );
}

/* ============================================================================
 * LAB 2: yau-hydrogen — 3D Hydrogen Orbitals |psi_{nlm}|^2 Viewer
 * ============================================================================ */

interface OrbitalSpec {
  id: string;
  label: string;
  n: number;
  l: number;
  m: number;
  rMax: number;
  radialNodes: number[];
  nameZh: string;
}

const HYDROGEN_ORBITALS: OrbitalSpec[] = [
  { id: '100', label: '(1,0,0) 1s', n: 1, l: 0, m: 0, rMax: 10, radialNodes: [], nameZh: '球对称基态，无节面' },
  { id: '200', label: '(2,0,0) 2s', n: 2, l: 0, m: 0, rMax: 18, radialNodes: [2.0], nameZh: '1 个球形径向节面 r = 2a₀' },
  { id: '210', label: '(2,1,0) 2p_z', n: 2, l: 1, m: 0, rMax: 18, radialNodes: [], nameZh: '1 个赤道角节面 z = 0' },
  { id: '211', label: '(2,1,1) 2p_x', n: 2, l: 1, m: 1, rMax: 18, radialNodes: [], nameZh: '1 个角节面 x = 0（实轨道）' },
  { id: '300', label: '(3,0,0) 3s', n: 3, l: 0, m: 0, rMax: 28, radialNodes: [1.9019, 7.0981], nameZh: '2 个同心球形径向节面' },
  { id: '310', label: '(3,1,0) 3p_z', n: 3, l: 1, m: 0, rMax: 28, radialNodes: [6.0], nameZh: '1 径向节面 + 1 角节面' },
  { id: '320', label: '(3,2,0) 3d_{z²}', n: 3, l: 2, m: 0, rMax: 28, radialNodes: [], nameZh: '2 个锥形角节面 3cos²θ=1' },
  { id: '321', label: '(3,2,1) 3d_{xz}', n: 3, l: 2, m: 1, rMax: 28, radialNodes: [], nameZh: '2 个正交角节面 x=0, z=0' },
];

function radialR(n: number, l: number, r: number): number {
  if (n === 1 && l === 0) return 2 * Math.exp(-r);
  if (n === 2 && l === 0) return (1 / Math.SQRT2) * (1 - 0.5 * r) * Math.exp(-0.5 * r);
  if (n === 2 && l === 1) return (1 / (2 * Math.sqrt(6))) * r * Math.exp(-0.5 * r);
  if (n === 3 && l === 0) return (2 / (3 * Math.sqrt(3))) * (1 - (2 / 3) * r + (2 / 27) * r * r) * Math.exp(-r / 3);
  if (n === 3 && l === 1) return (8 / (27 * Math.sqrt(6))) * (1 - r / 6) * r * Math.exp(-r / 3);
  if (n === 3 && l === 2) return (4 / (81 * Math.sqrt(30))) * r * r * Math.exp(-r / 3);
  return 0;
}

function angularRealY(l: number, m: number, cosT: number, sinT: number, phi: number): number {
  if (l === 0 && m === 0) return 0.28209479;
  if (l === 1 && m === 0) return 0.48860251 * cosT;
  if (l === 1 && m === 1) return 0.48860251 * sinT * Math.cos(phi);
  if (l === 2 && m === 0) return 0.31539157 * (3 * cosT * cosT - 1);
  if (l === 2 && m === 1) return 1.09254843 * sinT * cosT * Math.cos(phi);
  return 0;
}

interface CloudPoint {
  x: number;
  y: number;
  z: number;
  pos: boolean;
}

function sampleHydrogenCloud(spec: OrbitalSpec, targetCount = 460): CloudPoint[] {
  const rng = mulberry32(spec.n * 1009 + spec.l * 131 + spec.m * 37 + 7);
  const { n, l, m, rMax } = spec;
  // Estimate maximum of r^2 |R(r)|^2 * |Y|^2 on a coarse grid for rejection sampling
  let maxVal = 0;
  for (let ir = 1; ir <= 120; ir++) {
    const r = (ir / 120) * rMax;
    const R = radialR(n, l, r);
    const pr = r * r * R * R;
    if (pr > maxVal) maxVal = pr;
  }
  const yPeak = l === 0 ? 0.2821 : l === 1 ? 0.4886 : m === 0 ? 0.6308 : 0.5463;
  const envelope = maxVal * yPeak * yPeak * 1.08;

  const pts: CloudPoint[] = [];
  let guard = 0;
  while (pts.length < targetCount && guard < 120000) {
    guard++;
    const r = rng() * rMax;
    const cosT = 2 * rng() - 1;
    const sinT = Math.sqrt(Math.max(0, 1 - cosT * cosT));
    const phi = rng() * 2 * Math.PI;
    const R = radialR(n, l, r);
    const Y = angularRealY(l, m, cosT, sinT, phi);
    const psi = R * Y;
    const weight = r * r * psi * psi;
    if (rng() * envelope <= weight) {
      pts.push({
        x: r * sinT * Math.cos(phi),
        y: r * sinT * Math.sin(phi),
        z: r * cosT,
        pos: psi >= 0,
      });
    }
  }
  return pts;
}

function YauHydrogenLab({ onJumpToExam }: LabWidgetProps) {
  const [orbId, setOrbId] = useState<string>('310');
  const [azimDeg, setAzimDeg] = useState<number>(38);

  const spec = useMemo(
    () => HYDROGEN_ORBITALS.find((o) => o.id === orbId) ?? HYDROGEN_ORBITALS[0],
    [orbId]
  );

  const cloud = useMemo(() => sampleHydrogenCloud(spec, 460), [spec]);

  const handleReset = () => {
    setOrbId('310');
    setAzimDeg(38);
  };

  // Project 3D cloud to left panel (310x300)
  const projected = useMemo(() => {
    const az = (azimDeg * Math.PI) / 180;
    const el = (22 * Math.PI) / 180;
    const ca = Math.cos(az);
    const sa = Math.sin(az);
    const ce = Math.cos(el);
    const se = Math.sin(el);
    const scale = 112 / (spec.rMax * 0.72);
    const cx = 160;
    const cy = 152;
    const proj = cloud.map((p) => {
      const xr = p.x * ca - p.y * sa;
      const yr = p.x * sa + p.y * ca;
      const zr = p.z;
      const sy = zr * ce - yr * se;
      const depth = yr * ce + zr * se;
      return {
        px: cx + xr * scale,
        py: cy - sy * scale,
        depth,
        pos: p.pos,
      };
    });
    proj.sort((a, b) => a.depth - b.depth);
    return proj;
  }, [cloud, azimDeg, spec.rMax]);

  // Radial probability density P_{nl}(r) = r^2 |R_{nl}(r)|^2
  const radialPlot = useMemo(() => {
    const N = 140;
    const xs: number[] = [];
    const ys: number[] = [];
    let yMax = 0;
    for (let i = 0; i <= N; i++) {
      const r = (i / N) * spec.rMax;
      const R = radialR(spec.n, spec.l, r);
      const p = r * r * R * R;
      xs.push(r);
      ys.push(p);
      if (p > yMax) yMax = p;
    }
    return { xs, ys, yMax: yMax * 1.15 };
  }, [spec]);

  const meanR = 0.5 * (3 * spec.n * spec.n - spec.l * (spec.l + 1));
  const radialNodeCount = spec.n - spec.l - 1;
  const energyEv = -13.6 / (spec.n * spec.n);

  // Right panel coordinates
  const W = 680;
  const H = 304;
  const rPadL = 362;
  const rPadR = 22;
  const rPadT = 36;
  const rPadB = 42;
  const rPlotW = W - rPadL - rPadR;
  const rPlotH = H - rPadT - rPadB;
  const rx = (r: number) => rPadL + (r / spec.rMax) * rPlotW;
  const ry = (p: number) => rPadT + rPlotH - (p / radialPlot.yMax) * rPlotH;

  const radPath = radialPlot.xs
    .map((r, idx) => `${idx === 0 ? 'M' : 'L'} ${rx(r).toFixed(1)} ${ry(radialPlot.ys[idx]).toFixed(1)}`)
    .join(' ');
  const radArea = `${radPath} L ${rx(spec.rMax).toFixed(1)} ${(rPadT + rPlotH).toFixed(1)} L ${rx(0).toFixed(1)} ${(rPadT + rPlotH).toFixed(1)} Z`;

  // Axes for 3D panel
  const az = (azimDeg * Math.PI) / 180;
  const el = (22 * Math.PI) / 180;
  const projAxis = (ax: number, ay: number, azz: number) => {
    const xr = ax * Math.cos(az) - ay * Math.sin(az);
    const yr = ax * Math.sin(az) + ay * Math.cos(az);
    const sy = azz * Math.cos(el) - yr * Math.sin(el);
    return { x: 160 + xr * 112, y: 152 - sy * 112 };
  };
  const axX = projAxis(1, 0, 0);
  const axY = projAxis(0, 1, 0);
  const axZ = projAxis(0, 0, 1);

  const stateSummary = `轨道 (${spec.n},${spec.l},${spec.m}) | 径向节面 n-l-1 = ${radialNodeCount} | 角节面 l = ${spec.l} | ⟨r⟩ = ${fmt(meanR, 1)} a₀ | E_${spec.n} = ${fmt(energyEv, 2)} eV`;

  const equations = [
    `$\\psi_{${spec.n}${spec.l}${spec.m}}(r,\\theta,\\phi) = R_{${spec.n}${spec.l}}(r)\\,Y_{${spec.l}}^{${spec.m}}(\\theta,\\phi),\\quad E_${spec.n} = -\\frac{13.6\\,\\text{eV}}{${spec.n}^2} = ${fmt(energyEv, 2)}\\,\\text{eV}$`,
    `$\\text{径向节面数 } n - l - 1 = ${radialNodeCount},\\quad \\text{角节面数 } l = ${spec.l},\\quad \\langle r \\rangle = \\frac{3n^2 - l(l+1)}{2}\\,a_0 = ${fmt(meanR, 1)}\\,a_0$`,
  ];

  const controls = (
    <>
      <div style={{ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {HYDROGEN_ORBITALS.map((o) => (
          <button
            key={o.id}
            type="button"
            className={`btn btn--xs ${orbId === o.id ? 'btn--primary' : 'btn--secondary'}`}
            onClick={() => setOrbId(o.id)}
          >
            {o.label}
          </button>
        ))}
      </div>
      <label className="lab-slider" style={{ gridColumn: '1 / -1' }}>
        <div className="lab-slider__top">
          <span>三维方位观测角 φ_view（旋转观察角节面与相位符号）</span>
          <span className="lab-slider__val">{azimDeg}°</span>
        </div>
        <input
          type="range"
          min={0}
          max={360}
          step={2}
          value={azimDeg}
          onChange={(e) => setAzimDeg(parseInt(e.target.value, 10))}
        />
      </label>
    </>
  );

  return (
    <LabShell
      labId="yau-hydrogen"
      title="氢原子三维轨道 |ψ_nlm|² 与径向概率分布"
      subtitle="左图展示精确重要性采样的 2.5D 概率云（蓝/砖红区分波函数正负相位），右图绘制精确径向概率密度 $P_{nl}(r)=r^2|R_{nl}(r)|^2$ 与 $n-l-1$ 个径向节点。"
      moduleTag="模块 4 · 量子力学"
      prediction={{
        question: '在同一能级 $n=2$ 下，比较 $2s\\,(2,0,0)$ 与 $2p\\,(2,1,0)$ 轨道：哪一个具有**更多径向节面**且平均半径 $\\langle r \\rangle$ **更大**？',
        options: [
          '$2p$ 轨道角动量更大，离心力把电子甩得更远，因此 $2p$ 的 $\\langle r\\rangle$ 更大',
          '$2s$ 轨道有 $1$ 个径向节面且 $\\langle r\\rangle_{2s} = 6a_0 > \\langle r\\rangle_{2p} = 5a_0$',
          '$2s$ 与 $2p$ 能量简并，所以平均半径完全相等',
          '$2s$ 无节面，$2p$ 有 $1$ 个径向节面',
        ],
        correctIndex: 1,
        explanation:
          '氢原子精确期望值 $\\langle r\\rangle_{nl}=\\frac{1}{2}[3n^2 - l(l+1)]a_0$ 随角量子数 $l$ 增大而**减小**（$2s$ 为 $6a_0$，$2p$ 为 $5a_0$）！同时 $2s$ 的径向节面数 $n-l-1=1$（位于 $r=2a_0$），而 $2p$ 无径向节面、只有 $l=1$ 个角节面。',
      }}
      experimentPrompt={"先依次点击 `(2,0,0) 2s` 与 `(2,1,0) 2p_z` 对比 $\\langle r\\rangle$ 虚线位置与径向节点；再切换 `(3,0,0)`、`(3,1,0)`、`(3,2,0)` 并拖动方位角，验证总节面数恒为 $n-1$！"}
      equations={equations}
      stateSummary={stateSummary}
      examProblemId="yau-w-23-2"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={controls}
    >
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxWidth: 680 }} role="img" aria-label="氢原子轨道三维概率云与径向分布">
        <rect x={0} y={0} width={W} height={H} fill={PAL.paper} />

        {/* Left 2.5D Panel */}
        <rect x={12} y={14} width={296} height={276} fill={PAL.paperAlt} fillOpacity={0.45} stroke={PAL.border} rx={3} />
        <text x={22} y={32} fontSize={11} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
          三维概率云 |ψ_{spec.n}{spec.l}{spec.m}|²
        </text>
        <text x={298} y={32} textAnchor="end" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.muted}>
          {spec.nameZh}
        </text>

        {/* 3D coordinate axes */}
        <line x1={160} y1={152} x2={axX.x} y2={axX.y} stroke={PAL.muted} strokeWidth={1} strokeDasharray="3 2" />
        <line x1={160} y1={152} x2={axY.x} y2={axY.y} stroke={PAL.muted} strokeWidth={1} strokeDasharray="3 2" />
        <line x1={160} y1={152} x2={axZ.x} y2={axZ.y} stroke={PAL.ink} strokeWidth={1.1} strokeDasharray="3 2" />
        <text x={axX.x + 5} y={axX.y + 3} fontSize={10} fontFamily={FONT_MONO} fill={PAL.muted}>x</text>
        <text x={axY.x + 5} y={axY.y + 3} fontSize={10} fontFamily={FONT_MONO} fill={PAL.muted}>y</text>
        <text x={axZ.x + 4} y={axZ.y - 3} fontSize={10} fontFamily={FONT_MONO} fill={PAL.ink}>z</text>

        {/* Nucleus dot */}
        <circle cx={160} cy={152} r={2.5} fill={PAL.ink} />

        {/* Importance-sampled cloud points */}
        {projected.map((pt, idx) => (
          <circle
            key={idx}
            cx={pt.px}
            cy={pt.py}
            r={2.15}
            fill={pt.pos ? PAL.blue : PAL.rust}
            fillOpacity={clamp(0.45 + (pt.depth / (spec.rMax * 1.4)) * 0.25, 0.25, 0.78)}
          />
        ))}

        {/* Phase legend */}
        <g transform="translate(20, 266)">
          <circle cx={6} cy={6} r={3.5} fill={PAL.blue} />
          <text x={14} y={10} fontSize={10} fontFamily={FONT_MONO} fill={PAL.ink}>ψ &gt; 0</text>
          <circle cx={68} cy={6} r={3.5} fill={PAL.rust} />
          <text x={76} y={10} fontSize={10} fontFamily={FONT_MONO} fill={PAL.ink}>ψ &lt; 0</text>
        </g>

        {/* Right Radial Probability Panel */}
        <text x={rPadL} y={26} fontSize={11} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
          径向概率密度 P_{spec.n}{spec.l}(r) = r²|R_{spec.n}{spec.l}(r)|²
        </text>
        <rect x={rPadL} y={rPadT} width={rPlotW} height={rPlotH} fill={PAL.paper} stroke={PAL.border} />

        {/* Radial grid */}
        {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
          const rVal = frac * spec.rMax;
          return (
            <g key={frac}>
              <line x1={rx(rVal)} y1={rPadT} x2={rx(rVal)} y2={rPadT + rPlotH} stroke={PAL.grid} />
              <text x={rx(rVal)} y={rPadT + rPlotH + 15} textAnchor="middle" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.muted}>
                {rVal.toFixed(0)}
              </text>
            </g>
          );
        })}

        {/* Area & curve */}
        <path d={radArea} fill={PAL.blue} fillOpacity={0.18} />
        <path d={radPath} fill="none" stroke={PAL.blue} strokeWidth={2.2} />

        {/* Mean radius marker */}
        <line x1={rx(meanR)} y1={rPadT} x2={rx(meanR)} y2={rPadT + rPlotH} stroke={PAL.green} strokeWidth={1.4} strokeDasharray="5 3" />
        <text x={rx(meanR) + 4} y={rPadT + 14} fontSize={10} fontFamily={FONT_MONO} fill={PAL.green}>
          ⟨r⟩={fmt(meanR, 1)}a₀
        </text>

        {/* Radial nodes */}
        {spec.radialNodes.map((rn, idx) => (
          <g key={idx}>
            <line x1={rx(rn)} y1={rPadT + rPlotH - 36} x2={rx(rn)} y2={rPadT + rPlotH} stroke={PAL.rust} strokeWidth={1.2} strokeDasharray="2 2" />
            <circle cx={rx(rn)} cy={rPadT + rPlotH} r={4.2} fill={PAL.paper} stroke={PAL.rust} strokeWidth={2} />
            <text x={rx(rn)} y={rPadT + rPlotH - 40} textAnchor="middle" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.rust}>
              节点 {fmt(rn, 1)}
            </text>
          </g>
        ))}

        <text x={rPadL + rPlotW / 2} y={H - 8} textAnchor="middle" fontSize={10.5} fontFamily={FONT_SANS} fill={PAL.ink}>
          径向距离 r / a₀（玻尔半径）
        </text>
        <text x={rPadL - 12} y={rPadT + rPlotH / 2} textAnchor="middle" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.muted} transform={`rotate(-90 ${rPadL - 12} ${rPadT + rPlotH / 2})`}>
          r²|R(r)|²
        </text>
      </svg>
    </LabShell>
  );
}

/* ============================================================================
 * LAB 3: yau-bloch — Bloch Sphere, Larmor/Rabi Precession & Stern-Gerlach
 * ============================================================================ */

type BlochMode = 'larmor' | 'rabi';
type SGAxis = 'x' | 'y' | 'z';

function rodriguesRotate(
  v: [number, number, number],
  axis: [number, number, number],
  angle: number
): [number, number, number] {
  const len = Math.hypot(axis[0], axis[1], axis[2]);
  if (len < 1e-12) return v;
  const kx = axis[0] / len;
  const ky = axis[1] / len;
  const kz = axis[2] / len;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dot = kx * v[0] + ky * v[1] + kz * v[2];
  const cx = ky * v[2] - kz * v[1];
  const cy = kz * v[0] - kx * v[2];
  const cz = kx * v[1] - ky * v[0];
  return [
    v[0] * c + cx * s + kx * dot * (1 - c),
    v[1] * c + cy * s + ky * dot * (1 - c),
    v[2] * c + cz * s + kz * dot * (1 - c),
  ];
}

function YauBlochLab({ onJumpToExam }: LabWidgetProps) {
  const [mode, setMode] = useState<BlochMode>('rabi');
  const [theta0Deg, setTheta0Deg] = useState<number>(20);
  const [phi0Deg, setPhi0Deg] = useState<number>(0);
  const [param, setParam] = useState<number>(0.6); // Detuning Delta in rabi mode, or omega0 in larmor mode
  const [sgAxis, setSgAxis] = useState<SGAxis>('z');
  const [playing, setPlaying] = useState<boolean>(true);
  const [tSim, setTSim] = useState<number>(0);

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setTSim((prev) => (prev + dt * 1.45) % (2 * Math.PI * 10));
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [playing]);

  const handleModeSwitch = (next: BlochMode) => {
    setMode(next);
    if (next === 'larmor') {
      setTheta0Deg(65);
      setParam(1.8);
    } else {
      setTheta0Deg(15);
      setParam(0.6);
    }
    setTSim(0);
  };

  const handleReset = () => {
    setMode('rabi');
    setTheta0Deg(20);
    setPhi0Deg(0);
    setParam(0.6);
    setSgAxis('z');
    setPlaying(true);
    setTSim(0);
  };

  const omegaR = 1.6;
  const omegaVec: [number, number, number] =
    mode === 'larmor' ? [0, 0, Math.max(0.3, Math.abs(param))] : [omegaR, 0, param];
  const omegaMag = Math.hypot(omegaVec[0], omegaVec[1], omegaVec[2]);

  const r0: [number, number, number] = useMemo(() => {
    const th = (theta0Deg * Math.PI) / 180;
    const ph = (phi0Deg * Math.PI) / 180;
    return [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)];
  }, [theta0Deg, phi0Deg]);

  const rNow = useMemo(
    () => rodriguesRotate(r0, omegaVec, omegaMag * tSim),
    [r0, omegaVec, omegaMag, tSim]
  );

  // Orbit loop on Bloch sphere
  const orbitPts = useMemo(() => {
    const pts: Array<[number, number, number]> = [];
    const N = 64;
    for (let i = 0; i <= N; i++) {
      pts.push(rodriguesRotate(r0, omegaVec, (i / N) * 2 * Math.PI));
    }
    return pts;
  }, [r0, omegaVec]);

  const nVec: [number, number, number] =
    sgAxis === 'x' ? [1, 0, 0] : sgAxis === 'y' ? [0, 1, 0] : [0, 0, 1];
  const expectN = nVec[0] * rNow[0] + nVec[1] * rNow[1] + nVec[2] * rNow[2];
  const pUp = clamp(0.5 * (1 + expectN), 0, 1);
  const pDown = 1 - pUp;
  const maxInversion = mode === 'rabi' ? (omegaR * omegaR) / (omegaR * omegaR + param * param) : 1;

  // 2.5D orthographic projection for Bloch sphere
  const cx = 165;
  const cy = 156;
  const R = 104;
  const proj3 = (v: [number, number, number]) => {
    // View from front-right-above: x down-left, y right, z up
    const px = cx - 0.56 * v[0] * R + 0.86 * v[1] * R;
    const py = cy + 0.34 * v[0] * R + 0.2 * v[1] * R - 0.92 * v[2] * R;
    return { x: px, y: py };
  };

  const pOrigin = { x: cx, y: cy };
  const pTip = proj3(rNow);
  const pOmega = proj3([
    (omegaVec[0] / omegaMag) * 1.18,
    (omegaVec[1] / omegaMag) * 1.18,
    (omegaVec[2] / omegaMag) * 1.18,
  ]);
  const pAxisX = proj3([1.15, 0, 0]);
  const pAxisY = proj3([0, 1.15, 0]);
  const pAxisZ = proj3([0, 0, 1.15]);
  const pAxisNZ = proj3([0, 0, -1.15]);
  const pSGPos = proj3([nVec[0] * 1.08, nVec[1] * 1.08, nVec[2] * 1.08]);
  const pSGNeg = proj3([-nVec[0] * 1.08, -nVec[1] * 1.08, -nVec[2] * 1.08]);
  const pProjOnN = proj3([nVec[0] * expectN, nVec[1] * expectN, nVec[2] * expectN]);

  const equatorPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * 2 * Math.PI;
      const p = proj3([Math.cos(a), Math.sin(a), 0]);
      pts.push(`${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, []);

  const orbitSvgPath = orbitPts
    .map((pt, i) => {
      const p = proj3(pt);
      return `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    })
    .join(' ');

  // Time trace of P(up_n) over one full period T = 2*pi / omegaMag
  const traceW = 290;
  const traceH = 104;
  const traceX0 = 362;
  const traceY0 = 166;
  const period = (2 * Math.PI) / omegaMag;
  const tracePath = useMemo(() => {
    const N = 80;
    const pts: string[] = [];
    for (let i = 0; i <= N; i++) {
      const frac = i / N;
      const rv = rodriguesRotate(r0, omegaVec, frac * 2 * Math.PI);
      const val = 0.5 * (1 + nVec[0] * rv[0] + nVec[1] * rv[1] + nVec[2] * rv[2]);
      const px = traceX0 + frac * traceW;
      const py = traceY0 + traceH - val * traceH;
      pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [r0, omegaVec, nVec]);

  const curPhaseFrac = ((omegaMag * tSim) % (2 * Math.PI)) / (2 * Math.PI);
  const curTraceX = traceX0 + curPhaseFrac * traceW;
  const curTraceY = traceY0 + traceH - pUp * traceH;

  const stateSummary = `模式: ${mode === 'larmor' ? '拉莫尔进动' : '拉比振荡'} | r = (${fmtSigned(rNow[0], 2)}, ${fmtSigned(rNow[1], 2)}, ${fmtSigned(rNow[2], 2)}) | 测量轴 ${sgAxis}̂: P(↑) = ${(pUp * 100).toFixed(1)}%, P(↓) = ${(pDown * 100).toFixed(1)}%`;

  const equations =
    mode === 'larmor'
      ? [
          `$\\frac{\\mathrm{d}\\mathbf{r}}{\\mathrm{d}t} = \\boldsymbol{\\Omega}\\times\\mathbf{r},\\quad \\boldsymbol{\\Omega} = (0, 0, ${fmt(omegaMag, 2)}),\\quad H = \\frac{\\hbar\\omega_0}{2}\\sigma_z$`,
          `$P(\\uparrow_{\\hat{${sgAxis}}}) = \\frac{1 + \\hat{${sgAxis}}\\cdot\\mathbf{r}}{2} = ${fmt(pUp, 3)},\\quad \\langle\\sigma_{${sgAxis}}\\rangle = ${fmtSigned(expectN, 3)}$`,
        ]
      : [
          `$\\boldsymbol{\\Omega}_{\\text{eff}} = (\\Omega_R, 0, \\Delta) = (${fmt(omegaR, 2)}, 0, ${fmtSigned(param, 2)}),\\quad \\Omega_{\\text{gen}} = \\sqrt{\\Omega_R^2+\\Delta^2} = ${fmt(omegaMag, 2)}$`,
          `$P(\\uparrow_{\\hat{${sgAxis}}}) = \\frac{1 + \\hat{${sgAxis}}\\cdot\\mathbf{r}}{2} = ${fmt(pUp, 3)},\\quad P_{\\text{inv,max}} = \\frac{\\Omega_R^2}{\\Omega_R^2+\\Delta^2} = ${(maxInversion * 100).toFixed(1)}\\%$`,
        ];

  const controls = (
    <>
      <div style={{ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'space-between' }}>
        <div className="btn-group" style={{ gap: 6 }}>
          <button type="button" className={`btn btn--xs ${mode === 'larmor' ? 'btn--primary' : 'btn--secondary'}`} onClick={() => handleModeSwitch('larmor')}>
            磁场拉莫尔进动
          </button>
          <button type="button" className={`btn btn--xs ${mode === 'rabi' ? 'btn--primary' : 'btn--secondary'}`} onClick={() => handleModeSwitch('rabi')}>
            共振拉比振荡
          </button>
        </div>
        <div className="btn-group" style={{ gap: 6 }}>
          {(['x', 'y', 'z'] as SGAxis[]).map((ax) => (
            <button
              key={ax}
              type="button"
              className={`btn btn--xs ${sgAxis === ax ? 'btn--accent-outline' : 'btn--ghost'}`}
              onClick={() => setSgAxis(ax)}
            >
              SG 测 {ax}̂
            </button>
          ))}
          <button type="button" className="btn btn--xs btn--secondary" onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
            <span>{playing ? '暂停' : '演化'}</span>
          </button>
        </div>
      </div>
      <label className="lab-slider">
        <div className="lab-slider__top">
          <span>初态极角 θ₀</span>
          <span className="lab-slider__val">{theta0Deg}°</span>
        </div>
        <input type="range" min={0} max={180} step={2} value={theta0Deg} onChange={(e) => setTheta0Deg(parseInt(e.target.value, 10))} />
      </label>
      <label className="lab-slider">
        <div className="lab-slider__top">
          <span>初态方位角 φ₀</span>
          <span className="lab-slider__val">{phi0Deg}°</span>
        </div>
        <input type="range" min={0} max={360} step={5} value={phi0Deg} onChange={(e) => setPhi0Deg(parseInt(e.target.value, 10))} />
      </label>
      <label className="lab-slider">
        <div className="lab-slider__top">
          <span>{mode === 'larmor' ? '磁场进动频率 ω₀' : '失谐量 Δ = ω - ω₀（Ω_R = 1.6）'}</span>
          <span className="lab-slider__val">{fmtSigned(param, 2)}</span>
        </div>
        <input
          type="range"
          min={mode === 'larmor' ? 0.5 : -3.0}
          max={mode === 'larmor' ? 3.5 : 3.0}
          step={0.1}
          value={param}
          onChange={(e) => setParam(parseFloat(e.target.value))}
        />
      </label>
    </>
  );

  return (
    <LabShell
      labId="yau-bloch"
      title="布洛赫球面、拉莫尔/拉比进动与斯特恩–格拉赫测量"
      subtitle={"可视化自旋 $1/2$ 两能级系统的 $SU(2)\\to SO(3)$ 布洛赫矢量进动，实时投影计算沿任意轴 $\\hat n$ 的斯特恩–格拉赫玻恩测量概率。"}
      moduleTag="模块 4 · 量子力学"
      prediction={{
        question: '在共振拉比振荡（初态 $|0\\rangle$，驱动场沿 $\\hat x$）中，若驱动频率存在失谐 $\\Delta \\neq 0$，布洛赫矢量能否到达南极 $|1\\rangle$ 实现 $100\\%$ 粒子数反转？',
        options: [
          '可以，只是到达南极所需时间变长而已',
          '不能！有效进动轴 $\\boldsymbol{\\Omega}_{\\text{eff}}=(\\Omega_R,0,\\Delta)$ 偏离赤道面，使轨迹最高只反转至 $\\frac{\\Omega_R^2}{\\Omega_R^2+\\Delta^2} < 1$',
          '失谐越大，广义拉比频率越小，且态矢量会坍缩进球心',
          '布洛赫矢量只在赤道面内转动，与失谐无关',
        ],
        correctIndex: 1,
        explanation:
          '在旋波近似旋转系中 $\\boldsymbol{\\Omega}_{\\text{eff}}=(\\Omega_R,0,\\Delta)$。当 $\\Delta\\neq 0$ 时进动轴向上/下倾斜，从北极出发绕倾斜轴旋转的圆锥永远碰不到南极，最大反转率严格受限于洛伦兹峰 $\\Omega_R^2/(\\Omega_R^2+\\Delta^2)$，同时振荡反而变得**更快**（$\\Omega_{\\text{gen}}=\\sqrt{\\Omega_R^2+\\Delta^2}$）。',
      }}
      experimentPrompt={"在「共振拉比振荡」模式下把初态极角调为 $\\theta_0=0^\\circ$，先令失谐 $\\Delta = 0$ 确认轨迹经过南极 $|1\\rangle$，再逐渐增大 $|\\Delta|$ 观察轨迹圆锥收缩与右侧 $P(\\uparrow_z)$ 振幅下降；再切换测量轴 $\\hat x/\\hat y/\\hat z$！"}
      equations={equations}
      stateSummary={stateSummary}
      examProblemId="yau-w-22-1"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={controls}
    >
      <svg viewBox="0 0 680 305" style={{ width: '100%', maxWidth: 680 }} role="img" aria-label="布洛赫球与斯特恩格拉赫概率图">
        <defs>
          <marker id="arrow-bloch-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill={PAL.blue} />
          </marker>
          <marker id="arrow-bloch-rust" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill={PAL.rust} />
          </marker>
        </defs>
        <rect x={0} y={0} width={680} height={305} fill={PAL.paper} />

        {/* Left: Bloch Sphere */}
        <rect x={12} y={12} width={312} height={280} fill={PAL.paperAlt} fillOpacity={0.35} stroke={PAL.border} rx={3} />
        <circle cx={cx} cy={cy} r={R} fill={PAL.paper} stroke={PAL.border} strokeWidth={1.4} />
        <path d={equatorPath} fill="none" stroke={PAL.grid} strokeWidth={1.1} strokeDasharray="4 3" />

        {/* Coordinate axes */}
        <line x1={cx} y1={cy} x2={pAxisX.x} y2={pAxisX.y} stroke={PAL.muted} strokeWidth={1} />
        <line x1={cx} y1={cy} x2={pAxisY.x} y2={pAxisY.y} stroke={PAL.muted} strokeWidth={1} />
        <line x1={pAxisNZ.x} y1={pAxisNZ.y} x2={pAxisZ.x} y2={pAxisZ.y} stroke={PAL.muted} strokeWidth={1} />
        <text x={pAxisX.x - 10} y={pAxisX.y + 11} fontSize={10} fontFamily={FONT_MONO} fill={PAL.muted}>x̂ (|+⟩)</text>
        <text x={pAxisY.x + 5} y={pAxisY.y + 4} fontSize={10} fontFamily={FONT_MONO} fill={PAL.muted}>ŷ</text>
        <text x={pAxisZ.x + 6} y={pAxisZ.y + 2} fontSize={10.5} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.ink}>|0⟩ (+ẑ)</text>
        <text x={pAxisNZ.x + 6} y={pAxisNZ.y + 4} fontSize={10.5} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.ink}>|1⟩ (-ẑ)</text>

        {/* Highlighted Stern-Gerlach axis */}
        <line x1={pSGNeg.x} y1={pSGNeg.y} x2={pSGPos.x} y2={pSGPos.y} stroke={PAL.green} strokeWidth={2} strokeOpacity={0.65} />

        {/* Precession axis Omega_eff */}
        <line
          x1={pOrigin.x}
          y1={pOrigin.y}
          x2={pOmega.x}
          y2={pOmega.y}
          stroke={PAL.rust}
          strokeWidth={1.8}
          strokeDasharray="4 3"
          markerEnd="url(#arrow-bloch-rust)"
        />
        <text x={pOmega.x + 6} y={pOmega.y - 3} fontSize={10} fontFamily={FONT_MONO} fill={PAL.rust}>
          Ω_eff
        </text>

        {/* Trajectory circle on sphere */}
        <path d={orbitSvgPath} fill="none" stroke={PAL.blue} strokeOpacity={0.35} strokeWidth={1.4} />

        {/* Projection dashed line onto SG axis */}
        <line x1={pTip.x} y1={pTip.y} x2={pProjOnN.x} y2={pProjOnN.y} stroke={PAL.green} strokeWidth={1.1} strokeDasharray="3 2" />
        <circle cx={pProjOnN.x} cy={pProjOnN.y} r={3.5} fill={PAL.green} />

        {/* Current Bloch vector r(t) */}
        <line
          x1={pOrigin.x}
          y1={pOrigin.y}
          x2={pTip.x}
          y2={pTip.y}
          stroke={PAL.blue}
          strokeWidth={2.6}
          markerEnd="url(#arrow-bloch-blue)"
        />
        <circle cx={pTip.x} cy={pTip.y} r={4.5} fill={PAL.blue} stroke={PAL.paper} strokeWidth={1.2} />

        {/* Right Top: Stern-Gerlach Born Probability Bars */}
        <text x={346} y={30} fontSize={11.5} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
          斯特恩–格拉赫测量（沿 {sgAxis}̂ 轴）
        </text>
        <g transform="translate(346, 44)">
          <text x={0} y={13} fontSize={10.5} fontFamily={FONT_MONO} fill={PAL.ink}>
            P(↑_{sgAxis}) = {(pUp * 100).toFixed(1)}%
          </text>
          <rect x={0} y={19} width={310} height={18} fill={PAL.paperAlt} stroke={PAL.border} rx={2} />
          <rect x={0} y={19} width={310 * pUp} height={18} fill={PAL.green} fillOpacity={0.78} rx={2} />

          <text x={0} y={56} fontSize={10.5} fontFamily={FONT_MONO} fill={PAL.ink}>
            P(↓_{sgAxis}) = {(pDown * 100).toFixed(1)}%
          </text>
          <rect x={0} y={62} width={310} height={18} fill={PAL.paperAlt} stroke={PAL.border} rx={2} />
          <rect x={0} y={62} width={310 * pDown} height={18} fill={PAL.rust} fillOpacity={0.72} rx={2} />

          <text x={0} y={98} fontSize={10} fontFamily={FONT_MONO} fill={PAL.muted}>
            期望值 ⟨σ_{sgAxis}⟩ = {fmtSigned(expectN, 3)}   |   周期 T = {fmt(period, 2)}
          </text>
        </g>

        {/* Right Bottom: Live Oscillation Trace */}
        <text x={346} y={158} fontSize={11} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
          单周期概率曲线 P(↑_{sgAxis})(t)
        </text>
        <rect x={traceX0} y={traceY0} width={traceW} height={traceH} fill={PAL.paper} stroke={PAL.border} />
        <line x1={traceX0} y1={traceY0 + traceH * 0.5} x2={traceX0 + traceW} y2={traceY0 + traceH * 0.5} stroke={PAL.grid} strokeDasharray="3 3" />
        <text x={traceX0 - 6} y={traceY0 + 8} textAnchor="end" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.muted}>1.0</text>
        <text x={traceX0 - 6} y={traceY0 + traceH * 0.5 + 3} textAnchor="end" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.muted}>0.5</text>
        <text x={traceX0 - 6} y={traceY0 + traceH} textAnchor="end" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.muted}>0.0</text>
        <path d={tracePath} fill="none" stroke={PAL.blue} strokeWidth={2} />
        <line x1={curTraceX} y1={traceY0} x2={curTraceX} y2={traceY0 + traceH} stroke={PAL.rust} strokeWidth={1.1} strokeDasharray="2 2" />
        <circle cx={curTraceX} cy={curTraceY} r={4.2} fill={PAL.rust} stroke={PAL.paper} strokeWidth={1.2} />
        <text x={traceX0 + traceW / 2} y={traceY0 + traceH + 17} textAnchor="middle" fontSize={10} fontFamily={FONT_MONO} fill={PAL.muted}>
          相位 Ωt ∈ [0, 2π]
        </text>
      </svg>
    </LabShell>
  );
}

/* ============================================================================
 * LAB 4: yau-perturbation — Two-Level Perturbation Theory & Avoided Crossing
 * ============================================================================ */

function YauPerturbationLab({ onJumpToExam }: LabWidgetProps) {
  const [couplingV, setCouplingV] = useState<number>(0.7);
  const [delta, setDelta] = useState<number>(0.85);

  const handleReset = () => {
    setCouplingV(0.7);
    setDelta(0.85);
  };

  const eExact = Math.sqrt(0.25 * delta * delta + couplingV * couplingV);
  const e1st = 0.5 * delta;
  const isNearZero = Math.abs(delta) < 0.08;
  const e2ndPos = isNearZero ? Number.POSITIVE_INFINITY : 0.5 * delta + (couplingV * couplingV) / delta;
  // Upper eigenstate |E_+> composition: |<1|E_+>|^2
  const w1 = eExact > 1e-9 ? 0.5 * (1 + (0.5 * delta) / eExact) : delta >= 0 ? 1 : 0;
  const w2 = 1 - w1;
  const pertRatio = Math.abs(delta) > 1e-6 ? couplingV / Math.abs(delta) : Number.POSITIVE_INFINITY;
  const pertBroken = couplingV >= Math.abs(delta) * 0.5 && couplingV > 0.01;

  // Plot region
  const W = 680;
  const H = 304;
  const pL = 52;
  const pR = 236;
  const pT = 28;
  const pB = 38;
  const pW = W - pL - pR;
  const pH = H - pT - pB;
  const dMin = -3.2;
  const dMax = 3.2;
  const eMin = -2.8;
  const eMax = 2.8;

  const sx = (d: number) => pL + ((d - dMin) / (dMax - dMin)) * pW;
  const sy = (e: number) => pT + pH - ((e - eMin) / (eMax - eMin)) * pH;

  const { exactPlus, exactMinus, pert2RightPos, pert2LeftPos, pert2RightNeg, pert2LeftNeg } = useMemo(() => {
    const N = 160;
    const ep: string[] = [];
    const em: string[] = [];
    for (let i = 0; i <= N; i++) {
      const d = dMin + (i / N) * (dMax - dMin);
      const val = Math.sqrt(0.25 * d * d + couplingV * couplingV);
      ep.push(`${i === 0 ? 'M' : 'L'} ${sx(d).toFixed(1)} ${sy(clamp(val, eMin, eMax)).toFixed(1)}`);
      em.push(`${i === 0 ? 'M' : 'L'} ${sx(d).toFixed(1)} ${sy(clamp(-val, eMin, eMax)).toFixed(1)}`);
    }

    const buildBranch = (start: number, end: number, sign: 1 | -1) => {
      const pts: string[] = [];
      const steps = 80;
      for (let i = 0; i <= steps; i++) {
        const d = start + (i / steps) * (end - start);
        const e = sign * (0.5 * d + (couplingV * couplingV) / d);
        if (e < eMin - 0.1 || e > eMax + 0.1) continue;
        pts.push(`${pts.length === 0 ? 'M' : 'L'} ${sx(d).toFixed(1)} ${sy(clamp(e, eMin, eMax)).toFixed(1)}`);
      }
      return pts.join(' ');
    };

    return {
      exactPlus: ep.join(' '),
      exactMinus: em.join(' '),
      pert2RightPos: buildBranch(0.06, dMax, 1),
      pert2LeftPos: buildBranch(dMin, -0.06, 1),
      pert2RightNeg: buildBranch(0.06, dMax, -1),
      pert2LeftNeg: buildBranch(dMin, -0.06, -1),
    };
  }, [couplingV]);

  const breakLo = sx(clamp(-2 * couplingV, dMin, dMax));
  const breakHi = sx(clamp(2 * couplingV, dMin, dMax));

  const stateSummary = `耦合 V = ${fmt(couplingV, 2)} | 失谐 Δ = ${fmtSigned(delta, 2)} | 精确本征值 E± = ±${fmt(eExact, 3)} | 二阶微扰 = ${isNearZero ? '发散' : fmtSigned(e2ndPos, 3)} | ${pertBroken ? '强混合区：非简并微扰失效' : '弱耦合区：二阶微扰逼近良好'}`;

  const equations = [
    `$H = \\begin{pmatrix} \\Delta/2 & V \\\\ V & -\\Delta/2 \\end{pmatrix},\\quad E_\\pm^{\\text{exact}} = \\pm\\sqrt{\\left(\\frac{\\Delta}{2}\\right)^2 + V^2} = \\pm ${fmt(eExact, 3)}$`,
    `$E_+^{(0)} = E_+^{(1)} = ${fmtSigned(e1st, 3)},\\quad E_+^{[2]} = \\frac{\\Delta}{2} + \\frac{V^2}{\\Delta} = ${isNearZero ? '\\infty\\;(\\text{发散!})' : fmtSigned(e2ndPos, 3)}$`,
    `$\\text{避免交叉最小能隙 } \\Delta E_{\\min} = 2V = ${fmt(2 * couplingV, 2)},\\quad |V/\\Delta| = ${Number.isFinite(pertRatio) ? fmt(pertRatio, 2) : '\\infty'}$`,
  ];

  const controls = (
    <>
      <label className="lab-slider">
        <div className="lab-slider__top">
          <span>非对角耦合强度 V（能级排斥半隙）</span>
          <span className="lab-slider__val">{fmt(couplingV, 2)}</span>
        </div>
        <input type="range" min={0} max={2.0} step={0.05} value={couplingV} onChange={(e) => setCouplingV(parseFloat(e.target.value))} />
      </label>
      <label className="lab-slider">
        <div className="lab-slider__top">
          <span>裸能级失谐 Δ = E₁⁽⁰⁾ - E₂⁽⁰⁾</span>
          <span className="lab-slider__val">{fmtSigned(delta, 2)}</span>
        </div>
        <input type="range" min={-3.0} max={3.0} step={0.05} value={delta} onChange={(e) => setDelta(parseFloat(e.target.value))} />
      </label>
    </>
  );

  return (
    <LabShell
      labId="yau-perturbation"
      title="二能级微扰论与能级反交叉（Avoided Crossing）"
      subtitle={"直接对比精确本征值 $E_\\pm=\\pm\\sqrt{(\\Delta/2)^2+V^2}$ 与一阶（虚线）、二阶非简并微扰（点线），揭示简并点 $\\Delta\\to 0$ 附近的微扰崩溃与态特征交换。"}
      moduleTag="模块 4 · 量子力学"
      prediction={{
        question: '当非对角微扰 $V > 0$ 且两裸能级趋近简并（$\\Delta \\to 0$）时，二阶非简并瑞利–薛定谔微扰公式 $E^{(0)} \\pm V^2/\\Delta$ 与精确能谱相比如何表现？',
        options: [
          '随着 $\\Delta\\to 0$，二阶微扰比一阶更精确地逼近真实能隙 $2V$',
          '二阶微扰因分母 $\\Delta\\to 0$ 发散至 $\\pm\\infty$ 而彻底失效，真实能级则发生“反交叉”并保持有限能隙 $2V$',
          '两条精确能级会在 $\\Delta = 0$ 处直接相交，因为一阶修正 $E^{(1)}=0$',
          '精确能级分裂按 $V^2$ 变化，与微扰阶数一致',
        ],
        correctIndex: 1,
        explanation:
          '非简并微扰的展开小量是 $|V/\\Delta| \\ll 1$。一旦 $|V| \\gtrsim |\\Delta|/2$，级数发散，$V^2/\\Delta \\to \\infty$；必须改用简并微扰论对角化 $2\\times 2$ 子块，得到线性于 $V$ 的反交叉能隙 $\\Delta E_{\\min} = 2V$。',
      }}
      experimentPrompt={"将 $\\Delta$ 从 $+2.8$ 缓慢扫过 $0$ 到 $-2.8$：先观察远失谐处点线（二阶微扰）紧贴实线，再看进入砖红色阴影区后点线如何失控发散，并注意右侧 $|E_+\\rangle$ 态成分从 $|1\\rangle$ 平滑翻转为 $|2\\rangle$！"}
      equations={equations}
      stateSummary={stateSummary}
      examProblemId="yau-w-23-2"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={controls}
    >
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxWidth: 680 }} role="img" aria-label="二能级反交叉与微扰失效图">
        <rect x={0} y={0} width={W} height={H} fill={PAL.paper} />

        {/* Perturbation breakdown zone |Delta| <= 2V */}
        {couplingV > 0.02 && (
          <rect x={breakLo} y={pT} width={Math.max(0, breakHi - breakLo)} height={pH} fill={PAL.rust} fillOpacity={0.09} />
        )}

        {/* Grid & axes */}
        {[-3, -2, -1, 0, 1, 2, 3].map((dg) => (
          <g key={dg}>
            <line x1={sx(dg)} y1={pT} x2={sx(dg)} y2={pT + pH} stroke={dg === 0 ? PAL.border : PAL.grid} strokeDasharray={dg === 0 ? '3 3' : undefined} />
            <text x={sx(dg)} y={pT + pH + 15} textAnchor="middle" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.muted}>
              {dg}
            </text>
          </g>
        ))}
        {[-2, -1, 0, 1, 2].map((eg) => (
          <g key={eg}>
            <line x1={pL} y1={sy(eg)} x2={pL + pW} y2={sy(eg)} stroke={eg === 0 ? PAL.border : PAL.grid} />
            <text x={pL - 7} y={sy(eg) + 3} textAnchor="end" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.muted}>
              {eg}
            </text>
          </g>
        ))}

        {/* Unperturbed / 1st-order dashed lines */}
        <line x1={sx(dMin)} y1={sy(0.5 * dMin)} x2={sx(dMax)} y2={sy(0.5 * dMax)} stroke={PAL.muted} strokeWidth={1.3} strokeDasharray="5 4" />
        <line x1={sx(dMin)} y1={sy(-0.5 * dMin)} x2={sx(dMax)} y2={sy(-0.5 * dMax)} stroke={PAL.muted} strokeWidth={1.3} strokeDasharray="5 4" />

        {/* 2nd-order perturbation dotted curves */}
        {couplingV > 0.01 && (
          <>
            <path d={pert2RightPos} fill="none" stroke={PAL.rust} strokeWidth={1.8} strokeDasharray="2 3" />
            <path d={pert2LeftPos} fill="none" stroke={PAL.rust} strokeWidth={1.8} strokeDasharray="2 3" />
            <path d={pert2RightNeg} fill="none" stroke={PAL.rust} strokeWidth={1.8} strokeDasharray="2 3" />
            <path d={pert2LeftNeg} fill="none" stroke={PAL.rust} strokeWidth={1.8} strokeDasharray="2 3" />
          </>
        )}

        {/* Exact hyperbolae */}
        <path d={exactPlus} fill="none" stroke={PAL.blue} strokeWidth={2.5} />
        <path d={exactMinus} fill="none" stroke={PAL.green} strokeWidth={2.5} />

        {/* Avoided crossing gap bracket at Delta = 0 */}
        {couplingV >= 0.15 && (
          <g>
            <line x1={sx(0)} y1={sy(couplingV)} x2={sx(0)} y2={sy(-couplingV)} stroke={PAL.ink} strokeWidth={1.6} />
            <circle cx={sx(0)} cy={sy(couplingV)} r={3} fill={PAL.blue} />
            <circle cx={sx(0)} cy={sy(-couplingV)} r={3} fill={PAL.green} />
            <rect x={sx(0) + 5} y={sy(0) - 9} width={52} height={16} rx={2} fill={PAL.paper} fillOpacity={0.92} />
            <text x={sx(0) + 8} y={sy(0) + 3} fontSize={9.5} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.ink}>
              2V={fmt(2 * couplingV, 2)}
            </text>
          </g>
        )}

        {/* Current Delta cursor */}
        <line x1={sx(delta)} y1={pT} x2={sx(delta)} y2={pT + pH} stroke={PAL.ink} strokeWidth={1.1} strokeDasharray="2 2" />
        <circle cx={sx(delta)} cy={sy(clamp(eExact, eMin, eMax))} r={4.5} fill={PAL.blue} stroke={PAL.paper} strokeWidth={1.3} />
        <circle cx={sx(delta)} cy={sy(clamp(-eExact, eMin, eMax))} r={4.5} fill={PAL.green} stroke={PAL.paper} strokeWidth={1.3} />
        {!isNearZero && e2ndPos >= eMin && e2ndPos <= eMax && (
          <circle cx={sx(delta)} cy={sy(e2ndPos)} r={3.8} fill={PAL.paper} stroke={PAL.rust} strokeWidth={2} />
        )}

        <rect x={pL} y={pT} width={pW} height={pH} fill="none" stroke={PAL.border} strokeWidth={1.2} />
        <text x={pL + pW / 2} y={H - 7} textAnchor="middle" fontSize={10.5} fontFamily={FONT_SANS} fill={PAL.ink}>
          失谐 Δ
        </text>
        <text x={18} y={pT + pH / 2} textAnchor="middle" fontSize={10.5} fontFamily={FONT_SANS} fill={PAL.ink} transform={`rotate(-90 18 ${pT + pH / 2})`}>
          能量 E
        </text>
        <text x={pL + 8} y={pT + 14} fontSize={9.5} fontFamily={FONT_SANS} fill={PAL.rust}>
          阴影区：|V| ≥ |Δ|/2 微扰失效
        </text>

        {/* Right Info Panel */}
        <g transform="translate(460, 26)">
          <rect x={0} y={0} width={206} height={240} fill={PAL.paperAlt} fillOpacity={0.45} stroke={PAL.border} rx={3} />
          <text x={12} y={22} fontSize={11} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
            曲线图例与本征态混合
          </text>

          <line x1={12} y1={38} x2={34} y2={38} stroke={PAL.blue} strokeWidth={2.5} />
          <text x={40} y={42} fontSize={10} fontFamily={FONT_SANS} fill={PAL.ink}>精确上支 E₊（实线）</text>

          <line x1={12} y1={56} x2={34} y2={56} stroke={PAL.green} strokeWidth={2.5} />
          <text x={40} y={60} fontSize={10} fontFamily={FONT_SANS} fill={PAL.ink}>精确下支 E₋（实线）</text>

          <line x1={12} y1={74} x2={34} y2={74} stroke={PAL.muted} strokeWidth={1.4} strokeDasharray="5 3" />
          <text x={40} y={78} fontSize={10} fontFamily={FONT_SANS} fill={PAL.muted}>0/1 阶微扰 ±Δ/2</text>

          <line x1={12} y1={92} x2={34} y2={92} stroke={PAL.rust} strokeWidth={1.8} strokeDasharray="2 3" />
          <text x={40} y={96} fontSize={10} fontFamily={FONT_SANS} fill={PAL.rust}>2 阶微扰 ±(Δ/2 + V²/Δ)</text>

          <line x1={12} y1={112} x2={194} y2={112} stroke={PAL.grid} />
          <text x={12} y={130} fontSize={10.5} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
            上支态 |E₊⟩ 裸基权重
          </text>

          <text x={12} y={149} fontSize={10} fontFamily={FONT_MONO} fill={PAL.blue}>
            |⟨1|E₊⟩|² = {(w1 * 100).toFixed(1)}%
          </text>
          <rect x={12} y={154} width={182} height={13} fill={PAL.paper} stroke={PAL.border} rx={2} />
          <rect x={12} y={154} width={182 * w1} height={13} fill={PAL.blue} fillOpacity={0.78} rx={2} />

          <text x={12} y={185} fontSize={10} fontFamily={FONT_MONO} fill={PAL.green}>
            |⟨2|E₊⟩|² = {(w2 * 100).toFixed(1)}%
          </text>
          <rect x={12} y={190} width={182} height={13} fill={PAL.paper} stroke={PAL.border} rx={2} />
          <rect x={12} y={190} width={182 * w2} height={13} fill={PAL.green} fillOpacity={0.78} rx={2} />

          <text x={12} y={224} fontSize={10} fontWeight={700} fontFamily={FONT_SANS} fill={pertBroken ? PAL.rust : PAL.green}>
            {pertBroken ? '状态：强混合区（须简并微扰）' : '状态：弱耦合区（微扰级数收敛）'}
          </text>
        </g>
      </svg>
    </LabShell>
  );
}

/* ============================================================================
 * LAB 5: yau-minkowski — Minkowski Spacetime Boost Diagram
 * ============================================================================ */

type MinkPreset = 'boost' | 'twin' | 'barn';

function YauMinkowskiLab({ onJumpToExam }: LabWidgetProps) {
  const [preset, setPreset] = useState<MinkPreset>('boost');
  const [beta, setBeta] = useState<number>(0.6);

  const handleReset = () => {
    setPreset('boost');
    setBeta(0.6);
  };

  const eta = Math.atanh(clamp(beta, -0.95, 0.95));
  const gamma = 1 / Math.sqrt(1 - beta * beta);

  // Coordinate mapping for square spacetime plot on left (340px) + readout panel on right
  const W = 680;
  const H = 316;
  const cx = 190;
  const cy = 166;
  const unit = 44; // pixels per 1.0 spacetime unit
  const sx = (x: number) => cx + x * unit;
  const st = (t: number) => cy - t * unit;

  // Test event in boost preset
  const evX = 1.4;
  const evT = 2.0;
  const evXp = gamma * (evX - beta * evT);
  const evTp = gamma * (evT - beta * evX);
  const invS2 = evT * evT - evX * evX;

  // Twin paradox parameters (use |beta| >= 0.15 for visual clarity)
  const bAbs = Math.max(0.15, Math.abs(beta));
  const gTwin = 1 / Math.sqrt(1 - bAbs * bAbs);
  const halfT = 2.2;
  const turnX = bAbs * halfT;
  const tauA = 2 * halfT;
  const tauB = (2 * halfT) / gTwin;
  const simJump = 2 * bAbs * bAbs * halfT;
  // Outbound simultaneity from turnaround M(turnX, halfT) hits x=0 at t = halfT - bAbs*turnX = halfT*(1 - bAbs^2)
  const tSimOut = halfT * (1 - bAbs * bAbs);
  const tSimIn = halfT * (1 + bAbs * bAbs);

  // Barn & pole parameters (rest barn [-1, 1] length L_b=2, rest pole length L_p=2.5)
  const Lbarn = 2.0;
  const Lpole = 2.5;
  const contractedPole = Lpole / gamma;
  const fitsInBarn = contractedPole <= Lbarn;

  // Unit hyperbolae paths
  const { hypTimePath, hypSpacePath } = useMemo(() => {
    const tp: string[] = [];
    const sp: string[] = [];
    for (let i = -40; i <= 40; i++) {
      const s = (i / 40) * 1.45;
      const x1 = Math.sinh(s);
      const t1 = Math.cosh(s);
      tp.push(`${i === -40 ? 'M' : 'L'} ${sx(x1).toFixed(1)} ${st(t1).toFixed(1)}`);
      const x2 = Math.cosh(s);
      const t2 = Math.sinh(s);
      sp.push(`${i === -40 ? 'M' : 'L'} ${sx(x2).toFixed(1)} ${st(t2).toFixed(1)}`);
    }
    return { hypTimePath: tp.join(' '), hypSpacePath: sp.join(' ') };
  }, []);

  // Scissoring primed axes endpoints
  const axisReach = 2.9;
  // ct' axis: x = beta * t
  const ctpTop = { x: sx(beta * axisReach), y: st(axisReach) };
  const ctpBot = { x: sx(-beta * axisReach), y: st(-axisReach) };
  // x' axis: t = beta * x
  const xpRight = { x: sx(axisReach), y: st(beta * axisReach) };
  const xpLeft = { x: sx(-axisReach), y: st(-beta * axisReach) };

  const presetNames: Record<MinkPreset, string> = {
    boost: '洛伦兹助推',
    twin: '双生子佯谬',
    barn: '车库与长杆悖论',
  };

  const stateSummary =
    preset === 'boost'
      ? `β = ${fmtSigned(beta, 2)} | 快度 η = ${fmtSigned(eta, 2)} | γ = ${fmt(gamma, 3)} | 事件 P: (x', ct') = (${fmtSigned(evXp, 2)}, ${fmtSigned(evTp, 2)}) | s² = ${fmt(invS2, 2)}`
      : preset === 'twin'
        ? `|β| = ${fmt(bAbs, 2)} | γ = ${fmt(gTwin, 3)} | 留守固有时 Δτ_A = ${fmt(tauA, 2)} | 旅行固有时 Δτ_B = ${fmt(tauB, 2)} | 折返同时面跳变 Δt = ${fmt(simJump, 2)}`
        : `|β| = ${fmt(Math.abs(beta), 2)} | γ = ${fmt(gamma, 3)} | 车库静长 2.0 vs 收缩杆长 ${fmt(contractedPole, 2)}（${fitsInBarn ? '车库系可同时关门容纳!' : '尚未缩进车库'}）`;

  const equations =
    preset === 'boost'
      ? [
          `$\\beta = ${fmtSigned(beta, 2)},\\quad \\eta = \\operatorname{atanh}\\beta = ${fmtSigned(eta, 2)},\\quad \\gamma = \\cosh\\eta = ${fmt(gamma, 3)}$`,
          `$ct' = \\gamma(ct - \\beta x) = ${fmt(evTp, 2)},\\quad x' = \\gamma(x - \\beta ct) = ${fmt(evXp, 2)},\\quad (ct')^2 - (x')^2 = ${fmt(invS2, 2)} = (ct)^2 - x^2$`,
        ]
      : preset === 'twin'
        ? [
            `$\\Delta\\tau_A = 2T = ${fmt(tauA, 2)},\\quad \\Delta\\tau_B = \\frac{2T}{\\gamma} = ${fmt(tauB, 2)} < \\Delta\\tau_A,\\quad \\gamma = ${fmt(gTwin, 3)}$`,
            `$\\text{折返同时超面跳变：}\\Delta(ct_A)_{\\text{jump}} = 2\\beta^2 T = ${fmt(simJump, 2)}\\;(\\text{打破对称性!})$`,
          ]
        : [
            `$L_{\\text{barn}} = 2.00,\\quad L_{\\text{pole},0} = 2.50,\\quad L_{\\text{pole}} = \\frac{L_{\\text{pole},0}}{\\gamma} = ${fmt(contractedPole, 2)}$`,
            `$\\text{杆系中前后门关闭时间差：}\\Delta(ct') = -\\gamma\\beta L_{\\text{barn}} = ${fmtSigned(-gamma * beta * Lbarn, 2)}\\neq 0$`,
          ];

  const controls = (
    <>
      <div style={{ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {(['boost', 'twin', 'barn'] as MinkPreset[]).map((p) => (
          <button
            key={p}
            type="button"
            className={`btn btn--xs ${preset === p ? 'btn--primary' : 'btn--secondary'}`}
            onClick={() => setPreset(p)}
          >
            {presetNames[p]}
          </button>
        ))}
      </div>
      <label className="lab-slider" style={{ gridColumn: '1 / -1' }}>
        <div className="lab-slider__top">
          <span>相对速度 β = v/c（快度 η = {fmtSigned(eta, 2)}，洛伦兹因子 γ = {fmt(gamma, 3)}）</span>
          <span className="lab-slider__val">{fmtSigned(beta, 2)} c</span>
        </div>
        <input type="range" min={-0.85} max={0.85} step={0.01} value={beta} onChange={(e) => setBeta(parseFloat(e.target.value))} />
      </label>
    </>
  );

  return (
    <LabShell
      labId="yau-minkowski"
      title="闵可夫斯基时空助推图（洛伦兹几何与悖论消解）"
      subtitle={"拖动速度 $\\beta=v/c$ 观察 $(ct', x')$ 轴向 $45^\\circ$ 光锥“剪刀式”靠拢、同时超面倾斜、双生子折返跳变与车库长杆的同时性相对性。"}
      moduleTag="模块 5 · 广义相对论"
      prediction={{
        question: '在双生子佯谬中，去程与返程期间两人都觉得对方时钟变慢；究竟是什么几何机制打破了对称性，使旅行者返航时严格更年轻？',
        options: [
          '纯粹是地球引力场导致的引力红移，与狭义相对论时空几何无关',
          '旅行者在折返点切换惯性系，其同时超面在留守者世界线上发生剧烈正向跳变（且折线世界线的闵氏固有时严格小于直测地线）',
          '其实两人重逢时年龄完全相同，时钟变慢只是光学多普勒错觉',
          '只有当 $|\\beta| > 0.5$ 时才会出现年龄差',
        ],
        correctIndex: 1,
        explanation:
          '在闵氏度规 $(+,-)$ 中，惯性直世界线使固有时**极大**而非极小！旅行者折返时从斜率 $+\\beta$ 的同时超面瞬间切换到斜率 $-\\beta$ 的同时超面，在留守者世界线上直接扫过 $\\Delta(ct_A) = 2\\beta^2 T$ 的时间段。',
      }}
      experimentPrompt={"在「洛伦兹助推」拖动 $\\beta$ 观察不变量双曲线校准单位长度；切换到「双生子佯谬」看两条虚线同时超面夹出的蓝色跳变区间；再切到「车库与长杆」令 $|\\beta| > 0.60$ 见证车库系可同时容纳而杆系不同时关门！"}
      equations={equations}
      stateSummary={stateSummary}
      examProblemId="yau-w-22-3"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={controls}
    >
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxWidth: 680 }} role="img" aria-label="闵可夫斯基时空图">
        <defs>
          <clipPath id="mink-clip">
            <rect x={24} y={16} width={332} height={284} />
          </clipPath>
          <marker id="arrow-mink-ink" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill={PAL.ink} />
          </marker>
          <marker id="arrow-mink-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill={PAL.blue} />
          </marker>
        </defs>
        <rect x={0} y={0} width={W} height={H} fill={PAL.paper} />

        {/* Left Spacetime Canvas */}
        <rect x={24} y={16} width={332} height={284} fill={PAL.paperAlt} fillOpacity={0.35} stroke={PAL.border} />

        <g clipPath="url(#mink-clip)">
          {/* Grid */}
          {[-3, -2, -1, 0, 1, 2, 3].map((g) => (
            <g key={g}>
              <line x1={sx(g)} y1={16} x2={sx(g)} y2={300} stroke={PAL.grid} strokeWidth={0.8} />
              <line x1={24} y1={st(g)} x2={356} y2={st(g)} stroke={PAL.grid} strokeWidth={0.8} />
            </g>
          ))}

          {/* Invariant 45 deg light cones */}
          <line x1={sx(-4)} y1={st(-4)} x2={sx(4)} y2={st(4)} stroke={PAL.amber} strokeWidth={1.6} strokeDasharray="5 4" />
          <line x1={sx(-4)} y1={st(4)} x2={sx(4)} y2={st(-4)} stroke={PAL.amber} strokeWidth={1.6} strokeDasharray="5 4" />

          {/* Lab frame axes (x, ct) */}
          <line x1={32} y1={cy} x2={348} y2={cy} stroke={PAL.ink} strokeWidth={1.4} markerEnd="url(#arrow-mink-ink)" />
          <line x1={cx} y1={292} x2={cx} y2={24} stroke={PAL.ink} strokeWidth={1.4} markerEnd="url(#arrow-mink-ink)" />

          {preset === 'boost' && (
            <>
              {/* Invariant hyperbolae */}
              <path d={hypTimePath} fill="none" stroke={PAL.green} strokeWidth={1.3} strokeOpacity={0.75} />
              <path d={hypSpacePath} fill="none" stroke={PAL.green} strokeWidth={1.3} strokeOpacity={0.75} />

              {/* Tilted simultaneity slices ct' = 1, 2 */}
              {[1, 2].map((tpVal) => {
                // ct - beta*x = tpVal / gamma => ct = beta*x + tpVal/gamma
                const xL = -3.5;
                const xR = 3.5;
                return (
                  <line
                    key={tpVal}
                    x1={sx(xL)}
                    y1={st(beta * xL + tpVal / gamma)}
                    x2={sx(xR)}
                    y2={st(beta * xR + tpVal / gamma)}
                    stroke={PAL.blue}
                    strokeOpacity={0.32}
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                );
              })}

              {/* Boosted axes ct' and x' */}
              <line x1={ctpBot.x} y1={ctpBot.y} x2={ctpTop.x} y2={ctpTop.y} stroke={PAL.blue} strokeWidth={2.1} markerEnd="url(#arrow-mink-blue)" />
              <line x1={xpLeft.x} y1={xpLeft.y} x2={xpRight.x} y2={xpRight.y} stroke={PAL.blue} strokeWidth={2.1} markerEnd="url(#arrow-mink-blue)" />

              {/* Unit calibration points on hyperbolae */}
              <circle cx={sx(gamma * beta)} cy={st(gamma)} r={3.5} fill={PAL.green} />
              <circle cx={sx(gamma)} cy={st(gamma * beta)} r={3.5} fill={PAL.green} />

              {/* Event P and parallel projections to primed axes */}
              <circle cx={sx(evX)} cy={st(evT)} r={4.8} fill={PAL.rust} stroke={PAL.paper} strokeWidth={1.3} />
              <line
                x1={sx(evX)}
                y1={st(evT)}
                x2={sx(gamma * beta * evTp)}
                y2={st(gamma * evTp)}
                stroke={PAL.rust}
                strokeWidth={1.1}
                strokeDasharray="3 2"
              />
              <text x={sx(evX) + 7} y={st(evT) - 5} fontSize={10.5} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.rust}>
                P({fmt(evXp, 1)}, {fmt(evTp, 1)})′
              </text>
            </>
          )}

          {preset === 'twin' && (
            <>
              {/* Shift origin down for full 0..2T twin diagram */}
              {(() => {
                const tOff = -2.2; // shift y origin down by 2.2 units
                const ty = (tVal: number) => st(tVal + tOff);
                return (
                  <g>
                    {/* Simultaneity jump segment on Twin A's worldline */}
                    <line x1={sx(0)} y1={ty(tSimOut)} x2={sx(0)} y2={ty(tSimIn)} stroke={PAL.blue} strokeWidth={5.5} strokeOpacity={0.35} />
                    {/* Twin A straight worldline */}
                    <line x1={sx(0)} y1={ty(0)} x2={sx(0)} y2={ty(2 * halfT)} stroke={PAL.green} strokeWidth={2.6} />
                    {/* Twin B outbound & inbound */}
                    <line x1={sx(0)} y1={ty(0)} x2={sx(turnX)} y2={ty(halfT)} stroke={PAL.rust} strokeWidth={2.6} />
                    <line x1={sx(turnX)} y1={ty(halfT)} x2={sx(0)} y2={ty(2 * halfT)} stroke={PAL.rust} strokeWidth={2.6} />
                    {/* Outbound & inbound simultaneity lines from M */}
                    <line x1={sx(0)} y1={ty(tSimOut)} x2={sx(turnX)} y2={ty(halfT)} stroke={PAL.blue} strokeWidth={1.5} strokeDasharray="4 3" />
                    <line x1={sx(0)} y1={ty(tSimIn)} x2={sx(turnX)} y2={ty(halfT)} stroke={PAL.blue} strokeWidth={1.5} strokeDasharray="4 3" />
                    {/* Key events */}
                    <circle cx={sx(0)} cy={ty(0)} r={4} fill={PAL.ink} />
                    <circle cx={sx(turnX)} cy={ty(halfT)} r={4.5} fill={PAL.rust} />
                    <circle cx={sx(0)} cy={ty(2 * halfT)} r={4} fill={PAL.ink} />
                    <text x={sx(turnX) + 6} y={ty(halfT) + 4} fontSize={10} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.rust}>
                      折返 M
                    </text>
                    <text x={sx(0) - 8} y={ty(halfT) + 4} textAnchor="end" fontSize={9.5} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.blue}>
                      同时面跳变
                    </text>
                  </g>
                );
              })()}
            </>
          )}

          {preset === 'barn' && (
            <>
              {/* Barn worldstrip x in [-1, 1] */}
              <rect x={sx(-1)} y={16} width={sx(1) - sx(-1)} height={284} fill={PAL.green} fillOpacity={0.12} />
              <line x1={sx(-1)} y1={16} x2={sx(-1)} y2={300} stroke={PAL.green} strokeWidth={2} />
              <line x1={sx(1)} y1={16} x2={sx(1)} y2={300} stroke={PAL.green} strokeWidth={2} />

              {/* Pole worldstrip centered at x = beta * t with half-width contractedPole/2 */}
              {(() => {
                const hw = 0.5 * contractedPole;
                const tTop = 3.4;
                const tBot = -3.4;
                const poly = [
                  `${sx(beta * tBot - hw).toFixed(1)},${st(tBot).toFixed(1)}`,
                  `${sx(beta * tBot + hw).toFixed(1)},${st(tBot).toFixed(1)}`,
                  `${sx(beta * tTop + hw).toFixed(1)},${st(tTop).toFixed(1)}`,
                  `${sx(beta * tTop - hw).toFixed(1)},${st(tTop).toFixed(1)}`,
                ].join(' ');
                return <polygon points={poly} fill={PAL.rust} fillOpacity={0.18} stroke={PAL.rust} strokeWidth={1.6} />;
              })()}

              {/* Barn simultaneity slice ct = 0 */}
              <line x1={sx(-contractedPole / 2)} y1={st(0)} x2={sx(contractedPole / 2)} y2={st(0)} stroke={PAL.ink} strokeWidth={3.5} />

              {/* Pole rest-frame simultaneity slice ct' = 0 (slope beta) */}
              <line
                x1={sx(-1.9)}
                y1={st(-1.9 * beta)}
                x2={sx(1.9)}
                y2={st(1.9 * beta)}
                stroke={PAL.blue}
                strokeWidth={2}
                strokeDasharray="4 3"
              />
              {/* Door closing events in barn frame: (-1, 0) and (1, 0) */}
              <circle cx={sx(-1)} cy={st(0)} r={4} fill={PAL.green} />
              <circle cx={sx(1)} cy={st(0)} r={4} fill={PAL.green} />
            </>
          )}
        </g>

        {/* Axis corner labels */}
        <text x={346} y={cy - 6} textAnchor="end" fontSize={10.5} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.ink}>x</text>
        <text x={cx + 8} y={30} fontSize={10.5} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.ink}>ct</text>
        {preset === 'boost' && (
          <>
            <text x={clamp(ctpTop.x + 6, 36, 332)} y={clamp(ctpTop.y + 12, 30, 140)} fontSize={10.5} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.blue}>ct′</text>
            <text x={clamp(xpRight.x - 16, 220, 344)} y={clamp(xpRight.y - 6, 36, 286)} fontSize={10.5} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.blue}>x′</text>
          </>
        )}

        {/* Right Info Panel */}
        <g transform="translate(374, 16)">
          <rect x={0} y={0} width={290} height={284} fill={PAL.paperAlt} fillOpacity={0.4} stroke={PAL.border} rx={3} />
          <text x={14} y={24} fontSize={12} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
            {presetNames[preset]} · 几何读数
          </text>

          <g fontFamily={FONT_MONO} fontSize={10.5} fill={PAL.ink}>
            <text x={14} y={50}>速度 β = v/c : {fmtSigned(beta, 3)}</text>
            <text x={14} y={70}>快度 η       : {fmtSigned(eta, 3)}</text>
            <text x={14} y={90}>因子 γ       : {fmt(gamma, 3)}</text>
            <text x={14} y={110}>光锥特征值 e^η: {fmt(Math.exp(eta), 3)}</text>
          </g>

          <line x1={14} y1={126} x2={276} y2={126} stroke={PAL.grid} />

          {preset === 'boost' && (
            <g fontFamily={FONT_SANS} fontSize={10.5} fill={PAL.ink}>
              <text x={14} y={148} fontWeight={700} fill={PAL.rust}>测试事件 P（固定在原系 x=1.4, ct=2.0）</text>
              <text x={14} y={170} fontFamily={FONT_MONO}>x′  = {fmtSigned(evXp, 3)}</text>
              <text x={14} y={190} fontFamily={FONT_MONO}>ct′ = {fmtSigned(evTp, 3)}</text>
              <text x={14} y={210} fontFamily={FONT_MONO} fill={PAL.green}>不变量 s² = {fmt(invS2, 3)}（严格守恒）</text>
              <text x={14} y={238} fontSize={10} fill={PAL.muted}>绿色双曲线 ct²−x²=±1 与 (ct′,x′) 轴</text>
              <text x={14} y={254} fontSize={10} fill={PAL.muted}>交点即为运动系单位刻度 1′。</text>
            </g>
          )}

          {preset === 'twin' && (
            <g fontFamily={FONT_SANS} fontSize={10.5} fill={PAL.ink}>
              <text x={14} y={148} fontWeight={700} fill={PAL.green}>留守者 A 固有时 Δτ_A = {fmt(tauA, 2)}</text>
              <text x={14} y={170} fontWeight={700} fill={PAL.rust}>旅行者 B 固有时 Δτ_B = {fmt(tauB, 2)}</text>
              <text x={14} y={194} fontWeight={700} fill={PAL.blue}>折返同时面跳变 Δt = {fmt(simJump, 2)}</text>
              <text x={14} y={222} fontSize={10} fill={PAL.muted}>去程末尾 B 认为 A 仅过 {fmt(tSimOut, 2)}，</text>
              <text x={14} y={238} fontSize={10} fill={PAL.muted}>掉头瞬间变为 {fmt(tSimIn, 2)}；加回对称返程</text>
              <text x={14} y={254} fontSize={10} fill={PAL.muted}>即精确等于 Δτ_A = {fmt(tauA, 2)}！</text>
            </g>
          )}

          {preset === 'barn' && (
            <g fontFamily={FONT_SANS} fontSize={10.5} fill={PAL.ink}>
              <text x={14} y={148} fontWeight={700} fill={PAL.green}>车库静长 L_barn = 2.00</text>
              <text x={14} y={170} fontWeight={700} fill={PAL.rust}>长杆静长 2.50 → 收缩后 {fmt(contractedPole, 2)}</text>
              <text x={14} y={196} fontWeight={700} fill={fitsInBarn ? PAL.green : PAL.rust}>
                {fitsInBarn ? '车库系：长杆完全装入（黑粗段）' : '请提高 |β| > 0.60 使杆缩进车库'}
              </text>
              <text x={14} y={224} fontSize={10} fill={PAL.muted}>蓝色虚线为长杆静止系的同时超面：</text>
              <text x={14} y={240} fontSize={10} fill={PAL.muted}>在杆系中车库更短，但两扇门并不同</text>
              <text x={14} y={256} fontSize={10} fill={PAL.muted}>时关闭（Δct′ = {fmtSigned(-gamma * beta * Lbarn, 2)}）！</text>
            </g>
          )}
        </g>
      </svg>
    </LabShell>
  );
}

/* ============================================================================
 * LAB 6: yau-schwarzschild — Schwarzschild Effective Potential, Geodesics & Light Bending
 * ============================================================================ */

type SchwMode = 'massive' | 'null';

function vEffMassive(r: number, L: number): number {
  return -1 / r + (L * L) / (2 * r * r) - (L * L) / (r * r * r);
}

function uEffNull(r: number): number {
  return (1 - 2 / r) / (r * r);
}

interface GeodesicResult {
  points: Array<{ x: number; y: number; r: number; phi: number }>;
  captured: boolean;
  escaped: boolean;
  precessionDeg: number | null;
  deflectionDeg: number | null;
  rMin: number;
}

function integrateMassiveGeodesic(L: number, r0: number): GeodesicResult {
  // Exact 2nd-order Schwarzschild radial ODE (M = 1):
  // d^2 r / dtau^2 = -1/r^2 + L^2/r^3 - 3 L^2/r^4,   dphi/dtau = L/r^2
  let r = r0;
  let dr = 0;
  let phi = 0;
  const dt = 0.22;
  const maxSteps = 2200;
  const points: Array<{ x: number; y: number; r: number; phi: number }> = [
    { x: r, y: 0, r, phi: 0 },
  ];
  let captured = false;
  let escaped = false;
  let rMin = r;
  let prevDr = 0;
  const apastronPhis: number[] = [0];

  const deriv = (rv: number, drv: number): [number, number, number] => {
    const r2 = rv * rv;
    const r3 = r2 * rv;
    const r4 = r3 * rv;
    const ddr = -1 / r2 + (L * L) / r3 - (3 * L * L) / r4;
    const dphi = L / r2;
    return [drv, ddr, dphi];
  };

  for (let step = 0; step < maxSteps; step++) {
    const [k1r, k1v, k1p] = deriv(r, dr);
    const [k2r, k2v, k2p] = deriv(r + 0.5 * dt * k1r, dr + 0.5 * dt * k1v);
    const [k3r, k3v, k3p] = deriv(r + 0.5 * dt * k2r, dr + 0.5 * dt * k2v);
    const [k4r, k4v, k4p] = deriv(r + dt * k3r, dr + dt * k3v);

    const nextR = r + (dt / 6) * (k1r + 2 * k2r + 2 * k3r + k4r);
    const nextDr = dr + (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    const nextPhi = phi + (dt / 6) * (k1p + 2 * k2p + 2 * k3p + k4p);

    if (prevDr > 0 && nextDr <= 0 && step > 10) {
      apastronPhis.push(nextPhi);
    }
    prevDr = nextDr;
    r = nextR;
    dr = nextDr;
    phi = nextPhi;
    if (r < rMin) rMin = r;

    if (step % 2 === 0) {
      points.push({ x: r * Math.cos(phi), y: r * Math.sin(phi), r, phi });
    }
    if (r <= 2.04) {
      captured = true;
      points.push({ x: 2.0 * Math.cos(phi), y: 2.0 * Math.sin(phi), r: 2.0, phi });
      break;
    }
    if (r > 24) {
      escaped = true;
      break;
    }
    if (phi > 7.2 * Math.PI) break;
  }

  let precessionDeg: number | null = null;
  if (apastronPhis.length >= 2) {
    const dPhi = apastronPhis[1] - apastronPhis[0] - 2 * Math.PI;
    precessionDeg = (dPhi * 180) / Math.PI;
  }

  return { points, captured, escaped, precessionDeg, deflectionDeg: null, rMin };
}

function integrateNullGeodesic(b: number): GeodesicResult {
  // Exact null geodesic (M=1, E=1, L=b):
  // d^2 r / dlam^2 = b^2 (1/r^3 - 3/r^4),   dphi / dlam = -b / r^2 (photon from x=-19, y=+b moving +x)
  const xStart = -19.0;
  let r = Math.hypot(xStart, b);
  let phi = Math.PI - Math.atan2(b, -xStart);
  const uStart = uEffNull(r);
  let dr = -Math.sqrt(Math.max(0.01, 1 - b * b * uStart));

  const dLam = 0.08;
  const maxSteps = 1200;
  const points: Array<{ x: number; y: number; r: number; phi: number }> = [
    { x: r * Math.cos(phi), y: r * Math.sin(phi), r, phi },
  ];
  let captured = false;
  let rMin = r;
  let prevHeading = 0; // initial asymptotic heading along +x
  let accumDeflection = 0;

  const deriv = (rv: number, drv: number): [number, number, number] => {
    const r2 = rv * rv;
    const r3 = r2 * rv;
    const r4 = r3 * rv;
    const ddr = b * b * (1 / r3 - 3 / r4);
    const dphi = -b / r2;
    return [drv, ddr, dphi];
  };

  for (let step = 0; step < maxSteps; step++) {
    const [k1r, k1v, k1p] = deriv(r, dr);
    const [k2r, k2v, k2p] = deriv(r + 0.5 * dLam * k1r, dr + 0.5 * dLam * k1v);
    const [k3r, k3v, k3p] = deriv(r + 0.5 * dLam * k2r, dr + 0.5 * dLam * k2v);
    const [k4r, k4v, k4p] = deriv(r + dLam * k3r, dr + dLam * k3v);

    r += (dLam / 6) * (k1r + 2 * k2r + 2 * k3r + k4r);
    dr += (dLam / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
    phi += (dLam / 6) * (k1p + 2 * k2p + 2 * k3p + k4p);

    if (r < rMin) rMin = r;

    const dphiNow = -b / (r * r);
    const vx = dr * Math.cos(phi) - r * Math.sin(phi) * dphiNow;
    const vy = dr * Math.sin(phi) + r * Math.cos(phi) * dphiNow;
    const heading = Math.atan2(vy, vx);
    if (step > 0) {
      let diff = heading - prevHeading;
      while (diff > Math.PI) diff -= 2 * Math.PI;
      while (diff < -Math.PI) diff += 2 * Math.PI;
      accumDeflection += -diff; // clockwise bend is positive deflection
    }
    prevHeading = heading;

    if (step % 2 === 0) {
      points.push({ x: r * Math.cos(phi), y: r * Math.sin(phi), r, phi });
    }
    if (r <= 2.04) {
      captured = true;
      points.push({ x: 2.0 * Math.cos(phi), y: 2.0 * Math.sin(phi), r: 2.0, phi });
      break;
    }
    if (step > 40 && r > 20.5) {
      break;
    }
  }

  return {
    points,
    captured,
    escaped: !captured,
    precessionDeg: null,
    deflectionDeg: captured ? null : (accumDeflection * 180) / Math.PI,
    rMin,
  };
}

function YauSchwarzschildLab({ onJumpToExam }: LabWidgetProps) {
  const [mode, setMode] = useState<SchwMode>('massive');
  const [angMom, setAngMom] = useState<number>(3.92);
  const [r0, setR0] = useState<number>(13.5);
  const [impactB, setImpactB] = useState<number>(5.55);

  const handleReset = () => {
    setMode('massive');
    setAngMom(3.92);
    setR0(13.5);
    setImpactB(5.55);
  };

  const bCrit = 3 * Math.sqrt(3); // 5.19615 M
  const lIsco = Math.sqrt(12); // 3.4641 M

  const disc = angMom * angMom * (angMom * angMom - lIsco * lIsco);
  const rUnstable = disc >= 0 ? (angMom * angMom - Math.sqrt(disc)) / 2 : null;
  const rStable = disc >= 0 ? (angMom * angMom + Math.sqrt(disc)) / 2 : null;
  const energyMassive = vEffMassive(r0, angMom);
  const energyNull = 1 / (impactB * impactB);

  const geo = useMemo(() => {
    return mode === 'massive'
      ? integrateMassiveGeodesic(angMom, r0)
      : integrateNullGeodesic(impactB);
  }, [mode, angMom, r0, impactB]);

  // Left potential plot geometry
  const W = 680;
  const H = 310;
  const pL = 48;
  const pT = 30;
  const pW = 286;
  const pH = 236;
  const rPlotMin = 1.6;
  const rPlotMax = 18.0;
  const sxP = (rv: number) => pL + ((rv - rPlotMin) / (rPlotMax - rPlotMin)) * pW;
  const vMin = mode === 'massive' ? -0.14 : -0.01;
  const vMax = mode === 'massive' ? 0.08 : 0.055;
  const syP = (vv: number) => pT + pH - clamp((vv - vMin) / (vMax - vMin), -0.05, 1.05) * pH;

  const potCurve = useMemo(() => {
    const pts: string[] = [];
    const N = 150;
    for (let i = 0; i <= N; i++) {
      const rv = 2.02 + (i / N) * (rPlotMax - 2.02);
      const val = mode === 'massive' ? vEffMassive(rv, angMom) : uEffNull(rv);
      if (val < vMin - 0.02 || val > vMax + 0.02) continue;
      pts.push(`${pts.length === 0 ? 'M' : 'L'} ${sxP(rv).toFixed(1)} ${syP(val).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [mode, angMom, vMin, vMax]);

  // Right equatorial orbit plot
  const ocx = 510;
  const ocy = 152;
  const oScale = mode === 'massive' ? 7.6 : 7.0;
  const ox = (x: number) => ocx + x * oScale;
  const oy = (y: number) => ocy - y * oScale;

  const orbitPath = useMemo(() => {
    return geo.points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${ox(pt.x).toFixed(1)} ${oy(pt.y).toFixed(1)}`)
      .join(' ');
  }, [geo, oScale]);

  const weakDeflectionDeg = ((4 / impactB) * 180) / Math.PI;

  const stateSummary =
    mode === 'massive'
      ? `有质量粒子 | L/M = ${fmt(angMom, 2)} (L_ISCO = 3.46) | r₀ = ${fmt(r0, 1)}M | ${geo.captured ? '跌入黑洞视界 r_s = 2M!' : `束缚玫瑰进动 · 近日点进动 Δφ ≈ ${geo.precessionDeg !== null ? `${fmt(geo.precessionDeg, 1)}°/圈` : '计算中'}`}`
      : `光子测地线 | 瞄准距 b = ${fmt(impactB, 2)}M vs 临界 b_c = 3√3M ≈ 5.20M | ${geo.captured ? '被黑洞俘获（b < b_c）!' : `引力偏折 Δθ_GR = ${fmt(geo.deflectionDeg ?? 0, 1)}° (弱场 4M/b = ${fmt(weakDeflectionDeg, 1)}°)`}`;

  const equations =
    mode === 'massive'
      ? [
          `$V_{\\text{eff}}(r) = -\\frac{M}{r} + \\frac{L^2}{2r^2} - \\frac{ML^2}{r^3},\\quad \\mathcal{E} = ${fmtSigned(energyMassive, 4)}$`,
          `$r_{\\text{ISCO}} = 6M,\\quad ${rUnstable !== null && rStable !== null ? `r_- = ${fmt(rUnstable, 2)}M\\;(\\text{不稳定}),\\; r_+ = ${fmt(rStable, 2)}M\\;(\\text{稳定})` : 'L < \\sqrt{12}M:\\; \\text{无圆轨道，必然坠毁}'}$`,
        ]
      : [
          `$U_{\\text{null}}(r) = \\frac{1}{r^2}\\left(1 - \\frac{2M}{r}\\right),\\quad r_{\\text{ph}} = 3M,\\quad b_c = 3\\sqrt{3}\\,M \\approx 5.20\\,M$`,
          `$\\frac{1}{b^2} = ${fmt(energyNull, 4)}\\;\\text{vs}\\; U_{\\max} = \\frac{1}{27M^2} \\approx 0.0370,\\quad ${geo.captured ? '\\text{光子落入视界 } r_s=2M' : `\\Delta\\theta_{\\text{RK4}} = ${fmt(geo.deflectionDeg ?? 0, 1)}^\\circ,\\; \\Delta\\theta_{\\text{weak}} = \\frac{4M}{b} = ${fmt(weakDeflectionDeg, 1)}^\\circ`}$`,
        ];

  const controls = (
    <>
      <div style={{ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <button type="button" className={`btn btn--xs ${mode === 'massive' ? 'btn--primary' : 'btn--secondary'}`} onClick={() => setMode('massive')}>
          有质量粒子（ISCO 与近日点进动）
        </button>
        <button type="button" className={`btn btn--xs ${mode === 'null' ? 'btn--primary' : 'btn--secondary'}`} onClick={() => setMode('null')}>
          光子测地线（光子球与光线偏折）
        </button>
      </div>
      {mode === 'massive' ? (
        <>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>比角动量 L/M（ISCO 临界 √12 ≈ 3.46）</span>
              <span className="lab-slider__val">{fmt(angMom, 2)} M</span>
            </div>
            <input type="range" min={2.9} max={4.9} step={0.04} value={angMom} onChange={(e) => setAngMom(parseFloat(e.target.value))} />
          </label>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>远日点释放半径 r₀/M（ṙ₀ = 0）</span>
              <span className="lab-slider__val">{fmt(r0, 1)} M</span>
            </div>
            <input type="range" min={6.5} max={17.0} step={0.3} value={r0} onChange={(e) => setR0(parseFloat(e.target.value))} />
          </label>
        </>
      ) : (
        <label className="lab-slider" style={{ gridColumn: '1 / -1' }}>
          <div className="lab-slider__top">
            <span>光子瞄准距 b/M（临界俘获 b_c = 3√3M ≈ 5.20M）</span>
            <span className="lab-slider__val">{fmt(impactB, 2)} M</span>
          </div>
          <input type="range" min={3.2} max={10.0} step={0.05} value={impactB} onChange={(e) => setImpactB(parseFloat(e.target.value))} />
        </label>
      )}
    </>
  );

  return (
    <LabShell
      labId="yau-schwarzschild"
      title="史瓦西有效势、RK4 测地线进动与强场光线偏折"
      subtitle="左图绘制相对论有效势（标出视界 $2M$、光子球 $3M$、ISCO $6M$），右图实时用四阶 Runge–Kutta 积分精确赤道面测地线。"
      moduleTag="模块 5 · 广义相对论"
      prediction={{
        question: '在史瓦西黑洞外，自由下落的有质量粒子能维持**稳定**圆轨道的最小半径（ISCO）是多少？光子被黑洞俘获的临界瞄准距 $b_c$ 是多少？',
        options: [
          '稳定圆轨道一直存在到视界 $r=2M$；光子只要 $b > 2M$ 就不会被俘获',
          'ISCO 位于 $r = 6M$（内侧存在不稳定圆轨道直至 $3M$）；光子临界瞄准距 $b_c = 3\\sqrt{3}M \\approx 5.20M$（大于视界半径的 2.6 倍！）',
          'ISCO 位于光子球 $r = 3M$；光子临界瞄准距 $b_c = 3M$',
          '牛顿引力与广义相对论对圆轨道稳定性给出相同结论',
        ],
        correctIndex: 1,
        explanation:
          '有效势中的广义相对论项 $-ML^2/r^3$ 在小 $r$ 处压倒离心势垒 $+L^2/(2r^2)$，使势阱在 $r=6M$（$L=\\sqrt{12}M$）处彻底消失；对光子而言，势垒极大值在 $r_{\\text{ph}}=3M$ 处给出 $U_{\\max}=1/(27M^2)$，故所有 $b < 3\\sqrt{3}M$ 的光线都会螺旋落入黑洞。',
      }}
      experimentPrompt="在「有质量粒子」模式下，先将 $L/M$ 降到 $3.46$ 以下观察粒子越过势垒坠入视界，再调回 $3.92$ 欣赏强场玫瑰线进动；切换到「光子测地线」把 $b$ 逼近 $5.25M$ 观察强场甩尾偏折并越过 $5.20M$ 触发俘获！"
      equations={equations}
      stateSummary={stateSummary}
      examProblemId="yau-w-24-hr"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={controls}
    >
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxWidth: 680 }} role="img" aria-label="史瓦西有效势与RK4测地线图">
        <defs>
          <clipPath id="schw-pot-clip">
            <rect x={pL} y={pT} width={pW} height={pH} />
          </clipPath>
          <clipPath id="schw-orb-clip">
            <rect x={356} y={18} width={308} height={268} />
          </clipPath>
        </defs>
        <rect x={0} y={0} width={W} height={H} fill={PAL.paper} />

        {/* Left Panel: Effective Potential */}
        <text x={pL} y={20} fontSize={11} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
          {mode === 'massive' ? '有效势 V_eff(r)（含 −ML²/r³ 项）' : '光子有效势 U_null(r) = (1−2M/r)/r²'}
        </text>
        <rect x={pL} y={pT} width={pW} height={pH} fill={PAL.paper} stroke={PAL.border} />

        <g clipPath="url(#schw-pot-clip)">
          {/* Horizon shaded region r <= 2M */}
          <rect x={pL} y={pT} width={Math.max(0, sxP(2) - pL)} height={pH} fill={PAL.ink} fillOpacity={0.14} />

          {/* Reference radii lines */}
          <line x1={sxP(2)} y1={pT} x2={sxP(2)} y2={pT + pH} stroke={PAL.ink} strokeWidth={1.3} />
          <line x1={sxP(3)} y1={pT} x2={sxP(3)} y2={pT + pH} stroke={PAL.amber} strokeWidth={1.1} strokeDasharray="3 3" />
          {mode === 'massive' && (
            <line x1={sxP(6)} y1={pT} x2={sxP(6)} y2={pT + pH} stroke={PAL.green} strokeWidth={1.1} strokeDasharray="4 3" />
          )}

          {/* Zero line */}
          <line x1={pL} y1={syP(0)} x2={pL + pW} y2={syP(0)} stroke={PAL.grid} />

          {/* Potential Curve */}
          <path d={potCurve} fill="none" stroke={PAL.blue} strokeWidth={2.2} />

          {/* Current energy level line */}
          <line
            x1={pL}
            y1={syP(mode === 'massive' ? energyMassive : energyNull)}
            x2={pL + pW}
            y2={syP(mode === 'massive' ? energyMassive : energyNull)}
            stroke={PAL.rust}
            strokeWidth={1.5}
            strokeDasharray="5 3"
          />

          {/* Circular orbit extrema markers in massive mode */}
          {mode === 'massive' && rUnstable !== null && rUnstable <= rPlotMax && (
            <circle cx={sxP(rUnstable)} cy={syP(vEffMassive(rUnstable, angMom))} r={4} fill={PAL.paper} stroke={PAL.rust} strokeWidth={2} />
          )}
          {mode === 'massive' && rStable !== null && rStable <= rPlotMax && (
            <circle cx={sxP(rStable)} cy={syP(vEffMassive(rStable, angMom))} r={4} fill={PAL.green} stroke={PAL.paper} strokeWidth={1.2} />
          )}
          {mode === 'null' && (
            <circle cx={sxP(3)} cy={syP(1 / 27)} r={4.2} fill={PAL.amber} stroke={PAL.paper} strokeWidth={1.2} />
          )}
        </g>

        {/* X ticks */}
        {[2, 3, 6, 10, 14, 18].map((rv) => (
          <text key={rv} x={sxP(rv)} y={pT + pH + 15} textAnchor="middle" fontSize={9.5} fontFamily={FONT_MONO} fill={rv === 3 ? PAL.amber : rv === 6 ? PAL.green : PAL.muted}>
            {rv}M
          </text>
        ))}
        <text x={pL + pW / 2} y={H - 8} textAnchor="middle" fontSize={10} fontFamily={FONT_SANS} fill={PAL.ink}>
          径向坐标 r / M
        </text>
        <text x={sxP(3) + 4} y={pT + 14} fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.amber}>
          {mode === 'null' ? 'r_ph=3M (U=1/27)' : '3M'}
        </text>
        {mode === 'massive' && (
          <text x={sxP(6) + 4} y={pT + 26} fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.green}>
            ISCO 6M
          </text>
        )}

        {/* Right Panel: 2D Equatorial Orbit */}
        <rect x={356} y={18} width={308} height={268} fill={PAL.paperAlt} fillOpacity={0.38} stroke={PAL.border} rx={3} />
        <text x={366} y={35} fontSize={11} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
          赤道面 RK4 精确测地线
        </text>
        <text x={656} y={35} textAnchor="end" fontSize={9.5} fontFamily={FONT_MONO} fill={geo.captured ? PAL.rust : PAL.green}>
          {geo.captured ? '已落入视界' : mode === 'massive' ? '束缚进动' : `偏折 ${fmt(geo.deflectionDeg ?? 0, 1)}°`}
        </text>

        <g clipPath="url(#schw-orb-clip)">
          {/* Reference circles: ISCO 6M, Photon sphere 3M, Event Horizon 2M */}
          {mode === 'massive' && (
            <circle cx={ocx} cy={ocy} r={6 * oScale} fill="none" stroke={PAL.green} strokeOpacity={0.5} strokeWidth={1.1} strokeDasharray="4 3" />
          )}
          <circle cx={ocx} cy={ocy} r={3 * oScale} fill="none" stroke={PAL.amber} strokeOpacity={0.75} strokeWidth={1.2} strokeDasharray="3 2" />

          {/* Undeflected straight reference line in null mode */}
          {mode === 'null' && (
            <line x1={360} y1={oy(impactB)} x2={660} y2={oy(impactB)} stroke={PAL.muted} strokeWidth={1} strokeDasharray="4 4" />
          )}

          {/* Exact RK4 geodesic curve */}
          <path d={orbitPath} fill="none" stroke={mode === 'massive' ? PAL.blue : PAL.rust} strokeWidth={2.1} />

          {/* Event Horizon Black Hole */}
          <circle cx={ocx} cy={ocy} r={2 * oScale} fill={PAL.ink} />
          <text x={ocx} y={ocy + 3.5} textAnchor="middle" fontSize={8.5} fontFamily={FONT_MONO} fill={PAL.paper}>
            2M
          </text>

          {/* Starting point marker */}
          {geo.points.length > 0 && (
            <circle cx={ox(geo.points[0].x)} cy={oy(geo.points[0].y)} r={3.6} fill={PAL.green} stroke={PAL.paper} strokeWidth={1} />
          )}
        </g>

        {/* Legend bottom right */}
        <text x={366} y={278} fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.muted}>
          黑圆: r_s=2M | 琥珀虚圈: r_ph=3M {mode === 'massive' ? '| 绿虚圈: ISCO 6M' : `| b_c≈${fmt(bCrit, 2)}M`}
        </text>
      </svg>
    </LabShell>
  );
}

/* ============================================================================
 * LAB 7: yau-penrose — Penrose Conformal Diagram Explorer
 * ============================================================================ */

type PenrosePreset = 'minkowski' | 'schwarzschild' | 'desitter';

function buildJaggedSingularity(x1: number, x2: number, y: number, teeth = 26, amp = 4.2): string {
  const pts: string[] = [];
  for (let i = 0; i <= teeth; i++) {
    const t = i / teeth;
    const x = x1 + t * (x2 - x1);
    const dy = i === 0 || i === teeth ? 0 : i % 2 === 1 ? -amp : amp;
    pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${(y + dy).toFixed(1)}`);
  }
  return pts.join(' ');
}

function YauPenroseLab({ onJumpToExam }: LabWidgetProps) {
  const [preset, setPreset] = useState<PenrosePreset>('schwarzschild');
  const [progress, setProgress] = useState<number>(0.68);
  const [startOffset, setStartOffset] = useState<number>(0.55);

  const handleReset = () => {
    setPreset('schwarzschild');
    setProgress(0.68);
    setStartOffset(0.55);
  };

  const presetLabel: Record<PenrosePreset, string> = {
    minkowski: '闵氏时空钻石',
    schwarzschild: 'Kruskal 黑洞四区域',
    desitter: '德西特时空矩形',
  };

  // Left diagram frame: x in [14, 398], y in [14, 296] (center 205, 156)
  // Exact 45-degree Kruskal conformal geometry with half-diagonal D = 84:
  // Horizons at ±45° through (cx, cy), top/bottom spacelike singularities r=0 at cy ± D,
  // right/left spatial infinities i^0 at cx ± 2D.
  const cx = 205;
  const cy = 156;
  const D = 84;

  // Observer curve in Kruskal: starts in Region I at (xStart, yStart) and curves smoothly timelike (|dx/dy| < 1!) across H+ into Region II hitting r=0!
  const kruskalObs = useMemo(() => {
    const startX = cx + D * (0.62 + startOffset * 0.65);
    const startY = cy + D * 0.52;
    const endX = cx + D * (0.05 + startOffset * 0.42);
    const endY = cy - D + 2;
    const pts: Array<{ x: number; y: number; inside: boolean }> = [];
    const N = 60;
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      // Smooth cubic timelike path with |dx/dy| < 0.72 everywhere (strictly inside 45° light cone!)
      const x = startX + (endX - startX) * (0.65 * s + 0.35 * s * s);
      const y = startY + (endY - startY) * s;
      // Region II condition: above both horizons => (y - cy) < -|x - cx|
      const inside = y - cy < -Math.abs(x - cx);
      pts.push({ x, y, inside });
    }
    return pts;
  }, [startOffset]);

  // Minkowski right-half diamond: r=0 axis from (cx-60, cy+110) to (cx-60, cy-110), i^0 at (cx+50, cy) -> exact 45°!
  const minkL = 104;
  const minkX0 = cx - 54;
  const minkObs = useMemo(() => {
    // Constant-r worldline x(t) = r0 in Minkowski conformal coords:
    // U = atan(t - r0), V = atan(t + r0), T = (V+U)/2 in (-pi/2, pi/2), R = (V-U)/2 in (0, pi/2)
    const rVal = 0.25 + startOffset * 2.2;
    const pts: Array<{ x: number; y: number }> = [];
    const N = 60;
    for (let i = 0; i <= N; i++) {
      const s = -1 + (2 * i) / N;
      const tVal = Math.tan(s * 1.38);
      const U = Math.atan(tVal - rVal);
      const V = Math.atan(tVal + rVal);
      const T = (V + U) / Math.PI; // -1..1
      const R = (V - U) / Math.PI; // 0..1
      pts.push({ x: minkX0 + R * minkL, y: cy - T * minkL });
    }
    return pts;
  }, [startOffset]);

  // de Sitter square: width = 200 (chi in [0, pi]), height = 200 (T in [-pi/2, pi/2]) => exact 45° diagonals!
  const dsSize = 196;
  const dsLeft = cx - dsSize / 2;
  const dsTop = cy - dsSize / 2;
  const dsObs = useMemo(() => {
    const chiFrac = 0.1 + startOffset * 0.72;
    const pts: Array<{ x: number; y: number }> = [];
    const N = 50;
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const x = dsLeft + dsSize * clamp(chiFrac + 0.08 * Math.sin(s * Math.PI), 0.04, 0.96);
      const y = dsTop + dsSize * (0.94 - 0.88 * s);
      pts.push({ x, y });
    }
    return pts;
  }, [startOffset]);

  const activeIdx =
    preset === 'schwarzschild'
      ? Math.round(progress * (kruskalObs.length - 1))
      : preset === 'minkowski'
        ? Math.round(progress * (minkObs.length - 1))
        : Math.round(progress * (dsObs.length - 1));

  const curPt =
    preset === 'schwarzschild'
      ? kruskalObs[activeIdx]
      : preset === 'minkowski'
        ? { ...minkObs[activeIdx], inside: false }
        : { ...dsObs[activeIdx], inside: false };

  const inHorizon = preset === 'schwarzschild' && curPt.inside;
  const dsBeyondHorizon =
    preset === 'desitter' &&
    curPt.x - dsLeft > dsTop + dsSize - curPt.y; // outside north-pole future event horizon (diagonal from top-left to bottom-right)

  const stateSummary =
    preset === 'schwarzschild'
      ? `Kruskal 黑洞彭罗斯图 | 观测者进度 ${(progress * 100).toFixed(0)}% | ${inHorizon ? '已穿越事件视界 r=2M 进入区域 II（未来光锥全指向 r=0 奇点！）' : '位于区域 I 外部宇宙（向外光线仍可逃逸至 ℐ⁺）'}`
      : preset === 'minkowski'
        ? `闵氏时空彭罗斯钻石 | 恒定半径世界线 r = ${fmt(0.25 + startOffset * 2.2, 2)} | 所有类时线起于 i⁻ 终于 i⁺，所有光线 45° 射向 ℐ⁺`
        : `德西特时空矩形 | 共形时刻进度 ${(progress * 100).toFixed(0)}% | ${dsBeyondHorizon ? '已越过北极观测者的宇宙学事件视界，发出的信号永远无法到达 χ=0！' : '仍处于北极观测者的因果视界之内'}`;

  const equations =
    preset === 'schwarzschild'
      ? [
          `$\\text{共形紧致化保持光锥恒为 } \\pm 45^\\circ:\\quad \\mathrm{d}\\tilde s^2 = \\Omega^2(x)\\,\\mathrm{d}s^2,\\quad \\text{视界 } r=2M \\text{ 为零超曲面}$`,
          `$\\text{区域判定：}${inHorizon ? '\\text{Region II }(r < 2M):\\; \\nabla r\\text{ 变为类时，}r=0\\text{ 是未来类空超曲面!}' : '\\text{Region I }(r > 2M):\\; \\text{外向零测地线可达未来类光无穷 }\\mathscr{I}^+'}$`,
        ]
      : preset === 'minkowski'
        ? [
            `$U = \\arctan(t - r),\\quad V = \\arctan(t + r),\\quad T = \\frac{V+U}{2},\\quad R = \\frac{V-U}{2} \\ge 0$`,
            `$i^-\\;(\\text{过去类时无穷}),\\quad i^+\\;(\\text{未来类时无穷}),\\quad i^0\\;(\\text{空间无穷}),\\quad \\mathscr{I}^\\pm\\;(\\text{类光无穷})$`,
          ]
        : [
            `$\\mathrm{d}s^2_{\\mathrm{dS}_4} = \\frac{L^2}{\\cos^2 T}\\left(-\\mathrm{d}T^2 + \\mathrm{d}\\chi^2 + \\sin^2\\chi\\,\\mathrm{d}\\Omega_2^2\\right),\\quad T\\in(-\\tfrac{\\pi}{2},\\tfrac{\\pi}{2})$`,
            `$\\mathscr{I}^+\\text{ 与 }\\mathscr{I}^-\\text{ 均为类空超曲面}\\implies \\text{存在宇宙学事件视界与粒子视界}$`,
          ];

  const controls = (
    <>
      <div style={{ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {(['minkowski', 'schwarzschild', 'desitter'] as PenrosePreset[]).map((p) => (
          <button key={p} type="button" className={`btn btn--xs ${preset === p ? 'btn--primary' : 'btn--secondary'}`} onClick={() => setPreset(p)}>
            {presetLabel[p]}
          </button>
        ))}
      </div>
      <label className="lab-slider">
        <div className="lab-slider__top">
          <span>观测者沿世界线推进（共形时间 / 固有时进度）</span>
          <span className="lab-slider__val">{(progress * 100).toFixed(0)}%</span>
        </div>
        <input type="range" min={0.02} max={0.98} step={0.01} value={progress} onChange={(e) => setProgress(parseFloat(e.target.value))} />
      </label>
      <label className="lab-slider">
        <div className="lab-slider__top">
          <span>{preset === 'schwarzschild' ? '初始下落半径偏置 r_start' : preset === 'minkowski' ? '恒定半径世界线 r₀' : '观测者共动角位置 χ₀/π'}</span>
          <span className="lab-slider__val">{fmt(startOffset, 2)}</span>
        </div>
        <input type="range" min={0.1} max={0.95} step={0.05} value={startOffset} onChange={(e) => setStartOffset(parseFloat(e.target.value))} />
      </label>
    </>
  );

  // Local 45° future light cone polygon at curPt
  const coneSz = 22;
  const conePoly = `${curPt.x.toFixed(1)},${curPt.y.toFixed(1)} ${(curPt.x - coneSz).toFixed(1)},${(curPt.y - coneSz).toFixed(1)} ${(curPt.x + coneSz).toFixed(1)},${(curPt.y - coneSz).toFixed(1)}`;

  return (
    <LabShell
      labId="yau-penrose"
      title="彭罗斯共形图探索器（因果结构与视界）"
      subtitle={"通过共形紧致化将无限时空映入有限区域且严格保持光锥 $45^\\circ$ 不变，直观比较闵氏钻石、Kruskal 黑洞四区域与德西特宇宙视界。"}
      moduleTag="模块 5 · 广义相对论"
      prediction={{
        question: '在 Kruskal 黑洞彭罗斯图中，当飞船跨过事件视界 $r=2M$ 进入区域 II 后，为什么即使开动无限大推力的火箭也无法绕开奇点 $r=0$？',
        options: [
          '因为视界内部引力加速度变成无穷大，火箭燃料不够',
          '因为 $r=0$ 在区域 II 中是一条水平**类空**超曲面（未来时刻而非空间某点），整个 $45^\\circ$ 未来光锥的所有方向都必然终结于 $r=0$',
          '因为黑洞内部光锥倾倒成水平线，不再保持 $45^\\circ$',
          '只要飞船沿逆时针切向加速就能停在 $r=M$ 的轨道上',
        ],
        correctIndex: 1,
        explanation:
          '在彭罗斯图中，光锥处处严格保持 $45^\\circ$，而区域 II 顶部的 $r=0$ 奇点是一条水平类空线！跨过 $45^\\circ$ 视界后，你的整个未来光锥（无论向左还是向右发射光子）都完全被水平奇点截断——避开 $r=0$ 如同试图避开“明天”。',
      }}
      experimentPrompt={"在「Kruskal 黑洞四区域」拖动世界线进度条从 $10\\%$ 推至 $90\\%$，观察观测者局域 $45^\\circ$ 未来光锥在跨过 $r=2M$ 视界前后能否触及 $\\mathscr{I}^+$；再切到「德西特矩形」体会类空 $\\mathscr{I}^+$ 导致的宇宙学事件视界！"}
      equations={equations}
      stateSummary={stateSummary}
      examProblemId="yau-w-24-hr"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={controls}
    >
      <svg viewBox="0 0 680 310" style={{ width: '100%', maxWidth: 680 }} role="img" aria-label="彭罗斯共形图">
        <rect x={0} y={0} width={680} height={310} fill={PAL.paper} />
        <rect x={14} y={14} width={384} height={282} fill={PAL.paperAlt} fillOpacity={0.35} stroke={PAL.border} rx={3} />

        {/* MINKOWSKI DIAMOND */}
        {preset === 'minkowski' && (
          <g>
            <polygon
              points={`${minkX0},${cy - minkL} ${minkX0 + minkL},${cy} ${minkX0},${cy + minkL}`}
              fill={PAL.paper}
              stroke={PAL.blue}
              strokeWidth={1.8}
            />
            <line x1={minkX0} y1={cy - minkL} x2={minkX0} y2={cy + minkL} stroke={PAL.ink} strokeWidth={1.6} strokeDasharray="4 3" />
            {/* Constant-t spacelike slices */}
            {[-0.5, 0, 0.5].map((tf) => (
              <path
                key={tf}
                d={`M ${minkX0} ${cy - tf * minkL} Q ${minkX0 + minkL * 0.52} ${cy - tf * minkL * 0.65} ${minkX0 + minkL} ${cy}`}
                fill="none"
                stroke={PAL.grid}
                strokeWidth={1}
              />
            ))}
            {/* Worldline */}
            <path
              d={minkObs.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')}
              fill="none"
              stroke={PAL.green}
              strokeWidth={2.2}
            />
            {/* Labels */}
            <text x={minkX0 - 8} y={cy} textAnchor="end" fontSize={10} fontFamily={FONT_MONO} fill={PAL.muted}>r = 0</text>
            <text x={minkX0} y={cy - minkL - 8} textAnchor="middle" fontSize={11} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.ink}>i⁺</text>
            <text x={minkX0} y={cy + minkL + 15} textAnchor="middle" fontSize={11} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.ink}>i⁻</text>
            <text x={minkX0 + minkL + 10} y={cy + 4} fontSize={11} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.ink}>i⁰</text>
            <text x={minkX0 + minkL * 0.58} y={cy - minkL * 0.56} fontSize={11} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.blue}>ℐ⁺</text>
            <text x={minkX0 + minkL * 0.58} y={cy + minkL * 0.64} fontSize={11} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.blue}>ℐ⁻</text>
          </g>
        )}

        {/* SCHWARZSCHILD KRUSKAL 4 REGIONS */}
        {preset === 'schwarzschild' && (
          <g>
            {/* Region II (Black Hole interior) */}
            <polygon
              points={`${cx - D},${cy - D} ${cx + D},${cy - D} ${cx},${cy}`}
              fill={PAL.rust}
              fillOpacity={0.12}
            />
            {/* Region IV (White Hole interior) */}
            <polygon
              points={`${cx - D},${cy + D} ${cx + D},${cy + D} ${cx},${cy}`}
              fill={PAL.amber}
              fillOpacity={0.1}
            />
            {/* Region I (Right Exterior) */}
            <polygon
              points={`${cx},${cy} ${cx + D},${cy - D} ${cx + 2 * D},${cy} ${cx + D},${cy + D}`}
              fill={PAL.paper}
              stroke={PAL.blue}
              strokeWidth={1.6}
            />
            {/* Region III (Left Parallel Exterior) */}
            <polygon
              points={`${cx},${cy} ${cx - D},${cy - D} ${cx - 2 * D},${cy} ${cx - D},${cy + D}`}
              fill={PAL.paper}
              fillOpacity={0.75}
              stroke={PAL.blue}
              strokeWidth={1.4}
            />

            {/* 45 deg Event Horizons r = 2M */}
            <line x1={cx - D} y1={cy - D} x2={cx + D} y2={cy + D} stroke={PAL.ink} strokeWidth={1.8} strokeDasharray="5 3" />
            <line x1={cx - D} y1={cy + D} x2={cx + D} y2={cy - D} stroke={PAL.ink} strokeWidth={1.8} strokeDasharray="5 3" />

            {/* Jagged spacelike singularities r = 0 */}
            <path d={buildJaggedSingularity(cx - D, cx + D, cy - D)} fill="none" stroke={PAL.rust} strokeWidth={2.3} />
            <path d={buildJaggedSingularity(cx - D, cx + D, cy + D)} fill="none" stroke={PAL.rust} strokeWidth={2.0} strokeDasharray="3 2" />

            {/* Region numerals */}
            <text x={cx + D * 0.96} y={cy + 4} textAnchor="middle" fontSize={12} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.blue}>I（外部宇宙）</text>
            <text x={cx} y={cy - D * 0.56} textAnchor="middle" fontSize={11.5} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.rust}>II（黑洞内部）</text>
            <text x={cx - D * 0.96} y={cy + 4} textAnchor="middle" fontSize={11} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.muted}>III（平行宇宙）</text>
            <text x={cx} y={cy + D * 0.68} textAnchor="middle" fontSize={11} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.amber}>IV（白洞）</text>

            {/* Singularity & Infinity labels */}
            <text x={cx} y={cy - D - 10} textAnchor="middle" fontSize={10} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.rust}>
              未来类空奇点 r = 0
            </text>
            <text x={cx} y={cy + D + 17} textAnchor="middle" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.muted}>
              过去奇点 r = 0
            </text>
            <text x={cx + D + 4} y={cy - D - 6} fontSize={10} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.ink}>i⁺</text>
            <text x={cx + D + 4} y={cy + D + 13} fontSize={10} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.ink}>i⁻</text>
            <text x={cx + 2 * D + 6} y={cy + 4} fontSize={10.5} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.ink}>i⁰</text>
            <text x={cx + 1.54 * D} y={cy - 0.56 * D} fontSize={10.5} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.blue}>ℐ⁺</text>
            <text x={cx + 1.54 * D} y={cy + 0.64 * D} fontSize={10.5} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.blue}>ℐ⁻</text>

            {/* Infalling timelike worldline */}
            <path
              d={kruskalObs.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')}
              fill="none"
              stroke={PAL.green}
              strokeWidth={2.4}
            />
          </g>
        )}

        {/* DE SITTER RECTANGLE */}
        {preset === 'desitter' && (
          <g>
            {/* Static causal patch for North Pole observer */}
            <polygon
              points={`${dsLeft},${dsTop} ${dsLeft + dsSize * 0.5},${dsTop + dsSize * 0.5} ${dsLeft},${dsTop + dsSize}`}
              fill={PAL.green}
              fillOpacity={0.12}
            />
            <rect x={dsLeft} y={dsTop} width={dsSize} height={dsSize} fill="none" stroke={PAL.ink} strokeWidth={1.6} />
            {/* Spacelike Scri+ and Scri- */}
            <line x1={dsLeft} y1={dsTop} x2={dsLeft + dsSize} y2={dsTop} stroke={PAL.rust} strokeWidth={2.8} />
            <line x1={dsLeft} y1={dsTop + dsSize} x2={dsLeft + dsSize} y2={dsTop + dsSize} stroke={PAL.blue} strokeWidth={2.8} />
            {/* 45 deg cosmological event & particle horizons */}
            <line x1={dsLeft} y1={dsTop} x2={dsLeft + dsSize} y2={dsTop + dsSize} stroke={PAL.ink} strokeWidth={1.5} strokeDasharray="5 3" />
            <line x1={dsLeft} y1={dsTop + dsSize} x2={dsLeft + dsSize} y2={dsTop} stroke={PAL.ink} strokeWidth={1.5} strokeDasharray="5 3" />

            <path
              d={dsObs.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')}
              fill="none"
              stroke={PAL.green}
              strokeWidth={2.3}
            />

            <text x={cx} y={dsTop - 8} textAnchor="middle" fontSize={10.5} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.rust}>
              ℐ⁺（类空未来无穷）
            </text>
            <text x={cx} y={dsTop + dsSize + 16} textAnchor="middle" fontSize={10.5} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.blue}>
              ℐ⁻（类空过去无穷）
            </text>
            <text x={dsLeft - 6} y={cy} textAnchor="end" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.ink}>北极 χ=0</text>
            <text x={dsLeft + dsSize + 6} y={cy} textAnchor="start" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.ink}>南极 χ=π</text>
            <text x={dsLeft + 28} y={cy + 3} fontSize={9.5} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.green}>静态因果菱</text>
          </g>
        )}

        {/* Current observer dot & local 45 deg future light cone */}
        <polygon points={conePoly} fill={inHorizon || dsBeyondHorizon ? PAL.rust : PAL.amber} fillOpacity={0.34} stroke={inHorizon || dsBeyondHorizon ? PAL.rust : PAL.amber} strokeWidth={1.3} />
        <circle cx={curPt.x} cy={curPt.y} r={4.8} fill={PAL.green} stroke={PAL.paper} strokeWidth={1.4} />

        {/* Right Analysis Panel */}
        <g transform="translate(412, 14)">
          <rect x={0} y={0} width={254} height={282} fill={PAL.paperAlt} fillOpacity={0.42} stroke={PAL.border} rx={3} />
          <text x={14} y={24} fontSize={12} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
            因果几何诊断卡
          </text>
          <text x={14} y={46} fontSize={10.5} fontFamily={FONT_MONO} fill={PAL.blue}>
            光锥倾角：严格 ±45°（共形不变）
          </text>
          <line x1={14} y1={58} x2={240} y2={58} stroke={PAL.grid} />

          {preset === 'schwarzschild' && (
            <g fontSize={10.5} fontFamily={FONT_SANS} fill={PAL.ink}>
              <text x={14} y={80} fontWeight={700} fill={inHorizon ? PAL.rust : PAL.green}>
                {inHorizon ? '● 位置：区域 II（黑洞视界内 r < 2M）' : '● 位置：区域 I（外部渐近平坦区 r > 2M）'}
              </text>
              <text x={14} y={104} fill={PAL.muted}>
                {inHorizon ? '向外/向内两条 45° 光线均射向顶部' : '右侧 45° 光线可沿零测地线逃至 ℐ⁺，'}
              </text>
              <text x={14} y={121} fill={PAL.muted}>
                {inHorizon ? '锯齿状类空奇点 r = 0，无法逃逸！' : '远方观测者仍可接收到飞船发出的光。'}
              </text>
              <line x1={14} y1={140} x2={240} y2={140} stroke={PAL.grid} />
              <text x={14} y={162} fontWeight={700} fill={PAL.ink}>坐标特征翻转（r = 2M）：</text>
              <text x={14} y={182} fontFamily={FONT_MONO} fontSize={10} fill={PAL.green}>r &gt; 2M: ∂_t 类时, ∂_r 类空</text>
              <text x={14} y={200} fontFamily={FONT_MONO} fontSize={10} fill={PAL.rust}>r &lt; 2M: ∂_r 类时, ∂_t 类空</text>
              <text x={14} y={226} fontSize={10} fill={PAL.muted}>因此 r = 0 不是“中心某一点”，</text>
              <text x={14} y={243} fontSize={10} fill={PAL.muted}>而是所有坠落者的必然未来终点。</text>
            </g>
          )}

          {preset === 'minkowski' && (
            <g fontSize={10.5} fontFamily={FONT_SANS} fill={PAL.ink}>
              <text x={14} y={80} fontWeight={700} fill={PAL.green}>● 渐近平坦无视界时空</text>
              <text x={14} y={104} fill={PAL.muted}>每条惯性类时世界线均从过去类时无穷</text>
              <text x={14} y={121} fill={PAL.muted}>i⁻ 出发，最终汇聚于未来类时无穷 i⁺。</text>
              <text x={14} y={148} fill={PAL.muted}>所有类空超面（t = const）汇聚于空间</text>
              <text x={14} y={165} fill={PAL.muted}>无穷 i⁰；光线从 ℐ⁻ 沿 45° 直达 ℐ⁺。</text>
              <text x={14} y={196} fontWeight={700} fill={PAL.blue}>未来光锥无截断：无任何事件视界。</text>
            </g>
          )}

          {preset === 'desitter' && (
            <g fontSize={10.5} fontFamily={FONT_SANS} fill={PAL.ink}>
              <text x={14} y={80} fontWeight={700} fill={dsBeyondHorizon ? PAL.rust : PAL.green}>
                {dsBeyondHorizon ? '● 已越过北极观测者的事件视界' : '● 位于北极观测者的因果视界内'}
              </text>
              <text x={14} y={104} fill={PAL.muted}>正宇宙学常数 Λ &gt; 0 导致加速膨胀，</text>
              <text x={14} y={121} fill={PAL.muted}>使得 ℐ⁺ 成为水平类空边界。</text>
              <text x={14} y={148} fill={PAL.muted}>从北极 i⁺ 向过去画 45° 光锥，即得</text>
              <text x={14} y={165} fill={PAL.muted}>北极观测者的宇宙学事件视界；左侧</text>
              <text x={14} y={182} fill={PAL.muted}>绿色菱形为双向可通信的静态片区。</text>
            </g>
          )}
        </g>
      </svg>
    </LabShell>
  );
}

/* ============================================================================
 * LAB 8: yau-killing — Killing Vectors & Conserved Geodesic Momenta
 * ============================================================================ */

type KillingManifold = 'sphere' | 'hyperbolic' | 'plane';

function YauKillingLab({ onJumpToExam }: LabWidgetProps) {
  const [manifold, setManifold] = useState<KillingManifold>('sphere');
  const [param, setParam] = useState<number>(36); // inclination deg (sphere/plane) or offset rho0 (hyperbolic)
  const [arcPos, setArcPos] = useState<number>(0.38); // normalized position along geodesic [0..1]

  const handleReset = () => {
    setManifold('sphere');
    setParam(36);
    setArcPos(0.38);
  };

  // Evaluate geodesic curve + live Killing inner product Q(s) = g(K, xdot)
  const sampleData = useMemo(() => {
    const N = 80;
    const rows: Array<{
      s: number;
      metricFactor: number;
      coordRate: number;
      Q: number;
      // 2D projected coordinates for left panel (centered at 170, 152)
      px: number;
      py: number;
      kx: number;
      ky: number;
      vx: number;
      vy: number;
    }> = [];

    const cx = 172;
    const cy = 152;
    const R = 108;

    if (manifold === 'sphere') {
      const alpha = (clamp(param, 10, 82) * Math.PI) / 180;
      const cosA = Math.cos(alpha);
      const sinA = Math.sin(alpha);
      // View rotation for 3D sphere
      const projS = (x: number, y: number, z: number) => ({
        px: cx + (0.88 * y - 0.44 * x) * R,
        py: cy - (0.9 * z - 0.24 * x - 0.16 * y) * R,
      });

      for (let i = 0; i <= N; i++) {
        const s = (i / N) * Math.PI * 1.45 - Math.PI * 0.25;
        const x = Math.cos(s);
        const y = Math.sin(s) * cosA;
        const z = Math.sin(s) * sinA;
        // Tangent xdot
        const dx = -Math.sin(s);
        const dy = Math.cos(s) * cosA;
        const dz = Math.cos(s) * sinA;
        // Killing vector K = d/dphi = (-y, x, 0) in R^3
        const kx3 = -y;
        const ky3 = x;
        const sin2Theta = Math.max(1e-4, x * x + y * y);
        const dPhi = (x * dy - y * dx) / sin2Theta;
        const Q = sin2Theta * dPhi; // identically cos(alpha)!
        const p0 = projS(x, y, z);
        const pK = projS(x + 0.28 * kx3, y + 0.28 * ky3, z);
        const pV = projS(x + 0.28 * dx, y + 0.28 * dy, z + 0.28 * dz);
        rows.push({
          s,
          metricFactor: sin2Theta,
          coordRate: dPhi,
          Q,
          px: p0.px,
          py: p0.py,
          kx: pK.px - p0.px,
          ky: pK.py - p0.py,
          vx: pV.px - p0.px,
          vy: pV.py - p0.py,
        });
      }
    } else if (manifold === 'hyperbolic') {
      // Poincare disk H^2, rotational Killing field K = x d_y - y d_x
      // Hyperboloid unit-speed geodesic: X=sinh(s), Y=cosh(s)sinh(rho0), T=cosh(s)cosh(rho0)
      const rho0 = 0.25 + ((param - 10) / 72) * 1.15;
      const shR = Math.sinh(rho0);
      const chR = Math.cosh(rho0);
      for (let i = 0; i <= N; i++) {
        const s = -1.7 + (i / N) * 3.4;
        const X = Math.sinh(s);
        const Y = Math.cosh(s) * shR;
        const T = Math.cosh(s) * chR;
        const dX = Math.cosh(s);
        const dY = Math.sinh(s) * shR;
        const dT = Math.sinh(s) * chR;

        const denom = 1 + T;
        const x = X / denom;
        const y = Y / denom;
        const dx = (dX * denom - X * dT) / (denom * denom);
        const dy = (dY * denom - Y * dT) / (denom * denom);
        const r2 = x * x + y * y;
        const omega = 2 / Math.max(1e-4, 1 - r2);
        const gPhiPhi = omega * omega * r2;
        const dTheta = r2 > 1e-6 ? (y * dx - x * dy) / r2 : 0; // clockwise rotation angle rate
        const Q = omega * omega * (y * dx - x * dy); // exact constant = sinh(rho0)!
        // Screen coords (y up)
        const px = cx + x * R;
        const py = cy - y * R;
        // Killing vector (y, -x) scaled for visual clarity
        const kLen = Math.hypot(x, y) || 1;
        const vLen = Math.hypot(dx, dy) || 1;
        rows.push({
          s,
          metricFactor: gPhiPhi,
          coordRate: dTheta,
          Q,
          px,
          py,
          kx: (y / kLen) * 26 * clamp(kLen * 1.4, 0.35, 1.0),
          ky: (x / kLen) * 26 * clamp(kLen * 1.4, 0.35, 1.0),
          vx: (dx / vLen) * 28,
          vy: (-dy / vLen) * 28,
        });
      }
    } else {
      // Euclidean plane R^2, rotational Killing field K = x d_y - y d_x (conserves L_z = x dy - y dx)
      const alpha = (clamp(param, 10, 82) * Math.PI) / 180;
      const b = 0.65;
      const ux = Math.cos(alpha);
      const uy = Math.sin(alpha);
      // Straight line x(s) = -b*uy + s*ux, y(s) = b*ux + s*uy -> closest distance b, L_z = x*uy - y*ux = -b!
      for (let i = 0; i <= N; i++) {
        const s = -1.35 + (i / N) * 2.7;
        const x = -b * uy + s * ux;
        const y = b * ux + s * uy;
        const r2 = x * x + y * y;
        const dTheta = (y * ux - x * uy) / Math.max(1e-4, r2);
        const Q = y * ux - x * uy; // = +b identically!
        const px = cx + x * 64;
        const py = cy - y * 64;
        const rLen = Math.sqrt(r2) || 1;
        rows.push({
          s,
          metricFactor: r2,
          coordRate: dTheta,
          Q,
          px,
          py,
          kx: (y / rLen) * 24,
          ky: (x / rLen) * 24,
          vx: ux * 28,
          vy: -uy * 28,
        });
      }
    }
    return rows;
  }, [manifold, param]);

  const activeIdx = Math.round(arcPos * (sampleData.length - 1));
  const cur = sampleData[activeIdx];
  const maxYChart = Math.max(
    1.4,
    ...sampleData.map((r) => Math.max(Math.abs(r.metricFactor), Math.abs(r.coordRate), Math.abs(r.Q)))
  ) * 1.12;

  // Right chart coordinates
  const cL = 368;
  const cT = 36;
  const cW = 290;
  const cH = 216;
  const csx = (idx: number) => cL + (idx / (sampleData.length - 1)) * cW;
  const csy = (val: number) => cT + cH - clamp(val / maxYChart, 0, 1) * cH;

  const pathG = sampleData.map((r, i) => `${i === 0 ? 'M' : 'L'} ${csx(i).toFixed(1)} ${csy(r.metricFactor).toFixed(1)}`).join(' ');
  const pathRate = sampleData.map((r, i) => `${i === 0 ? 'M' : 'L'} ${csx(i).toFixed(1)} ${csy(r.coordRate).toFixed(1)}`).join(' ');
  const pathQ = sampleData.map((r, i) => `${i === 0 ? 'M' : 'L'} ${csx(i).toFixed(1)} ${csy(r.Q).toFixed(1)}`).join(' ');
  const geoPath = sampleData.map((r, i) => `${i === 0 ? 'M' : 'L'} ${r.px.toFixed(1)} ${r.py.toFixed(1)}`).join(' ');

  const manifoldTitle: Record<KillingManifold, string> = {
    sphere: '球面 S²（旋转基灵场 ∂_φ）',
    hyperbolic: '庞加莱双曲盘 ℍ²（旋转基灵场）',
    plane: '欧氏平面 ℝ²（旋转/平移基灵场）',
  };

  const stateSummary = `流形: ${manifoldTitle[manifold]} | 当前弧长位置 s = ${fmtSigned(cur.s, 2)} | 度规分量 = ${fmt(cur.metricFactor, 3)} | 角速度 = ${fmt(cur.coordRate, 3)} | 守恒动量 Q = k_μ ẋ^μ = ${fmt(cur.Q, 4)} (严格恒定!)`;

  const equations =
    manifold === 'sphere'
      ? [
          `$\\mathrm{d}s^2 = \\mathrm{d}\\theta^2 + \\sin^2\\theta\\,\\mathrm{d}\\phi^2,\\quad K = \\partial_\\phi,\\quad \\nabla_\\mu K_\\nu + \\nabla_\\nu K_\\mu = 0$`,
          `$Q = g(K,\\dot\\gamma) = \\sin^2\\theta\\,\\dot\\phi = (${fmt(cur.metricFactor, 3)})\\times(${fmt(cur.coordRate, 3)}) = ${fmt(cur.Q, 4)} = \\cos\\alpha\\;(\\text{克莱罗守恒律})$`,
        ]
      : manifold === 'hyperbolic'
        ? [
            `$\\mathrm{d}s^2 = \\frac{4(\\mathrm{d}x^2+\\mathrm{d}y^2)}{(1-r^2)^2},\\quad K = y\\partial_x - x\\partial_y,\\quad \\frac{\\mathrm{d}}{\\mathrm{d}s}(K_\\mu \\dot x^\\mu) = 0$`,
            `$Q = \\Omega^2 r^2 \\dot\\theta = (${fmt(cur.metricFactor, 3)})\\times(${fmt(cur.coordRate, 3)}) = ${fmt(cur.Q, 4)} = \\sinh\\rho_0\\;(\\text{双曲角动量守恒})$`,
          ]
        : [
            `$\\mathrm{d}s^2 = \\mathrm{d}x^2 + \\mathrm{d}y^2,\\quad K_{\\text{rot}} = y\\partial_x - x\\partial_y,\\quad K_{\\text{trans}} = \\partial_x$`,
            `$Q_{\\text{rot}} = r^2\\dot\\theta = (${fmt(cur.metricFactor, 3)})\\times(${fmt(cur.coordRate, 3)}) = ${fmt(cur.Q, 4)} = b,\\quad p_x = \\cos\\alpha = ${fmt(Math.cos((param * Math.PI) / 180), 3)}$`,
          ];

  const controls = (
    <>
      <div style={{ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {(['sphere', 'hyperbolic', 'plane'] as KillingManifold[]).map((m) => (
          <button key={m} type="button" className={`btn btn--xs ${manifold === m ? 'btn--primary' : 'btn--secondary'}`} onClick={() => setManifold(m)}>
            {manifoldTitle[m]}
          </button>
        ))}
      </div>
      <label className="lab-slider">
        <div className="lab-slider__top">
          <span>{manifold === 'sphere' ? '大圆测地线倾角 α' : manifold === 'hyperbolic' ? '双曲测地线离圆心偏距参数' : '直线测地线倾角 α'}</span>
          <span className="lab-slider__val">{param}{manifold === 'hyperbolic' ? '' : '°'}</span>
        </div>
        <input type="range" min={12} max={78} step={2} value={param} onChange={(e) => setParam(parseInt(e.target.value, 10))} />
      </label>
      <label className="lab-slider">
        <div className="lab-slider__top">
          <span>沿测地线扫描弧长位置 s（检验 Q = k_μ ẋ^μ ≡ const）</span>
          <span className="lab-slider__val">{fmtSigned(cur.s, 2)}</span>
        </div>
        <input type="range" min={0} max={1} step={0.01} value={arcPos} onChange={(e) => setArcPos(parseFloat(e.target.value))} />
      </label>
    </>
  );

  const cx = 172;
  const cy = 152;
  const R = 108;

  return (
    <LabShell
      labId="yau-killing"
      title="基灵矢量场与测地线守恒动量（Killing Noether 定理）"
      subtitle={"在球面 $S^2$、庞加莱双曲盘 $\\mathbb{H}^2$ 与欧氏平面上可视化等距对称流（基灵场 $K$）与测地线，实时验证内积 $Q = k_\\mu \\dot x^\\mu$ 沿整条测地线严格为常数。"}
      moduleTag="模块 5 · 广义相对论"
      prediction={{
        question: '粒子沿球面 $S^2$ 上一条倾斜角为 $\\alpha$ 的大圆测地线向高纬度攀升时，其方位角速度 $\\dot\\phi$ 会急剧飙升；此时基灵内积 $Q = g(\\partial_\\phi, \\dot\\gamma) = \\sin^2\\theta\\,\\dot\\phi$ 如何变化？',
        options: [
          '随 $\\dot\\phi$ 一起在高纬度处急剧增大',
          '随 $\\sin^2\\theta$ 缩小而在高纬度处趋近于零',
          '沿整条大圆测地线严格恒定为 $Q = \\cos\\alpha$，因 $\\sin^2\\theta$ 的缩小与 $\\dot\\phi$ 的增大精确抵消',
          '仅在赤道处守恒，离开赤道后不再守恒',
        ],
        correctIndex: 2,
        explanation:
          '由于旋转场 $K=\\partial_\\phi$ 满足基灵方程 $\\mathcal{L}_K g = 0$，利用测地线方程 $\\nabla_{\\dot\\gamma}\\dot\\gamma=0$ 立得 $\\frac{\\mathrm{d}}{\\mathrm{d}s}g(K,\\dot\\gamma) = g(\\nabla_{\\dot\\gamma}K,\\dot\\gamma) = \\frac{1}{2}(\\nabla_\\mu K_\\nu + \\nabla_\\nu K_\\mu)\\dot x^\\mu \\dot x^\\nu = 0$，即著名的克莱罗守恒律。',
      }}
      experimentPrompt={"左右拖动弧长滑块 $s$：盯着右图中剧烈起伏的蓝色曲线（度规分量）和砖红色虚线（角速度 $\\dot\\phi$），见证它们的乘积——绿色水平直线 $Q=k_\\mu\\dot x^\\mu$ 纹丝不动！再切换至双曲盘 $\\mathbb{H}^2$ 检验弯曲负常曲率空间！"}
      equations={equations}
      stateSummary={stateSummary}
      examProblemId="yau-w-22-3"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={controls}
    >
      <svg viewBox="0 0 680 304" style={{ width: '100%', maxWidth: 680 }} role="img" aria-label="基灵矢量场与守恒量检验图">
        <defs>
          <marker id="arrow-kill-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill={PAL.green} />
          </marker>
          <marker id="arrow-kill-rust" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill={PAL.rust} />
          </marker>
          <marker id="arrow-kill-blue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill={PAL.blue} />
          </marker>
        </defs>
        <rect x={0} y={0} width={680} height={304} fill={PAL.paper} />

        {/* Left Manifold View */}
        <rect x={14} y={14} width={316} height={276} fill={PAL.paperAlt} fillOpacity={0.35} stroke={PAL.border} rx={3} />

        {manifold === 'sphere' && (
          <g>
            <circle cx={cx} cy={cy} r={R} fill={PAL.paper} stroke={PAL.border} strokeWidth={1.5} />
            {/* Latitude Killing flow rings */}
            {[-0.55, 0, 0.55].map((zVal) => {
              const rLat = Math.sqrt(1 - zVal * zVal) * R;
              const yLat = cy - zVal * R * 0.9;
              return (
                <g key={zVal}>
                  <ellipse cx={cx} cy={yLat} rx={rLat} ry={rLat * 0.28} fill="none" stroke={PAL.blue} strokeOpacity={0.35} strokeDasharray="3 3" />
                  <line
                    x1={cx - 14}
                    y1={yLat + rLat * 0.28}
                    x2={cx + 16}
                    y2={yLat + rLat * 0.28}
                    stroke={PAL.blue}
                    strokeOpacity={0.65}
                    strokeWidth={1.3}
                    markerEnd="url(#arrow-kill-blue)"
                  />
                </g>
              );
            })}
            <text x={cx} y={cy - R - 6} textAnchor="middle" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.muted}>北极 (K = 0)</text>
          </g>
        )}

        {manifold === 'hyperbolic' && (
          <g>
            <circle cx={cx} cy={cy} r={R} fill={PAL.paper} stroke={PAL.ink} strokeWidth={1.6} />
            {/* Concentric rotational Killing flow circles */}
            {[0.32, 0.62, 0.84].map((rf) => (
              <g key={rf}>
                <circle cx={cx} cy={cy} r={rf * R} fill="none" stroke={PAL.blue} strokeOpacity={0.3} strokeDasharray="3 3" />
                <line
                  x1={cx - 10}
                  y1={cy - rf * R}
                  x2={cx + 14}
                  y2={cy - rf * R}
                  stroke={PAL.blue}
                  strokeOpacity={0.65}
                  strokeWidth={1.2}
                  markerEnd="url(#arrow-kill-blue)"
                />
              </g>
            ))}
            <text x={cx} y={cy + R + 15} textAnchor="middle" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.muted}>无穷远边界 |z| = 1</text>
          </g>
        )}

        {manifold === 'plane' && (
          <g>
            <rect x={30} y={32} width={284} height={240} fill={PAL.paper} stroke={PAL.grid} />
            {/* Rotational Killing circles */}
            {[42, 82].map((rad) => (
              <circle key={rad} cx={cx} cy={cy} r={rad} fill="none" stroke={PAL.blue} strokeOpacity={0.32} strokeDasharray="3 3" />
            ))}
            <circle cx={cx} cy={cy} r={3} fill={PAL.ink} />
            <text x={cx + 6} y={cy + 12} fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.muted}>原点 O</text>
          </g>
        )}

        {/* Geodesic curve */}
        <path d={geoPath} fill="none" stroke={PAL.ink} strokeWidth={2.2} />

        {/* Current point + Killing vector K (blue/green) + Tangent vector xdot (rust) */}
        <line x1={cur.px} y1={cur.py} x2={cur.px + cur.kx} y2={cur.py + cur.ky} stroke={PAL.green} strokeWidth={2.3} markerEnd="url(#arrow-kill-green)" />
        <line x1={cur.px} y1={cur.py} x2={cur.px + cur.vx} y2={cur.py + cur.vy} stroke={PAL.rust} strokeWidth={2.3} markerEnd="url(#arrow-kill-rust)" />
        <circle cx={cur.px} cy={cur.py} r={4.5} fill={PAL.ink} stroke={PAL.paper} strokeWidth={1.3} />

        <g transform="translate(22, 266)">
          <line x1={0} y1={5} x2={16} y2={5} stroke={PAL.rust} strokeWidth={2.2} />
          <text x={20} y={9} fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.rust}>测地切矢 ẋ</text>
          <line x1={96} y1={5} x2={112} y2={5} stroke={PAL.green} strokeWidth={2.2} />
          <text x={116} y={9} fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.green}>基灵矢量 K</text>
        </g>

        {/* Right Conservation Verification Plot */}
        <text x={cL} y={24} fontSize={11} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
          沿测地线实时验证：Q = k_μ ẋ^μ ≡ 常数
        </text>
        <rect x={cL} y={cT} width={cW} height={cH} fill={PAL.paper} stroke={PAL.border} />

        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={cL} y1={cT + f * cH} x2={cL + cW} y2={cT + f * cH} stroke={PAL.grid} />
        ))}

        {/* Curves */}
        <path d={pathG} fill="none" stroke={PAL.blue} strokeWidth={1.8} />
        <path d={pathRate} fill="none" stroke={PAL.rust} strokeWidth={1.7} strokeDasharray="4 3" />
        <path d={pathQ} fill="none" stroke={PAL.green} strokeWidth={2.8} />

        {/* Current arcPos cursor */}
        <line x1={csx(activeIdx)} y1={cT} x2={csx(activeIdx)} y2={cT + cH} stroke={PAL.ink} strokeWidth={1.1} strokeDasharray="2 2" />
        <circle cx={csx(activeIdx)} cy={csy(cur.Q)} r={4.5} fill={PAL.green} stroke={PAL.paper} strokeWidth={1.2} />
        <circle cx={csx(activeIdx)} cy={csy(cur.metricFactor)} r={3.5} fill={PAL.blue} />
        <circle cx={csx(activeIdx)} cy={csy(cur.coordRate)} r={3.5} fill={PAL.rust} />

        {/* Right chart legend */}
        <g transform={`translate(${cL + 8}, ${cT + 8})`}>
          <rect x={0} y={0} width={274} height={24} rx={2} fill={PAL.paper} fillOpacity={0.92} stroke={PAL.grid} />
          <line x1={6} y1={12} x2={20} y2={12} stroke={PAL.green} strokeWidth={2.6} />
          <text x={24} y={15.5} fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.green}>Q={fmt(cur.Q, 3)}</text>
          <line x1={92} y1={12} x2={106} y2={12} stroke={PAL.blue} strokeWidth={1.8} />
          <text x={110} y={15.5} fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.blue}>g_φφ</text>
          <line x1={152} y1={12} x2={166} y2={12} stroke={PAL.rust} strokeWidth={1.7} strokeDasharray="3 2" />
          <text x={170} y={15.5} fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.rust}>角速率 φ̇</text>
        </g>

        <text x={cL + cW / 2} y={292} textAnchor="middle" fontSize={10} fontFamily={FONT_SANS} fill={PAL.ink}>
          测地线弧长参数 s
        </text>
      </svg>
    </LabShell>
  );
}

/* ============================================================================
 * LAB 9: yau-feynman — Interactive Feynman Diagram Builder & Power Counting
 * ============================================================================ */

type QftTheory = 'phi4' | 'qed';
type Phi4Preset = 'tree' | 'tadpole' | 'fish' | 'sunset';
type QedPreset = 'compton' | 'vacpol' | 'vertex';

interface DiagramSpec {
  id: string;
  label: string;
  E_B: number;
  E_F: number;
  V: number;
  I_B: number;
  I_F: number;
  L: number;
  S: number;
  D: number;
  integrandLatex: string;
  noteZh: string;
}

const PHI4_PRESETS: Record<Phi4Preset, DiagramSpec> = {
  tree: {
    id: 'tree',
    label: '树图 2→2',
    E_B: 4,
    E_F: 0,
    V: 1,
    I_B: 0,
    I_F: 0,
    L: 0,
    S: 1,
    D: 0,
    integrandLatex: '$\\mathrm{i}\\mathcal{M}_{\\text{tree}} = -\\mathrm{i}\\lambda$',
    noteZh: '领头阶接触相互作用，无圈积分',
  },
  tadpole: {
    id: 'tadpole',
    label: '蝌蚪单圈',
    E_B: 2,
    E_F: 0,
    V: 1,
    I_B: 1,
    I_F: 0,
    L: 1,
    S: 2,
    D: 2,
    integrandLatex: '$\\mathrm{i}\\Sigma_{\\text{tad}} = \\frac{-\\mathrm{i}\\lambda}{2}\\int\\frac{\\mathrm{d}^4 k}{(2\\pi)^4}\\frac{\\mathrm{i}}{k^2 - m^2 + \\mathrm{i}\\epsilon}$',
    noteZh: '二次 UV 发散，重整化质量 m²',
  },
  fish: {
    id: 'fish',
    label: '鱼图单圈',
    E_B: 4,
    E_F: 0,
    V: 2,
    I_B: 2,
    I_F: 0,
    L: 1,
    S: 2,
    D: 0,
    integrandLatex: '$\\mathrm{i}\\mathcal{M}_{\\text{fish}} = \\frac{(-\\mathrm{i}\\lambda)^2}{2}\\int\\frac{\\mathrm{d}^4 k}{(2\\pi)^4}\\frac{\\mathrm{i}}{k^2-m^2}\\frac{\\mathrm{i}}{(p-k)^2-m^2}$',
    noteZh: '对数 UV 发散，驱动 β(λ) 正跑动',
  },
  sunset: {
    id: 'sunset',
    label: '日落双圈',
    E_B: 2,
    E_F: 0,
    V: 2,
    I_B: 3,
    I_F: 0,
    L: 2,
    S: 6,
    D: 2,
    integrandLatex: '$\\mathrm{i}\\Sigma_{\\text{sun}} = \\frac{(-\\mathrm{i}\\lambda)^2}{6}\\int\\frac{\\mathrm{d}^4 k_1\\,\\mathrm{d}^4 k_2}{(2\\pi)^8}\\prod_{j=1}^{3}\\frac{\\mathrm{i}}{q_j^2 - m^2}$',
    noteZh: '对称因子 S = 3! = 6，产生波函数重整化 Z',
  },
};

const QED_PRESETS: Record<QedPreset, DiagramSpec> = {
  compton: {
    id: 'compton',
    label: '康普顿散射',
    E_B: 2,
    E_F: 2,
    V: 2,
    I_B: 0,
    I_F: 1,
    L: 0,
    S: 1,
    D: -1,
    integrandLatex: '$\\mathrm{i}\\mathcal{M}_s = \\bar u(p\')(-\\mathrm{i}e\\gamma^\\nu)\\frac{\\mathrm{i}(\\not{p}+\\not{k}+m)}{(p+k)^2-m^2}(-\\mathrm{i}e\\gamma^\\mu)u(p)\\varepsilon_\\mu\\varepsilon^*_\\nu$',
    noteZh: '树图 e⁻γ→e⁻γ，s 道与 u 道求和满足 Ward 恒等式',
  },
  vacpol: {
    id: 'vacpol',
    label: '真空极化单圈',
    E_B: 2,
    E_F: 0,
    V: 2,
    I_B: 0,
    I_F: 2,
    L: 1,
    S: 1,
    D: 2,
    integrandLatex: '$\\mathrm{i}\\Pi^{\\mu\\nu}(q) = (-1)\\int\\frac{\\mathrm{d}^4 k}{(2\\pi)^4}\\operatorname{Tr}\\!\\left[(-\\mathrm{i}e\\gamma^\\mu)\\frac{\\mathrm{i}}{\\not{k}-m}(-\\mathrm{i}e\\gamma^\\nu)\\frac{\\mathrm{i}}{\\not{k}+\\not{q}-m}\\right]$',
    noteZh: '表面 D=2 二次发散，规范不变性 (q_μΠ^{μν}=0) 将其降至对数发散！',
  },
  vertex: {
    id: 'vertex',
    label: '电子顶角修正',
    E_B: 1,
    E_F: 2,
    V: 3,
    I_B: 1,
    I_F: 2,
    L: 1,
    S: 1,
    D: 0,
    integrandLatex: '$\\delta\\Gamma^\\mu = \\int\\frac{\\mathrm{d}^4 k}{(2\\pi)^4}\\frac{-\\mathrm{i}g_{\\rho\\sigma}}{k^2}(-\\mathrm{i}e\\gamma^\\rho)\\frac{\\mathrm{i}}{\\not{p}\'-\\not{k}-m}(-\\mathrm{i}e\\gamma^\\mu)\\frac{\\mathrm{i}}{\\not{p}-\\not{k}-m}(-\\mathrm{i}e\\gamma^\\sigma)$',
    noteZh: '对数 UV 发散；有限部分精确给出施温格反常磁矩 a_e = α/(2π)',
  },
};

function YauFeynmanLab({ onJumpToExam }: LabWidgetProps) {
  const [theory, setTheory] = useState<QftTheory>('phi4');
  const [phi4Preset, setPhi4Preset] = useState<Phi4Preset>('fish');
  const [qedPreset, setQedPreset] = useState<QedPreset>('vacpol');
  const [extraLoops, setExtraLoops] = useState<number>(0);

  const handleReset = () => {
    setTheory('phi4');
    setPhi4Preset('fish');
    setQedPreset('vacpol');
    setExtraLoops(0);
  };

  const baseSpec = theory === 'phi4' ? PHI4_PRESETS[phi4Preset] : QED_PRESETS[qedPreset];

  // Adding extra loops in d=4 renormalizable theory:
  // In phi^4: each extra bubble adds ΔV = 1, ΔI_B = 2, ΔL = 1 => ΔD = 4(1) - 2(2) = 0!
  // In QED: each extra photon rung adds ΔV = 2, ΔI_B = 1, ΔI_F = 2, ΔL = 1 => ΔD = 4(1) - 2(1) - 2 = 0!
  const activeV = baseSpec.V + (theory === 'phi4' ? extraLoops : 2 * extraLoops);
  const activeIB = baseSpec.I_B + (theory === 'phi4' ? 2 * extraLoops : extraLoops);
  const activeIF = baseSpec.I_F + (theory === 'phi4' ? 0 : 2 * extraLoops);
  const activeL = activeIB + activeIF - activeV + 1;
  const activeD = 4 * activeL - 2 * activeIB - activeIF;
  const divLabel =
    activeD > 0
      ? activeD === 2
        ? '表面二次发散 (Λ²)'
        : `发散度 D = ${activeD}`
      : activeD === 0
        ? '对数发散 (ln Λ)'
        : 'UV 表面收敛';

  const stateSummary = `${theory === 'phi4' ? 'φ⁴ 标量场' : 'QED'} · ${baseSpec.label} (+${extraLoops} 附加圈) | V=${activeV}, I_B=${activeIB}, I_F=${activeIF}, L=${activeL} | 对称因子 S=${baseSpec.S} | 表面发散度 D=${activeD} (${divLabel})`;

  const equations = [
    `$L = I - V + 1 = (${activeIB + activeIF}) - ${activeV} + 1 = ${activeL},\\quad D = 4L - 2I_B - I_F = ${activeD}\\;\\;(${theory === 'phi4' ? `4 - E = ${4 - baseSpec.E_B}` : `4 - E_B - \\tfrac{3}{2}E_F = ${4 - baseSpec.E_B - 1.5 * baseSpec.E_F}`})$`,
    baseSpec.integrandLatex,
  ];

  const controls = (
    <>
      <div style={{ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'space-between' }}>
        <div className="btn-group" style={{ gap: 6 }}>
          <button
            type="button"
            className={`btn btn--xs ${theory === 'phi4' ? 'btn--primary' : 'btn--secondary'}`}
            onClick={() => {
              setTheory('phi4');
              setExtraLoops(0);
            }}
          >
            φ⁴ 标量场论
          </button>
          <button
            type="button"
            className={`btn btn--xs ${theory === 'qed' ? 'btn--primary' : 'btn--secondary'}`}
            onClick={() => {
              setTheory('qed');
              setExtraLoops(0);
            }}
          >
            QED 量子电动力学
          </button>
        </div>
        <div className="btn-group" style={{ flexWrap: 'wrap', gap: 6 }}>
          {theory === 'phi4'
            ? (['tree', 'tadpole', 'fish', 'sunset'] as Phi4Preset[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`btn btn--xs ${phi4Preset === p ? 'btn--accent-outline' : 'btn--ghost'}`}
                  onClick={() => {
                    setPhi4Preset(p);
                    setExtraLoops(0);
                  }}
                >
                  {PHI4_PRESETS[p].label}
                </button>
              ))
            : (['compton', 'vacpol', 'vertex'] as QedPreset[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`btn btn--xs ${qedPreset === p ? 'btn--accent-outline' : 'btn--ghost'}`}
                  onClick={() => {
                    setQedPreset(p);
                    setExtraLoops(0);
                  }}
                >
                  {QED_PRESETS[p].label}
                </button>
              ))}
        </div>
      </div>
      <label className="lab-slider" style={{ gridColumn: '1 / -1' }}>
        <div className="lab-slider__top">
          <span>高阶辐射修正附加圈数 ΔL（检验 4 维可重整理论的 D 不变性！）</span>
          <span className="lab-slider__val">+{extraLoops} 圈（总圈数 L = {activeL}）</span>
        </div>
        <input type="range" min={0} max={3} step={1} value={extraLoops} onChange={(e) => setExtraLoops(parseInt(e.target.value, 10))} />
      </label>
    </>
  );

  // Diagram canvas center: x in [20, 412], y in [20, 276] (center 216, 148)
  const dcx = 216;
  const dcy = 152;

  return (
    <LabShell
      labId="yau-feynman"
      title="交互式费曼图构建器与幂次计数（Power Counting）"
      subtitle={"在 $\\phi^4$ 理论与 QED 中切换经典树图与圈图，动态计算欧拉圈数 $L=I-V+1$、对称因子 $S$、表面发散度 $D=4L-2I_B-I_F$ 及精确动量空间被积式。"}
      moduleTag="模块 6 · 量子场论"
      prediction={{
        question: '在 $d=4$ 维 $\\phi^4$ 理论中，若给一个 4 外腿散射图（$E=4$）再串联增加 $1$ 个圈（$L \\to L+1$），它的表面发散度 $D = 4L - 2I_B$ 会怎么变？',
        options: [
          '每多一圈 $D$ 增加 $4$，因此高阶圈图发散越来越严重、不可重整',
          '保持严格不变（$D = 4 - E = 0$，恒为对数发散），因为加 $1$ 圈恰好增加 $1$ 顶角与 $2$ 传播子，$\\Delta D = 4(1) - 2(2) = 0$',
          '每多一圈 $D$ 减少 $2$，高阶圈图自动全部收敛',
          '发散度只取决于对称因子 $S$，与圈数无关',
        ],
        correctIndex: 1,
        explanation:
          '由于 $\\lambda$ 在 $d=4$ 维下无量纲，$\\phi^4$ 表面发散度退化为 $D = 4 - E$（QED 为 $D = 4 - E_B - \\frac{3}{2}E_F$），与圈数 $L$ 完全无关！这意味着无论算到多少圈，只有有限几种低外腿图需要抵消项——这正是可重整化的拓扑本质。',
      }}
      experimentPrompt={"在 $\\phi^4$ 理论中依次点击 `树图`、`蝌蚪图`、`鱼图`、`日落图` 对比对称因子 $S=1,2,2,6$，再拖动「附加圈数 $\\Delta L$」滑块确认 $D$ 保持纹丝不动；随后切到 QED 对比 `真空极化`（$D=2$ 但 Ward 恒等式保护！）与 `顶角修正`！"}
      equations={equations}
      stateSummary={stateSummary}
      examProblemId="yau-w-25-on"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={controls}
    >
      <svg viewBox="0 0 680 296" style={{ width: '100%', maxWidth: 680 }} role="img" aria-label="交互式费曼图与幂次计数面板">
        <defs>
          <marker id="arrow-feyn-fermion" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
            <path d="M 1 1 L 9 5 L 1 9 z" fill={PAL.ink} />
          </marker>
        </defs>
        <rect x={0} y={0} width={680} height={296} fill={PAL.paper} />

        {/* Left Diagram Stage */}
        <rect x={14} y={14} width={402} height={268} fill={PAL.paperAlt} fillOpacity={0.35} stroke={PAL.border} rx={3} />
        <text x={26} y={34} fontSize={11.5} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
          {theory === 'phi4' ? 'φ⁴ 标量场' : 'QED'} · {baseSpec.label}{extraLoops > 0 ? ` (+${extraLoops} 附加圈)` : ''}
        </text>

        {/* PHI^4 DIAGRAMS */}
        {theory === 'phi4' && phi4Preset === 'tree' && (
          <g>
            <line x1={96} y1={78} x2={dcx} y2={dcy} stroke={PAL.blue} strokeWidth={2.4} />
            <line x1={96} y1={226} x2={dcx} y2={dcy} stroke={PAL.blue} strokeWidth={2.4} />
            <line x1={dcx} y1={dcy} x2={336} y2={78} stroke={PAL.blue} strokeWidth={2.4} />
            <line x1={dcx} y1={dcy} x2={336} y2={226} stroke={PAL.blue} strokeWidth={2.4} />
            <circle cx={dcx} cy={dcy} r={5.5} fill={PAL.ink} />
            <text x={84} y={76} textAnchor="end" fontSize={10.5} fontFamily={FONT_MONO} fill={PAL.muted}>p₁</text>
            <text x={84} y={230} textAnchor="end" fontSize={10.5} fontFamily={FONT_MONO} fill={PAL.muted}>p₂</text>
            <text x={346} y={76} fontSize={10.5} fontFamily={FONT_MONO} fill={PAL.muted}>p₃</text>
            <text x={346} y={230} fontSize={10.5} fontFamily={FONT_MONO} fill={PAL.muted}>p₄</text>
            <text x={dcx} y={dcy + 24} textAnchor="middle" fontSize={10.5} fontFamily={FONT_MONO} fill={PAL.rust}>−iλ</text>
          </g>
        )}

        {theory === 'phi4' && phi4Preset === 'tadpole' && (
          <g>
            <line x1={74} y1={196} x2={358} y2={196} stroke={PAL.blue} strokeWidth={2.4} />
            <circle cx={dcx} cy={140} r={56} fill={PAL.blue} fillOpacity={0.07} stroke={PAL.blue} strokeWidth={2.4} />
            <circle cx={dcx} cy={196} r={5.5} fill={PAL.ink} />
            <text x={84} y={214} fontSize={10.5} fontFamily={FONT_MONO} fill={PAL.muted}>p →</text>
            <text x={330} y={214} fontSize={10.5} fontFamily={FONT_MONO} fill={PAL.muted}>p →</text>
            <text x={dcx} y={76} textAnchor="middle" fontSize={10.5} fontFamily={FONT_MONO} fill={PAL.blue}>圈动量 k</text>
          </g>
        )}

        {theory === 'phi4' && phi4Preset === 'fish' && (
          <g>
            {/* Dynamic chain of (1 + extraLoops) bubbles! */}
            {(() => {
              const bubbles = 1 + extraLoops;
              const span = 210;
              const xStart = dcx - span / 2;
              const segW = span / bubbles;
              const verts = Array.from({ length: bubbles + 1 }, (_, i) => xStart + i * segW);
              const rx = segW / 2;
              const ry = Math.min(48, Math.max(24, segW * 0.42));
              return (
                <>
                  {/* External legs */}
                  <line x1={48} y1={88} x2={verts[0]} y2={dcy} stroke={PAL.blue} strokeWidth={2.3} />
                  <line x1={48} y1={216} x2={verts[0]} y2={dcy} stroke={PAL.blue} strokeWidth={2.3} />
                  <line x1={verts[bubbles]} y1={dcy} x2={384} y2={88} stroke={PAL.blue} strokeWidth={2.3} />
                  <line x1={verts[bubbles]} y1={dcy} x2={384} y2={216} stroke={PAL.blue} strokeWidth={2.3} />
                  {/* Loop bubbles */}
                  {Array.from({ length: bubbles }, (_, idx) => {
                    const mx = (verts[idx] + verts[idx + 1]) / 2;
                    return (
                      <g key={idx}>
                        <ellipse cx={mx} cy={dcy} rx={rx} ry={ry} fill={PAL.blue} fillOpacity={0.08} stroke={PAL.blue} strokeWidth={2.3} />
                        <text x={mx} y={dcy - ry - 7} textAnchor="middle" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.blue}>
                          k{bubbles > 1 ? idx + 1 : ''}
                        </text>
                        <text x={mx} y={dcy + ry + 14} textAnchor="middle" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.muted}>
                          p−k{bubbles > 1 ? idx + 1 : ''}
                        </text>
                      </g>
                    );
                  })}
                  {verts.map((vx, i) => (
                    <circle key={i} cx={vx} cy={dcy} r={5} fill={PAL.ink} />
                  ))}
                  <text x={42} y={84} textAnchor="end" fontSize={10} fontFamily={FONT_MONO} fill={PAL.muted}>p₁</text>
                  <text x={42} y={220} textAnchor="end" fontSize={10} fontFamily={FONT_MONO} fill={PAL.muted}>p₂</text>
                  <text x={392} y={84} fontSize={10} fontFamily={FONT_MONO} fill={PAL.muted}>p₃</text>
                  <text x={392} y={220} fontSize={10} fontFamily={FONT_MONO} fill={PAL.muted}>p₄</text>
                </>
              );
            })()}
          </g>
        )}

        {theory === 'phi4' && phi4Preset === 'sunset' && (
          <g>
            <line x1={54} y1={dcy} x2={132} y2={dcy} stroke={PAL.blue} strokeWidth={2.4} />
            <line x1={300} y1={dcy} x2={378} y2={dcy} stroke={PAL.blue} strokeWidth={2.4} />
            <line x1={132} y1={dcy} x2={300} y2={dcy} stroke={PAL.blue} strokeWidth={2.3} />
            <ellipse cx={dcx} cy={dcy} rx={84} ry={58} fill={PAL.blue} fillOpacity={0.07} stroke={PAL.blue} strokeWidth={2.3} />
            <circle cx={132} cy={dcy} r={5.2} fill={PAL.ink} />
            <circle cx={300} cy={dcy} r={5.2} fill={PAL.ink} />
            <text x={dcx} y={dcy - 65} textAnchor="middle" fontSize={10} fontFamily={FONT_MONO} fill={PAL.blue}>q₁ = k₁</text>
            <text x={dcx} y={dcy - 8} textAnchor="middle" fontSize={10} fontFamily={FONT_MONO} fill={PAL.blue}>q₂ = k₂</text>
            <text x={dcx} y={dcy + 74} textAnchor="middle" fontSize={10} fontFamily={FONT_MONO} fill={PAL.muted}>q₃ = p − k₁ − k₂</text>
          </g>
        )}

        {/* QED DIAGRAMS */}
        {theory === 'qed' && qedPreset === 'compton' && (
          <g>
            {/* Incoming electron -> vertex 1 -> internal fermion -> vertex 2 -> outgoing electron */}
            <path d={`M 62 222 L 104 187 L 146 ${dcy}`} fill="none" stroke={PAL.ink} strokeWidth={2.3} markerMid="url(#arrow-feyn-fermion)" />
            <path d={`M 146 ${dcy} L ${dcx} ${dcy} L 286 ${dcy}`} fill="none" stroke={PAL.ink} strokeWidth={2.3} markerMid="url(#arrow-feyn-fermion)" />
            <path d={`M 286 ${dcy} L 328 187 L 370 222`} fill="none" stroke={PAL.ink} strokeWidth={2.3} markerMid="url(#arrow-feyn-fermion)" />
            {/* Incoming & outgoing wavy photons */}
            <path d={buildWavyPath(62, 82, 146, dcy, 5, 5)} fill="none" stroke={PAL.rust} strokeWidth={2.1} />
            <path d={buildWavyPath(286, dcy, 370, 82, 5, 5)} fill="none" stroke={PAL.rust} strokeWidth={2.1} />
            <circle cx={146} cy={dcy} r={5} fill={PAL.ink} />
            <circle cx={286} cy={dcy} r={5} fill={PAL.ink} />
            <text x={56} y={78} textAnchor="end" fontSize={10} fontFamily={FONT_MONO} fill={PAL.rust}>γ(k,μ)</text>
            <text x={374} y={78} fontSize={10} fontFamily={FONT_MONO} fill={PAL.rust}>γ(k′,ν)</text>
            <text x={56} y={230} textAnchor="end" fontSize={10} fontFamily={FONT_MONO} fill={PAL.ink}>e⁻(p)</text>
            <text x={374} y={230} fontSize={10} fontFamily={FONT_MONO} fill={PAL.ink}>e⁻(p′)</text>
            <text x={dcx} y={dcy - 12} textAnchor="middle" fontSize={10} fontFamily={FONT_MONO} fill={PAL.blue}>p + k</text>
          </g>
        )}

        {theory === 'qed' && qedPreset === 'vacpol' && (
          <g>
            {/* Incoming & outgoing photons */}
            <path d={buildWavyPath(46, dcy, 140, dcy, 5.5, 5)} fill="none" stroke={PAL.rust} strokeWidth={2.2} />
            <path d={buildWavyPath(292, dcy, 386, dcy, 5.5, 5)} fill="none" stroke={PAL.rust} strokeWidth={2.2} />
            {/* Fermion loop */}
            <circle cx={dcx} cy={dcy} r={76} fill={PAL.blue} fillOpacity={0.06} stroke={PAL.ink} strokeWidth={2.3} />
            {/* Directional arrowheads on top (right) and bottom (left) of fermion loop */}
            <path d={`M ${dcx - 6} ${dcy - 76} L ${dcx + 6} ${dcy - 76}`} fill="none" stroke={PAL.ink} strokeWidth={2.3} markerEnd="url(#arrow-feyn-fermion)" />
            <path d={`M ${dcx + 6} ${dcy + 76} L ${dcx - 6} ${dcy + 76}`} fill="none" stroke={PAL.ink} strokeWidth={2.3} markerEnd="url(#arrow-feyn-fermion)" />
            {/* Optional extra internal photon rungs */}
            {Array.from({ length: extraLoops }, (_, i) => {
              const frac = (i + 1) / (extraLoops + 1);
              const xRung = dcx - 48 + frac * 96;
              const dy = Math.sqrt(Math.max(100, 76 * 76 - Math.pow(xRung - dcx, 2)));
              return (
                <path key={i} d={buildWavyPath(xRung, dcy - dy, xRung, dcy + dy, 4, 5)} fill="none" stroke={PAL.rust} strokeWidth={1.8} />
              );
            })}
            <circle cx={140} cy={dcy} r={5} fill={PAL.ink} />
            <circle cx={292} cy={dcy} r={5} fill={PAL.ink} />
            <text x={86} y={dcy - 14} textAnchor="middle" fontSize={10} fontFamily={FONT_MONO} fill={PAL.rust}>q, μ</text>
            <text x={346} y={dcy - 14} textAnchor="middle" fontSize={10} fontFamily={FONT_MONO} fill={PAL.rust}>q, ν</text>
            <text x={dcx} y={dcy - 86} textAnchor="middle" fontSize={10} fontFamily={FONT_MONO} fill={PAL.ink}>e⁻ (k + q)</text>
            <text x={dcx} y={dcy + 95} textAnchor="middle" fontSize={10} fontFamily={FONT_MONO} fill={PAL.ink}>e⁺ (k)</text>
          </g>
        )}

        {theory === 'qed' && qedPreset === 'vertex' && (
          <g>
            {/* External photon from top down to apex */}
            <path d={buildWavyPath(dcx, 42, dcx, 110, 5, 4)} fill="none" stroke={PAL.rust} strokeWidth={2.2} />
            {/* Fermion V-legs */}
            <path d={`M 80 248 L 148 179 L ${dcx} 110`} fill="none" stroke={PAL.ink} strokeWidth={2.3} markerMid="url(#arrow-feyn-fermion)" />
            <path d={`M ${dcx} 110 L 284 179 L 352 248`} fill="none" stroke={PAL.ink} strokeWidth={2.3} markerMid="url(#arrow-feyn-fermion)" />
            {/* Internal virtual photon exchange(s) */}
            {Array.from({ length: 1 + extraLoops }, (_, i) => {
              const frac = 0.42 + i * 0.16;
              const lx = dcx - frac * 136;
              const rx = dcx + frac * 136;
              const yLine = 110 + frac * 138;
              return (
                <g key={i}>
                  <path d={buildWavyArcPath(lx, yLine, rx, yLine, 12, 4.2, 5 + i)} fill="none" stroke={PAL.rust} strokeWidth={2} />
                  <circle cx={lx} cy={yLine} r={4.2} fill={PAL.ink} />
                  <circle cx={rx} cy={yLine} r={4.2} fill={PAL.ink} />
                </g>
              );
            })}
            <circle cx={dcx} cy={110} r={5.2} fill={PAL.ink} />
            <text x={dcx + 12} y={64} fontSize={10} fontFamily={FONT_MONO} fill={PAL.rust}>q = p′−p (μ)</text>
            <text x={72} y={258} textAnchor="end" fontSize={10} fontFamily={FONT_MONO} fill={PAL.ink}>e⁻(p)</text>
            <text x={360} y={258} fontSize={10} fontFamily={FONT_MONO} fill={PAL.ink}>e⁻(p′)</text>
            <text x={dcx} y={208} textAnchor="middle" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.rust}>虚光子 k</text>
          </g>
        )}

        {/* Extra loop visual badge if phi4 non-fish */}
        {theory === 'phi4' && phi4Preset !== 'fish' && extraLoops > 0 && (
          <text x={dcx} y={268} textAnchor="middle" fontSize={10} fontFamily={FONT_MONO} fill={PAL.green}>
            已叠加 +{extraLoops} 个内部串珠圈（每圈 +1 顶角, +2 内线 → ΔD = 0）
          </text>
        )}

        {/* Right Power-Counting Ledger */}
        <g transform="translate(430, 14)">
          <rect x={0} y={0} width={236} height={268} fill={PAL.paperAlt} fillOpacity={0.44} stroke={PAL.border} rx={3} />
          <text x={14} y={24} fontSize={12} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
            拓扑幂次计数账本（d = 4）
          </text>
          <line x1={14} y1={34} x2={222} y2={34} stroke={PAL.grid} />

          <g fontFamily={FONT_MONO} fontSize={10.5} fill={PAL.ink}>
            <text x={14} y={56}>顶点数 V       : {activeV}</text>
            <text x={14} y={76}>玻色内线 I_B   : {activeIB}</text>
            <text x={14} y={96}>费米内线 I_F   : {activeIF}</text>
            <text x={14} y={116} fill={PAL.blue} fontWeight={700}>独立圈数 L     : {activeL}</text>
            <text x={14} y={136}>对称因子 S     : {baseSpec.S}{extraLoops > 0 ? ` × 2^${extraLoops}` : ''}</text>
          </g>

          <line x1={14} y1={150} x2={222} y2={150} stroke={PAL.grid} />

          <rect
            x={14}
            y={162}
            width={208}
            height={42}
            rx={3}
            fill={activeD >= 0 ? PAL.rust : PAL.green}
            fillOpacity={0.12}
            stroke={activeD >= 0 ? PAL.rust : PAL.green}
          />
          <text x={118} y={180} textAnchor="middle" fontSize={11} fontWeight={700} fontFamily={FONT_MONO} fill={activeD >= 0 ? PAL.rust : PAL.green}>
            表面发散度 D = {activeD}
          </text>
          <text x={118} y={196} textAnchor="middle" fontSize={10} fontFamily={FONT_SANS} fill={PAL.ink}>
            {divLabel}
          </text>

          <text x={14} y={226} fontSize={10} fontFamily={FONT_SANS} fill={PAL.muted}>
            {baseSpec.noteZh.slice(0, 20)}
          </text>
          <text x={14} y={243} fontSize={10} fontFamily={FONT_SANS} fill={PAL.muted}>
            {baseSpec.noteZh.slice(20)}
          </text>
        </g>
      </svg>
    </LabShell>
  );
}

/* ============================================================================
 * LAB 10: yau-rgflow — Renormalization Group (RG) Flow Plot
 * ============================================================================ */

type RgMode = '1d' | '2d';

/** 1-loop Wilson-Fisher IR RG flow vector field (d = 4 - eps):
 *  dr/dl = 2 r + u / (1 + r)
 *  du/dl = eps * u - 3 u^2 / (1 + r)^2
 */
function wfFlow(r: number, u: number, eps: number): [number, number] {
  const denom = Math.max(0.22, 1 + r);
  const dr = 2 * r + u / denom;
  const du = eps * u - (3 * u * u) / (denom * denom);
  return [dr, du];
}

function integrateWfStreamline(
  rStart: number,
  uStart: number,
  eps: number,
  direction: 1 | -1,
  steps = 75,
  dl = 0.045
): Array<[number, number]> {
  const pts: Array<[number, number]> = [[rStart, uStart]];
  let r = rStart;
  let u = uStart;
  const h = direction * dl;
  for (let i = 0; i < steps; i++) {
    const [k1r, k1u] = wfFlow(r, u, eps);
    const [k2r, k2u] = wfFlow(r + 0.5 * h * k1r, u + 0.5 * h * k1u, eps);
    const [k3r, k3u] = wfFlow(r + 0.5 * h * k2r, u + 0.5 * h * k2u, eps);
    const [k4r, k4u] = wfFlow(r + h * k3r, u + h * k3u, eps);
    r += (h / 6) * (k1r + 2 * k2r + 2 * k3r + k4r);
    u += (h / 6) * (k1u + 2 * k2u + 2 * k3u + k4u);
    if (r < -0.46 || r > 0.36 || u < -0.02 || u > 0.48) break;
    pts.push([r, u]);
  }
  return pts;
}

function YauRgFlowLab({ onJumpToExam }: LabWidgetProps) {
  const [mode, setMode] = useState<RgMode>('2d');
  // 1D mode params
  const [g0, setG0] = useState<number>(0.65);
  const [logMu, setLogMu] = useState<number>(0.9);
  // 2D Wilson-Fisher params
  const [eps, setEps] = useState<number>(0.75);
  const [rSeed, setRSeed] = useState<number>(-0.08);

  const handleReset = () => {
    setMode('2d');
    setG0(0.65);
    setLogMu(0.9);
    setEps(0.75);
    setRSeed(-0.08);
  };

  // --- 1D Calculations ---
  // IR-free (phi4/QED): beta(g) = +c_IR g^2, g(t) = g0 / (1 - c_IR g0 t)
  // Asymptotically free (QCD): beta(g) = -c_AF g^3, g^2(t) = g0^2 / (1 + 2 c_AF g0^2 t)
  const cIR = 0.42;
  const cAF = 0.52;
  const gIRAtMu = (() => {
    const d = 1 - cIR * g0 * logMu;
    return d > 0.04 ? g0 / d : Number.POSITIVE_INFINITY;
  })();
  const gAFAtMu = (() => {
    const d = 1 + 2 * cAF * g0 * g0 * logMu;
    return d > 0.04 ? g0 / Math.sqrt(d) : Number.POSITIVE_INFINITY;
  })();
  const landauPoleT = 1 / (cIR * g0);
  const qcdScaleT = -1 / (2 * cAF * g0 * g0);

  // --- 2D Wilson-Fisher Calculations ---
  const rWF = -eps / (6 + eps);
  const uWF = (12 * eps) / ((6 + eps) * (6 + eps));
  const lambdaRel = 2 - eps / 3; // relevant eigenvalue (leading 1-loop)
  const nuExp = 1 / lambdaRel;

  // Compute exact Jacobian eigendirections at WF fixed point (when eps > 0.02)
  const wfPortrait = useMemo(() => {
    const seeds: Array<[number, number]> = [
      [-0.3, 0.05],
      [-0.22, 0.14],
      [-0.14, 0.28],
      [-0.04, 0.38],
      [0.08, 0.36],
      [0.16, 0.22],
      [0.12, 0.06],
      [-0.28, 0.34],
      [-0.05, 0.04],
      [-0.16, 0.04],
    ];
    const streamlines = seeds.map(([rs, us]) => integrateWfStreamline(rs, us, eps, 1, 70, 0.04));

    // Critical manifold: backward-integrate from just above/below WF fixed point along irrelevant eigenvector
    let critUpper: Array<[number, number]> = [];
    let critLower: Array<[number, number]> = [];
    let unstabLeft: Array<[number, number]> = [];
    let unstabRight: Array<[number, number]> = [];

    if (eps > 0.03) {
      // Exact Jacobian at (rWF, uWF)
      const j11 = 2 - eps / 3;
      const j12 = (6 + eps) / 6;
      const j21 = (4 * eps * eps) / (6 + eps);
      const j22 = -eps;
      const tr = j11 + j22;
      const det = j11 * j22 - j12 * j21;
      const disc = Math.sqrt(Math.max(0, tr * tr - 4 * det));
      const lamIrrel = 0.5 * (tr - disc); // negative
      const lamRel = 0.5 * (tr + disc); // positive
      // Eigenvector for lamIrrel: (j12, lamIrrel - j11)
      const ivLen = Math.hypot(j12, lamIrrel - j11) || 1;
      const ivx = j12 / ivLen;
      const ivy = (lamIrrel - j11) / ivLen;
      // Ensure ivy > 0
      const sgnI = ivy >= 0 ? 1 : -1;
      const irx = ivx * sgnI;
      const iry = ivy * sgnI;

      // Eigenvector for lamRel: (j12, lamRel - j11)
      const rvLen = Math.hypot(j12, lamRel - j11) || 1;
      const rvx = j12 / rvLen;
      const rvy = (lamRel - j11) / rvLen;

      critUpper = integrateWfStreamline(rWF + 0.008 * irx, uWF + 0.008 * iry, eps, -1, 120, 0.045);
      critLower = integrateWfStreamline(rWF - 0.008 * irx, uWF - 0.008 * iry, eps, -1, 120, 0.045);
      unstabRight = integrateWfStreamline(rWF + 0.008 * rvx, uWF + 0.008 * rvy, eps, 1, 90, 0.04);
      unstabLeft = integrateWfStreamline(rWF - 0.008 * rvx, uWF - 0.008 * rvy, eps, 1, 90, 0.04);
    } else {
      // At d = 4 (eps = 0), Gaussian critical manifold flows into (0,0) along (-1, 2)
      critUpper = integrateWfStreamline(-0.006, 0.012, 0, -1, 140, 0.05);
      unstabRight = [[0, 0], [0.32, 0]];
      unstabLeft = [[0, 0], [-0.42, 0]];
    }

    // User probe trajectory starting at (rSeed, u0 = 0.24)
    const probe = integrateWfStreamline(rSeed, 0.24, eps, 1, 95, 0.04);
    const probeEndR = probe[probe.length - 1][0];
    const probePhase = probeEndR > 0.05 ? '高温无序相 (r → +∞)' : probeEndR < -0.22 ? '对称破缺有序相 (r → −∞)' : '逼近临界不动点！';

    return { streamlines, critUpper, critLower, unstabLeft, unstabRight, probe, probePhase };
  }, [eps, rSeed]);

  // SVG coordinates
  const W = 680;
  const H = 312;

  // 2D chart region
  const p2L = 54;
  const p2T = 30;
  const p2W = 368;
  const p2H = 240;
  const rMin = -0.44;
  const rMax = 0.34;
  const uMin = -0.02;
  const uMax = 0.44;
  const sx2 = (r: number) => p2L + ((r - rMin) / (rMax - rMin)) * p2W;
  const sy2 = (u: number) => p2T + p2H - ((u - uMin) / (uMax - uMin)) * p2H;

  const toPath2 = (pts: Array<[number, number]>) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${sx2(p[0]).toFixed(1)} ${sy2(p[1]).toFixed(1)}`).join(' ');

  // 1D panels
  // Left 1D: beta(g) vs g in [0, 1.5]
  const bL = 50;
  const bT = 32;
  const bW = 266;
  const bH = 234;
  const gPlotMax = 1.5;
  const betaMin = -1.6;
  const betaMax = 1.2;
  const sxb = (g: number) => bL + (g / gPlotMax) * bW;
  const syb = (bv: number) => bT + bH - clamp((bv - betaMin) / (betaMax - betaMin), 0, 1) * bH;

  // Right 1D: running g(mu) vs ln(mu/mu0) in [-2.6, 2.6]
  const rL = 374;
  const rT = 32;
  const rW = 286;
  const rH = 234;
  const tMin = -2.6;
  const tMax = 2.6;
  const gRunMax = 2.4;
  const sxr = (tv: number) => rL + ((tv - tMin) / (tMax - tMin)) * rW;
  const syr = (gv: number) => rT + rH - clamp(gv / gRunMax, 0, 1.02) * rH;

  const oneDPaths = useMemo(() => {
    const bIR: string[] = [];
    const bAF: string[] = [];
    for (let i = 0; i <= 80; i++) {
      const g = (i / 80) * gPlotMax;
      bIR.push(`${i === 0 ? 'M' : 'L'} ${sxb(g).toFixed(1)} ${syb(cIR * g * g).toFixed(1)}`);
      bAF.push(`${i === 0 ? 'M' : 'L'} ${sxb(g).toFixed(1)} ${syb(-cAF * g * g * g).toFixed(1)}`);
    }
    const runIR: string[] = [];
    const runAF: string[] = [];
    for (let i = 0; i <= 120; i++) {
      const tv = tMin + (i / 120) * (tMax - tMin);
      const dIR = 1 - cIR * g0 * tv;
      if (dIR > 0.06) {
        const val = g0 / dIR;
        if (val <= gRunMax) {
          runIR.push(`${runIR.length === 0 ? 'M' : 'L'} ${sxr(tv).toFixed(1)} ${syr(val).toFixed(1)}`);
        }
      }
      const dAF = 1 + 2 * cAF * g0 * g0 * tv;
      if (dAF > 0.06) {
        const val = g0 / Math.sqrt(dAF);
        if (val <= gRunMax) {
          runAF.push(`${runAF.length === 0 ? 'M' : 'L'} ${sxr(tv).toFixed(1)} ${syr(val).toFixed(1)}`);
        }
      }
    }
    return { bIR: bIR.join(' '), bAF: bAF.join(' '), runIR: runIR.join(' '), runAF: runAF.join(' ') };
  }, [g0]);

  const stateSummary =
    mode === '1d'
      ? `一维 RG 流 | g₀ = ${fmt(g0, 2)}, ln(μ/μ₀) = ${fmtSigned(logMu, 2)} | QED/φ⁴ (红外自由): g(μ)=${Number.isFinite(gIRAtMu) ? fmt(gIRAtMu, 2) : '朗道极点发散!'} | QCD (渐近自由): g(μ)=${Number.isFinite(gAFAtMu) ? fmt(gAFAtMu, 2) : '红外禁闭强耦合!'}`
      : `二维 Wilson–Fisher 相图 (d = ${fmt(4 - eps, 2)}, ε = ${fmt(eps, 2)}) | WF 不动点 (r*, u*) = (${fmt(rWF, 3)}, ${fmt(uWF, 3)}) | 关联长度指数 ν ≈ ${fmt(nuExp, 3)} | 演化终态：${wfPortrait.probePhase}`;

  const equations =
    mode === '1d'
      ? [
          `$\\mu\\frac{\\mathrm{d}g}{\\mathrm{d}\\mu} = \\beta(g):\\quad \\beta_{\\text{QED}/\\phi^4} = +b_0 g^2 > 0\\;(\\text{红外自由}),\\quad \\beta_{\\text{QCD}} = -b_0 g^3 < 0\\;(\\text{渐近自由})$`,
          `$g_{\\text{IR-free}}(\\mu) = ${Number.isFinite(gIRAtMu) ? fmt(gIRAtMu, 3) : '\\infty'},\\quad g_{\\text{QCD}}(\\mu) = ${Number.isFinite(gAFAtMu) ? fmt(gAFAtMu, 3) : '\\infty'}\\quad \\text{于}\\;\\ln(\\mu/\\mu_0)=${fmtSigned(logMu, 2)}$`,
        ]
      : [
          `$\\frac{\\mathrm{d}r}{\\mathrm{d}\\ell} = 2r + \\frac{u}{1+r},\\quad \\frac{\\mathrm{d}u}{\\mathrm{d}\\ell} = \\varepsilon u - \\frac{3u^2}{(1+r)^2}\\quad (d = 4 - \\varepsilon = ${fmt(4 - eps, 2)})$`,
          `$\\text{Wilson–Fisher 不动点：}(r^*, u^*) = (${fmt(rWF, 3)}, ${fmt(uWF, 3)}),\\quad \\lambda_t \\approx 2 - \\frac{\\varepsilon}{3} = ${fmt(lambdaRel, 2)},\\quad \\nu = \\frac{1}{\\lambda_t} \\approx ${fmt(nuExp, 3)}$`,
        ];

  const controls = (
    <>
      <div style={{ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <button type="button" className={`btn btn--xs ${mode === '1d' ? 'btn--primary' : 'btn--secondary'}`} onClick={() => setMode('1d')}>
          一维 β(g) 流（φ⁴/QED vs QCD）
        </button>
        <button type="button" className={`btn btn--xs ${mode === '2d' ? 'btn--primary' : 'btn--secondary'}`} onClick={() => setMode('2d')}>
          二维 Wilson–Fisher (r, u) 相图
        </button>
      </div>
      {mode === '1d' ? (
        <>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>参考能标耦合常数 g(μ₀)</span>
              <span className="lab-slider__val">{fmt(g0, 2)}</span>
            </div>
            <input type="range" min={0.25} max={1.25} step={0.05} value={g0} onChange={(e) => setG0(parseFloat(e.target.value))} />
          </label>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>探测能标 ln(μ/μ₀)（左 IR 低能 ← → 右 UV 高能）</span>
              <span className="lab-slider__val">{fmtSigned(logMu, 2)}</span>
            </div>
            <input type="range" min={-2.4} max={2.4} step={0.05} value={logMu} onChange={(e) => setLogMu(parseFloat(e.target.value))} />
          </label>
        </>
      ) : (
        <>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>维度偏移 ε = 4 − d（ε=0 为四维平均场，ε=1 为三维伊辛）</span>
              <span className="lab-slider__val">ε = {fmt(eps, 2)} (d={fmt(4 - eps, 2)})</span>
            </div>
            <input type="range" min={0} max={1.0} step={0.05} value={eps} onChange={(e) => setEps(parseFloat(e.target.value))} />
          </label>
          <label className="lab-slider">
            <div className="lab-slider__top">
              <span>UV 初值质量参量 r₀（固定 u₀ = 0.24，调至临界超面！）</span>
              <span className="lab-slider__val">{fmtSigned(rSeed, 3)}</span>
            </div>
            <input type="range" min={-0.32} max={0.14} step={0.005} value={rSeed} onChange={(e) => setRSeed(parseFloat(e.target.value))} />
          </label>
        </>
      )}
    </>
  );

  return (
    <LabShell
      labId="yau-rgflow"
      title="重整化群（RG）流与 Wilson–Fisher 不动点相图"
      subtitle={"一维模式对比红外自由（QED/$\\phi^4$）与渐近自由（QCD）的相反耦合跑动；二维模式展示 $d=4-\\varepsilon$ 维 Wilson–Fisher 不动点、临界超面与相关/无关本征方向。"}
      moduleTag="模块 6 · 量子场论"
      prediction={{
        question: '当空间维度降到上临界维度以下（$d = 4 - \\varepsilon < 4$）时，高斯不动点 $(r=0, u=0)$ 的稳定性如何变化？临界相变的普适类由谁主宰？',
        options: [
          '高斯不动点在所有维度都保持红外稳定，平均场指数 $\\nu = 1/2$ 严格精确',
          '四次耦合 $u$ 在高斯点处变为**相关算符**（$+\\varepsilon u$），高斯点在两个方向都失稳；临界超面上的红外流被吸引至非平凡的 **Wilson–Fisher 鞍点**！',
          'Wilson–Fisher 不动点在两个方向上都完全吸引，因此无需调节温度即可自然进入相变',
          '当 $\\varepsilon > 0$ 时不再存在任何非零不动点',
        ],
        correctIndex: 1,
        explanation:
          '在 $d = 4 - \\varepsilon$ 维，四次耦合量纲 $[u] = \\varepsilon > 0$ 变为相关方向，把临界流从高斯点 $(0,0)$ 推向非平凡鞍点 $(r^*,u^*) \\approx (-\\frac{\\varepsilon}{6}, \\frac{\\varepsilon}{3})$。WF 点仅剩 $1$ 个相关方向（温度 $r$），临界超面沿无关方向被吸引过去，由此解释相变临界指数的普适性！',
      }}
      experimentPrompt={"在「二维 Wilson–Fisher 相图」中将 $\\varepsilon$ 从 $0$ 缓推到 $1.0$，亲眼看非平凡红点从高斯原点分裂而出；再微调初值点 $r_0$ 穿过绿色临界超面，观察红色轨迹如何戏剧性分叉至高温无序相 vs 破缺有序相！最后切换一维模式对比 QCD 渐近自由！"}
      equations={equations}
      stateSummary={stateSummary}
      examProblemId="yau-w-25-on"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={controls}
    >
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxWidth: 680 }} role="img" aria-label="重整化群流与不动点相图">
        <defs>
          <clipPath id="rg-2d-clip">
            <rect x={p2L} y={p2T} width={p2W} height={p2H} />
          </clipPath>
          <clipPath id="rg-1d-run-clip">
            <rect x={rL} y={rT} width={rW} height={rH} />
          </clipPath>
          <marker id="arrow-rg-flow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M 1 1 L 9 5 L 1 9 z" fill={PAL.blue} />
          </marker>
          <marker id="arrow-rg-crit" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
            <path d="M 1 1 L 9 5 L 1 9 z" fill={PAL.green} />
          </marker>
          <marker id="arrow-rg-probe" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto">
            <path d="M 1 1 L 9 5 L 1 9 z" fill={PAL.rust} />
          </marker>
        </defs>
        <rect x={0} y={0} width={W} height={H} fill={PAL.paper} />

        {/* MODE 1D: Beta(g) and Running g(mu) */}
        {mode === '1d' && (
          <g>
            {/* Left: beta(g) vs g */}
            <text x={bL} y={22} fontSize={11} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
              β(g) 函数与 UV 流向（μ ↑）
            </text>
            <rect x={bL} y={bT} width={bW} height={bH} fill={PAL.paper} stroke={PAL.border} />
            <line x1={bL} y1={syb(0)} x2={bL + bW} y2={syb(0)} stroke={PAL.ink} strokeWidth={1.2} />
            <path d={oneDPaths.bIR} fill="none" stroke={PAL.rust} strokeWidth={2.3} />
            <path d={oneDPaths.bAF} fill="none" stroke={PAL.blue} strokeWidth={2.3} />

            {/* Flow arrows along beta=0 axis */}
            <line x1={sxb(0.42)} y1={syb(0) - 9} x2={sxb(0.95)} y2={syb(0) - 9} stroke={PAL.rust} strokeWidth={1.8} markerEnd="url(#arrow-rg-probe)" />
            <text x={sxb(0.68)} y={syb(0) - 14} textAnchor="middle" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.rust}>UV →</text>

            <line x1={sxb(0.95)} y1={syb(0) + 10} x2={sxb(0.42)} y2={syb(0) + 10} stroke={PAL.blue} strokeWidth={1.8} markerEnd="url(#arrow-rg-flow)" />
            <text x={sxb(0.68)} y={syb(0) + 23} textAnchor="middle" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.blue}>← UV (渐近自由)</text>

            {/* Fixed point g* = 0 */}
            <circle cx={sxb(0)} cy={syb(0)} r={4.5} fill={PAL.green} stroke={PAL.paper} strokeWidth={1.3} />
            <text x={sxb(0) + 7} y={syb(0) - 4} fontSize={9.5} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.green}>g*=0</text>
            <text x={sxb(1.15)} y={syb(cIR * 1.15 * 1.15) - 6} fontSize={9.5} fontFamily={FONT_SANS} fill={PAL.rust}>φ⁴ / QED</text>
            <text x={sxb(1.12)} y={syb(-cAF * 1.12 * 1.12 * 1.12) + 14} fontSize={9.5} fontFamily={FONT_SANS} fill={PAL.blue}>QCD (SU(3))</text>

            <text x={bL + bW / 2} y={H - 12} textAnchor="middle" fontSize={10} fontFamily={FONT_SANS} fill={PAL.ink}>耦合常数 g</text>
            <text x={18} y={bT + bH / 2} textAnchor="middle" fontSize={10} fontFamily={FONT_MONO} fill={PAL.ink} transform={`rotate(-90 18 ${bT + bH / 2})`}>β(g)</text>

            {/* Right: Running Coupling g(mu) */}
            <text x={rL} y={22} fontSize={11} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
              跑动耦合 g(μ) 随能标 ln(μ/μ₀) 演化
            </text>
            <rect x={rL} y={rT} width={rW} height={rH} fill={PAL.paper} stroke={PAL.border} />

            <g clipPath="url(#rg-1d-run-clip)">
              <line x1={sxr(0)} y1={rT} x2={sxr(0)} y2={rT + rH} stroke={PAL.grid} strokeDasharray="3 3" />
              {/* Landau pole & QCD confinement scale vertical dashed markers */}
              {landauPoleT >= tMin && landauPoleT <= tMax && (
                <line x1={sxr(landauPoleT)} y1={rT} x2={sxr(landauPoleT)} y2={rT + rH} stroke={PAL.rust} strokeOpacity={0.5} strokeDasharray="4 3" />
              )}
              {qcdScaleT >= tMin && qcdScaleT <= tMax && (
                <line x1={sxr(qcdScaleT)} y1={rT} x2={sxr(qcdScaleT)} y2={rT + rH} stroke={PAL.blue} strokeOpacity={0.5} strokeDasharray="4 3" />
              )}

              <path d={oneDPaths.runIR} fill="none" stroke={PAL.rust} strokeWidth={2.3} />
              <path d={oneDPaths.runAF} fill="none" stroke={PAL.blue} strokeWidth={2.3} />

              {/* Current energy cursor */}
              <line x1={sxr(logMu)} y1={rT} x2={sxr(logMu)} y2={rT + rH} stroke={PAL.ink} strokeWidth={1.1} strokeDasharray="2 2" />
              {Number.isFinite(gIRAtMu) && gIRAtMu <= gRunMax && (
                <circle cx={sxr(logMu)} cy={syr(gIRAtMu)} r={4.5} fill={PAL.rust} stroke={PAL.paper} strokeWidth={1.3} />
              )}
              {Number.isFinite(gAFAtMu) && gAFAtMu <= gRunMax && (
                <circle cx={sxr(logMu)} cy={syr(gAFAtMu)} r={4.5} fill={PAL.blue} stroke={PAL.paper} strokeWidth={1.3} />
              )}
            </g>

            {[-2, -1, 0, 1, 2].map((tv) => (
              <text key={tv} x={sxr(tv)} y={rT + rH + 15} textAnchor="middle" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.muted}>
                {tv}
              </text>
            ))}
            <text x={rL + rW / 2} y={H - 12} textAnchor="middle" fontSize={10} fontFamily={FONT_SANS} fill={PAL.ink}>
              ← IR 低能    ln(μ/μ₀)    UV 高能 →
            </text>
            <text x={rL + 8} y={rT + 15} fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.blue}>
              Λ_QCD 禁闭
            </text>
            <text x={rL + rW - 8} y={rT + 15} textAnchor="end" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.rust}>
              朗道极点
            </text>
          </g>
        )}

        {/* MODE 2D: Wilson-Fisher (r, u) Phase Portrait */}
        {mode === '2d' && (
          <g>
            <text x={p2L} y={20} fontSize={11} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
              Wilson–Fisher 红外 RG 流相图（d = {fmt(4 - eps, 2)}，箭头指向红外 ℓ ↑）
            </text>
            <rect x={p2L} y={p2T} width={p2W} height={p2H} fill={PAL.paper} stroke={PAL.border} />

            <g clipPath="url(#rg-2d-clip)">
              {/* Axes r=0 and u=0 */}
              <line x1={sx2(0)} y1={p2T} x2={sx2(0)} y2={p2T + p2H} stroke={PAL.grid} strokeWidth={1.2} />
              <line x1={p2L} y1={sy2(0)} x2={p2L + p2W} y2={sy2(0)} stroke={PAL.ink} strokeWidth={1.2} />

              {/* Background RG streamlines */}
              {wfPortrait.streamlines.map((pts, idx) => {
                const mid = Math.min(pts.length - 2, Math.floor(pts.length * 0.35));
                return (
                  <g key={idx}>
                    <path d={toPath2(pts)} fill="none" stroke={PAL.blue} strokeOpacity={0.38} strokeWidth={1.25} />
                    {mid >= 0 && pts.length > 4 && (
                      <line
                        x1={sx2(pts[mid][0])}
                        y1={sy2(pts[mid][1])}
                        x2={sx2(pts[mid + 1][0])}
                        y2={sy2(pts[mid + 1][1])}
                        stroke={PAL.blue}
                        strokeOpacity={0.72}
                        strokeWidth={1.3}
                        markerEnd="url(#arrow-rg-flow)"
                      />
                    )}
                  </g>
                );
              })}

              {/* Critical manifold (irrelevant attractive eigendirection into WF) */}
              {wfPortrait.critUpper.length > 2 && (
                <>
                  <path d={toPath2(wfPortrait.critUpper)} fill="none" stroke={PAL.green} strokeWidth={2.5} />
                  {wfPortrait.critUpper.length > 16 && (
                    <line
                      x1={sx2(wfPortrait.critUpper[14][0])}
                      y1={sy2(wfPortrait.critUpper[14][1])}
                      x2={sx2(wfPortrait.critUpper[11][0])}
                      y2={sy2(wfPortrait.critUpper[11][1])}
                      stroke={PAL.green}
                      strokeWidth={2}
                      markerEnd="url(#arrow-rg-crit)"
                    />
                  )}
                </>
              )}
              {wfPortrait.critLower.length > 2 && (
                <path d={toPath2(wfPortrait.critLower)} fill="none" stroke={PAL.green} strokeWidth={2.3} />
              )}

              {/* Relevant unstable manifold from WF */}
              {wfPortrait.unstabRight.length > 2 && (
                <path d={toPath2(wfPortrait.unstabRight)} fill="none" stroke={PAL.amber} strokeWidth={1.9} strokeDasharray="5 3" />
              )}
              {wfPortrait.unstabLeft.length > 2 && (
                <path d={toPath2(wfPortrait.unstabLeft)} fill="none" stroke={PAL.amber} strokeWidth={1.9} strokeDasharray="5 3" />
              )}

              {/* User Probe Trajectory */}
              {wfPortrait.probe.length > 2 && (
                <>
                  <path d={toPath2(wfPortrait.probe)} fill="none" stroke={PAL.rust} strokeWidth={2.5} />
                  <circle cx={sx2(rSeed)} cy={sy2(0.24)} r={4.5} fill={PAL.paper} stroke={PAL.rust} strokeWidth={2.2} />
                  {wfPortrait.probe.length > 10 && (
                    <line
                      x1={sx2(wfPortrait.probe[8][0])}
                      y1={sy2(wfPortrait.probe[8][1])}
                      x2={sx2(wfPortrait.probe[10][0])}
                      y2={sy2(wfPortrait.probe[10][1])}
                      stroke={PAL.rust}
                      strokeWidth={2}
                      markerEnd="url(#arrow-rg-probe)"
                    />
                  )}
                </>
              )}

              {/* Gaussian Fixed Point (0, 0) */}
              <circle cx={sx2(0)} cy={sy2(0)} r={5.2} fill={PAL.paper} stroke={PAL.ink} strokeWidth={2.2} />
              <text x={sx2(0) + 8} y={sy2(0) - 6} fontSize={9.5} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.ink}>
                GFP (0,0)
              </text>

              {/* Wilson-Fisher Fixed Point (r*, u*) */}
              {eps > 0.02 && (
                <g>
                  <circle cx={sx2(rWF)} cy={sy2(uWF)} r={5.8} fill={PAL.rust} stroke={PAL.paper} strokeWidth={1.6} />
                  <text x={sx2(rWF) - 8} y={sy2(uWF) - 10} textAnchor="end" fontSize={10} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.rust}>
                    WF ({fmt(rWF, 2)}, {fmt(uWF, 2)})
                  </text>
                </g>
              )}

              {/* Phase region labels */}
              <text x={p2L + 10} y={p2T + 18} fontSize={10} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.muted}>
                有序相 (T &lt; T_c)
              </text>
              <text x={p2L + p2W - 10} y={p2T + 18} textAnchor="end" fontSize={10} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.muted}>
                无序相 (T &gt; T_c)
              </text>
            </g>

            {/* Axis ticks */}
            {[-0.4, -0.2, 0, 0.2].map((rv) => (
              <text key={rv} x={sx2(rv)} y={p2T + p2H + 15} textAnchor="middle" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.muted}>
                {rv.toFixed(1)}
              </text>
            ))}
            {[0, 0.1, 0.2, 0.3, 0.4].map((uv) => (
              <text key={uv} x={p2L - 6} y={sy2(uv) + 3} textAnchor="end" fontSize={9.5} fontFamily={FONT_MONO} fill={PAL.muted}>
                {uv.toFixed(1)}
              </text>
            ))}
            <text x={p2L + p2W / 2} y={H - 10} textAnchor="middle" fontSize={10.5} fontFamily={FONT_SANS} fill={PAL.ink}>
              约化质量参量 r ∝ (T − T_c)
            </text>
            <text x={18} y={p2T + p2H / 2} textAnchor="middle" fontSize={10.5} fontFamily={FONT_MONO} fill={PAL.ink} transform={`rotate(-90 18 ${p2T + p2H / 2})`}>
              四次耦合 u
            </text>

            {/* Right Legend & Eigen-Analysis Panel */}
            <g transform="translate(438, 30)">
              <rect x={0} y={0} width={228} height={240} fill={PAL.paperAlt} fillOpacity={0.44} stroke={PAL.border} rx={3} />
              <text x={12} y={22} fontSize={11.5} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
                不动点与本征方向分析
              </text>
              <line x1={12} y1={32} x2={216} y2={32} stroke={PAL.grid} />

              <circle cx={18} cy={50} r={4.5} fill={PAL.paper} stroke={PAL.ink} strokeWidth={2} />
              <text x={30} y={54} fontSize={10} fontFamily={FONT_SANS} fill={PAL.ink}>
                高斯点 (0,0)：{eps > 0.02 ? '双不稳定 (2, +ε)' : '边缘稳定 (d=4)'}
              </text>

              <circle cx={18} cy={72} r={4.8} fill={PAL.rust} />
              <text x={30} y={76} fontSize={10} fontFamily={FONT_SANS} fill={PAL.rust}>
                WF 鞍点：({fmt(rWF, 3)}, {fmt(uWF, 3)})
              </text>

              <line x1={12} y1={94} x2={30} y2={94} stroke={PAL.green} strokeWidth={2.5} />
              <text x={36} y={98} fontSize={10} fontFamily={FONT_SANS} fill={PAL.green}>
                临界超面（无关方向 λ_u ≈ −ε）
              </text>

              <line x1={12} y1={114} x2={30} y2={114} stroke={PAL.amber} strokeWidth={2} strokeDasharray="4 2" />
              <text x={36} y={118} fontSize={10} fontFamily={FONT_SANS} fill={PAL.amber}>
                相关排斥方向（λ_t ≈ {fmt(lambdaRel, 2)}）
              </text>

              <line x1={12} y1={134} x2={30} y2={134} stroke={PAL.rust} strokeWidth={2.4} />
              <text x={36} y={138} fontSize={10} fontFamily={FONT_SANS} fill={PAL.rust}>
                演化轨迹（初值 r₀={fmt(rSeed, 3)}）
              </text>

              <line x1={12} y1={154} x2={216} y2={154} stroke={PAL.grid} />
              <text x={12} y={176} fontSize={10.5} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.blue}>
                1-loop 临界指数 ν ≈ {fmt(nuExp, 3)}
              </text>
              <text x={12} y={196} fontSize={10} fontFamily={FONT_SANS} fill={PAL.muted}>
                （d=4 平均场 ν=0.500；3D 伊辛 ≈0.630）
              </text>
              <text x={12} y={222} fontSize={10.5} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
                终态相区：{wfPortrait.probePhase}
              </text>
            </g>
          </g>
        )}
      </svg>
    </LabShell>
  );
}

/* ============================================================================
 * Lab 20: Topological Superconductor Majorana Zero Mode, Jackiw–Rebbi Wall &
 *         Entanglement Schmidt Spectrum
 * ============================================================================ */

function logCoshSafe(u: number): number {
  const a = Math.abs(u);
  return a + Math.log(0.5 * (1 + Math.exp(-2 * a)));
}

function YauTopologyEntanglementLab({ onJumpToExam }: LabWidgetProps) {
  const [m0, setM0] = useState(1.2);
  const [xi, setXi] = useState(0.85);
  const [rParam, setRParam] = useState(0.75);
  const [entMode, setEntMode] = useState<'aklt' | 'tmsv'>('aklt');

  const handleReset = () => {
    setM0(1.2);
    setXi(0.85);
    setRParam(0.75);
    setEntMode('aklt');
  };

  const W = 680;
  const H = 318;

  // Left-top: Jackiw-Rebbi domain wall m(x) & zero mode psi_0(x)
  const ltL = 44;
  const ltT = 26;
  const ltW = 282;
  const ltH = 128;
  const xMin = -4.0;
  const xMax = 4.0;
  const mPlotMax = 2.8;
  const sxL = (x: number) => ltL + ((x - xMin) / (xMax - xMin)) * ltW;
  const syM = (mv: number) => ltT + ltH * 0.5 - clamp(mv / mPlotMax, -1, 1) * (ltH * 0.44);

  // Left-bottom: 2D Chiral BdG dispersion E(k_y)
  const lbL = 44;
  const lbT = 180;
  const lbW = 282;
  const lbH = 112;
  const kyMin = -2.6;
  const kyMax = 2.6;
  const eMax = 3.2;
  const sxK = (ky: number) => lbL + ((ky - kyMin) / (kyMax - kyMin)) * lbW;
  const syE = (ev: number) => lbT + lbH * 0.5 - clamp(ev / eMax, -1, 1) * (lbH * 0.45);

  // Right-top: Schmidt spectrum bars {\lambda_i}
  const rtL = 374;
  const rtT = 26;
  const rtW = 288;
  const rtH = 128;

  // Right-bottom: von Neumann entanglement entropy S(r)
  const rbL = 374;
  const rbT = 180;
  const rbW = 288;
  const rbH = 112;
  const rMax = 2.0;
  const sPlotMax = entMode === 'aklt' ? 0.85 : 4.0;
  const sxR = (rv: number) => rbL + (rv / rMax) * rbW;
  const syS = (sv: number) => rbT + rbH - clamp(sv / sPlotMax, 0, 1) * (rbH - 12) - 4;

  const jrData = useMemo(() => {
    const absM = Math.abs(m0);
    const gapClosed = absM < 0.05;
    const N = 160;
    const xs: number[] = [];
    const ms: number[] = [];
    const rawPsi: number[] = [];
    const dx = (xMax - xMin) / N;
    let normSq = 0;

    for (let i = 0; i <= N; i++) {
      const x = xMin + i * dx;
      xs.push(x);
      ms.push(m0 * Math.tanh(x / xi));
      const val = gapClosed ? 1 : Math.exp(-absM * xi * logCoshSafe(x / xi));
      rawPsi.push(val);
      const w = i === 0 || i === N ? 0.5 : 1;
      normSq += w * val * val * dx;
    }

    const invNorm = normSq > 1e-12 ? 1 / Math.sqrt(normSq) : 0;
    const psiNorm = rawPsi.map((v) => v * invNorm);
    const psiPeak = Math.max(psiNorm[Math.floor(N / 2)] || 1e-6, 1e-6);

    const massPath = xs
      .map((x, i) => `${i === 0 ? 'M' : 'L'} ${sxL(x).toFixed(1)} ${syM(ms[i]).toFixed(1)}`)
      .join(' ');

    const psiBaseline = ltT + ltH - 10;
    const psiSpan = ltH - 24;
    const syPsi = (p: number) => psiBaseline - clamp(p / psiPeak, 0, 1) * psiSpan;

    const psiPath = xs
      .map((x, i) => `${i === 0 ? 'M' : 'L'} ${sxL(x).toFixed(1)} ${syPsi(psiNorm[i]).toFixed(1)}`)
      .join(' ');
    const psiFill = `${psiPath} L ${sxL(xMax).toFixed(1)} ${psiBaseline.toFixed(1)} L ${sxL(xMin).toFixed(1)} ${psiBaseline.toFixed(1)} Z`;

    // BdG bulk upper/lower band continuum + chiral edge mode E = sgn(m0) * k_y
    const upperPts: string[] = [];
    const lowerPts: string[] = [];
    const bulkSteps = 64;
    for (let i = 0; i <= bulkSteps; i++) {
      const ky = kyMin + (i / bulkSteps) * (kyMax - kyMin);
      const eb = Math.sqrt(absM * absM + ky * ky);
      upperPts.push(`${i === 0 ? 'M' : 'L'} ${sxK(ky).toFixed(1)} ${syE(eb).toFixed(1)}`);
      lowerPts.push(`${i === 0 ? 'M' : 'L'} ${sxK(ky).toFixed(1)} ${syE(-eb).toFixed(1)}`);
    }
    const upperFill = `${upperPts.join(' ')} L ${sxK(kyMax).toFixed(1)} ${lbT} L ${sxK(kyMin).toFixed(1)} ${lbT} Z`;
    const lowerFill = `${lowerPts.join(' ')} L ${sxK(kyMax).toFixed(1)} ${lbT + lbH} L ${sxK(kyMin).toFixed(1)} ${lbT + lbH} Z`;

    const chirality = m0 >= 0 ? 1 : -1;
    const edgePath = `M ${sxK(kyMin).toFixed(1)} ${syE(chirality * kyMin).toFixed(1)} L ${sxK(kyMax).toFixed(1)} ${syE(chirality * kyMax).toFixed(1)}`;

    return {
      gapClosed,
      absM,
      chirality,
      locLen: gapClosed ? Infinity : 1 / absM,
      peakDensity: psiPeak * psiPeak,
      massPath,
      psiPath,
      psiFill,
      upperPath: upperPts.join(' '),
      lowerPath: lowerPts.join(' '),
      upperFill,
      lowerFill,
      edgePath,
    };
  }, [m0, xi]);

  const entData = useMemo(() => {
    const safeTerm = (p: number) => (p <= 1e-12 ? 0 : -p * Math.log(p));

    const calcEntropy = (rv: number, mode: 'aklt' | 'tmsv') => {
      if (mode === 'aklt') {
        const th = Math.tanh(rv);
        const t2 = th * th;
        const l1 = 1 / (1 + t2);
        const l2 = t2 / (1 + t2);
        return safeTerm(l1) + safeTerm(l2);
      }
      const ch = Math.cosh(rv);
      const sh = Math.sinh(rv);
      const c2 = ch * ch;
      const s2 = sh * sh;
      return (c2 > 1 ? c2 * Math.log(c2) : 0) - (s2 > 1e-12 ? s2 * Math.log(s2) : 0);
    };

    const lambdas: { label: string; val: number }[] = [];
    if (entMode === 'aklt') {
      const th = Math.tanh(rParam);
      const t2 = th * th;
      lambdas.push({ label: 'λ₁', val: 1 / (1 + t2) });
      lambdas.push({ label: 'λ₂', val: t2 / (1 + t2) });
    } else {
      const ch = Math.cosh(rParam);
      const th = Math.tanh(rParam);
      const invC2 = 1 / (ch * ch);
      const t2 = th * th;
      for (let n = 0; n < 7; n++) {
        lambdas.push({ label: `λ${n}`, val: invC2 * Math.pow(t2, n) });
      }
    }

    const sCur = calcEntropy(rParam, entMode);
    const sCurvePts: string[] = [];
    for (let i = 0; i <= 80; i++) {
      const rv = (i / 80) * rMax;
      const sv = calcEntropy(rv, entMode);
      sCurvePts.push(`${i === 0 ? 'M' : 'L'} ${sxR(rv).toFixed(1)} ${syS(sv).toFixed(1)}`);
    }

    const purity =
      entMode === 'aklt'
        ? lambdas.reduce((acc, item) => acc + item.val * item.val, 0)
        : 1 / Math.cosh(2 * rParam);

    return {
      lambdas,
      sCur,
      purity,
      sCurvePath: sCurvePts.join(' '),
    };
  }, [rParam, entMode]);

  const stateSummary = jrData.gapClosed
    ? `体能隙闭合（m₀ = 0），畴壁束缚零模离域 | ${entMode === 'aklt' ? '双量子比特 / AKLT 虚拟键' : '双模压缩态 TMSV'}：r = ${fmt(rParam, 2)}，纠缠熵 S = ${fmt(entData.sCur, 3)}，纯度 Tr(ρ_A²) = ${fmt(entData.purity, 3)}`
    : `畴壁质量 m₀ = ${fmtSigned(m0, 2)}，壁宽 ξ = ${fmt(xi, 2)}，局域尺度 ℓ_loc = ${fmt(jrData.locLen, 2)}，手征 σ_z = ${jrData.chirality > 0 ? '+1' : '−1'} | 纠缠熵 S = ${fmt(entData.sCur, 3)}（ln 2 ≈ 0.693），纯度 Tr(ρ_A²) = ${fmt(entData.purity, 3)}`;

  const equations = [
    `$m(x) = ${fmtSigned(m0, 2)}\\tanh\\!\\left(\\frac{x}{${fmt(xi, 2)}}\\right),\\quad \\psi_0(x) \\propto \\exp\\!\\left(-\\frac{1}{v}\\int_0^x m(s)\\,\\mathrm{d}s\\right) = \\operatorname{sech}^{${fmt(jrData.absM * xi, 2)}}\\!\\left(\\frac{x}{${fmt(xi, 2)}}\\right),\\quad \\ell_{\\text{loc}} = \\frac{v}{|m_0|} = ${Number.isFinite(jrData.locLen) ? fmt(jrData.locLen, 2) : '\\infty'}$`,
    entMode === 'aklt'
      ? `$\\lambda_1 = \\frac{1}{1+\\tanh^2 r} = ${fmt(entData.lambdas[0]?.val ?? 1, 3)},\\; \\lambda_2 = \\frac{\\tanh^2 r}{1+\\tanh^2 r} = ${fmt(entData.lambdas[1]?.val ?? 0, 3)},\\; S = -\\sum_i \\lambda_i\\ln\\lambda_i = ${fmt(entData.sCur, 3)}\\;(\\text{AKLT 上限 }\\ln 2 \\approx 0.693)$`
      : `$\\lambda_n = \\frac{\\tanh^{2n} r}{\\cosh^2 r}\\;(\\lambda_0 = ${fmt(entData.lambdas[0]?.val ?? 1, 3)}),\\quad S(r) = \\cosh^2 r\\ln\\cosh^2 r - \\sinh^2 r\\ln\\sinh^2 r = ${fmt(entData.sCur, 3)}$`,
  ];

  const controls = (
    <>
      <div style={{ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <button
          type="button"
          className={`btn btn--xs ${entMode === 'aklt' ? 'btn--primary' : 'btn--secondary'}`}
          onClick={() => setEntMode('aklt')}
        >
          双量子比特 / AKLT 虚拟键（D = 2）
        </button>
        <button
          type="button"
          className={`btn btn--xs ${entMode === 'tmsv' ? 'btn--primary' : 'btn--secondary'}`}
          onClick={() => setEntMode('tmsv')}
        >
          双模压缩态 TMSV（热谱纠缠）
        </button>
      </div>
      <label className="lab-slider">
        <div className="lab-slider__top">
          <span>拓扑质量幅值 m₀（反号翻转手征）</span>
          <span className="lab-slider__val">{fmtSigned(m0, 2)}</span>
        </div>
        <input type="range" min={-2.4} max={2.4} step={0.1} value={m0} onChange={(e) => setM0(parseFloat(e.target.value))} />
      </label>
      <label className="lab-slider">
        <div className="lab-slider__top">
          <span>畴壁宽度 ξ</span>
          <span className="lab-slider__val">{fmt(xi, 2)}</span>
        </div>
        <input type="range" min={0.25} max={2.4} step={0.05} value={xi} onChange={(e) => setXi(parseFloat(e.target.value))} />
      </label>
      <label className="lab-slider">
        <div className="lab-slider__top">
          <span>纠缠耦合 / 压缩参数 r</span>
          <span className="lab-slider__val">{fmt(rParam, 2)}</span>
        </div>
        <input type="range" min={0} max={2.0} step={0.05} value={rParam} onChange={(e) => setRParam(parseFloat(e.target.value))} />
      </label>
    </>
  );

  return (
    <LabShell
      labId="yau-topology-entanglement"
      title="拓扑超导 Majorana 零模、Jackiw-Rebbi 畴壁与纠缠谱实验台"
      subtitle={"左图联动展示一维畴壁质量 $m(x) = m_0\\tanh(x/\\xi)$ 的解析 Jackiw-Rebbi 零模波函数与二维手征 BdG 体能隙边沿模色散；右图实时计算约化密度矩阵 Schmidt 谱 $\\{\\lambda_i\\}$ 与冯·诺依曼纠缠熵 $S$。"}
      moduleTag="模块 4 · 量子力学"
      prediction={{
        question: '当畴壁质量幅值 $m_0$ 保持非零、把畴壁宽度 $\\xi$ 拉宽两倍时，Jackiw-Rebbi 束缚零模的能量 $E_0$ 以及远离畴壁处的指数衰减尺度 $\\ell_{\\text{loc}} = v/|m_0|$ 会怎样变化？',
        options: [
          '零模能量会从 $E_0 = 0$ 向上抬升，并在 $\\xi$ 足够大时进入体连续谱',
          '零模严格钉扎在 $E_0 = 0$，波形在壁内展宽，但远处渐近衰减长度仍由渐近体能隙锁定为 $\\ell_{\\text{loc}} = v/|m_0|$',
          '畴壁越宽，波函数局域得越尖锐，衰减长度按 $1/\\xi$ 缩小',
          '只要质量分布平滑变化，零模便会立刻消失',
        ],
        correctIndex: 1,
        explanation:
          'Jackiw-Rebbi 零模的存在性仅取决于质量项 $m(x)$ 在 $x\\to\\pm\\infty$ 两侧反号这一拓扑不变量，对畴壁细节宽度 $\\xi$ 免疫。波函数严格取 $\\psi_0(x)\\propto\\operatorname{sech}^{|m_0|\\xi/v}(x/\\xi)$，能量精确保持 $E_0 = 0$，远处渐近行为恒为 $\\exp(-|m_0||x|/v)$。',
      }}
      experimentPrompt={"先把 $m_0$ 从正值滑过 $0$ 到负值，观察体能隙先闭合再重新打开、手征边沿模斜率翻转的过程；再调节 $\\xi$ 验证零模核内展宽而体能隙不变；最后在右侧拖动压缩参数 $r$ 对比 $D=2$ 虚拟键纠缠饱和到 $\\ln 2$ 与双模压缩态无界熵增的差异。"}
      equations={equations}
      stateSummary={stateSummary}
      examProblemId="yau-phd-ch4"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={controls}
    >
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxWidth: 680 }} role="img" aria-label="拓扑超导 Jackiw-Rebbi 畴壁零模与纠缠 Schmidt 谱">
        <defs>
          <clipPath id="jr-wall-clip">
            <rect x={ltL} y={ltT} width={ltW} height={ltH} />
          </clipPath>
          <clipPath id="jr-bdg-clip">
            <rect x={lbL} y={lbT} width={lbW} height={lbH} />
          </clipPath>
          <clipPath id="ent-curve-clip">
            <rect x={rbL} y={rbT} width={rbW} height={rbH} />
          </clipPath>
        </defs>
        <rect x={0} y={0} width={W} height={H} fill={PAL.paper} />

        {/* LEFT-TOP: Jackiw-Rebbi Domain Wall & Zero Mode */}
        <text x={ltL} y={17} fontSize={10.5} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
          畴壁质量 m(x) 与 Jackiw-Rebbi 束缚零模 ψ₀(x)
        </text>
        <rect x={ltL} y={ltT} width={ltW} height={ltH} fill={PAL.paper} stroke={PAL.border} />
        <g clipPath="url(#jr-wall-clip)">
          <line x1={sxL(0)} y1={ltT} x2={sxL(0)} y2={ltT + ltH} stroke={PAL.grid} strokeDasharray="3 3" />
          <line x1={ltL} y1={syM(0)} x2={ltL + ltW} y2={syM(0)} stroke={PAL.grid} strokeWidth={1.1} />
          <rect x={sxL(-xi)} y={ltT} width={sxL(xi) - sxL(-xi)} height={ltH} fill={PAL.amber} fillOpacity={0.09} />
          {!jrData.gapClosed && <path d={jrData.psiFill} fill={PAL.rust} fillOpacity={0.18} />}
          <path
            d={jrData.psiPath}
            fill="none"
            stroke={PAL.rust}
            strokeWidth={2.3}
            strokeDasharray={jrData.gapClosed ? '5 4' : undefined}
          />
          <path d={jrData.massPath} fill="none" stroke={PAL.blue} strokeWidth={2.0} />
        </g>
        <text x={ltL + 6} y={ltT + 14} fontSize={9} fontFamily={FONT_MONO} fill={PAL.blue}>
          m(x) = m₀ tanh(x/ξ)
        </text>
        <text x={ltL + ltW - 6} y={ltT + 14} textAnchor="end" fontSize={9} fontFamily={FONT_MONO} fill={PAL.rust}>
          {jrData.gapClosed ? '零模离域' : `ψ₀(x) 峰值 |ψ|²=${fmt(jrData.peakDensity, 2)}`}
        </text>
        <text x={ltL + ltW / 2} y={ltT + ltH + 13} textAnchor="middle" fontSize={9.5} fontFamily={FONT_SANS} fill={PAL.muted}>
          空间坐标 x（淡黄带为 ±ξ 畴壁区）
        </text>

        {/* LEFT-BOTTOM: 2D Chiral BdG Bulk vs Edge Dispersion */}
        <text x={lbL} y={lbT - 7} fontSize={10.5} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
          二维手征 BdG 体能隙与手征 Majorana 边沿模 E(k_y)
        </text>
        <rect x={lbL} y={lbT} width={lbW} height={lbH} fill={PAL.paper} stroke={PAL.border} />
        <g clipPath="url(#jr-bdg-clip)">
          <line x1={lbL} y1={syE(0)} x2={lbL + lbW} y2={syE(0)} stroke={PAL.grid} strokeDasharray="3 3" />
          <line x1={sxK(0)} y1={lbT} x2={sxK(0)} y2={lbT + lbH} stroke={PAL.grid} strokeDasharray="3 3" />
          <path d={jrData.upperFill} fill={PAL.blue} fillOpacity={0.14} />
          <path d={jrData.lowerFill} fill={PAL.blue} fillOpacity={0.14} />
          <path d={jrData.upperPath} fill="none" stroke={PAL.blue} strokeWidth={1.8} />
          <path d={jrData.lowerPath} fill="none" stroke={PAL.blue} strokeWidth={1.8} />
          <path d={jrData.edgePath} fill="none" stroke={PAL.rust} strokeWidth={2.3} />
          <circle cx={sxK(0)} cy={syE(0)} r={4.2} fill={PAL.green} stroke={PAL.paper} strokeWidth={1.4} />
        </g>
        <text x={lbL + 6} y={lbT + 14} fontSize={9} fontFamily={FONT_MONO} fill={PAL.blue}>
          体能隙 2|m₀| = {fmt(2 * jrData.absM, 2)}
        </text>
        <text x={lbL + lbW - 6} y={lbT + lbH - 7} textAnchor="end" fontSize={9} fontFamily={FONT_MONO} fill={PAL.rust}>
          E_edge = {jrData.chirality > 0 ? '+v k_y' : '−v k_y'}
        </text>
        <text x={lbL + lbW / 2} y={H - 8} textAnchor="middle" fontSize={9.5} fontFamily={FONT_SANS} fill={PAL.muted}>
          沿边界动量 k_y（绿点为 k_y = 0 马约拉纳零模）
        </text>

        {/* RIGHT-TOP: Schmidt Spectrum Bars */}
        <text x={rtL} y={17} fontSize={10.5} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
          约化密度矩阵 Schmidt 谱 {'{'}λ_i{'}'}（{entMode === 'aklt' ? 'D = 2 虚拟键' : 'TMSV 截断前 7 项'}）
        </text>
        <rect x={rtL} y={rtT} width={rtW} height={rtH} fill={PAL.paper} stroke={PAL.border} />
        {[0.25, 0.5, 0.75, 1.0].map((tick) => {
          const yTick = rtT + rtH - 18 - tick * (rtH - 32);
          return (
            <g key={tick}>
              <line x1={rtL} y1={yTick} x2={rtL + rtW} y2={yTick} stroke={PAL.grid} strokeDasharray="3 3" />
              <text x={rtL - 5} y={yTick + 3} textAnchor="end" fontSize={8.5} fontFamily={FONT_MONO} fill={PAL.muted}>
                {tick.toFixed(2)}
              </text>
            </g>
          );
        })}
        {entData.lambdas.map((item, idx) => {
          const count = entData.lambdas.length;
          const slotW = (rtW - 24) / count;
          const barW = Math.min(46, slotW * 0.62);
          const bx = rtL + 12 + idx * slotW + (slotW - barW) * 0.5;
          const maxBarH = rtH - 32;
          const bh = clamp(item.val, 0, 1) * maxBarH;
          const by = rtT + rtH - 18 - bh;
          return (
            <g key={item.label}>
              <rect
                x={bx}
                y={by}
                width={barW}
                height={Math.max(1.5, bh)}
                fill={idx === 0 ? PAL.blue : PAL.green}
                fillOpacity={0.82}
              />
              <text
                x={bx + barW * 0.5}
                y={Math.max(rtT + 11, by - 4)}
                textAnchor="middle"
                fontSize={8.5}
                fontFamily={FONT_MONO}
                fill={PAL.ink}
              >
                {fmt(item.val, 2)}
              </text>
              <text
                x={bx + barW * 0.5}
                y={rtT + rtH - 5}
                textAnchor="middle"
                fontSize={9}
                fontFamily={FONT_MONO}
                fill={PAL.muted}
              >
                {item.label}
              </text>
            </g>
          );
        })}

        {/* RIGHT-BOTTOM: Entanglement Entropy Curve S(r) */}
        <text x={rbL} y={rbT - 7} fontSize={10.5} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
          冯·诺依曼纠缠熵 S(r) = −Σ λ_i ln λ_i
        </text>
        <rect x={rbL} y={rbT} width={rbW} height={rbH} fill={PAL.paper} stroke={PAL.border} />
        <g clipPath="url(#ent-curve-clip)">
          {entMode === 'aklt' && (
            <>
              <line
                x1={rbL}
                y1={syS(Math.LN2)}
                x2={rbL + rbW}
                y2={syS(Math.LN2)}
                stroke={PAL.green}
                strokeDasharray="4 3"
                strokeWidth={1.3}
              />
              <text x={rbL + 6} y={syS(Math.LN2) - 4} fontSize={8.5} fontFamily={FONT_MONO} fill={PAL.green}>
                AKLT / 贝尔态上限 ln 2 ≈ 0.693
              </text>
            </>
          )}
          <path d={entData.sCurvePath} fill="none" stroke={PAL.blue} strokeWidth={2.2} />
          <line x1={sxR(rParam)} y1={rbT} x2={sxR(rParam)} y2={rbT + rbH} stroke={PAL.rust} strokeDasharray="3 3" strokeWidth={1.1} />
          <circle cx={sxR(rParam)} cy={syS(entData.sCur)} r={4.6} fill={PAL.rust} stroke={PAL.paper} strokeWidth={1.5} />
        </g>
        <text x={rbL + rbW - 6} y={rbT + 15} textAnchor="end" fontSize={9.5} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.rust}>
          S = {fmt(entData.sCur, 3)}
        </text>
        <text x={rbL + rbW / 2} y={H - 8} textAnchor="middle" fontSize={9.5} fontFamily={FONT_SANS} fill={PAL.muted}>
          耦合 / 压缩参数 r（当前 r = {fmt(rParam, 2)}）
        </text>
      </svg>
    </LabShell>
  );
}

/* ============================================================================
 * Lab 21: Kerr Black Hole Ergosphere, Penrose Extraction & Painlevé–Gullstrand
 *         Horizon River-Model Flow
 * ============================================================================ */

function YauKerrHawkingLab({ onJumpToExam }: LabWidgetProps) {
  const [spin, setSpin] = useState(0.85);
  const [rObs, setRObs] = useState(2.4);
  const [massScale, setMassScale] = useState(1.0);

  const handleReset = () => {
    setSpin(0.85);
    setRObs(2.4);
    setMassScale(1.0);
  };

  const W = 680;
  const H = 318;

  // Exact Kerr physics (geometric units G = c = 1, M_0 = 1)
  const sq = Math.sqrt(Math.max(0, 1 - spin * spin));
  const rPlus = 1 + sq;
  const rMinus = 1 - sq;
  const mIrrRatio = Math.sqrt((1 + sq) / 2);
  const etaMaxPct = (1 - mIrrRatio) * 100;
  const omegaHM = spin / (2 * rPlus);
  const tHKerr = sq / (4 * Math.PI * massScale * rPlus);
  const tHSchw = 1 / (8 * Math.PI * massScale);
  const tHBtz = Math.sqrt(massScale) / (2 * Math.PI);

  // Left panel: Kerr meridional cross-section (x = r sin theta, z = r cos theta)
  const kL = 22;
  const kT = 26;
  const kW = 300;
  const kH = 268;
  const kCx = kL + kW * 0.5;
  const kCy = kT + kH * 0.46;
  const kScale = 54; // pixels per M (so r = 2M spans 108 px radius)

  const ergoPath = useMemo(() => {
    const pts: string[] = [];
    const steps = 120;
    for (let i = 0; i <= steps; i++) {
      const th = (i / steps) * 2 * Math.PI;
      const c = Math.cos(th);
      const rE = 1 + Math.sqrt(Math.max(0, 1 - spin * spin * c * c));
      const px = kCx + rE * Math.sin(th) * kScale;
      const pz = kCy - rE * Math.cos(th) * kScale;
      pts.push(`${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${pz.toFixed(1)}`);
    }
    return `${pts.join(' ')} Z`;
  }, [spin, kCx, kCy]);

  // Right panels share radial axis r/M in [0.5, 5.5]
  const pgL = 372;
  const pgW = 290;
  const rMin = 0.5;
  const rMax = 5.5;
  const sxR = (rv: number) => pgL + ((rv - rMin) / (rMax - rMin)) * pgW;

  // Right-top: Local PG Light Cones strip
  const lcT = 26;
  const lcH = 112;
  const lcBaseY = lcT + lcH - 18;

  // Right-bottom: PG River-Model Inflow Velocity v(r)/c = -sqrt(2M/r)
  const vT = 166;
  const vH = 128;
  const vMin = -2.2;
  const vMax = 0.25;
  const syV = (vv: number) => vT + vH - clamp((vv - vMin) / (vMax - vMin), 0, 1) * (vH - 10) - 5;

  const pgVelPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 100; i++) {
      const rv = rMin + (i / 100) * (rMax - rMin);
      const vv = -Math.sqrt(2 / rv);
      pts.push(`${i === 0 ? 'M' : 'L'} ${sxR(rv).toFixed(1)} ${syV(vv).toFixed(1)}`);
    }
    return pts.join(' ');
  }, []);

  const vObs = -Math.sqrt(2 / rObs);
  const drDtOut = 1 - Math.sqrt(2 / rObs);
  const drDtIn = -1 - Math.sqrt(2 / rObs);

  const renderLightCone = (rv: number, highlight: boolean) => {
    const x0 = sxR(rv);
    const y0 = lcBaseY;
    const dtPx = highlight ? 48 : 34;
    const rxPerDt = 18; // screen dx per unit dr/dt for unit dt
    const slopeOut = 1 - Math.sqrt(2 / rv);
    const slopeIn = -1 - Math.sqrt(2 / rv);
    const xOut = x0 + clamp(slopeOut * rxPerDt, -54, 42);
    const xIn = x0 + clamp(slopeIn * rxPerDt, -58, 36);
    const yTop = y0 - dtPx;
    const strokeCol = highlight ? PAL.rust : rv < 2 ? PAL.amber : PAL.blue;
    return (
      <g key={`${rv}-${highlight ? 'hl' : 'bg'}`}>
        <polygon
          points={`${x0.toFixed(1)},${y0.toFixed(1)} ${xIn.toFixed(1)},${yTop.toFixed(1)} ${xOut.toFixed(1)},${yTop.toFixed(1)}`}
          fill={strokeCol}
          fillOpacity={highlight ? 0.28 : 0.14}
        />
        <line x1={x0} y1={y0} x2={xIn} y2={yTop} stroke={strokeCol} strokeWidth={highlight ? 2.1 : 1.3} />
        <line x1={x0} y1={y0} x2={xOut} y2={yTop} stroke={strokeCol} strokeWidth={highlight ? 2.1 : 1.3} />
        <circle cx={x0} cy={y0} r={highlight ? 4.2 : 2.6} fill={strokeCol} stroke={PAL.paper} strokeWidth={1.1} />
      </g>
    );
  };

  const stateSummary = `Kerr 自旋 a/M = ${fmt(spin, 3)} | 外视界 r_+ = ${fmt(rPlus, 3)}M，内视界 r_- = ${fmt(rMinus, 3)}M | M_irr/M = ${fmt(mIrrRatio, 3)}，Penrose 提取上限 η_max = ${fmt(etaMaxPct, 2)}% | PG 流速 v(${fmt(rObs, 2)}M)/c = ${fmt(vObs, 2)}`;

  const equations = [
    `$r_\\pm = M\\left(1 \\pm \\sqrt{1 - (a/M)^2}\\right) = (${fmt(rPlus, 3)},\\, ${fmt(rMinus, 3)})M,\\quad M_{\\text{irr}} = ${fmt(mIrrRatio, 3)}M,\\quad \\eta_{\\max} = 1 - \\sqrt{\\frac{1+\\sqrt{1-(a/M)^2}}{2}} = ${fmt(etaMaxPct, 2)}\\%$`,
    `$\\frac{v_{\\text{PG}}(r)}{c} = -\\sqrt{\\frac{2M}{r}} = ${fmt(vObs, 2)}\\;\\left(\\frac{\\mathrm{d}r}{\\mathrm{d}t}_+ = ${fmtSigned(drDtOut, 2)}\\right),\\quad T_H^{\\text{Kerr}} = ${fmt(tHKerr, 4)},\\quad T_H^{\\text{Schw}} = ${fmt(tHSchw, 4)},\\quad T_H^{\\text{BTZ}} = \\frac{r_+}{2\\pi\\ell^2} = ${fmt(tHBtz, 3)}$`,
  ];

  const controls = (
    <>
      <label className="lab-slider">
        <div className="lab-slider__top">
          <span>Kerr 无量纲自旋 a / M</span>
          <span className="lab-slider__val">{fmt(spin, 3)}</span>
        </div>
        <input type="range" min={0} max={0.998} step={0.002} value={spin} onChange={(e) => setSpin(parseFloat(e.target.value))} />
      </label>
      <label className="lab-slider">
        <div className="lab-slider__top">
          <span>PG 光锥观测半径 r / M（r = 2M 为视界）</span>
          <span className="lab-slider__val">{fmt(rObs, 2)} M</span>
        </div>
        <input type="range" min={0.6} max={5.4} step={0.05} value={rObs} onChange={(e) => setRObs(parseFloat(e.target.value))} />
      </label>
      <label className="lab-slider">
        <div className="lab-slider__top">
          <span>质量标度 M / M₀（对比 Kerr 负热容与 BTZ 正热容）</span>
          <span className="lab-slider__val">{fmt(massScale, 1)}</span>
        </div>
        <input type="range" min={0.5} max={4.0} step={0.1} value={massScale} onChange={(e) => setMassScale(parseFloat(e.target.value))} />
      </label>
    </>
  );

  return (
    <LabShell
      labId="yau-kerr-hawking"
      title="Kerr 黑洞能层、Penrose 能量提取与 Painlevé-Gullstrand 视界流速"
      subtitle={"左图按精确 Boyer-Lindquist 方程绘制旋转 Kerr 黑洞内外视界 $r_\\pm$ 与静态极限能层 $r_{\\text{ergo}}(\\theta)$ 并计算 Penrose 能量提取上限；右图展示 Painlevé-Gullstrand 河流流速 $v(r)/c = -\\sqrt{2M/r}$ 与穿过视界 $r=2M$ 时向内倾倒的局部光锥，并对比 Kerr 与 BTZ 黑洞霍金温度。"}
      moduleTag="模块 5 · 广义相对论"
      prediction={{
        question: '当 Kerr 黑洞自旋增大至极端极限 $a/M \\to 1$ 时，赤道静态极限面半径 $r_{\\text{ergo}}(\\pi/2)$、外视界半径 $r_+$ 与 Penrose 最大能量提取占比 $\\eta_{\\max}$ 分别趋近什么数值？',
        options: [
          '赤道能层收缩到 $r_+ = M$，能层彻底消失，无法提取转动能',
          '外视界收缩到 $r_+ = M$，赤道静态极限面始终停在 $r_{\\text{ergo}}(\\pi/2) = 2M$，最大可提取转动能占比达到 $1 - 1/\\sqrt{2} \\approx 29.3\\%$',
          '外视界膨胀到 $r_+ = 2M$，最大可提取能量达到 $50\\%$',
          '能层体积减小，但霍金温度 $T_H$ 发散到无穷大',
        ],
        correctIndex: 1,
        explanation:
          '由 $r_{\\text{ergo}}(\\theta) = M + \\sqrt{M^2 - a^2\\cos^2\\theta}$ 可知，在赤道 $\\theta = \\pi/2$ 处 $r_{\\text{ergo}} \\equiv 2M$ 与自旋无关；随着 $a \\to M$，外视界收缩至 $r_+ = M$ 使能层达到最厚，由不可约质量 $M_{\\text{irr}} = M/\\sqrt{2}$ 给出 $\\eta_{\\max} = 1 - 1/\\sqrt{2} \\approx 29.29\\%$，同时极端 Kerr 表面引力与霍金温度归零。',
      }}
      experimentPrompt="把左图自旋 $a/M$ 从 $0$ 拖到 $0.998$，观察外视界收缩、内视界扩张重合、能层在赤道鼓出且霍金温度降趋于零的过程；再在右图拖动光锥观测半径 $r/M$ 穿过 $r = 2M$，观察右侧出射光线在视界上垂直静止、在视界内完全倒向奇点的因果翻转。"
      equations={equations}
      stateSummary={stateSummary}
      examProblemId="yau-phd-ch5"
      onJumpToExam={onJumpToExam}
      onReset={handleReset}
      controls={controls}
    >
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxWidth: 680 }} role="img" aria-label="Kerr 黑洞能层截面与 Painlevé-Gullstrand 视界流速光锥">
        <defs>
          <clipPath id="pg-lc-clip">
            <rect x={pgL} y={lcT} width={pgW} height={lcH} />
          </clipPath>
          <clipPath id="pg-vel-clip">
            <rect x={pgL} y={vT} width={pgW} height={vH} />
          </clipPath>
        </defs>
        <rect x={0} y={0} width={W} height={H} fill={PAL.paper} />

        {/* LEFT PANEL: Kerr Meridional Cross-Section */}
        <text x={kL} y={17} fontSize={10.5} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
          Kerr 黑洞子午截面：能层 r_ergo(θ) 与内外视界 r_±
        </text>
        <rect x={kL} y={kT} width={kW} height={kH} fill={PAL.paper} stroke={PAL.border} />

        {/* Spin axis z and equatorial axis x */}
        <line x1={kCx} y1={kT + 8} x2={kCx} y2={kT + kH - 42} stroke={PAL.grid} strokeDasharray="3 3" />
        <line x1={kL + 10} y1={kCy} x2={kL + kW - 10} y2={kCy} stroke={PAL.grid} strokeDasharray="3 3" />

        {/* Ergosphere outer boundary */}
        <path d={ergoPath} fill={PAL.rust} fillOpacity={0.2} stroke={PAL.rust} strokeWidth={2.0} />
        {/* Outer Event Horizon r_+ */}
        <circle cx={kCx} cy={kCy} r={rPlus * kScale} fill={PAL.ink} fillOpacity={0.86} stroke={PAL.blue} strokeWidth={1.8} />
        {/* Inner Cauchy Horizon r_- */}
        {rMinus > 0.03 && (
          <circle
            cx={kCx}
            cy={kCy}
            r={rMinus * kScale}
            fill="none"
            stroke={PAL.amber}
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />
        )}
        {/* Ring Singularity marker */}
        <line
          x1={kCx - Math.max(3, spin * 16)}
          y1={kCy}
          x2={kCx + Math.max(3, spin * 16)}
          y2={kCy}
          stroke={PAL.paper}
          strokeWidth={2.2}
        />

        {/* Labels on Kerr cross-section */}
        <text x={kCx + 5} y={kT + 20} fontSize={9} fontFamily={FONT_SANS} fill={PAL.muted}>
          自转轴 z（θ = 0）
        </text>
        <text x={kCx + 2 * kScale + 4} y={kCy - 5} fontSize={8.5} fontFamily={FONT_MONO} fill={PAL.rust}>
          2M
        </text>
        <text x={kL + 8} y={kT + 20} fontSize={9} fontFamily={FONT_MONO} fill={PAL.rust}>
          能层 r_ergo
        </text>
        <text x={kL + 8} y={kT + 34} fontSize={9} fontFamily={FONT_MONO} fill={PAL.blue}>
          外视界 r_+={fmt(rPlus, 2)}M
        </text>
        <text x={kL + 8} y={kT + 48} fontSize={9} fontFamily={FONT_MONO} fill={PAL.amber}>
          内视界 r_-={fmt(rMinus, 2)}M
        </text>

        {/* Bottom readout box inside left panel */}
        <rect x={kL + 8} y={kT + kH - 40} width={kW - 16} height={32} fill={PAL.paperAlt} stroke={PAL.border} rx={2} />
        <text x={kL + 16} y={kT + kH - 26} fontSize={9} fontWeight={700} fontFamily={FONT_MONO} fill={PAL.ink}>
          M_irr/M = {fmt(mIrrRatio, 3)} | η_max = {fmt(etaMaxPct, 2)}%
        </text>
        <text x={kL + 16} y={kT + kH - 13} fontSize={8.8} fontFamily={FONT_MONO} fill={PAL.blue}>
          MΩ_H = {fmt(omegaHM, 3)} | T_H(Kerr) = {fmt(tHKerr, 4)} | T_H(BTZ) = {fmt(tHBtz, 3)}
        </text>

        {/* RIGHT-TOP: PG Tilted Local Light Cones */}
        <text x={pgL} y={17} fontSize={10.5} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
          Painlevé-Gullstrand 局部光锥倾倒（dr/dt = ±1 − √(2M/r)）
        </text>
        <rect x={pgL} y={lcT} width={pgW} height={lcH} fill={PAL.paper} stroke={PAL.border} />
        <g clipPath="url(#pg-lc-clip)">
          <rect x={pgL} y={lcT} width={sxR(2.0) - pgL} height={lcH} fill={PAL.rust} fillOpacity={0.08} />
          <line x1={sxR(2.0)} y1={lcT} x2={sxR(2.0)} y2={lcT + lcH} stroke={PAL.rust} strokeDasharray="4 3" strokeWidth={1.4} />
          <line x1={pgL} y1={lcBaseY} x2={pgL + pgW} y2={lcBaseY} stroke={PAL.grid} />
          {[0.9, 1.5, 2.0, 3.2, 4.6].map((rv) => renderLightCone(rv, false))}
          {renderLightCone(rObs, true)}
        </g>
        <text x={pgL + 6} y={lcT + 14} fontSize={8.8} fontFamily={FONT_SANS} fill={PAL.rust}>
          r &lt; 2M 视界内：双光刃均向内倾倒
        </text>
        <text x={pgL + pgW - 6} y={lcT + 14} textAnchor="end" fontSize={8.8} fontFamily={FONT_MONO} fill={PAL.blue}>
          dr/dt = ({fmt(drDtIn, 2)}, {fmtSigned(drDtOut, 2)})
        </text>

        {/* RIGHT-BOTTOM: PG Radial Inflow Velocity v(r)/c */}
        <text x={pgL} y={vT - 7} fontSize={10.5} fontWeight={700} fontFamily={FONT_SANS} fill={PAL.ink}>
          河流模型径向内流速度 v(r)/c = −√(2M/r)
        </text>
        <rect x={pgL} y={vT} width={pgW} height={vH} fill={PAL.paper} stroke={PAL.border} />
        <g clipPath="url(#pg-vel-clip)">
          <rect x={pgL} y={vT} width={sxR(2.0) - pgL} height={vH} fill={PAL.rust} fillOpacity={0.08} />
          <line x1={pgL} y1={syV(0)} x2={pgL + pgW} y2={syV(0)} stroke={PAL.grid} />
          <line x1={pgL} y1={syV(-1)} x2={pgL + pgW} y2={syV(-1)} stroke={PAL.amber} strokeDasharray="4 3" strokeWidth={1.2} />
          <line x1={sxR(2.0)} y1={vT} x2={sxR(2.0)} y2={vT + vH} stroke={PAL.rust} strokeDasharray="4 3" strokeWidth={1.4} />
          <path d={pgVelPath} fill="none" stroke={PAL.blue} strokeWidth={2.3} />
          <circle cx={sxR(2.0)} cy={syV(-1.0)} r={4.2} fill={PAL.paper} stroke={PAL.amber} strokeWidth={2} />
          <circle cx={sxR(rObs)} cy={syV(vObs)} r={4.8} fill={PAL.rust} stroke={PAL.paper} strokeWidth={1.5} />
        </g>
        {[0, -1, -2].map((vv) => (
          <text key={vv} x={pgL - 5} y={syV(vv) + 3} textAnchor="end" fontSize={8.8} fontFamily={FONT_MONO} fill={PAL.muted}>
            {vv.toFixed(1)}
          </text>
        ))}
        {[1, 2, 3, 4, 5].map((rv) => (
          <text key={rv} x={sxR(rv)} y={vT + vH + 13} textAnchor="middle" fontSize={8.8} fontFamily={FONT_MONO} fill={PAL.muted}>
            {rv}M
          </text>
        ))}
        <text x={pgL + pgW - 6} y={syV(-1) - 4} textAnchor="end" fontSize={8.8} fontFamily={FONT_MONO} fill={PAL.amber}>
          v = −c（事件视界）
        </text>
        <text x={pgL + pgW / 2} y={H - 3} textAnchor="middle" fontSize={9.5} fontFamily={FONT_SANS} fill={PAL.muted}>
          径向坐标 r / M（当前观测点 v/c = {fmt(vObs, 2)}）
        </text>
      </svg>
    </LabShell>
  );
}

/* ============================================================================
 * Export Registry for Yau Modules 4–6 (12 Interactive Labs)
 * ============================================================================ */

export const YAU_LABS_PART2: Record<string, ComponentType<LabWidgetProps>> = {
  'yau-wavepacket': YauWavePacketLab,
  'yau-hydrogen': YauHydrogenLab,
  'yau-bloch': YauBlochLab,
  'yau-perturbation': YauPerturbationLab,
  'yau-topology-entanglement': YauTopologyEntanglementLab,
  'yau-minkowski': YauMinkowskiLab,
  'yau-schwarzschild': YauSchwarzschildLab,
  'yau-penrose': YauPenroseLab,
  'yau-killing': YauKillingLab,
  'yau-kerr-hawking': YauKerrHawkingLab,
  'yau-feynman': YauFeynmanLab,
  'yau-rgflow': YauRgFlowLab,
};
