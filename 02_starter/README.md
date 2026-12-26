# 02_starter · 起手稿（带 2 处单点缺陷）

本目录 = `03_reference` 的参考实现 + 两处刻意注入的缺陷，作为「改前起点」与突变体基线：

| 编号 | 位置 | 缺陷 | 应该由哪些断言杀死 |
|---|---|---|---|
| D1 | `src/agg/aggregate.ts` `resolveWindow` | 不校验自定义区间（缺值/非法日期/起晚于止/越界/超 80 天一律当合法） | W1-invalid-range-flag、W3-out-of-range-flag |
| D2 | `src/data/clean.ts` | 二次发酵只看 `is_reignited` 字段、不并事件表 | S7-reignite-from-event、K5-reignite-rate |

期望：`cd 03_reference && TARGET=02_starter npx tsx ../04_verifier/verify.ts` → **exit 1（4 条 FAIL）**。
