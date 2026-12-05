export interface GlossaryEntry {
  termZh: string;
  termEn: string;
  symbol: string;
  signConvention: string;
  module: string;
}

export const BILINGUAL_GLOSSARY: GlossaryEntry[] = [
  {
    termZh: '度规符号惯例（GR vs QFT）',
    termEn: 'Metric Signature Convention (GR vs. QFT)',
    symbol: '$(-,+,+,+)$ vs. $(+,-,-,-)$',
    signConvention: 'Carroll / Blau / Tong GR 均用「Mostly Plus」$(-,+,+,+)$（类时 $\\mathrm{d}s^2<0$）；Peskin & Schroeder / Tong QFT / Coleman 用「Mostly Minus」$(+,-,-,-)$（$p^2 = m^2$）。Srednicki 全书统一 $(-,+,+,+)$！做题务必先声明所用符号惯例。',
    module: '全局惯例 · GR/QFT',
  },
  {
    termZh: '拉普拉斯-龙格-楞次矢量',
    termEn: 'Laplace–Runge–Lenz Vector',
    symbol: '$\\mathbf{A} = \\mathbf{p}\\times\\mathbf{L} - mk\\hat{\\mathbf{r}}$',
    signConvention: '开普勒势 $V=-k/r$ 的隐藏 $SO(4)$ 对称守恒量，指向近日点；加入 $1/r^3$ 微扰后 $\\mathbf{A}$ 发生进动。',
    module: '模块 1 · 经典力学',
  },
  {
    termZh: '泊松括号与正则变换',
    termEn: 'Poisson Bracket & Canonical Transformation',
    symbol: '$\\{f,g\\} = \\sum_i\\left(\\frac{\\partial f}{\\partial q_i}\\frac{\\partial g}{\\partial p_i}-\\frac{\\partial f}{\\partial p_i}\\frac{\\partial g}{\\partial q_i}\\right)$',
    signConvention: 'Landau《力学》§42 泊松括号定义与 Goldstein/Tong 差一整体负号！写 $\\dot f = \\{f, H\\}$ 还是 $\\{H, f\\}$ 须前后一致。',
    module: '模块 1 · 分析力学',
  },
  {
    termZh: '电磁学单位制（SI vs 高斯/Heaviside-Lorentz）',
    termEn: 'EM Units (SI vs. Gaussian / Heaviside–Lorentz)',
    symbol: '$\\mathbf{E},\\mathbf{B}$ 同量纲（Gaussian）vs. $\\varepsilon_0,\\mu_0$（SI）',
    signConvention: '丘赛笔试常混用 Gaussian/HL（如 2025 P2）与 SI（Griffiths）；换算口诀：$E_{\\text{HL}} = \\sqrt{\\varepsilon_0}E_{\\text{SI}}$，$B_{\\text{HL}} = B_{\\text{SI}}/\\sqrt{\\mu_0}$。',
    module: '模块 2 · 电动力学',
  },
  {
    termZh: '球面镜像电荷',
    termEn: 'Method of Images for a Grounded Sphere',
    symbol: "$q' = -\\frac{R}{d}q,\\; d' = \\frac{R^2}{d}$",
    signConvention: '接地导体球 $V(R)=0$ 只需 1 个像电荷；若球体绝缘带总电荷 $Q$，须在球心补放第二像电荷 $q\'\' = Q - q\'$。',
    module: '模块 2 · 电动力学',
  },
  {
    termZh: '化学势与玻色-爱因斯坦凝聚',
    termEn: 'Chemical Potential & BEC',
    symbol: '$n(\\varepsilon) = \\frac{1}{e^{\\beta(\\varepsilon-\\mu)}-1},\\; \\mu \\le 0$',
    signConvention: '无质量玻色子（光子/声子）$\\mu = 0$；有质量守恒玻色气体在 $T \\le T_c$ 时 $\\mu \\to 0^-$，宏观占据基态 $N_0/N = 1 - (T/T_c)^{3/2}$。',
    module: '模块 3 · 统计物理',
  },
  {
    termZh: '时间反演算符',
    termEn: 'Time-Reversal Operator',
    symbol: '$\\Theta = U K,\\; \\langle \\Theta\\phi|\\Theta\\psi\\rangle = \\langle\\psi|\\phi\\rangle$',
    signConvention: '反幺正算符（anti-unitary）：无自旋粒子 $\\Theta^2 = +1$，半整数自旋 $\\Theta^2 = -1$（Kramers 简并定理）。',
    module: '模块 4 · 量子力学',
  },
  {
    termZh: '朗道能级与对称/朗道规范',
    termEn: 'Landau Levels & Gauge Choice',
    symbol: '$E_n = \\hbar\\omega_c\\left(n+\\frac{1}{2}\\right),\\; \\omega_c = \\frac{|q|B}{m}$',
    signConvention: '朗道规范 $\\mathbf{A}=(0,Bx,0)$ 保持 $p_y$ 守恒；对称规范 $\\mathbf{A}=\\frac{1}{2}\\mathbf{B}\\times\\mathbf{r}$ 保持 $L_z$ 守恒，能谱简并度均为 $eBA/(2\\pi\\hbar)$。',
    module: '模块 4 · 量子力学',
  },
  {
    termZh: 'Killing 矢量与测地线守恒量',
    termEn: 'Killing Vector & Conserved Momentum',
    symbol: '$\\nabla_\\mu k_\\nu + \\nabla_\\nu k_\\mu = 0,\\; \\nabla_\\mu\\nabla_\\nu k_\\rho = R^\\sigma{}_{\\mu\\nu\\rho} k_\\sigma$',
    signConvention: '沿仿射参数测地线 $u^\\mu\\nabla_\\mu u^\\nu = 0$，内积 $Q = k_\\mu u^\\mu$ 严格守恒。',
    module: '模块 5 · 广义相对论',
  },
  {
    termZh: 'Schwarzschild 光子球与 ISCO',
    termEn: 'Photon Sphere & Innermost Stable Circular Orbit',
    symbol: '$r_{\\text{ph}} = 3M,\\; r_{\\text{ISCO}} = 6M\\; (G=c=1)$',
    signConvention: '有效势 $V_{\\text{eff}}(r) = -\\frac{M}{r}+\\frac{L^2}{2r^2}-\\frac{ML^2}{r^3}$，GR 项 $-ML^2/r^3$ 导致近星处势垒崩塌与近日点进动。',
    module: '模块 5 · 广义相对论',
  },
  {
    termZh: '重整化群 $\\beta$ 函数与不动点',
    termEn: 'RG Beta Function & Fixed Points',
    symbol: '$\\beta(g) = \\mu\\frac{\\mathrm{d}g}{\\mathrm{d}\\mu}$',
    signConvention: '$\\beta(g) > 0$（如 4D $\\phi^4$、QED）在红外（IR）流向弱耦合、紫外（UV）出现 Landau 极点；$\\beta(g) < 0$（如非阿贝尔杨-米尔斯）渐近自由。',
    module: '模块 6 · 量子场论',
  },
  {
    termZh: '表观发散度与对称因子',
    termEn: 'Superficial Degree of Divergence & Symmetry Factor',
    symbol: '$D = d\\cdot L - 2I_B - I_F,\\; L = I - V + 1$',
    signConvention: '费曼图对称因子 $S$ 由收缩等价排列数决定（如 $\\phi^4$ 蝌蚪图 $S=2$、日落图 $S=6$、鱼图 $S=2$），振幅须除以 $S$。',
    module: '模块 6 · 量子场论',
  },
];
