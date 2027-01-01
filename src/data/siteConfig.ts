/* Auto-generated site configuration for yau-mathphys-studio */
import type { MockPaper } from '../types';

export interface SiteConfig {
  appId: string;
  brandTitle: string;
  courseName: string;
  defaultExamDate: string;
  examSchedule: {
    examDate: string;
    examTime: string;
    status: 'projected' | 'official';
    statusNote: string;
    sourceLabel: string;
    sourceUrl: string;
    lastVerified: string;
  };
  examSprintTip: string;
  eyebrowBadge: string;
  heroLead: string;
  heroDetails: string;
  heroUsageTip: string;
  printHeaderTitle: string;
  printHeaderSub: string;
  kpiQuizVal: string;
  kpiQuizLabel: string;
  moduleBadges: { knowledge: string; problems: string; mockbank: string; reader: string };
  moduleDescs: { knowledge: string; problems: string; mockbank: string; reader: string };
  navTooltips: { framework: string; knowledge: string; problems: string; mockbank: string; reader: string };
  problemsPageSub: string;
  readerPageSub: string;
  readerUsageTip: string;
  problemSearchPlaceholder: string;
  readerSearchPlaceholder: string;
  paletteCorpusHint: string;
  readerTabLabels: { textbook: string; ppt: string; notesPdf: string };
  materialsSub: string;
  cheatSheetTitle: string;
  cheatSheetSub: string;
  mindMaps: Array<{ id: string; label: string; file: string; chapterId: string; caption: string }>;
  quickStartPapers: Array<{ paperId: number; badge: string; tone: string; title: string; meta: string }>;
  quickResources: Array<{ label: string; pdfUrl: string; title: string; subtitle: string; pages: number; fileName: string; docKey: string }>;
  compareTables: Array<{ title: string; headers: string[]; rows: string[][] }>;
  hotKeywords: string[];
  synonymMap: Record<string, string[]>;
  shortShorthandKeys?: string[];
  pinyinInitials: Record<string, string[]>;
  paperGroupOrder: string[];
  classifyPaperGroup: (p: MockPaper) => string;
  staticPaperShortcuts: Array<{ id: number; title: string }>;
  pptPdfMap: Record<string, { pdfUrl: string; totalSlides: number; displayName: string }>;
  chapterToDeck: Record<string, string>;
}

const RAW = {
  "appId": "yau-mathphys-studio",
  "brandTitle": "丘赛数学物理工作台",
  "courseName": "丘成桐大学生数学竞赛 · 数学物理方向",
  "defaultExamDate": "2027-05-16",
  "examSchedule": {
    "examDate": "2027-05-16",
    "examTime": "20:30–22:30 北京时间（2h 笔试）",
    "status": "projected",
    "statusNote": "2027 第十八届官方日期尚未公布（预计 2027 年 3 月发布通知），暂按 2024–2026 届（5 月上中旬周末第 2 天 20:30–22:30 数学物理场）规律推算；总决赛英文口试为 40+30 分钟。",
    "sourceLabel": "丘成桐大学生数学竞赛官网",
    "sourceUrl": "https://yau-contest.com/en/show-86-85.html",
    "lastVerified": "2026-12-05"
  },
  "examSprintTip": "冲刺建议：每套半决赛笔试严格限时 2 小时全英文独立演草，总决赛阶段按「40 分钟演草 + 30 分钟英文黑板口述」演练物理图像、对称性与极限检验。",
  "eyebrowBadge": "丘成桐大学生数学竞赛 · 数学物理方向（赫尔曼·外尔奖）备考工作台",
  "heroLead": "严格对照官方《Syllabus on Mathematical Physics》6 大模块，全本上线 203 份权威教材、15 部博士与研究级专著、28 份 MIT 物理博士资格考含解答与剑桥 Part III 官方考卷，以及 2022–2026 全部 16 套丘赛真题与核心引理拆解专卷。",
  "heroDetails": "汇集 203 份官方真题、名校博资考原卷与博士研究专著，总计 336.95 MB：包含 28 份 MIT Physics PhD General Exam Part II 与 Cambridge Part III 2023–2024 考卷、15 部研究级专著，以及 36 套精排试卷共 240 题（含 120 道自动判分与 40 道大题引理拆解小题）和 1,485 道名著习题。",
  "heroUsageTip": "页面集成 7 张纯矢量思维导图、6 模块官方考纲蓝图、KaTeX 公式速查表与 203 份站内阅读资料；按 Ctrl/⌘ K 可检索全部 3,797 条经典教材、博士专著与名校博资考正文。",
  "printHeaderTitle": "丘成桐大学生数学竞赛 · 数学物理 6 大模块核心公式速查纸（A4 双栏打印版）",
  "printHeaderSub": "Classical Mechanics · Electrodynamics · Stat Phys · QM · General Relativity · QFT · 丘赛数学物理工作台",
  "kpiQuizVal": "240",
  "kpiQuizLabel": "题库总题 · 120 自动判分",
  "moduleBadges": {
    "knowledge": "18 卡 · 6 模块",
    "problems": "18 道精讲 · 含 6 博士旗舰",
    "mockbank": "36 卷 · 240 题",
    "reader": "3,797 单元"
  },
  "moduleDescs": {
    "knowledge": "官方 6 模块双语考纲提炼、David Tong / Carroll 页码锚点与旁批注",
    "problems": "2022–2026 真题大题 12 道与博士资格考研究前沿旗舰精讲 6 道，配分步推导与英文口试模板",
    "mockbank": "丘赛 16 套真题 · MIT 与剑桥 Part III 博资考 24 题 · 引理拆解 40 题 · 名著习题 1,485 题",
    "reader": "检索真题、Feynman 全 3 卷、剑桥 Tong 全套、15 部博士专著与 28 份 MIT/剑桥考卷"
  },
  "navTooltips": {
    "framework": "7 张矢量导图、6 模块蓝图与 203 份教材、博士专著、名校博资考与真题资料中心",
    "knowledge": "18 张 6 大模块中英考纲精读卡与批注打卡",
    "problems": "18 道 2022–2026 真题与博士研究前沿旗舰大题精讲",
    "mockbank": "36 套卷共 240 题，含 24 道名校博资考真题与 40 道核心引理拆解题",
    "reader": "跨 3,797 条专业教材、博士专著、名校博资考与真题全文检索"
  },
  "problemsPageSub": "精选 18 道代表性大题，含 2022–2026 丘赛数学物理半决赛与清华总决赛真题 12 道，以及对标博士资格考与研究前沿的旗舰精讲 6 道，每模块各 3 道，配双语审题、KaTeX 推导、博士专著页码与 30 分钟英文口试要点。",
  "readerPageSub": "跨经典教材与名校深度讲义正文 1,175 节、剑桥 Tong 与 MIT 8.333 讲义 1,589 页、官方真题、博士专著与 MIT/剑桥博资考原卷 1,033 页全文检索。",
  "readerUsageTip": "支持中英双语物理术语与常见缩写互搜：qft 对应量子场论与 feynman，gr 对应广义相对论与 killing，cft 对应共形场论与 virasoro，ssb 对应对称性破缺与 goldstone，bkt 对应涡旋相变；按 Ctrl/⌘ K 全局直达。",
  "problemSearchPlaceholder": "搜真题（Born-Infeld、Killing、时间反演、O(N)、霍金辐射、滑移单摆）…",
  "readerSearchPlaceholder": "输入中英文物理概念或高校讲义（如 Killing vector、Black Holes、Time Reversal、Golwala、Beisert、2026）…",
  "paletteCorpusHint": "跨 3,797 条提取正文 · 经典教材 · 15 部博士专著 · 28 份 MIT/剑桥 Part III 博资考 · 名校讲义",
  "readerTabLabels": {
    "textbook": "经典教材与名校深度讲义正文",
    "ppt": "剑桥 Tong 全7册 + MIT 8.333",
    "notesPdf": "官方真题与剑桥/MIT/ETH 习题卷"
  },
  "materialsSub": "收录 203 份资料共 336.95 MB，含 28 份 MIT 物理博资考与剑桥 Part III 考卷、15 部博士与研究级前沿专著、经典教材与 2022–2026 全 16 套真题，均支持站内翻页与下载。",
  "cheatSheetTitle": "丘赛数学物理 6 大模块核心公式与大纲教材对照表",
  "cheatSheetSub": "汇总官方 9 本指定书目与站内合法开源替代、核心方程与高频考题（支持 A4 双栏打印）。",
  "mindMaps": [
    {
      "id": "overview",
      "label": "数学物理总纲",
      "file": "overview-mindmap.svg",
      "chapterId": "all",
      "caption": "丘成桐大学生数学竞赛（数学物理方向）官方 6 大模块与 9 本指定教材全景图"
    },
    {
      "id": "ch1",
      "label": "1. 经典力学",
      "file": "ch1-mindmap.svg",
      "chapterId": "ch1",
      "caption": "Module 1：Lagrangian/Noether、开普勒 LRL、刚体欧拉方程与 Hamilton-Jacobi"
    },
    {
      "id": "ch2",
      "label": "2. 电动力学",
      "file": "ch2-mindmap.svg",
      "chapterId": "ch2",
      "caption": "Module 2：静电磁边值、Maxwell 协变张量、辐射、Born-Infeld 与拓扑环绕数"
    },
    {
      "id": "ch3",
      "label": "3. 热统物理",
      "file": "ch3-mindmap.svg",
      "chapterId": "ch3",
      "caption": "Module 3：三大系综、量子气体 BEC/Fermi、Ising/Landau 相变与黑洞负热容"
    },
    {
      "id": "ch4",
      "label": "4. 量子力学",
      "file": "ch4-mindmap.svg",
      "chapterId": "ch4",
      "caption": "Module 4：Dirac/Wigner、反幺正时间反演、朗道能级/Berry 相、微扰与散射"
    },
    {
      "id": "ch5",
      "label": "5. 广义相对论",
      "file": "ch5-mindmap.svg",
      "chapterId": "ch5",
      "caption": "Module 5：黎曼曲率、Killing 矢量、爱因斯坦方程、史瓦西/霍金辐射与 FLRW"
    },
    {
      "id": "ch6",
      "label": "6. 量子场论",
      "file": "ch6-mindmap.svg",
      "chapterId": "ch6",
      "caption": "Module 6：正则/路径积分量子化、Dirac 旋量、Wick/LSZ、O(N) SSB 与 Goldstone"
    }
  ],
  "quickStartPapers": [
    {
      "paperId": 1,
      "badge": "2026 最新",
      "tone": "accent",
      "title": "2026 第 17 届半决赛笔试原卷",
      "meta": "6 题全英文 · 滑移单摆 / 线圈磁场 / 场论推导"
    },
    {
      "paperId": 30,
      "badge": "名校博资考",
      "tone": "accent",
      "title": "MIT 物理系博士资格考 Part II · 2021",
      "meta": "6 题含 MIT 官方解答 · 四大力学高阶综合"
    },
    {
      "paperId": 34,
      "badge": "引理拆解单选",
      "tone": "success",
      "title": "大题核心引理与步骤拆解 · 客观精练 I",
      "meta": "15 题即时判分 · 一键直达所属压轴大题"
    },
    {
      "paperId": 23,
      "badge": "博士研究超纲",
      "tone": "warning",
      "title": "博士资格考与研究前沿超纲卷 I",
      "meta": "6 题多问深度推导 · 辛几何 / 拓扑规范场 / 孤子瞬子"
    }
  ],
  "quickResources": [
    {
      "label": "Landau《力学》中文5e",
      "pdfUrl": "materials/textbooks/landau-vol1-mechanics-cn.pdf",
      "title": "Landau & Lifshitz《力学（中文第5版）》",
      "subtitle": "192 页官方指定教材全本",
      "pages": 192,
      "fileName": "landau-vol1-mechanics-cn.pdf",
      "docKey": "tb-landau-cn"
    },
    {
      "label": "Goldstein《Classical Mechanics》",
      "pdfUrl": "materials/textbooks/goldstein-classical-mechanics.pdf",
      "title": "H. Goldstein, Classical Mechanics",
      "subtitle": "665 页官方指定经典教材全本",
      "pages": 665,
      "fileName": "goldstein-classical-mechanics.pdf",
      "docKey": "tb-goldstein"
    },
    {
      "label": "Griffiths《Electrodynamics》",
      "pdfUrl": "materials/textbooks/griffiths-electrodynamics-en.pdf",
      "title": "D. J. Griffiths, Introduction to Electrodynamics",
      "subtitle": "623 页官方指定矢量原版",
      "pages": 623,
      "fileName": "griffiths-electrodynamics-en.pdf",
      "docKey": "tb-griffiths-en"
    },
    {
      "label": "2022 官方8页标准解答",
      "pdfUrl": "materials/written/yau-2022-written-sol.pdf",
      "title": "2022 数学物理半决赛官方标准解答",
      "subtitle": "8 页全英文标准证明与推导",
      "pages": 8,
      "fileName": "yau-2022-written-sol.pdf",
      "docKey": "wr-2022-sol"
    },
    {
      "label": "Feynman Vol. II (EM & GR)",
      "pdfUrl": "materials/textbooks/feynman-lectures-vol2.pdf",
      "title": "Feynman Lectures on Physics, Vol. II",
      "subtitle": "1096 页 · 电磁场论与第42章弯曲时空",
      "pages": 1096,
      "fileName": "feynman-lectures-vol2.pdf",
      "docKey": "tb-feynman-vol2"
    },
    {
      "label": "Feynman Vol. III (QM)",
      "pdfUrl": "materials/textbooks/feynman-lectures-vol3.pdf",
      "title": "Feynman Lectures on Physics, Vol. III",
      "subtitle": "688 页 · 量子振幅、自旋与对称性",
      "pages": 688,
      "fileName": "feynman-lectures-vol3.pdf",
      "docKey": "tb-feynman-vol3"
    }
  ],
  "compareTables": [
    {
      "title": "官方大纲 6 大模块与 24 部站内全本上传教材对照",
      "headers": [
        "官方模块",
        "站内已全本上传的官方指定教材",
        "站内已全本上传的权威开源名著",
        "2022–2026 真题高频考点"
      ],
      "rows": [
        [
          "1. Classical Mechanics",
          "Landau Vol.1 (EN/CN/鞠国兴解读) · Goldstein · Arnold",
          "David Tong Classical Dynamics (139p) · Feynman Vol. I (968p)",
          "Noether、旋转约束雅可比积分、滑移/圆锥摆、正则变换"
        ],
        [
          "2. Electrodynamics",
          "Griffiths Electrodynamics (EN矢量/CN/习题解答)",
          "David Tong EM (236p) · Fitzpatrick (307p) · Feynman Vol. II (1096p)",
          "亥姆霍兹近轴场、波包修正、Born-Infeld、$d$ 维 Maxwell、高斯环绕数"
        ],
        [
          "3. Thermodynamics & Stat Phys",
          "Kardar 本人 MIT 8.333 全套 40 份官方 PDF",
          "David Tong Statistical Physics (191p) · Feynman Vol. I (热统章)",
          "1D 无质量玻色子、BEC/费米气体、1D 长程 Ising、黑洞负热容"
        ],
        [
          "4. Quantum Mechanics",
          "Sakurai 风格全对标牛津/剑桥教材",
          "Binney & Skinner Oxford (310p) · Tong QM + Topics (384p) · Feynman Vol. III (688p)",
          "反幺正时间反演与实波函数、2D 谐振子/朗道能级、磁场散射、Berry 相"
        ],
        [
          "5. General Relativity",
          "Sean Carroll arXiv GR (238p)",
          "David Tong GR (290p) · Matthias Blau Bern (1055p)",
          "Killing 矢量二阶导、具体度规曲率、史瓦西 ISCO/光子球、霍金蒸发"
        ],
        [
          "6. Quantum Field Theory",
          "Peskin & Weinberg 深度对标三部名著",
          "Tong QFT (155p) · Srednicki (616p) · Coleman Harvard (335p)",
          "$O(N)$ SSB 与 Goldstone 有效场论、库仑规范量子化、Klein 佯谬与 Dirac"
        ]
      ]
    },
    {
      "title": "六大模块考场必背核心方程与关键常数速查（KaTeX 精排）",
      "headers": [
        "模块",
        "核心主方程 / 恒等式",
        "关键不变量 / 极限 / 计数",
        "考场自检口诀"
      ],
      "rows": [
        [
          "经典力学",
          "$\\frac{\\mathrm{d}}{\\mathrm{d}t}\\frac{\\partial L}{\\partial\\dot q}-\\frac{\\partial L}{\\partial q}=0,\\; \\{f,H\\}+\\partial_t f=\\frac{\\mathrm{d}f}{\\mathrm{d}t}$",
          "$H=T_2-T_0+V,\\; 2\\langle T\\rangle=k\\langle V\\rangle,\\; I=E/\\omega$",
          "查循环坐标与 $M\\to\\infty$ / 小角极限"
        ],
        [
          "电动力学",
          "$\\partial_\\mu F^{\\mu\\nu}=\\mu_0 J^\\nu,\\; B_\\rho\\approx -\\frac{\\rho}{2}\\partial_z B_z$",
          "$d$ 维光子 $d-2$ 偏振 · $u=\\mathbf{D}\\cdot\\mathbf{E}-\\mathcal{L}$",
          "查量纲、规范不变与 $\\nabla\\cdot\\mathbf{B}=0$"
        ],
        [
          "热统物理",
          "$\\langle(\\Delta E)^2\\rangle=k_B T^2 C_V,\\; PV=\\frac{s}{d}U$",
          "1D 玻色 $U=\\frac{\\pi L(k_B T)^2}{6\\hbar c},\\; \\sinh(2K_c)=1$",
          "查广延性、零温极限与左右行因子 2"
        ],
        [
          "量子力学",
          "$\\Theta i=-i\\Theta,\\; [\\pi_x,\\pi_y]=i\\hbar qB,\\; \\sigma_{\\text{tot}}=\\frac{4\\pi}{k}\\operatorname{Im}f(0)$",
          "2D 谐振子 $SU(2)$ 简并 $N+1$ · $E_0^{(2)}\\le 0$",
          "查概率流守恒 $|R|^2+|T|^2=1$ 与幺正性"
        ],
        [
          "广义相对论",
          "$\\nabla_\\mu\\nabla_\\nu k_\\rho=R^\\sigma_{\\;\\mu\\nu\\rho}k_\\sigma,\\; G_{\\mu\\nu}+\\Lambda g_{\\mu\\nu}=8\\pi G T_{\\mu\\nu}$",
          "$\\text{ISCO}=6GM$ · 光子球 $3GM$ · $\\tau=\\frac{5120\\pi G^2 M^3}{\\hbar c^4}$",
          "写明曲率符号约定；测地线变分速求 $\\Gamma$"
        ],
        [
          "量子场论",
          "$[A_i,\\Pi^j]=i\\delta_{ij}^\\perp,\\; \\tilde D_F(p)=\\frac{i}{p^2-m^2+i\\epsilon}$",
          "$[\\phi]=\\frac{d-2}{2},\\; [\\lambda]=4-d,\\; N_{\\text{GB}}=\\dim(G/H)$",
          "库仑规范必投影 $\\delta^\\perp$；费米子闭合圈乘 $(-1)$"
        ]
      ]
    }
  ],
  "hotKeywords": [
    "Noether",
    "Hamilton",
    "Poisson",
    "Maxwell",
    "Born-Infeld",
    "Ising",
    "Bose",
    "Fermi",
    "Time Reversal",
    "Landau",
    "Killing",
    "Schwarzschild",
    "Hawking",
    "Dirac",
    "Feynman",
    "Goldstone",
    "Path Integral",
    "2026",
    "Witten",
    "Chern-Simons",
    "CFT",
    "Anomaly",
    "BKT",
    "Soliton",
    "MIT Part II",
    "Cambridge Part III",
    "Proca",
    "Furry",
    "Majorana",
    "Painleve-Gullstrand",
    "Kapitza"
  ],
  "synonymMap": {
    "qft": [
      "quantum field",
      "feynman",
      "dirac",
      "goldstone",
      "量子场论"
    ],
    "gr": [
      "general relativity",
      "killing",
      "schwarzschild",
      "einstein",
      "广义相对论"
    ],
    "qm": [
      "quantum mechanics",
      "hilbert",
      "time reversal",
      "scattering",
      "量子力学"
    ],
    "em": [
      "electrodynamics",
      "maxwell",
      "electromagnetism",
      "电动力学"
    ],
    "cm": [
      "classical mechanics",
      "lagrangian",
      "hamiltonian",
      "经典力学"
    ],
    "stat": [
      "statistical",
      "ising",
      "partition",
      "entropy",
      "统计物理"
    ],
    "ssb": [
      "spontaneously broken",
      "goldstone",
      "symmetry breaking",
      "自发对称性破缺"
    ],
    "bec": [
      "bose-einstein",
      "condensation",
      "玻色"
    ],
    "lrl": [
      "runge-lenz",
      "kepler",
      "开普勒"
    ],
    "诺特": [
      "noether",
      "conserved"
    ],
    "时间反演": [
      "time reversal",
      "anti-unitary",
      "kramers"
    ],
    "霍金": [
      "hawking",
      "black hole",
      "evaporation"
    ],
    "伊辛": [
      "ising",
      "critical temperature",
      "phase transition"
    ],
    "费曼": [
      "feynman",
      "propagator",
      "wick"
    ],
    "戈德斯通": [
      "goldstone",
      "spontaneously broken",
      "o(n)"
    ],
    "史瓦西": [
      "schwarzschild",
      "horizon",
      "isco"
    ]
  },
  "pinyinInitials": {
    "jdlx": [
      "classical mechanics",
      "经典力学"
    ],
    "ddlx": [
      "electrodynamics",
      "电动力学"
    ],
    "rltj": [
      "statistical",
      "统计物理"
    ],
    "lzlx": [
      "quantum mechanics",
      "量子力学"
    ],
    "gyxdl": [
      "general relativity",
      "广义相对论"
    ],
    "lzcl": [
      "quantum field",
      "量子场论"
    ],
    "sjfy": [
      "time reversal",
      "时间反演"
    ],
    "hjfs": [
      "hawking",
      "霍金辐射"
    ]
  },
  "paperGroupOrder": [
    "半决赛笔试原卷 · 2022–2026",
    "清华总决赛面试原卷 · Individual / Overall / Team",
    "名校博士资格考与 Part III 真题卷",
    "大题核心引理与关键步骤拆解 · 客观与短证",
    "博士资格考与研究前沿超纲卷",
    "博士资格考超纲客观精测 · 自动判分",
    "6 大模块概念公式速测 · 自动判分"
  ],
  "staticPaperShortcuts": [
    {
      "id": 1,
      "title": "2026 年第十七届丘赛 · 数学物理半决赛笔试（全真原卷）"
    },
    {
      "id": 2,
      "title": "2025 年第十六届丘赛 · 数学物理半决赛笔试（全真原卷）"
    },
    {
      "id": 3,
      "title": "2024 年第十五届丘赛 · 数学物理半决赛笔试（全真原卷）"
    },
    {
      "id": 4,
      "title": "2023 年第十四届丘赛 · 数学物理半决赛笔试（全真原卷）"
    },
    {
      "id": 5,
      "title": "2022 年第十三届丘赛 · 数学物理半决赛笔试（含官方 8 页标准解答）"
    },
    {
      "id": 6,
      "title": "2025 总决赛 · 数学物理个人单项赛（Individual）"
    },
    {
      "id": 7,
      "title": "2024 总决赛 · 数学物理个人单项赛（Individual）"
    },
    {
      "id": 8,
      "title": "2023 总决赛 · 数学物理个人单项赛（Individual）"
    },
    {
      "id": 9,
      "title": "2022 总决赛 · 数学物理个人单项赛（Individual）"
    },
    {
      "id": 10,
      "title": "2025 总决赛 · 数学物理个人全能赛（Overall）"
    },
    {
      "id": 11,
      "title": "2024 总决赛 · 数学物理个人全能赛（Overall）"
    },
    {
      "id": 12,
      "title": "2023 总决赛 · 数学物理个人全能赛（Overall）"
    },
    {
      "id": 23,
      "title": "博士资格考与研究前沿超纲卷 I · 辛几何、拓扑规范场与孤子瞬子"
    },
    {
      "id": 24,
      "title": "博士资格考与研究前沿超纲卷 II · 统计场论、Wilson 重整化群与量子霍尔拓扑"
    },
    {
      "id": 25,
      "title": "博士资格考与研究前沿超纲卷 III · 广义相对论奇点、Kerr 超辐射与量子引力"
    },
    {
      "id": 26,
      "title": "博士资格考与研究前沿超纲卷 IV · 规范量子化、手征反常与二维共形场论"
    },
    {
      "id": 27,
      "title": "博士资格考超纲客观精测 I · 分析力学、拓扑电磁与严格量子谱"
    },
    {
      "id": 28,
      "title": "博士资格考超纲客观精测 II · 统计场论、临界现象与黑洞几何"
    },
    {
      "id": 29,
      "title": "博士资格考超纲客观精测 III · 非阿贝尔规范、反常、孤子与二维 CFT"
    },
    {
      "id": 30,
      "title": "MIT 物理系博士资格考 Part II 真题卷 · 2021（含官方解答精排）"
    },
    {
      "id": 31,
      "title": "剑桥 Part III 数学物理真题卷 I · 量子场论、高级 QFT 与孤子瞬子（2024 原卷精解）"
    },
    {
      "id": 32,
      "title": "剑桥 Part III 数学物理真题卷 II · 广义相对论、黑洞、统计场论与拓扑量子物态（2024 原卷精解）"
    },
    {
      "id": 33,
      "title": "MIT 物理系博士资格考 Part II 经典真题卷 · 2015–2016（含官方解答精排）"
    },
    {
      "id": 34,
      "title": "大题核心引理与关键步骤拆解 · 客观精练 I（15 题自动判分）"
    },
    {
      "id": 35,
      "title": "大题核心引理与关键步骤拆解 · 客观精练 II（15 题自动判分）"
    },
    {
      "id": 36,
      "title": "大题核心引理独立证明专练（10 题短证拆解）"
    }
  ],
  "pptPdfMap": {
    "tong-classical-dynamics.pdf": {
      "pdfUrl": "materials/open-books/tong-classical-dynamics.pdf",
      "totalSlides": 139,
      "displayName": "David Tong（剑桥）· Classical Dynamics"
    },
    "tong-electromagnetism.pdf": {
      "pdfUrl": "materials/open-books/tong-electromagnetism.pdf",
      "totalSlides": 236,
      "displayName": "David Tong（剑桥）· Electromagnetism"
    },
    "tong-statistical-physics.pdf": {
      "pdfUrl": "materials/open-books/tong-statistical-physics.pdf",
      "totalSlides": 191,
      "displayName": "David Tong（剑桥）· Statistical Physics"
    },
    "tong-quantum-mechanics.pdf": {
      "pdfUrl": "materials/open-books/tong-quantum-mechanics.pdf",
      "totalSlides": 133,
      "displayName": "David Tong（剑桥）· Quantum Mechanics"
    },
    "tong-topics-qm.pdf": {
      "pdfUrl": "materials/open-books/tong-topics-qm.pdf",
      "totalSlides": 251,
      "displayName": "David Tong（剑桥）· Topics in Quantum Mechanics"
    },
    "tong-general-relativity.pdf": {
      "pdfUrl": "materials/open-books/tong-general-relativity.pdf",
      "totalSlides": 290,
      "displayName": "David Tong（剑桥）· General Relativity"
    },
    "tong-qft.pdf": {
      "pdfUrl": "materials/open-books/tong-qft.pdf",
      "totalSlides": 155,
      "displayName": "David Tong（剑桥）· Quantum Field Theory"
    },
    "fitzpatrick-electromagnetism.pdf": {
      "pdfUrl": "materials/textbooks/fitzpatrick-electromagnetism.pdf",
      "totalSlides": 307,
      "displayName": "Fitzpatrick (UT Austin) · Classical Electromagnetism"
    },
    "binney-skinner-oxford-qm.pdf": {
      "pdfUrl": "materials/textbooks/binney-skinner-oxford-qm.pdf",
      "totalSlides": 310,
      "displayName": "Binney & Skinner (Oxford) · The Physics of Quantum Mechanics"
    },
    "carroll-gr-arxiv-9712019.pdf": {
      "pdfUrl": "materials/textbooks/carroll-gr-arxiv-9712019.pdf",
      "totalSlides": 238,
      "displayName": "Sean Carroll (arXiv gr-qc/9712019) · Lecture Notes on GR"
    },
    "blau-bern-gr-2025.pdf": {
      "pdfUrl": "materials/textbooks/blau-bern-gr-2025.pdf",
      "totalSlides": 1055,
      "displayName": "Matthias Blau (Bern 2025) · Lecture Notes on GR (1055p)"
    },
    "srednicki-ucsb-qft.pdf": {
      "pdfUrl": "materials/textbooks/srednicki-ucsb-qft.pdf",
      "totalSlides": 616,
      "displayName": "Mark Srednicki (UCSB) · Quantum Field Theory (616p)"
    },
    "coleman-harvard-qft.pdf": {
      "pdfUrl": "materials/textbooks/coleman-harvard-qft.pdf",
      "totalSlides": 335,
      "displayName": "Sidney Coleman (Harvard arXiv 1110.5013) · QFT (335p)"
    },
    "kardar-8333-lec01.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec01.pdf",
      "totalSlides": 7,
      "displayName": "MIT 8.333 Kardar · Lecture 01"
    },
    "kardar-8333-lec02.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec02.pdf",
      "totalSlides": 7,
      "displayName": "MIT 8.333 Kardar · Lecture 02"
    },
    "kardar-8333-lec03.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec03.pdf",
      "totalSlides": 7,
      "displayName": "MIT 8.333 Kardar · Lecture 03"
    },
    "kardar-8333-lec04.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec04.pdf",
      "totalSlides": 7,
      "displayName": "MIT 8.333 Kardar · Lecture 04"
    },
    "kardar-8333-lec05.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec05.pdf",
      "totalSlides": 8,
      "displayName": "MIT 8.333 Kardar · Lecture 05"
    },
    "kardar-8333-lec06.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec06.pdf",
      "totalSlides": 10,
      "displayName": "MIT 8.333 Kardar · Lecture 06"
    },
    "kardar-8333-lec07.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec07.pdf",
      "totalSlides": 7,
      "displayName": "MIT 8.333 Kardar · Lecture 07"
    },
    "kardar-8333-lec08.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec08.pdf",
      "totalSlides": 10,
      "displayName": "MIT 8.333 Kardar · Lecture 08"
    },
    "kardar-8333-lec09.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec09.pdf",
      "totalSlides": 9,
      "displayName": "MIT 8.333 Kardar · Lecture 09"
    },
    "kardar-8333-lec10.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec10.pdf",
      "totalSlides": 5,
      "displayName": "MIT 8.333 Kardar · Lecture 10"
    },
    "kardar-8333-lec11.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec11.pdf",
      "totalSlides": 8,
      "displayName": "MIT 8.333 Kardar · Lecture 11"
    },
    "kardar-8333-lec12.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec12.pdf",
      "totalSlides": 8,
      "displayName": "MIT 8.333 Kardar · Lecture 12"
    },
    "kardar-8333-lec13.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec13.pdf",
      "totalSlides": 10,
      "displayName": "MIT 8.333 Kardar · Lecture 13"
    },
    "kardar-8333-lec14.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec14.pdf",
      "totalSlides": 8,
      "displayName": "MIT 8.333 Kardar · Lecture 14"
    },
    "kardar-8333-lec15.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec15.pdf",
      "totalSlides": 5,
      "displayName": "MIT 8.333 Kardar · Lecture 15"
    },
    "kardar-8333-lec16.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec16.pdf",
      "totalSlides": 6,
      "displayName": "MIT 8.333 Kardar · Lecture 16"
    },
    "kardar-8333-lec17.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec17.pdf",
      "totalSlides": 9,
      "displayName": "MIT 8.333 Kardar · Lecture 17"
    },
    "kardar-8333-lec18.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec18.pdf",
      "totalSlides": 7,
      "displayName": "MIT 8.333 Kardar · Lecture 18"
    },
    "kardar-8333-lec19.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec19.pdf",
      "totalSlides": 8,
      "displayName": "MIT 8.333 Kardar · Lecture 19"
    },
    "kardar-8333-lec20.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec20.pdf",
      "totalSlides": 15,
      "displayName": "MIT 8.333 Kardar · Lecture 20"
    },
    "kardar-8333-lec21.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec21.pdf",
      "totalSlides": 7,
      "displayName": "MIT 8.333 Kardar · Lecture 21"
    },
    "kardar-8333-lec22.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec22.pdf",
      "totalSlides": 4,
      "displayName": "MIT 8.333 Kardar · Lecture 22"
    },
    "kardar-8333-lec23.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec23.pdf",
      "totalSlides": 8,
      "displayName": "MIT 8.333 Kardar · Lecture 23"
    },
    "kardar-8333-lec24.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec24.pdf",
      "totalSlides": 4,
      "displayName": "MIT 8.333 Kardar · Lecture 24"
    },
    "kardar-8333-lec25.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec25.pdf",
      "totalSlides": 5,
      "displayName": "MIT 8.333 Kardar · Lecture 25"
    },
    "kardar-8333-lec26.pdf": {
      "pdfUrl": "materials/mit-kardar/kardar-8333-lec26.pdf",
      "totalSlides": 5,
      "displayName": "MIT 8.333 Kardar · Lecture 26"
    },
    "landau-vol1-mechanics-cn.pdf": {
      "pdfUrl": "materials/textbooks/landau-vol1-mechanics-cn.pdf",
      "totalSlides": 192,
      "displayName": "Landau & Lifshitz《力学（第1卷·中文第5版）》"
    },
    "landau-vol1-mechanics-en.pdf": {
      "pdfUrl": "materials/textbooks/landau-vol1-mechanics-en.pdf",
      "totalSlides": 197,
      "displayName": "Landau & Lifshitz, Mechanics (3rd Ed. EN)"
    },
    "landau-mechanics-commentary-ju.pdf": {
      "pdfUrl": "materials/textbooks/landau-mechanics-commentary-ju.pdf",
      "totalSlides": 401,
      "displayName": "鞠国兴《朗道〈力学〉解读》（401页）"
    },
    "goldstein-classical-mechanics.pdf": {
      "pdfUrl": "materials/textbooks/goldstein-classical-mechanics.pdf",
      "totalSlides": 665,
      "displayName": "H. Goldstein, Classical Mechanics (Official Ref)"
    },
    "arnold-math-methods-cm.pdf": {
      "pdfUrl": "materials/textbooks/arnold-math-methods-cm.pdf",
      "totalSlides": 536,
      "displayName": "V. I. Arnold, Mathematical Methods of Classical Mechanics"
    },
    "griffiths-electrodynamics-en.pdf": {
      "pdfUrl": "materials/textbooks/griffiths-electrodynamics-en.pdf",
      "totalSlides": 623,
      "displayName": "D. J. Griffiths, Introduction to Electrodynamics (EN Vector)"
    },
    "griffiths-electrodynamics-sols.pdf": {
      "pdfUrl": "materials/textbooks/griffiths-electrodynamics-sols.pdf",
      "totalSlides": 253,
      "displayName": "Griffiths Electrodynamics Solutions Manual (EN)"
    },
    "griffiths-electrodynamics-cn.pdf": {
      "pdfUrl": "materials/textbooks/griffiths-electrodynamics-cn.pdf",
      "totalSlides": 378,
      "displayName": "Griffiths《电动力学导论》（中文全本）"
    },
    "feynman-lectures-vol1.pdf": {
      "pdfUrl": "materials/textbooks/feynman-lectures-vol1.pdf",
      "totalSlides": 968,
      "displayName": "Feynman Lectures on Physics, Vol. I"
    },
    "feynman-lectures-vol2.pdf": {
      "pdfUrl": "materials/textbooks/feynman-lectures-vol2.pdf",
      "totalSlides": 1096,
      "displayName": "Feynman Lectures on Physics, Vol. II"
    },
    "feynman-lectures-vol3.pdf": {
      "pdfUrl": "materials/textbooks/feynman-lectures-vol3.pdf",
      "totalSlides": 688,
      "displayName": "Feynman Lectures on Physics, Vol. III"
    },
    "caltech-golwala-ph106ab-cm.pdf": {
      "pdfUrl": "materials/uni-deep/caltech-golwala-ph106ab-cm.pdf",
      "totalSlides": 396,
      "displayName": "Caltech Ph106ab · Prof. Sunil Golwala《Classica"
    },
    "cambridge-reall-part3-gr.pdf": {
      "pdfUrl": "materials/uni-deep/cambridge-reall-part3-gr.pdf",
      "totalSlides": 125,
      "displayName": "Cambridge Part III · Prof. Harvey Reall《Genera"
    },
    "cambridge-reall-black-holes-2024.pdf": {
      "pdfUrl": "materials/uni-deep/cambridge-reall-black-holes-2024.pdf",
      "totalSlides": 149,
      "displayName": "Cambridge Part III (2024) · Prof. Harvey Reall"
    },
    "eth-beisert-qft1-notes.pdf": {
      "pdfUrl": "materials/uni-deep/eth-beisert-qft1-notes.pdf",
      "totalSlides": 194,
      "displayName": "ETH Zürich (2025) · Prof. Niklas Beisert《Quant"
    },
    "eth-beisert-qft2-notes.pdf": {
      "pdfUrl": "materials/uni-deep/eth-beisert-qft2-notes.pdf",
      "totalSlides": 146,
      "displayName": "ETH Zürich (2026) · Prof. Niklas Beisert《Quant"
    },
    "berkeley-221-timerev.pdf": {
      "pdfUrl": "materials/uni-deep/berkeley-221-timerev.pdf",
      "totalSlides": 22,
      "displayName": "UC Berkeley 221 · Prof. Robert Littlejohn《Time"
    },
    "berkeley-221-pathint.pdf": {
      "pdfUrl": "materials/uni-deep/berkeley-221-pathint.pdf",
      "totalSlides": 32,
      "displayName": "UC Berkeley 221 · Prof. Robert Littlejohn《Feyn"
    },
    "berkeley-221-wkb.pdf": {
      "pdfUrl": "materials/uni-deep/berkeley-221-wkb.pdf",
      "totalSlides": 37,
      "displayName": "UC Berkeley 221 · Prof. Robert Littlejohn《WKB "
    },
    "berkeley-221-dirac.pdf": {
      "pdfUrl": "materials/uni-deep/berkeley-221-dirac.pdf",
      "totalSlides": 13,
      "displayName": "UC Berkeley 221 · Prof. Robert Littlejohn《Dira"
    },
    "berkeley-221-spdirac.pdf": {
      "pdfUrl": "materials/uni-deep/berkeley-221-spdirac.pdf",
      "totalSlides": 32,
      "displayName": "UC Berkeley 221 · Prof. Robert Littlejohn《Spin"
    },
    "berkeley-221-holedirac.pdf": {
      "pdfUrl": "materials/uni-deep/berkeley-221-holedirac.pdf",
      "totalSlides": 23,
      "displayName": "UC Berkeley 221 · Prof. Robert Littlejohn《Dira"
    },
    "berkeley-221-emdirac.pdf": {
      "pdfUrl": "materials/uni-deep/berkeley-221-emdirac.pdf",
      "totalSlides": 23,
      "displayName": "UC Berkeley 221 · Prof. Robert Littlejohn《Dira"
    },
    "greensite-qm-notes.pdf": {
      "pdfUrl": "materials/uni-deep/greensite-qm-notes.pdf",
      "totalSlides": 391,
      "displayName": "Prof. Jeff Greensite《Lecture Notes on Quantum "
    },
    "cambridge-skinner-greens-ode.pdf": {
      "pdfUrl": "materials/uni-deep/cambridge-skinner-greens-ode.pdf",
      "totalSlides": 11,
      "displayName": "Cambridge DAMTP · Prof. David Skinner《Green's "
    },
    "mit-8334-lec01.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8334-lec01.pdf",
      "totalSlides": 10,
      "displayName": "MIT 8.334 · Prof. Mehran Kardar《Statistical Ph"
    },
    "mit-8334-lec02.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8334-lec02.pdf",
      "totalSlides": 10,
      "displayName": "MIT 8.334 · Prof. Mehran Kardar《Statistical Ph"
    },
    "mit-8334-lec03.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8334-lec03.pdf",
      "totalSlides": 5,
      "displayName": "MIT 8.334 · Prof. Mehran Kardar《Statistical Ph"
    },
    "mit-8334-lec04.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8334-lec04.pdf",
      "totalSlides": 6,
      "displayName": "MIT 8.334 · Prof. Mehran Kardar《Statistical Ph"
    },
    "mit-8334-lec05.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8334-lec05.pdf",
      "totalSlides": 7,
      "displayName": "MIT 8.334 · Prof. Mehran Kardar《Statistical Ph"
    },
    "mit-8334-lec06.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8334-lec06.pdf",
      "totalSlides": 7,
      "displayName": "MIT 8.334 · Prof. Mehran Kardar《Statistical Ph"
    },
    "mit-8334-lec07.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8334-lec07.pdf",
      "totalSlides": 8,
      "displayName": "MIT 8.334 · Prof. Mehran Kardar《Statistical Ph"
    },
    "mit-8334-lec08.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8334-lec08.pdf",
      "totalSlides": 6,
      "displayName": "MIT 8.334 · Prof. Mehran Kardar《Statistical Ph"
    },
    "mit-8334-lec09.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8334-lec09.pdf",
      "totalSlides": 7,
      "displayName": "MIT 8.334 · Prof. Mehran Kardar《Statistical Ph"
    },
    "mit-8334-lec10.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8334-lec10.pdf",
      "totalSlides": 6,
      "displayName": "MIT 8.334 · Prof. Mehran Kardar《Statistical Ph"
    },
    "mit-807-quiz1-sol.pdf": {
      "pdfUrl": "materials/uni-deep/mit-807-quiz1-sol.pdf",
      "totalSlides": 13,
      "displayName": "MIT 8.07 Electromagnetism II · Quiz 1 Official"
    },
    "mit-807-quiz2-sol.pdf": {
      "pdfUrl": "materials/uni-deep/mit-807-quiz2-sol.pdf",
      "totalSlides": 21,
      "displayName": "MIT 8.07 Electromagnetism II · Quiz 2 Official"
    },
    "mit-807-formula-sheet.pdf": {
      "pdfUrl": "materials/uni-deep/mit-807-formula-sheet.pdf",
      "totalSlides": 19,
      "displayName": "MIT 8.07 Electromagnetism II · Comprehensive F"
    },
    "mit-8962-pset01-hint.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8962-pset01-hint.pdf",
      "totalSlides": 2,
      "displayName": "MIT 8.962 General Relativity · Problem Set 1 H"
    },
    "mit-8962-pset03-hint.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8962-pset03-hint.pdf",
      "totalSlides": 2,
      "displayName": "MIT 8.962 General Relativity · Problem Set 3 H"
    },
    "mit-8962-pset04-hint.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8962-pset04-hint.pdf",
      "totalSlides": 2,
      "displayName": "MIT 8.962 General Relativity · Problem Set 4 H"
    },
    "tong-dynamics-sheet1.pdf": {
      "pdfUrl": "materials/uni-deep/tong-dynamics-sheet1.pdf",
      "totalSlides": 3,
      "displayName": "Cambridge David Tong《Classical Dynamics》官方习题卷 "
    },
    "tong-dynamics-sheet2.pdf": {
      "pdfUrl": "materials/uni-deep/tong-dynamics-sheet2.pdf",
      "totalSlides": 4,
      "displayName": "Cambridge David Tong《Classical Dynamics》官方习题卷 "
    },
    "tong-dynamics-sheet3.pdf": {
      "pdfUrl": "materials/uni-deep/tong-dynamics-sheet3.pdf",
      "totalSlides": 3,
      "displayName": "Cambridge David Tong《Classical Dynamics》官方习题卷 "
    },
    "tong-dynamics-sheet4.pdf": {
      "pdfUrl": "materials/uni-deep/tong-dynamics-sheet4.pdf",
      "totalSlides": 3,
      "displayName": "Cambridge David Tong《Classical Dynamics》官方习题卷 "
    },
    "tong-em-sheet1.pdf": {
      "pdfUrl": "materials/uni-deep/tong-em-sheet1.pdf",
      "totalSlides": 3,
      "displayName": "Cambridge David Tong《Electromagnetism》官方习题卷 Sh"
    },
    "tong-em-sheet2.pdf": {
      "pdfUrl": "materials/uni-deep/tong-em-sheet2.pdf",
      "totalSlides": 3,
      "displayName": "Cambridge David Tong《Electromagnetism》官方习题卷 Sh"
    },
    "tong-em-sheet3.pdf": {
      "pdfUrl": "materials/uni-deep/tong-em-sheet3.pdf",
      "totalSlides": 3,
      "displayName": "Cambridge David Tong《Electromagnetism》官方习题卷 Sh"
    },
    "tong-statphys-sheet1.pdf": {
      "pdfUrl": "materials/uni-deep/tong-statphys-sheet1.pdf",
      "totalSlides": 4,
      "displayName": "Cambridge David Tong《Statistical Physics》官方习题卷"
    },
    "tong-statphys-sheet2.pdf": {
      "pdfUrl": "materials/uni-deep/tong-statphys-sheet2.pdf",
      "totalSlides": 3,
      "displayName": "Cambridge David Tong《Statistical Physics》官方习题卷"
    },
    "tong-statphys-sheet3.pdf": {
      "pdfUrl": "materials/uni-deep/tong-statphys-sheet3.pdf",
      "totalSlides": 3,
      "displayName": "Cambridge David Tong《Statistical Physics》官方习题卷"
    },
    "tong-statphys-sheet4.pdf": {
      "pdfUrl": "materials/uni-deep/tong-statphys-sheet4.pdf",
      "totalSlides": 4,
      "displayName": "Cambridge David Tong《Statistical Physics》官方习题卷"
    },
    "tong-gr-sheet1.pdf": {
      "pdfUrl": "materials/uni-deep/tong-gr-sheet1.pdf",
      "totalSlides": 3,
      "displayName": "Cambridge David Tong《General Relativity》官方习题卷 "
    },
    "tong-gr-sheet2.pdf": {
      "pdfUrl": "materials/uni-deep/tong-gr-sheet2.pdf",
      "totalSlides": 3,
      "displayName": "Cambridge David Tong《General Relativity》官方习题卷 "
    },
    "tong-gr-sheet3.pdf": {
      "pdfUrl": "materials/uni-deep/tong-gr-sheet3.pdf",
      "totalSlides": 4,
      "displayName": "Cambridge David Tong《General Relativity》官方习题卷 "
    },
    "tong-gr-sheet4.pdf": {
      "pdfUrl": "materials/uni-deep/tong-gr-sheet4.pdf",
      "totalSlides": 4,
      "displayName": "Cambridge David Tong《General Relativity》官方习题卷 "
    },
    "tong-qft-sheet1.pdf": {
      "pdfUrl": "materials/uni-deep/tong-qft-sheet1.pdf",
      "totalSlides": 4,
      "displayName": "Cambridge David Tong《Part III Quantum Field Th"
    },
    "tong-qft-sheet2.pdf": {
      "pdfUrl": "materials/uni-deep/tong-qft-sheet2.pdf",
      "totalSlides": 4,
      "displayName": "Cambridge David Tong《Part III Quantum Field Th"
    },
    "tong-qft-sheet3.pdf": {
      "pdfUrl": "materials/uni-deep/tong-qft-sheet3.pdf",
      "totalSlides": 4,
      "displayName": "Cambridge David Tong《Part III Quantum Field Th"
    },
    "tong-qft-sheet4.pdf": {
      "pdfUrl": "materials/uni-deep/tong-qft-sheet4.pdf",
      "totalSlides": 4,
      "displayName": "Cambridge David Tong《Part III Quantum Field Th"
    },
    "eth-beisert-qft1-problems.pdf": {
      "pdfUrl": "materials/uni-deep/eth-beisert-qft1-problems.pdf",
      "totalSlides": 30,
      "displayName": "ETH Zürich · Prof. Niklas Beisert《QFT I 深度习题全集"
    },
    "eth-beisert-ed-problems.pdf": {
      "pdfUrl": "materials/uni-deep/eth-beisert-ed-problems.pdf",
      "totalSlides": 34,
      "displayName": "ETH Zürich · Prof. Niklas Beisert《Electrodynam"
    },
    "mit-807-quiz1.pdf": {
      "pdfUrl": "materials/uni-deep/mit-807-quiz1.pdf",
      "totalSlides": 11,
      "displayName": "MIT 8.07 Electromagnetism II · Quiz 1（附官方 13 页"
    },
    "mit-807-quiz2.pdf": {
      "pdfUrl": "materials/uni-deep/mit-807-quiz2.pdf",
      "totalSlides": 15,
      "displayName": "MIT 8.07 Electromagnetism II · Quiz 2（附官方 21 页"
    },
    "mit-807-final.pdf": {
      "pdfUrl": "materials/uni-deep/mit-807-final.pdf",
      "totalSlides": 6,
      "displayName": "MIT 8.07 Electromagnetism II · Final Exam（6页）"
    },
    "mit-806-ps1.pdf": {
      "pdfUrl": "materials/uni-deep/mit-806-ps1.pdf",
      "totalSlides": 6,
      "displayName": "MIT 8.06 Quantum Physics III (Zwiebach) · Prob"
    },
    "mit-806-ps2.pdf": {
      "pdfUrl": "materials/uni-deep/mit-806-ps2.pdf",
      "totalSlides": 5,
      "displayName": "MIT 8.06 Quantum Physics III (Zwiebach) · Prob"
    },
    "mit-806-ps3.pdf": {
      "pdfUrl": "materials/uni-deep/mit-806-ps3.pdf",
      "totalSlides": 5,
      "displayName": "MIT 8.06 Quantum Physics III (Zwiebach) · Prob"
    },
    "mit-806-ps4.pdf": {
      "pdfUrl": "materials/uni-deep/mit-806-ps4.pdf",
      "totalSlides": 8,
      "displayName": "MIT 8.06 Quantum Physics III (Zwiebach) · Prob"
    },
    "mit-806-ps5.pdf": {
      "pdfUrl": "materials/uni-deep/mit-806-ps5.pdf",
      "totalSlides": 6,
      "displayName": "MIT 8.06 Quantum Physics III (Zwiebach) · Prob"
    },
    "mit-806-ps6.pdf": {
      "pdfUrl": "materials/uni-deep/mit-806-ps6.pdf",
      "totalSlides": 3,
      "displayName": "MIT 8.06 Quantum Physics III (Zwiebach) · Prob"
    },
    "mit-806-ps7.pdf": {
      "pdfUrl": "materials/uni-deep/mit-806-ps7.pdf",
      "totalSlides": 8,
      "displayName": "MIT 8.06 Quantum Physics III (Zwiebach) · Prob"
    },
    "mit-806-ps8.pdf": {
      "pdfUrl": "materials/uni-deep/mit-806-ps8.pdf",
      "totalSlides": 6,
      "displayName": "MIT 8.06 Quantum Physics III (Zwiebach) · Prob"
    },
    "mit-8334-pset1.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8334-pset1.pdf",
      "totalSlides": 5,
      "displayName": "MIT 8.334 Statistical Physics of Fields (Karda"
    },
    "mit-8334-pset2.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8334-pset2.pdf",
      "totalSlides": 4,
      "displayName": "MIT 8.334 Statistical Physics of Fields (Karda"
    },
    "mit-8334-pset3.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8334-pset3.pdf",
      "totalSlides": 4,
      "displayName": "MIT 8.334 Statistical Physics of Fields (Karda"
    },
    "mit-8334-pset4.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8334-pset4.pdf",
      "totalSlides": 9,
      "displayName": "MIT 8.334 Statistical Physics of Fields (Karda"
    },
    "mit-8334-pset5.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8334-pset5.pdf",
      "totalSlides": 4,
      "displayName": "MIT 8.334 Statistical Physics of Fields (Karda"
    },
    "mit-8334-pset6.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8334-pset6.pdf",
      "totalSlides": 5,
      "displayName": "MIT 8.334 Statistical Physics of Fields (Karda"
    },
    "mit-8962-pset01.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8962-pset01.pdf",
      "totalSlides": 4,
      "displayName": "MIT 8.962 General Relativity (Scott Hughes) · "
    },
    "mit-8962-pset02.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8962-pset02.pdf",
      "totalSlides": 4,
      "displayName": "MIT 8.962 General Relativity (Scott Hughes) · "
    },
    "mit-8962-pset03.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8962-pset03.pdf",
      "totalSlides": 4,
      "displayName": "MIT 8.962 General Relativity (Scott Hughes) · "
    },
    "mit-8962-pset04.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8962-pset04.pdf",
      "totalSlides": 3,
      "displayName": "MIT 8.962 General Relativity (Scott Hughes) · "
    },
    "mit-8962-pset05.pdf": {
      "pdfUrl": "materials/uni-deep/mit-8962-pset05.pdf",
      "totalSlides": 4,
      "displayName": "MIT 8.962 General Relativity (Scott Hughes) · "
    }
  },
  "chapterToDeck": {
    "ch1": "tong-classical-dynamics.pdf",
    "ch2": "tong-electromagnetism.pdf",
    "ch3": "tong-statistical-physics.pdf",
    "ch4": "tong-quantum-mechanics.pdf",
    "ch5": "tong-general-relativity.pdf",
    "ch6": "tong-qft.pdf"
  }
};

export const SITE_CONFIG: SiteConfig = {
  ...RAW,
  examSchedule: {
    ...RAW.examSchedule,
    status: RAW.examSchedule.status as 'projected' | 'official',
  },
  classifyPaperGroup(p: MockPaper) {
    if (p.title.includes('大题核心引理') || p.title.includes('引理独立证明') || p.title.includes('步骤拆解')) {
      return '大题核心引理与关键步骤拆解 · 客观与短证';
    }
    if (/(MIT|剑桥 Part III|UC 伯克利|哈佛数学系|CU Boulder|UIowa)/.test(p.title)) {
      return '名校博士资格考与 Part III 真题卷';
    }
    if (p.title.includes('超纲客观精测')) {
      return '博士资格考超纲客观精测 · 自动判分';
    }
    if (p.title.includes('博士资格考与研究前沿') || p.title.includes('研究前沿超纲')) {
      return '博士资格考与研究前沿超纲卷';
    }
    if (p.title.includes('专项速测') || p.title.includes('自动判分')) {
      return '6 大模块概念公式速测 · 自动判分';
    }
    if (p.title.includes('总决赛')) {
      return '清华总决赛面试原卷 · Individual / Overall / Team';
    }
    return '半决赛笔试原卷 · 2022–2026';
  },
};
