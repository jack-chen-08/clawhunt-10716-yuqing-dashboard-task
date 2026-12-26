# 10716 · 舆情监测数据看板（四态题包 · 参考解答）

一句话：给 5 份舆情监测 CSV + 3 轮自然语言需求，交付一个可运行、可交互、可验收的纯前端看板；本包把参考解升级为**四态 + 突变体**——起手稿带 2 处独立缺陷，参考解与 2 个等价实现全绿，2 个突变体必被杀死，判分由 36 条断言的验收器 + 18 条 Playwright 用例一键复跑。

## 目录树

```
交付_10716/
├── 01_requirement/              # 第 1 轮原始需求 + 第 2/3 轮演进 + 验收口径
├── 02_input/
│   ├── data/                    # 5 份 CSV + _generation_facts.json（生成端事实台账）
│   ├── docs/                    # 字段字典.md、数据说明.md（脏数据 10 类逐项列明）
│   ├── design/                  # 3 张自绘 SVG 参考稿（1280 / 768 布局 + 色板间距）
│   └── scripts/gen_data.py      # 固定种子 20260710 可复现生成脚本
├── 02_starter/                  # 起手稿：参考解 + 2 处单点缺陷（D1/D2）→ verify exit 1
├── 03_reference/                # 参考实现（Vite+React+TS，手写 SVG 图表）→ verify exit 0 · 18 passed
├── 04_rubric/                   # rubric.json（机读 18 条）+ rubric.md（对照表）
├── 04_verifier/verify.ts        # 纯 node + tsx 验收器（36 条断言，无需浏览器）
├── 05_license/                  # 授权说明 + 传递依赖许可清单（license-checker 现算）
├── variants/alt_1/              # 等价实现①：clean.ts 独立重写 → exit 0
├── variants/alt_2/              # 等价实现②：urlState.ts 独立重写 → exit 0
├── mutants/m1_no_invalid_guard/ # 突变体①：仅回退 D1 → exit 1（W1/W3 FAIL）
├── mutants/m2_no_reignite_event_merge/  # 突变体②：仅回退 D2 → exit 1（S7/K5 FAIL）
├── evidence/                    # verify 逐 target 日志 + Playwright 日志 + 两档首屏截图
├── _build/                      # 四态构建脚本 build_four_states.py、run_all.sh、PROGRESS.md
├── MANIFEST.sha256              # 包内文件校验和
├── RUN_LOG.md                   # 复跑记录
└── README.md
```

## 判分与复跑

```bash
# 1) 数据与基准（可选；已随包提供）
python3 02_input/scripts/gen_data.py --seed 20260710 --out 02_input/data
cd 03_reference && npm ci && npm run kpi && npm run fixtures && npm run build

# 2) 纯 node 验收器（四态逐 target）
cd 03_reference
for t in 02_starter 03_reference variants/alt_1 variants/alt_2 mutants/m1_no_invalid_guard mutants/m2_no_reignite_event_merge; do
  TARGET=$t npx tsx ../04_verifier/verify.ts | tail -1; echo "exit=$?"
done

# 3) 浏览器验收 + rubric 校验
npx playwright test --reporter=line      # 18 passed
npx tsx tools/check_rubric.ts            # PASS rubric: 18 条 {"visual":6,"functional":8,"quantitative":4} auto=18
```

## 实跑结果（证据在 `evidence/`）

| 序 | target | verify 结果 | 证据文件 |
|---|---|---|---|
| 01 | 02_starter | **exit 1** — FAIL S7 / K5 / W1 / W3（4 条） | `evidence/verifier_02_starter.txt` |
| 02 | 03_reference | exit 0 — 36 passed | `evidence/verifier_03_reference.txt` |
| 03 | variants/alt_1 | exit 0 — 36 passed | `evidence/verifier_variants_alt_1.txt` |
| 04 | variants/alt_2 | exit 0 — 36 passed | `evidence/verifier_variants_alt_2.txt` |
| 05 | mutants/m1_no_invalid_guard | **exit 1** — FAIL W1 / W3 | `evidence/verifier_mutants_m1_no_invalid_guard.txt` |
| 06 | mutants/m2_no_reignite_event_merge | **exit 1** — FAIL S7 / K5 | `evidence/verifier_mutants_m2_no_reignite_event_merge.txt` |
| 07 | 参考解 Playwright | 18 passed | `evidence/playwright_03_reference.txt` |
| 08 | 首屏截图 | 1280×800 / 768×1024 | `evidence/首屏_1280x800.png`、`evidence/首屏_768x1024.png` |

## 硬闸自检

- 无 `__pycache__`、无 `node_modules`、无 `dist`、无 `test-results` 入库（打包/压缩前请排除；本包目录内已清理）。
- 数据固定种子可复现；期望值全部由脚本复算（`kpi_baseline.json` / `tests/fixtures.json`），无手写常量。
- 全中文文档与注释；CSV 为 UTF-8、LF、无 BOM。
