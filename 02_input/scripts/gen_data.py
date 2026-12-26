#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""数据生成脚本：舆情监测数据看板题包（五份 CSV，固定种子可复现）。

用法：
  python3 02_input/scripts/gen_data.py --seed 20260710 --out 02_input/data

输出（UTF-8，LF，无 BOM）：
  clues.csv        线索主表（17,280 行，含 39 行整行重复）
  analysts.csv     监测员档案（128 行，含 5 名离职留档）
  clue_events.csv  流转事件表（86,400 行，每条线索 5 条事件）
  alert_rules.csv  预警规则表（24 行：6 条监测线 × 4 个风险等级）
  sites.csv        监测站点表（36 行，含时区字段）
  _generation_facts.json  生成端事实（只记事实，不做统计）

生成规则见 02_input/docs/数据说明.md；字段口径见 02_input/docs/字段字典.md。
"""
import argparse
import csv
import json
import os
import random
from datetime import datetime, timedelta

START = datetime(2026, 7, 10, 0, 0, 0)
END = datetime(2026, 9, 27, 23, 59, 59)  # 共 80 个自然日

CHANNELS = ["微博", "新闻客户端", "微信公众号", "地方论坛"]
CHANNEL_W = [0.35, 0.30, 0.20, 0.15]

AUTHOR_TIERS = ["散客", "认证账号", "媒体账号", "官方账号"]
AUTHOR_W = [0.68, 0.17, 0.09, 0.06]

MONITOR_LINES = ["景区", "酒店", "旅行社", "文创", "餐饮", "交通"]
MONITOR_W = [0.24, 0.20, 0.16, 0.12, 0.16, 0.12]

PRIORITIES = ["L1", "L2", "L3", "L4"]
PRIORITY_W = [0.10, 0.25, 0.40, 0.25]

# 12 个话题分类 / 42 个细分话题（归属唯一）
TOPIC_L2 = {
    "景区服务": ["入园秩序", "游客投诉", "服务态度", "排队时长"],
    "住宿体验": ["客房卫生", "隔音噪音", "前台服务", "房价波动"],
    "门票价格": ["票价调整", "优惠兑现", "退票规则", "套票争议"],
    "环境卫生": ["垃圾清运", "公厕卫生", "空气质量", "绿化养护"],
    "交通接驳": ["停车位", "摆渡车", "道路指引", "班次延误"],
    "餐饮质量": ["食品卫生", "价格虚高", "口味评价", "等位时长"],
    "导游服务": ["讲解质量", "强制消费", "行程变更", "导游态度"],
    "文创商品": ["商品质量", "溢价争议", "授权正版", "包装破损"],
    "安全秩序": ["设施安全", "人流管控", "应急响应"],
    "设施设备": ["电梯故障", "卫生间设施", "标识缺失"],
    "退改纠纷": ["退改手续费", "不可退条款", "改期限制"],
    "活动体验": ["演出质量", "活动取消"],
}
TOPIC_L1 = list(TOPIC_L2.keys())
TOPIC_L1_W = [0.11, 0.11, 0.09, 0.09, 0.08, 0.09, 0.07, 0.07, 0.08, 0.07, 0.07, 0.07]

# 10 行错字细分话题（不在字典内，归入「其他」）
TOPIC_L2_TYPOS = [
    "客房卫卫", "入园次序", "门票价各", "交通接泊", "导游讲角",
    "文创商口", "安全只序", "电梯故樟", "退改手继", "活动取销",
]

SHIFTS = ["一班", "二班", "三班", "夜班"]
BEATS = ["品牌", "竞品", "政策", "民生"]
CITIES = ["广州", "佛山", "东莞"]

STATUSES = ["已关闭", "待复核", "处理中", "待处理"]
STATUS_W = [0.80, 0.08, 0.08, 0.04]

# 预警规则（6 监测线 × 4 风险等级）：首次研判时限（分钟）/处置时限（小时）
FIRST_LIMIT_MIN = {"L1": 15, "L2": 30, "L3": 60, "L4": 120}
DISPOSE_LIMIT_HOUR = {"L1": 4, "L2": 8, "L3": 24, "L4": 48}

# 时段权重：9-11 时与 19-21 时双峰
HOUR_W = [1.0] * 24
for _h in (9, 10):
    HOUR_W[_h] = 4.0
for _h in (19, 20):
    HOUR_W[_h] = 4.0
for _h in (0, 1, 2, 3, 4, 5, 6, 7):
    HOUR_W[_h] = 0.6

N_CLUES_FILE = 17280
N_DUP_ROWS = 39
N_ANALYSTS = 128
N_SITES = 36
N_UTC_ROWS = 31
N_SENTIMENT_ZERO = 22
N_CLOSED_NO_REVIEW = 16
N_DISPOSED_BAD = 10
N_TOPIC_TYPO = 10
N_REIGNITE_EVENT_ONLY = 24
N_INACTIVE_ANALYSTS = 5


def fmt(dt):
    return dt.strftime("%Y-%m-%d %H:%M:%S")


def weighted(rng, items, weights):
    total = sum(weights)
    r = rng.random() * total
    acc = 0.0
    for it, w in zip(items, weights):
        acc += w
        if r <= acc:
            return it
    return items[-1]


def gen_sites(rng):
    rows = []
    for i in range(N_SITES):
        city = CITIES[i % 3]
        district = ["天河", "禅城", "南城"][i % 3]
        code = f"S{i + 1:03d}"
        rows.append({
            "site_code": code,
            "site_name": f"{city}{district}监测站{i // 3 + 1:02d}",
            "city": city,
            "timezone": "Asia/Shanghai",
        })
    return rows


def gen_analysts(rng):
    rows = []
    cohorts = [f"{y}Q{q}" for y in (2023, 2024, 2025) for q in (1, 2, 3, 4)]
    for i in range(N_ANALYSTS):
        aid = f"A{i + 1:03d}"
        shift = SHIFTS[i % 4]
        rows.append({
            "analyst_id": aid,
            "shift": shift,
            "beat": BEATS[i % 4],
            "join_cohort": cohorts[i % len(cohorts)],
            "is_night_shift": 1 if shift == "夜班" else 0,
            "active": 0 if i >= N_ANALYSTS - N_INACTIVE_ANALYSTS else 1,
            "city": CITIES[i % 3],
        })
    return rows


def gen_rules():
    rows = []
    for line in MONITOR_LINES:
        for p in PRIORITIES:
            rows.append({
                "monitor_line": line,
                "priority": p,
                "first_review_limit_min": FIRST_LIMIT_MIN[p],
                "dispose_limit_hour": DISPOSE_LIMIT_HOUR[p],
                "note": "用时严格小于时限为达标，等于时限算超时",
            })
    return rows


def day_weights():
    ws = []
    d = START
    while d <= END:
        weekend = d.weekday() >= 5
        ws.append(0.6 if weekend else 1.4)
        d += timedelta(days=1)
    return ws


def gen_clues(rng, analysts, sites):
    """生成 17,241 条唯一线索 + 39 行整行重复 = 17,280 行。"""
    days = [(START + timedelta(days=i)) for i in range(80)]
    dw = day_weights()
    analyst_ids = [a["analyst_id"] for a in analysts]
    site_codes = [s["site_code"] for s in sites]
    topic_pool = [f"O{rng.randint(1000000000, 9999999999):010d}" for _ in range(300)]
    seq = 0
    uniq = []
    for _ in range(N_CLUES_FILE - N_DUP_ROWS):
        seq += 1
        day = weighted(rng, days, dw)
        hour = weighted(rng, list(range(24)), HOUR_W)
        created = day.replace(hour=hour, minute=rng.randint(0, 59), second=rng.randint(0, 59))
        prio = weighted(rng, PRIORITIES, PRIORITY_W)
        flim = FIRST_LIMIT_MIN[prio]
        dlim = DISPOSE_LIMIT_HOUR[prio] * 60
        status = weighted(rng, STATUSES, STATUS_W)

        p_review = 0.99 if status == "已关闭" else 0.55
        if rng.random() < p_review:
            if rng.random() < 0.86:
                mins = rng.uniform(1, flim - 1)
            else:
                mins = rng.uniform(flim, flim * 2.5)
            first_review = created + timedelta(minutes=round(mins, 2))
        else:
            first_review = None

        p_dispose = 0.88 if status == "已关闭" else 0.42
        if first_review is not None and rng.random() < p_dispose:
            if rng.random() < 0.84:
                mins = rng.uniform(10, dlim - 10)
            else:
                mins = rng.uniform(dlim, dlim * 2.2)
            disposed = created + timedelta(minutes=round(mins, 2))
        else:
            disposed = None

        if status == "已关闭":
            base = disposed if disposed is not None else (first_review if first_review is not None else created)
            closed = max(base, created) + timedelta(minutes=rng.uniform(15, 540))
        else:
            closed = None

        topic_l1 = weighted(rng, TOPIC_L1, TOPIC_L1_W)
        topic_l2 = rng.choice(TOPIC_L2[topic_l1])

        if rng.random() < 0.88:
            sent = weighted(rng, [1, 2, 3, 4, 5], [0.14, 0.22, 0.32, 0.20, 0.12])
        else:
            sent = None

        reignited = 1 if rng.random() < 0.045 else 0
        rcount = rng.randint(1, 3) if reignited else 0
        if rng.random() < 0.55:
            src_topic = rng.choice(topic_pool)
        else:
            src_topic = f"O{rng.randint(1000000000, 9999999999):010d}"

        analyst = "" if (status == "待处理" and rng.random() < 0.7) else rng.choice(analyst_ids)
        uniq.append({
            "clue_id": f"T{seq:08d}",
            "channel": weighted(rng, CHANNELS, CHANNEL_W),
            "author_tier": weighted(rng, AUTHOR_TIERS, AUTHOR_W),
            "site_code": rng.choice(site_codes),
            "monitor_line": weighted(rng, MONITOR_LINES, MONITOR_W),
            "topic_l1": topic_l1,
            "topic_l2": topic_l2,
            "priority": prio,
            "created_at": created,
            "first_review_at": first_review,
            "disposed_at": disposed,
            "closed_at": closed,
            "status": status,
            "analyst_id": analyst,
            "sentiment": sent,
            "is_reignited": reignited,
            "reignite_count": rcount,
            "source_topic_id": src_topic,
        })

    # ---------- 埋入脏数据（逐条记账） ----------
    facts = {}
    idx_closed = [i for i, c in enumerate(uniq) if c["status"] == "已关闭" and c["first_review_at"] is not None]
    rng.shuffle(idx_closed)
    for i in idx_closed[:N_CLOSED_NO_REVIEW]:
        uniq[i]["first_review_at"] = None
    facts["closed_no_review_rows"] = N_CLOSED_NO_REVIEW

    cand = [i for i, c in enumerate(uniq) if c["disposed_at"] is not None and c["first_review_at"] is not None]
    rng.shuffle(cand)
    for i in cand[:N_DISPOSED_BAD]:
        uniq[i]["disposed_at"] = uniq[i]["created_at"] - timedelta(minutes=rng.randint(1, 30))
    facts["disposed_before_created_rows"] = N_DISPOSED_BAD

    cand = [i for i, c in enumerate(uniq)
            if c["created_at"].hour < 8 and c["disposed_at"] is None and c["first_review_at"] is None]
    if len(cand) < N_UTC_ROWS:
        cand = [i for i, c in enumerate(uniq) if c["created_at"].hour < 8]
    rng.shuffle(cand)
    for i in cand[:N_UTC_ROWS]:
        uniq[i]["created_at"] = (uniq[i]["created_at"] - timedelta(hours=8)).strftime("%Y-%m-%dT%H:%M:%SZ")
    facts["created_at_utc_rows"] = N_UTC_ROWS

    cand = [i for i, c in enumerate(uniq) if isinstance(c["sentiment"], int)]
    rng.shuffle(cand)
    for i in cand[:N_SENTIMENT_ZERO]:
        uniq[i]["sentiment"] = 0
    facts["sentiment_zero_rows"] = N_SENTIMENT_ZERO

    valid_l2 = set(sum(TOPIC_L2.values(), []))
    cand = [i for i, c in enumerate(uniq) if c["topic_l2"] in valid_l2]
    rng.shuffle(cand)
    for k, i in enumerate(cand[:N_TOPIC_TYPO]):
        uniq[i]["topic_l2"] = TOPIC_L2_TYPOS[k % len(TOPIC_L2_TYPOS)]
    facts["topic_l2_typo_rows"] = N_TOPIC_TYPO

    cand = [i for i, c in enumerate(uniq) if c["is_reignited"] == 1 and c["status"] == "已关闭"]
    rng.shuffle(cand)
    rein_idx = cand[:N_REIGNITE_EVENT_ONLY]
    for i in rein_idx:
        uniq[i]["is_reignited"] = 0
        uniq[i]["reignite_count"] = 0
        uniq[i]["_reignite_event_only"] = True
    facts["reignite_event_only_rows"] = N_REIGNITE_EVENT_ONLY

    dup_pool = [i for i, c in enumerate(uniq) if c["is_reignited"] == 1]
    rng.shuffle(dup_pool)
    rows = uniq + [uniq[i] for i in dup_pool[:N_DUP_ROWS]]
    facts["duplicate_rows"] = N_DUP_ROWS

    cross = 0
    for c in uniq:
        ca = c["created_at"]
        if isinstance(ca, str):
            ca = datetime.strptime(ca[:19], "%Y-%m-%dT%H:%M:%S") + timedelta(hours=8)
        if c["closed_at"] is not None and c["closed_at"].date() != ca.date():
            cross += 1
    facts["cross_midnight_rows"] = cross

    from collections import Counter
    cnt = Counter(c["source_topic_id"] for c in uniq)
    facts["source_topic_dup_groups"] = sum(1 for v in cnt.values() if v >= 2)
    facts["inactive_analysts"] = N_INACTIVE_ANALYSTS

    return rows, uniq, facts


def gen_events(rng, rows, analysts):
    """每条线索 5 条事件 → 17,280 × 5 = 86,400 行。"""
    shift_of = {a["analyst_id"]: a["shift"] for a in analysts}
    ev = []
    seq = 0

    def local(x):
        if isinstance(x, str):
            return datetime.strptime(x[:19], "%Y-%m-%dT%H:%M:%S") + timedelta(hours=8)
        return x

    for c in rows:
        ca = local(c["created_at"])
        actor = c["analyst_id"] or rng.choice(list(shift_of.keys()))
        seq += 1
        ev.append([f"E{seq:09d}", c["clue_id"], "创建", fmt(ca), "system", "", ""])
        seq += 1
        ev.append([f"E{seq:09d}", c["clue_id"], "分派", fmt(ca + timedelta(minutes=rng.randint(1, 12))),
                   actor, "", shift_of.get(actor, "")])
        seq += 1
        if c["first_review_at"] is not None:
            ev.append([f"E{seq:09d}", c["clue_id"], "研判", fmt(c["first_review_at"]), actor, "", ""])
        else:
            ev.append([f"E{seq:09d}", c["clue_id"], "升级", fmt(ca + timedelta(hours=rng.randint(1, 6))),
                       actor, "", shift_of.get(actor, "")])
        seq += 1
        if c["closed_at"] is not None:
            ev.append([f"E{seq:09d}", c["clue_id"], "关闭", fmt(c["closed_at"]), actor, "", ""])
        else:
            ev.append([f"E{seq:09d}", c["clue_id"], "挂起", fmt(ca + timedelta(hours=rng.randint(1, 10))),
                       actor, "", ""])
        seq += 1
        if c.get("_reignite_event_only") or c["is_reignited"] == 1 or c["reignite_count"] > 0:
            base = c["closed_at"] if c["closed_at"] is not None else ca
            ev.append([f"E{seq:09d}", c["clue_id"], "二次发酵",
                       fmt(base + timedelta(hours=rng.uniform(1, 72))), "system", "", ""])
        else:
            typ = rng.choice(["转组", "升级", "挂起"])
            from_s = shift_of.get(actor, "")
            to_s = rng.choice([s for s in SHIFTS if s != from_s]) if typ == "转组" else ""
            ev.append([f"E{seq:09d}", c["clue_id"], typ,
                       fmt(ca + timedelta(minutes=rng.randint(30, 900))), actor, from_s, to_s])
    return ev


def write_csv(path, header, rows):
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(header)
        for r in rows:
            w.writerow(r)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed", type=int, default=20260710)
    ap.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "..", "data"))
    args = ap.parse_args()
    out = os.path.abspath(args.out)
    os.makedirs(out, exist_ok=True)
    rng = random.Random(args.seed)

    sites = gen_sites(rng)
    analysts = gen_analysts(rng)
    rules = gen_rules()
    clues, uniq, facts = gen_clues(rng, analysts, sites)
    events = gen_events(rng, clues, analysts)

    write_csv(os.path.join(out, "sites.csv"), ["site_code", "site_name", "city", "timezone"],
              [[s["site_code"], s["site_name"], s["city"], s["timezone"]] for s in sites])
    write_csv(os.path.join(out, "analysts.csv"),
              ["analyst_id", "shift", "beat", "join_cohort", "is_night_shift", "active", "city"],
              [[a["analyst_id"], a["shift"], a["beat"], a["join_cohort"], a["is_night_shift"],
                a["active"], a["city"]] for a in analysts])
    write_csv(os.path.join(out, "alert_rules.csv"),
              ["monitor_line", "priority", "first_review_limit_min", "dispose_limit_hour", "note"],
              [[r["monitor_line"], r["priority"], r["first_review_limit_min"], r["dispose_limit_hour"],
                r["note"]] for r in rules])
    clue_rows = []
    for c in clues:
        ca = c["created_at"]
        ca = ca if isinstance(ca, str) else fmt(ca)
        clue_rows.append([
            c["clue_id"], c["channel"], c["author_tier"], c["site_code"], c["monitor_line"],
            c["topic_l1"], c["topic_l2"], c["priority"], ca,
            fmt(c["first_review_at"]) if c["first_review_at"] else "",
            fmt(c["disposed_at"]) if c["disposed_at"] else "",
            fmt(c["closed_at"]) if c["closed_at"] else "",
            c["status"], c["analyst_id"],
            "" if c["sentiment"] is None else c["sentiment"],
            c["is_reignited"], c["reignite_count"], c["source_topic_id"],
        ])
    write_csv(os.path.join(out, "clues.csv"),
              ["clue_id", "channel", "author_tier", "site_code", "monitor_line", "topic_l1", "topic_l2",
               "priority", "created_at", "first_review_at", "disposed_at", "closed_at", "status",
               "analyst_id", "sentiment", "is_reignited", "reignite_count", "source_topic_id"],
              clue_rows)
    write_csv(os.path.join(out, "clue_events.csv"),
              ["event_id", "clue_id", "event_type", "event_at", "actor", "from_shift", "to_shift"],
              events)

    facts.update({
        "seed": args.seed,
        "date_start": START.strftime("%Y-%m-%d"),
        "date_end": END.strftime("%Y-%m-%d"),
        "days": 80,
        "rows": {
            "clues.csv": len(clue_rows),
            "analysts.csv": len(analysts),
            "clue_events.csv": len(events),
            "alert_rules.csv": len(rules),
            "sites.csv": len(sites),
        },
        "channel_share": dict(zip(CHANNELS, CHANNEL_W)),
        "peak_hours": [9, 10, 19, 20],
        "unique_clues": len(uniq),
        "expected_valid_clues": len(uniq) - facts["disposed_before_created_rows"],
    })
    with open(os.path.join(out, "_generation_facts.json"), "w", encoding="utf-8") as f:
        json.dump(facts, f, ensure_ascii=False, indent=2)
    print(json.dumps(facts, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
