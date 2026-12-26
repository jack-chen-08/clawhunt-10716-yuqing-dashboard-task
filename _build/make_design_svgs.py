#!/usr/bin/env python3
"""生成 02_input/design 的 3 张自绘参考稿 SVG（与 03_reference 实际样式一致）。"""
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "02_input/design"
FONT = "Microsoft YaHei,Noto Sans CJK SC,sans-serif"
BG = "#FAF7F2"
SUR = "#FFFFFF"
TXT = "#1F2937"
MUT = "#6B7280"
BRD = "#E5E7EB"
PRI = "#2563EB"
ACC = "#F59E0B"


def T(x, y, s, size=12, fill=TXT, w="normal"):
    return f'<text x="{x}" y="{y}" font-size="{size}" fill="{fill}" font-weight="{w}">{s}</text>'


def card(x, y, w, h, label):
    return (
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="{SUR}" stroke="{BRD}"/>'
        + T(x + 12, y + 22, label, 12, MUT)
    )


def kpi(x, y, w, h, title, sub, val):
    return (
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="{SUR}" stroke="{BRD}"/>'
        + T(x + 14, y + 22, title, 11, MUT)
        + T(x + 14, y + 38, sub, 10, "#9CA3AF")
        + T(x + 14, y + 70, val, 24, TXT, "bold")
    )


# ---------- 01 布局 1280x800 ----------
s = [f'<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800" viewBox="0 0 1280 800" font-family="{FONT}">']
s.append(f'<rect width="1280" height="800" fill="{BG}"/>')
s.append(T(24, 36, "舆情监测数据看板", 22, TXT, "bold"))
s.append(T(24, 58, "统计窗口：2026-08-29 至 2026-09-27 ｜ 平台：全部 ｜ 一级话题：全部 ｜ 风险等级：全部", 12, MUT))
s.append(f'<rect x="960" y="20" width="296" height="32" rx="8" fill="{PRI}"/>' + T(972, 41, "导出超时明细 CSV", 12, "#FFFFFF"))
s.append(f'<rect x="24" y="72" width="1232" height="52" rx="12" fill="{SUR}" stroke="{BRD}"/>')
s.append(T(40, 103, "时间窗 [近 30 天 ▾]    平台 [全部 ▾]    一级话题 [全部 ▾]    风险等级 [全部 ▾]", 12, MUT))
s.append(f'<rect x="1136" y="84" width="104" height="28" rx="8" fill="#E5E7EB"/>' + T(1160, 103, "重置", 12, TXT))
kw, gap, x0 = 232, 14, 24
for i, (t, sub, v) in enumerate([
    ("线索总量（条）", "去重 + 剔除后", "6,304"),
    ("首次研判达标率（%）", "分母 = 已研判", "86.7%"),
    ("处置达标率（%）", "分母 = 已处置", "84.7%"),
    ("情绪分（满分 5 分）", "未评不进均值", "3.0"),
    ("二次发酵率（%）", "分母 = 已关闭", "4.6%"),
]):
    s.append(kpi(x0 + i * (kw + gap), 136, kw, 86, t, sub, v))
# 图表区两列
px, pw = 24, 604
s.append(card(px, 238, pw, 250, "按日线索量趋势（平台分色，虚线 = 当日合计）"))
for i in range(6):
    s.append(f'<line x1="{px + 16}" y1="{250 + i * 38}" x2="{px + pw - 16}" y2="{250 + i * 38}" stroke="#EEF0F3"/>')
pts = "56,420 120,400 190,430 260,380 330,410 400,360 470,390 540,350 600,370"
s.append(f'<polyline points="{pts}" fill="none" stroke="#E4572E" stroke-width="2"/>')
s.append(f'<polyline points="56,440 120,430 190,450 260,420 330,440 400,400 470,430 540,410 600,400" fill="none" stroke="#2E86AB" stroke-width="2"/>')
s.append(f'<polyline points="56,460 120,455 190,465 260,450 330,460 400,440 470,455 540,445 600,440" fill="none" stroke="#2A9D8F" stroke-width="2"/>')
s.append(card(px + pw + 24, 238, pw, 250, "一级话题分布（Top8，其余并为「其他」）"))
for i in range(9):
    y = 262 + i * 24
    w = 420 - i * 34 if i < 8 else 200
    s.append(f'<rect x="{px + pw + 40}" y="{y}" width="360" height="14" rx="4" fill="#F3F4F6"/>')
    s.append(f'<rect x="{px + pw + 40}" y="{y}" width="{w}" height="14" rx="4" fill="{ACC}"/>')
s.append(card(24, 506, pw, 268, "星期 × 小时发布热度（周一为首行，悬停给条数 + 占比）"))
for r in range(7):
    for c in range(24):
        shade = "#E0EBFF" if (r + c) % 5 else "#93B4F5"
        s.append(f'<rect x="{56 + c * 22}" y="{534 + r * 30}" width="20" height="26" rx="3" fill="{shade}"/>')
s.append(card(px + pw + 24, 506, pw, 268, "班组达标率（成对条形：首研 / 处置）"))
for i, name in enumerate(["一班", "二班", "三班", "夜班"]):
    y = 540 + i * 54
    s.append(T(px + pw + 40, y + 14, name, 12, TXT))
    s.append(f'<rect x="{px + pw + 90}" y="{y + 2}" width="{420 - i * 12}" height="16" rx="4" fill="{PRI}"/>')
    s.append(f'<rect x="{px + pw + 90}" y="{y + 24}" width="{400 - i * 16}" height="16" rx="4" fill="{ACC}"/>')
s.append(T(24, 790, "首屏（1280×800）下方还有：监测员散点 + 点选后「最近 10 条」面板、超时队列明细表（11 列，可导出 CSV）", 11, MUT))
s.append("</svg>")
(OUT / "01_布局_1280x800.svg").write_text("\n".join(s), encoding="utf-8")

# ---------- 02 布局 768x1024 ----------
t2 = [f'<svg xmlns="http://www.w3.org/2000/svg" width="768" height="1024" viewBox="0 0 768 1024" font-family="{FONT}">']
t2.append(f'<rect width="768" height="1024" fill="{BG}"/>')
t2.append(T(24, 38, "舆情监测数据看板（768 宽）", 20, TXT, "bold"))
t2.append(T(24, 58, "统计窗口：2026-08-29 至 2026-09-27 ｜ 平台：全部 ｜ 一级话题：全部 ｜ 风险等级：全部", 11, MUT))
t2.append(f'<rect x="24" y="70" width="720" height="92" rx="12" fill="{SUR}" stroke="{BRD}"/>')
t2.append(T(40, 96, "时间窗 [近 30 天 ▾]   平台 [全部 ▾]", 12, MUT))
t2.append(T(40, 124, "一级话题 [全部 ▾]   风险等级 [全部 ▾]   重置", 12, MUT))
t2.append(T(40, 150, "自定义时显示 起 [ ] 止 [ ]", 11, "#9CA3AF"))
for i, (t, v) in enumerate([("线索总量（条）", "6,304"), ("首次研判达标率（%）", "86.7%"), ("处置达标率（%）", "84.7%"), ("情绪分（满分 5 分）", "3.0")]):
    x = 24 + (i % 2) * 368
    y = 174 + (i // 2) * 96
    t2.append(kpi(x, y, 352, 86, t, "两列布局", v))
t2.append(card(24, 378, 720, 200, "按日线索量趋势（上下堆叠）"))
t2.append(card(24, 590, 720, 190, "一级话题分布（Top8 + 其他）"))
t2.append(card(24, 792, 720, 110, "星期 × 小时热度（7×24）"))
t2.append(T(24, 930, "继续向下：班组达标率 → 监测员散点 → 最近 10 条（上下排布）→ 超时明细表（容器内横向滚动）", 11, MUT))
t2.append(T(24, 956, "页面整体无横向滚动条；768 宽 KPI 卡两列、图表一列。", 11, MUT))
t2.append("</svg>")
(OUT / "02_布局_768x1024.svg").write_text("\n".join(t2), encoding="utf-8")

# ---------- 03 色板与间距 ----------
t3 = [f'<svg xmlns="http://www.w3.org/2000/svg" width="900" height="520" viewBox="0 0 900 520" font-family="{FONT}">']
t3.append(f'<rect width="900" height="520" fill="{BG}"/>')
t3.append(T(32, 46, "样式规范：色板 · 间距 · 圆角", 22, TXT, "bold"))
pairs = [("背景 #FAF7F2", BG), ("卡片 #FFFFFF", SUR), ("主色 #2563EB", PRI), ("强调 #F59E0B", ACC), ("正文 #1F2937", TXT), ("次要 #6B7280", MUT), ("边框 #E5E7EB", BRD)]
for i, (name, c) in enumerate(pairs):
    x = 32 + i * 120
    t3.append(f'<rect x="{x}" y="70" width="104" height="64" rx="12" fill="{c}" stroke="{BRD}"/>')
    t3.append(T(x, 152, name, 11, "#374151"))
t3.append(T(32, 200, "平台色（趋势折线）：微博 #E4572E ｜ 新闻客户端 #2E86AB ｜ 微信公众号 #2A9D8F ｜ 地方论坛 #8B5CF6 ｜ 合计 #111827 虚线", 12, "#374151"))
t3.append(T(32, 236, "间距：页面内边距 24px ｜ 卡片圆角 12px ｜ 卡片内边距 16px ｜ 栅格间距 24px", 12, "#374151"))
t3.append(T(32, 272, "字号：标题 22 ｜ 卡片数值 24–28 bold ｜ 卡片标题 12 muted ｜ 正文 13 ｜ 小字 11", 12, "#374151"))
t3.append(f'<rect x="32" y="300" width="836" height="60" rx="12" fill="{SUR}" stroke="{BRD}"/>')
t3.append(T(48, 336, "卡片示例：上方名称 + 口径小字，下方数值 + 较上一周期 ▲/▼ 变化", 12, MUT))
t3.append(T(32, 396, "响应式：≥900px 五列 KPI；<900px 两列；图表两列→一列。", 12, "#374151"))
t3.append(T(32, 424, "表格：超时明细 11 列，容器 overflow-x auto；行悬停浅底；数值右对齐、文本左对齐。", 12, "#374151"))
t3.append("</svg>")
(OUT / "03_样式_色板与间距.svg").write_text("\n".join(t3), encoding="utf-8")
print("design svg ok")
