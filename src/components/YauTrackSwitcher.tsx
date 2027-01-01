import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, Compass } from 'lucide-react';
import { SITE_CONFIG } from '../data/siteConfig';

export interface YauTrackEntry {
  appId: string;
  rank: string;
  shortLabel: string;
  fullLabel: string;
  awardName: string;
  controlTag: string;
  url: string;
}

/**
 * Ranked by direct utility to Control Science & Engineering,
 * especially Harbin Institute of Technology (HIT) core GNC, robust/optimal control,
 * nonlinear stability, stochastic filtering/navigation, and spacecraft attitude dynamics.
 */
export const YAU_TRACKS: YauTrackEntry[] = [
  {
    appId: 'yau-applied-studio',
    rank: '01',
    shortLabel: '应用计算数学',
    fullLabel: '应用与计算数学 · 林家翘奖',
    awardName: '林家翘奖',
    controlTag: '最优控制 · 凸优化 LMI · 数值仿真',
    url: 'https://charlie1552818.github.io/yau-applied-studio/',
  },
  {
    appId: 'yau-analysis-studio',
    rank: '02',
    shortLabel: '分析与微分方程',
    fullLabel: '分析与微分方程 · 华罗庚奖',
    awardName: '华罗庚奖',
    controlTag: '非线性 Lyapunov · H∞ 泛函 · 柔性 PDE',
    url: 'https://charlie1552818.github.io/yau-analysis-studio/',
  },
  {
    appId: 'yau-probstat-studio',
    rank: '03',
    shortLabel: '概率与统计',
    fullLabel: '概率与统计 · 许宝騄奖',
    awardName: '许宝騄奖',
    controlTag: 'Kalman 滤波 · 随机控制 · 组合导航',
    url: 'https://charlie1552818.github.io/yau-probstat-studio/',
  },
  {
    appId: 'yau-mathphys-studio',
    rank: '04',
    shortLabel: '数学物理',
    fullLabel: '数学物理 · 外尔奖',
    awardName: '赫尔曼·外尔奖',
    controlTag: '航天器刚体姿控 · 分析力学拓展',
    url: 'https://charlie1552818.github.io/yau-mathphys-studio/',
  },
];

function buildTrackHref(baseUrl: string, view?: string): string {
  if (!view || view === 'framework') return baseUrl;
  return `${baseUrl}?view=${encodeURIComponent(view)}`;
}

export function YauBrandMarkSvg() {
  const id = SITE_CONFIG.appId;
  if (id === 'yau-applied-studio') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <rect x="3" y="3" width="18" height="18" stroke="currentColor" strokeWidth="1.8" />
        <line x1="9" y1="3" x2="9" y2="21" stroke="currentColor" strokeWidth="1.4" />
        <line x1="15" y1="3" x2="15" y2="21" stroke="currentColor" strokeWidth="1.4" />
        <line x1="3" y1="9" x2="21" y2="9" stroke="currentColor" strokeWidth="1.4" />
        <line x1="3" y1="15" x2="21" y2="15" stroke="currentColor" strokeWidth="1.4" />
        <rect x="3" y="3" width="6" height="6" fill="currentColor" />
        <rect x="9" y="9" width="6" height="6" fill="currentColor" />
        <rect x="15" y="15" width="6" height="6" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'yau-analysis-studio') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <line x1="2.5" y1="12" x2="21.5" y2="12" stroke="currentColor" strokeWidth="1.4" />
        <line x1="12" y1="2.5" x2="12" y2="21.5" stroke="currentColor" strokeWidth="1.4" />
        <path
          d="M3.5 17 C6.5 4, 9.5 4, 12 12 C14.5 20, 17.5 20, 20.5 7"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="square"
        />
        <rect x="10" y="10" width="4" height="4" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'yau-probstat-studio') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <line x1="3" y1="20" x2="21" y2="20" stroke="currentColor" strokeWidth="1.8" />
        <rect x="4" y="14" width="3" height="6" fill="currentColor" />
        <rect x="8.5" y="9" width="3" height="11" fill="currentColor" />
        <rect x="13" y="4.5" width="3" height="15.5" fill="currentColor" />
        <rect x="17.5" y="11" width="3" height="9" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
      <line x1="3.5" y1="3.5" x2="20.5" y2="3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
      <line x1="3.5" y1="20.5" x2="20.5" y2="20.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
      <path
        d="M4 4l5 5M20 4l-5 5M4 20l5-5M20 20l-5-5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="square"
      />
      <rect x="9" y="9" width="6" height="6" stroke="currentColor" strokeWidth="2.2" />
    </svg>
  );
}

export function YauTrackHeroBar() {
  return (
    <nav className="yau-track-bar no-print" aria-label="丘赛控制学科对口四科工作台切换">
      <span className="yau-track-bar__label">
        <Compass size={13} aria-hidden="true" />
        <span>哈工大控制适配排序：</span>
      </span>
      <div className="yau-track-bar__links">
        {YAU_TRACKS.map((t) => {
          const active = t.appId === SITE_CONFIG.appId;
          return (
            <a
              key={t.appId}
              href={t.url}
              className={active ? 'yau-track-pill yau-track-pill--active' : 'yau-track-pill'}
              aria-current={active ? 'page' : undefined}
              title={`切换至「${t.fullLabel}」· ${t.controlTag}`}
            >
              <span>
                {t.rank} {t.shortLabel}
              </span>
              {!active && <ArrowUpRight size={11} aria-hidden="true" />}
            </a>
          );
        })}
        <a
          href="https://charlie1552818.github.io/zpy-mechanics-studio/"
          className="yau-track-pill yau-track-pill--sister"
          title="切换至周培源大学生力学竞赛工作台 · 航天刚体与柔性结构联动"
        >
          <span>周培源力学</span>
          <ArrowUpRight size={11} aria-hidden="true" />
        </a>
      </div>
    </nav>
  );
}

export function YauTrackPopoverButton({ activeView }: { activeView: string }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="yau-track-pop-wrap" ref={wrapRef}>
      <button
        type="button"
        className="yau-track-pop-btn"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="切换丘赛其他科目工作台"
        title="按哈工大控制科学与工程适配度切换丘赛四科与周培源力学工作台"
        onClick={() => setOpen((v) => !v)}
      >
        <ChevronDown size={13} aria-hidden="true" />
      </button>
      {open && (
        <div className="yau-track-pop" role="menu" aria-label="丘赛多方向工作台切换菜单">
          <div className="yau-track-pop__head">丘赛四科 · 按哈工大控制学科适配度排序</div>
          {YAU_TRACKS.map((t) => {
            const active = t.appId === SITE_CONFIG.appId;
            return (
              <a
                key={t.appId}
                role="menuitem"
                href={buildTrackHref(t.url, activeView)}
                className={active ? 'yau-track-pop__item yau-track-pop__item--active' : 'yau-track-pop__item'}
                onClick={() => setOpen(false)}
              >
                <div className="yau-track-pop__row">
                  <span className="yau-track-pop__left">
                    <span className="yau-track-pop__rank num">{t.rank}</span>
                    <span className="yau-track-pop__name">{t.shortLabel}</span>
                  </span>
                  <span className="yau-track-pop__sub">{active ? '当前站' : t.awardName}</span>
                </div>
                <span className="yau-track-pop__why">{t.controlTag}</span>
              </a>
            );
          })}
          <div className="yau-track-pop__sep" />
          <a
            role="menuitem"
            href={buildTrackHref('https://charlie1552818.github.io/zpy-mechanics-studio/', activeView)}
            className="yau-track-pop__item"
            onClick={() => setOpen(false)}
          >
            <div className="yau-track-pop__row">
              <span className="yau-track-pop__name">周培源力学工作台</span>
              <span className="yau-track-pop__sub">联动竞赛</span>
            </div>
            <span className="yau-track-pop__why">航天刚体与柔性结构力学联动</span>
          </a>
        </div>
      )}
    </div>
  );
}
