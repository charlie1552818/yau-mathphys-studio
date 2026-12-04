/* Auto-generated site configuration for yau-mathphys-studio */
import type { MockPaper } from '../types';

export interface SiteConfig {
  appId: string;
  brandTitle: string;
  courseName: string;
  defaultExamDate: string;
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
  "examSprintTip": "冲刺建议：每套半决赛笔试严格限时 2 小时全英文独立演草，总决赛阶段按「40 分钟演草 + 30 分钟英文黑板口述」演练物理图像、对称性与极限检验。",
  "eyebrowBadge": "丘成桐大学生数学竞赛 · 数学物理方向（赫尔曼·外尔奖）备考工作台",
  "heroLead": "严格对照官方《Syllabus on Mathematical Physics》6 大模块，完整收录 2022–2026 全部半决赛与清华总决赛原卷、剑桥 David Tong 全 7 册、MIT 8.333 Kardar 及 Carroll / Blau / Srednicki / Coleman 开源名著。",
  "heroDetails": "一站汇聚本地 76 份官方与合法开源资料（47.81 MB）：含官网 5 张实测截图、官方最新版数学物理大纲、2022–2026 全部 5 年半决赛笔试原卷（含 2022 官方 8 页解答）、2022–2025 全部 11 份清华总决赛（Individual / Overall / Team）原卷、剑桥 David Tong 7 册全套讲义（1,395 页）、MIT 8.333 Kardar 40 份热统课程文件，以及 Fitzpatrick / Binney-Skinner / Sean Carroll / Matthias Blau / Mark Srednicki / Sidney Coleman 六大开源专著（商业版权 Landau / Goldstein / Griffiths 等已按章节与本地路径完整建档索引，不违规上传公开库）。",
  "heroUsageTip": "本页集成 7 张纯矢量思维导图、6 模块官方考纲蓝图、中英双语公式速查表与 76 份高清在线 PDF；按 Ctrl/⌘ K 可秒搜全部 3,157 条提取正文。",
  "printHeaderTitle": "丘成桐大学生数学竞赛 · 数学物理 6 大模块核心公式速查纸（A4 双栏打印版）",
  "printHeaderSub": "Classical Mechanics · Electrodynamics · Stat Phys · QM · General Relativity · QFT · 丘赛数学物理工作台",
  "kpiQuizVal": "110",
  "kpiQuizLabel": "题库总题（60 自动判分）",
  "moduleBadges": {
    "knowledge": "18 卡 · 6 模块",
    "problems": "12 道真题精讲",
    "mockbank": "22 卷 · 110 题",
    "reader": "3,157 单元"
  },
  "moduleDescs": {
    "knowledge": "官方 6 模块双语考纲提炼、David Tong / Carroll 页码锚点与旁批注",
    "problems": "2022–2026 半决赛与总决赛经典大题分步推导 + 英文口试答辩模板",
    "mockbank": "2022–2026 全部 16 套官方真题原卷拆题 + 6 模块自动判分速测",
    "reader": "秒搜官方真题与解答、剑桥 Tong 全 7 册、MIT 8.333 与六大开源专著"
  },
  "navTooltips": {
    "framework": "7 张矢量导图、6 模块大纲蓝图与 76 份官方/开源资料中心",
    "knowledge": "18 张 6 大模块中英考纲精读卡与批注打卡",
    "problems": "12 道 2022–2026 丘赛代表性真题与口试精讲",
    "mockbank": "22 套卷共 110 题（16 套官方真题 + 60 题自动判分）",
    "reader": "跨 3,157 条真题、Tong 讲义、MIT 8.333 与开源专著全文智能检索"
  },
  "problemsPageSub": "精选 2022–2026 丘赛数学物理半决赛与清华总决赛代表性题目共 12 道（每模块 2 道），含双语审题触发器、KaTeX 严谨推导与 30 分钟英文口试答辩要点。",
  "readerPageSub": "跨六大开源专著与书目索引（1301 节）、剑桥 Tong 全 7 册 + MIT 8.333 讲义（1589 页）、官方大纲与 2022–2026 真题（267 页）智能检索。",
  "readerUsageTip": "支持中英双语物理术语与常见缩写互搜（qft→量子场论/feynman、gr→广义相对论/killing/schwarzschild、ssb→goldstone/symmetry breaking、bec→bose-einstein、ising→伊辛）；按 Ctrl/⌘ K 全局直达。",
  "problemSearchPlaceholder": "搜真题（Born-Infeld、Killing、时间反演、O(N)、霍金辐射、滑移单摆）…",
  "readerSearchPlaceholder": "输入中英文物理概念或年份（如 Killing vector、Goldstone、Hawking、Born-Infeld、Noether、2026）…",
  "paletteCorpusHint": "跨 3,157 条提取正文（2022–2026 真题 · David Tong 全7册 · MIT 8.333 · Carroll/Srednicki/Coleman/Blau）",
  "readerTabLabels": {
    "textbook": "开源专著与官方书目",
    "ppt": "剑桥 Tong 全7册 + MIT 8.333",
    "notesPdf": "官方大纲、真题与 8.333 考卷"
  },
  "materialsSub": "所有官方截图、大纲、2022–2026 全部半决赛与总决赛真题、David Tong 7 册、MIT 8.333 Kardar 40 份 PDF 及六大开源名著均支持站内高清翻页与下载。",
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
      "title": "2026（第17届）半决赛笔试原卷",
      "meta": "6 题全英文 · 滑移单摆 / 线圈磁场等"
    },
    {
      "paperId": 5,
      "badge": "含官方解答",
      "tone": "success",
      "title": "2022（第13届）半决赛 + 官方 8 页解答",
      "meta": "含时间反演 / Killing 矢量官方标准证法"
    },
    {
      "paperId": 6,
      "badge": "清华总决赛",
      "tone": "accent",
      "title": "2025 总决赛 · 个人单项（Individual）",
      "meta": "Born-Infeld / 长程 Ising / d维 Maxwell"
    },
    {
      "paperId": 22,
      "badge": "自动判分",
      "tone": "success",
      "title": "模块6 量子场论概念公式速测",
      "meta": "10 题即时判分 · Goldstone/Dirac/Wick"
    }
  ],
  "quickResources": [
    {
      "label": "官方数学物理大纲",
      "pdfUrl": "materials/syllabus/yau-syllabus-mathphys.pdf",
      "title": "（Ⅵ）Syllabus on Mathematical Physics",
      "subtitle": "官方 6 大模块与 9 本指定书目（3页）",
      "pages": 3,
      "fileName": "Syllabus on Mathematical Physics.pdf",
      "docKey": "yau-syllabus"
    },
    {
      "label": "2022 官方标准解答",
      "pdfUrl": "materials/written/yau-2022-written-sol.pdf",
      "title": "2022 数学物理半决赛官方标准解答",
      "subtitle": "8 页全英文标准证明与推导",
      "pages": 8,
      "fileName": "2022_Written_Mathematical_Physics_Solution.pdf",
      "docKey": "wr-2022-sol"
    },
    {
      "label": "Sean Carroll GR 原版",
      "pdfUrl": "materials/open-books/carroll-gr-arxiv-9712019.pdf",
      "title": "Sean Carroll · Lecture Notes on GR",
      "subtitle": "arXiv gr-qc/9712019 作者原版（238页）",
      "pages": 238,
      "fileName": "Sean_Carroll_GR_9712019.pdf",
      "docKey": "oa-carroll"
    },
    {
      "label": "David Tong QFT 讲义",
      "pdfUrl": "materials/open-books/tong-qft.pdf",
      "title": "David Tong（剑桥）· Quantum Field Theory",
      "subtitle": "逐章对应 Peskin 第 1–6 章（155页）",
      "pages": 155,
      "fileName": "David_Tong_QFT.pdf",
      "docKey": "tong-qft"
    }
  ],
  "compareTables": [
    {
      "title": "官方大纲 6 大模块与 9 本指定教材 / 站内开源全覆盖对照",
      "headers": [
        "官方模块",
        "大纲指定教材（9 本）",
        "站内可直接在线阅读的权威开源教材",
        "2022–2026 真题高频考点"
      ],
      "rows": [
        [
          "1. Classical Mechanics",
          "Landau Vol.1 · Goldstein（本地已有）",
          "David Tong Classical Dynamics (139p)",
          "Noether、旋转约束雅可比积分、滑移/圆锥摆、正则变换"
        ],
        [
          "2. Electrodynamics",
          "Griffiths（本地已有 EN/CN/Sol）",
          "David Tong EM (236p) · Fitzpatrick (307p)",
          "亥姆霍兹近轴场、波包修正、Born-Infeld、d维 Maxwell、高斯环绕数"
        ],
        [
          "3. Thermodynamics & Stat Phys",
          "Kardar（MIT 8.333 课包已全上线）",
          "MIT 8.333 Kardar (40 PDFs) · Tong Stat Phys (191p)",
          "1D 无质量玻色子、BEC/费米气体、1D 长程 Ising、黑洞负热容"
        ],
        [
          "4. Quantum Mechanics",
          "Sakurai Modern QM",
          "Binney & Skinner Oxford (310p) · Tong QM + Topics (384p)",
          "反幺正时间反演与实波函数、2D 谐振子/朗道能级、磁场散射、Berry 相"
        ],
        [
          "5. General Relativity",
          "Sean Carroll · Robert Wald",
          "Carroll arXiv GR (238p) · Tong GR (290p) · Blau Bern (1055p)",
          "Killing 矢量二阶导、具体度规曲率、史瓦西 ISCO/光子球、霍金蒸发"
        ],
        [
          "6. Quantum Field Theory",
          "Peskin & Schroeder · Weinberg 1–2",
          "Tong QFT (155p) · Srednicki (616p) · Coleman Harvard (335p)",
          "O(N) SSB 与 Goldstone 有效场论、库仑规范量子化、Klein 佯谬与 Dirac"
        ]
      ]
    },
    {
      "title": "六大模块考场必背核心方程与关键常数速查",
      "headers": [
        "模块",
        "核心主方程 / 恒等式",
        "关键不变量 / 极限 / 计数",
        "考场自检口诀"
      ],
      "rows": [
        [
          "经典力学",
          "d/dt(∂L/∂q̇)-∂L/∂q=0 · {f,H}+∂_t f=df/dt",
          "H=T₂-T₀+V · 2⟨T⟩=k⟨V⟩ · I=E/ω",
          "查循环坐标与 M→∞ / 小角极限"
        ],
        [
          "电动力学",
          "∂_μF^μν=μ₀J^ν · B_ρ ≈ -(ρ/2)∂_z B_z",
          "d维光子 d-2 偏振 · u = D·E - L",
          "查量纲、规范不变与 ∇·B=0"
        ],
        [
          "热统物理",
          "⟨(ΔE)²⟩=k_B T² C_V · PV=(s/d)U",
          "1D玻色 U=πL(k_B T)²/(6ħc) · sinh(2K_c)=1",
          "查广延性、零温极限与左右行因子 2"
        ],
        [
          "量子力学",
          "Θi=-iΘ · [π_x,π_y]=iħqB · σ=4π/k Im f(0)",
          "2D谐振子 SU(2) 简并 N+1 · E₀^(2) ≤ 0",
          "查概率流守恒 |R|²+|T|²=1 与幺正性"
        ],
        [
          "广义相对论",
          "∇_μ∇_ν k_ρ=R^σ_μνρ k_σ · R_μν-½Rg_μν=8πGT_μν",
          "ISCO=6GM · 光子球=3GM · τ=5120πG²M³/(ħc⁴)",
          "写明曲率符号约定；测地线变分速求 Γ"
        ],
        [
          "量子场论",
          "[A_i,Π^j]=iδ_ij^⊥ · D̃_F=i/(p²-m²+iε)",
          "[ϕ]=(d-2)/2 · [λ]=4-d · N_GB=dim(G/H)",
          "库仑规范必投影 δ^⊥；费米闭环乘 -1"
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
    "2026"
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
    "半决赛笔试原卷（2022–2026）",
    "清华总决赛面试原卷（Individual / Overall / Team）",
    "6 大模块概念公式速测（自动判分）"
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
      "pdfUrl": "materials/open-books/fitzpatrick-electromagnetism.pdf",
      "totalSlides": 307,
      "displayName": "Fitzpatrick（UT Austin）· Classical Electromagnetism"
    },
    "binney-skinner-oxford-qm.pdf": {
      "pdfUrl": "materials/open-books/binney-skinner-oxford-qm.pdf",
      "totalSlides": 310,
      "displayName": "Binney & Skinner（牛津）· The Physics of Quantum Mechanics"
    },
    "carroll-gr-arxiv-9712019.pdf": {
      "pdfUrl": "materials/open-books/carroll-gr-arxiv-9712019.pdf",
      "totalSlides": 238,
      "displayName": "Sean Carroll（arXiv gr-qc/9712019）· Lecture Notes on GR"
    },
    "blau-bern-gr-2025.pdf": {
      "pdfUrl": "materials/open-books/blau-bern-gr-2025.pdf",
      "totalSlides": 1055,
      "displayName": "Matthias Blau（伯尔尼 2025）· Lecture Notes on GR（1055页）"
    },
    "srednicki-ucsb-qft.pdf": {
      "pdfUrl": "materials/open-books/srednicki-ucsb-qft.pdf",
      "totalSlides": 616,
      "displayName": "Mark Srednicki（UCSB 公开预印本）· Quantum Field Theory"
    },
    "coleman-harvard-qft.pdf": {
      "pdfUrl": "materials/open-books/coleman-harvard-qft.pdf",
      "totalSlides": 335,
      "displayName": "Sidney Coleman（哈佛 arXiv 1110.5013）· Quantum Field Theory"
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
  classifyPaperGroup(p: MockPaper) {
    if (p.title.includes('专项速测') || p.title.includes('自动判分')) {
      return '6 大模块概念公式速测（自动判分）';
    }
    if (p.title.includes('总决赛')) {
      return '清华总决赛面试原卷（Individual / Overall / Team）';
    }
    return '半决赛笔试原卷（2022–2026）';
  },
};
