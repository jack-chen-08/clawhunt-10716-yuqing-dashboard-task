#!/usr/bin/env python3
"""构建 舆情监测数据看板 四态 + 突变体（02_starter / mutants m1,m2 / variants alt_1,alt_2）。
只写本包内文件。可重复执行（幂等：先删再建）。
- 02_starter = 03_reference + 两处单点缺陷：
    D1  aggregate.ts resolveWindow 去掉自定义区间校验（非法区间不报错）
    D2  clean.ts     忽略事件表的「二次发酵」，只看 is_reignited 字段
- mutants = 03_reference 全量 + 单文件回退到 starter（一缺陷一只 → 各自必被验死）
- variants = 03_reference 全量 + 单文件等价独立实现（clean.ts / urlState.ts）
"""
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
REF = ROOT / "03_reference"
IGN = shutil.ignore_patterns("node_modules", "dist", "test-results", "tsconfig.tsbuildinfo", ".last-run.json")


def copytree(src: Path, dst: Path):
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(src, dst, ignore=IGN)


def make_starter():
    d = ROOT / "02_starter"
    copytree(REF, d)

    # D1：去掉自定义区间校验
    p = d / "src/agg/aggregate.ts"
    s = p.read_text(encoding="utf-8")
    start = s.index("  if (!isIsoDate(from) || !isIsoDate(to)) {")
    end = s.index("  return { from, to, invalid: false, message: '' };\n}", start)
    s = s[:start] + "  // 缺陷(D1)：不校验自定义区间（缺值/非法日期/起晚于止/越界/超 80 天 一律当合法）\n" + s[end:]
    s = s.replace("  if (span > MAX_WINDOW_DAYS) return { from, to, invalid: true, message: `区间跨度不得超过 ${MAX_WINDOW_DAYS} 天` };\n", "")
    p.write_text(s, encoding="utf-8")

    # D2：忽略事件表，只看字段
    p = d / "src/data/clean.ts"
    s = p.read_text(encoding="utf-8")
    old = "    const byEvent = reigniteEventIds.has(o.clue_id);"
    assert old in s
    s = s.replace(old, "    const byEvent = false; // 缺陷(D2)：不并事件表，只看 is_reignited 字段")
    p.write_text(s, encoding="utf-8")

    (d / "README.md").write_text(
        "# 02_starter · 起手稿（带 2 处单点缺陷）\n\n"
        "本目录 = `03_reference` 的参考实现 + 两处刻意注入的缺陷，作为「改前起点」与突变体基线：\n\n"
        "| 编号 | 位置 | 缺陷 | 应该由哪些断言杀死 |\n|---|---|---|---|\n"
        "| D1 | `src/agg/aggregate.ts` `resolveWindow` | 不校验自定义区间（缺值/非法日期/起晚于止/越界/超 80 天一律当合法） | W1-invalid-range-flag、W3-out-of-range-flag |\n"
        "| D2 | `src/data/clean.ts` | 二次发酵只看 `is_reignited` 字段、不并事件表 | S7-reignite-from-event、K5-reignite-rate |\n\n"
        "期望：`cd 03_reference && TARGET=02_starter npx tsx ../04_verifier/verify.ts` → **exit 1（4 条 FAIL）**。\n",
        encoding="utf-8",
    )


def build():
    make_starter()

    for name, rel in [
        ("m1_no_invalid_guard", "src/agg/aggregate.ts"),
        ("m2_no_reignite_event_merge", "src/data/clean.ts"),
    ]:
        d = ROOT / "mutants" / name
        copytree(REF, d)
        shutil.copy2(ROOT / "02_starter" / rel, d / rel)
        (d / "README.md").write_text(
            f"# mutants/{name} · 突变体\n\n"
            f"= `03_reference` 全量 + `{rel}` 单文件回退到 `02_starter` 版本（只带一处缺陷）。\n\n"
            f"期望：`TARGET=mutants/{name}` 跑 `04_verifier/verify.ts` → **exit 1**（该缺陷对应的断言 FAIL，其余通过）。\n\n"
            + (d / "README.md").read_text(encoding="utf-8"),
            encoding="utf-8",
        )

    for name, rel, src_file in [
        ("alt_1", "src/data/clean.ts", HERE / "alt1_clean.ts"),
        ("alt_2", "src/utils/urlState.ts", HERE / "alt2_urlstate.ts"),
    ]:
        d = ROOT / "variants" / name
        copytree(REF, d)
        shutil.copy2(src_file, d / rel)
        (d / "README.md").write_text(
            f"# variants/{name} · 等价实现\n\n"
            f"= `03_reference` 全量 + `{rel}` 用独立写法重写（对外 API 与结果一致）。\n\n"
            f"期望：`TARGET=variants/{name}` 跑 `04_verifier/verify.ts` → **exit 0**（36 条全过）。\n\n"
            + (d / "README.md").read_text(encoding="utf-8"),
            encoding="utf-8",
        )

    print("BUILD OK", flush=True)


if __name__ == "__main__":
    build()
