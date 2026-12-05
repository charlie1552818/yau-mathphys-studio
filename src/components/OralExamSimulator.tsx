import { useEffect, useRef, useState } from 'react';
import { CheckSquare, Download, Mic, Pause, Play, RotateCcw, Square, Volume2, X } from 'lucide-react';

interface OralExamSimulatorProps {
  open: boolean;
  onClose: () => void;
  problemTitle?: string;
}

const RUBRIC_ITEMS = [
  { id: 'assumptions', label: 'States coordinates, units/signature (−+++ vs +−−−), and physical assumptions upfront' },
  { id: 'principle', label: 'Explicitly names governing principle / symmetry (Lagrange, Noether, Gauss, Killing, Ward)' },
  { id: 'derivation', label: 'Presents clean step-by-step derivation without skipping sign/factor justifications' },
  { id: 'limits', label: 'Checks limiting cases (e.g., M → ∞, small θ, flat-space / non-relativistic limit)' },
  { id: 'dimensions', label: 'Verifies dimensional consistency and order-of-magnitude physical intuition' },
];

const ENGLISH_TEMPLATES = [
  'Opening: "Let me begin by stating our coordinate system, sign convention, and key assumptions..."',
  'Symmetry: "Notice that the Lagrangian is independent of x, so by Noether’s theorem the canonical momentum p_x is conserved..."',
  'Sanity check: "As a consistency check, in the limit M → ∞ this expression reduces smoothly to the standard fixed-pivot result..."',
  'Handling a pause: "Let me double-check the dimensional scaling of this term before writing the final prefactor..."',
];

function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function OralExamSimulator({ open, onClose, problemTitle }: OralExamSimulatorProps) {
  const [phase, setPhase] = useState<'prep' | 'oral'>('prep');
  const [secondsLeft, setSecondsLeft] = useState(40 * 60);
  const [running, setRunning] = useState(false);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recError, setRecError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (phase === 'prep') {
            setPhase('oral');
            return 30 * 60;
          }
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, phase]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const switchPhase = (next: 'prep' | 'oral') => {
    setRunning(false);
    setPhase(next);
    setSecondsLeft(next === 'prep' ? 40 * 60 : 30 * 60);
  };

  const startRecording = async () => {
    setRecError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setRecError('当前浏览器环境不支持本地麦克风录音（MediaRecorder）。');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        setAudioUrl(URL.createObjectURL(blob));
      };
      rec.start();
      recorderRef.current = rec;
      setRecording(true);
    } catch {
      setRecError('无法获取麦克风权限（纯本地录音，绝不上传任何音频）。');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  if (!open) return null;

  const rubricScore = Object.values(checked).filter(Boolean).length;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="丘赛总决赛 40+30 英文口试本地模拟器"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card modal-card--wide">
        <header className="modal-card__head">
          <div className="btn-group">
            <Volume2 size={16} aria-hidden="true" />
            <strong>丘赛总决赛「40 + 30」英文口试本地模拟器</strong>
          </div>
          <button type="button" className="icon-btn icon-btn--xs" aria-label="关闭口试模拟器" onClick={onClose}>
            <X size={15} aria-hidden="true" />
          </button>
        </header>

        <div className="modal-card__body oral-sim">
          {problemTitle && (
            <div className="oral-sim__topic">
              <span className="badge badge--accent badge--xs">当前演练题目</span>
              <span>{problemTitle}</span>
            </div>
          )}

          <div className="oral-sim__timer-card">
            <div className="btn-group">
              <button
                type="button"
                className={phase === 'prep' ? 'btn btn--primary btn--xs' : 'btn btn--secondary btn--xs'}
                onClick={() => switchPhase('prep')}
              >
                阶段 1 · 闭卷准备（40 min）
              </button>
              <button
                type="button"
                className={phase === 'oral' ? 'btn btn--primary btn--xs' : 'btn btn--secondary btn--xs'}
                onClick={() => switchPhase('oral')}
              >
                阶段 2 · 英文口述答辩（30 min）
              </button>
            </div>
            <div className="oral-sim__clock num">{fmtClock(secondsLeft)}</div>
            <div className="btn-group">
              <button type="button" className="btn btn--primary btn--sm" onClick={() => setRunning((r) => !r)}>
                {running ? <Pause size={14} /> : <Play size={14} />}
                <span>{running ? '暂停计时' : '开始计时'}</span>
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => switchPhase(phase)}
              >
                <RotateCcw size={14} />
                <span>重置本阶段</span>
              </button>
              {!recording ? (
                <button type="button" className="btn btn--secondary btn--sm" onClick={startRecording}>
                  <Mic size={14} />
                  <span>本地录音演练</span>
                </button>
              ) : (
                <button type="button" className="btn btn--primary btn--sm" onClick={stopRecording}>
                  <Square size={14} />
                  <span>停止录音</span>
                </button>
              )}
            </div>
            {recError && <p className="oral-sim__err">{recError}</p>}
            {audioUrl && (
              <div className="oral-sim__playback">
                <audio controls src={audioUrl} />
                <a href={audioUrl} download="yau-oral-practice.webm" className="btn btn--ghost btn--xs">
                  <Download size={13} />
                  <span>保存本地录音</span>
                </a>
              </div>
            )}
            <p className="oral-sim__privacy">全部音频仅留在当前浏览器内存（MediaRecorder），不上传任何服务器。</p>
          </div>

          <div className="oral-sim__grid">
            <div className="oral-sim__panel">
              <h4>
                <CheckSquare size={14} aria-hidden="true" />
                <span>口试自评 Rubric（{rubricScore} / {RUBRIC_ITEMS.length}）</span>
              </h4>
              <ul className="oral-sim__rubric">
                {RUBRIC_ITEMS.map((item) => (
                  <li key={item.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={Boolean(checked[item.id])}
                        onChange={() => setChecked((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
                      />
                      <span>{item.label}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>

            <div className="oral-sim__panel">
              <h4>高频英文口试过渡句式</h4>
              <ul className="oral-sim__templates">
                {ENGLISH_TEMPLATES.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
