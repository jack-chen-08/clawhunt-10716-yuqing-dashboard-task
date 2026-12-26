import { dateStr, parseCsv, parseLocalMs, toObjects } from './csv';
import type { Analyst, AlertRule, Channel, CleanStats, Clue, Dataset, Priority, Site } from './types';

/** 42 个合法细分话题（字典内），字典外的错字/别名统一归入「其他」 */
export const KNOWN_L2 = new Set<string>([
  '入园秩序', '游客投诉', '服务态度', '排队时长',
  '客房卫生', '隔音噪音', '前台服务', '房价波动',
  '票价调整', '优惠兑现', '退票规则', '套票争议',
  '垃圾清运', '公厕卫生', '空气质量', '绿化养护',
  '停车位', '摆渡车', '道路指引', '班次延误',
  '食品卫生', '价格虚高', '口味评价', '等位时长',
  '讲解质量', '强制消费', '行程变更', '导游态度',
  '商品质量', '溢价争议', '授权正版', '包装破损',
  '设施安全', '人流管控', '应急响应',
  '电梯故障', '卫生间设施', '标识缺失',
  '退改手续费', '不可退条款', '改期限制',
  '演出质量', '活动取消',
]);

export const CHANNELS: Channel[] = ['微博', '新闻客户端', '微信公众号', '地方论坛'];
export const PRIORITIES: Priority[] = ['L1', 'L2', 'L3', 'L4'];

export interface RawTexts {
  clues: string;
  analysts: string;
  events: string;
  rules: string;
  sites: string;
}

export function buildDataset(t: RawTexts): Dataset {
  // ---- 事件表：只取「二次发酵」事件所属线索（口径：事件表为准，字段缺记时以事件补） ----
  const evLines = t.events.replace(/^\uFEFF/, '').split(/\r?\n/);
  const evHead = evLines[0].split(',');
  const evIdIdx = evHead.indexOf('clue_id');
  const evTypeIdx = evHead.indexOf('event_type');
  const reigniteEventIds = new Set<string>();
  let eventRows = 0;
  for (let i = 1; i < evLines.length; i++) {
    const ln = evLines[i];
    if (!ln) continue;
    eventRows += 1;
    const f = ln.split(',');
    if (f[evTypeIdx] === '二次发酵') reigniteEventIds.add(f[evIdIdx]);
  }

  // ---- 线索表清洗 ----
  const rawClues = toObjects(parseCsv(t.clues));
  const seen = new Set<string>();
  const clues: Clue[] = [];
  let duplicateRows = 0;
  let badDisposedRows = 0;
  let utcConvertedRows = 0;
  let sentimentZeroRows = 0;
  let unknownTopicL2Rows = 0;
  let reigniteFromEvent = 0;
  let crossMidnightRows = 0;

  for (const o of rawClues) {
    if (seen.has(o.clue_id)) {
      duplicateRows += 1;
      continue;
    }
    seen.add(o.clue_id);

    if (/Z$/.test(o.created_at)) utcConvertedRows += 1;
    const createdMs = parseLocalMs(o.created_at);
    if (Number.isNaN(createdMs)) continue;

    const firstReviewMs = o.first_review_at ? parseLocalMs(o.first_review_at) : null;
    const disposedMs = o.disposed_at ? parseLocalMs(o.disposed_at) : null;
    const closedMs = o.closed_at ? parseLocalMs(o.closed_at) : null;

    // 脏数据：处置时间早于创建时间 —— 时间线不可能成立，整行剔除
    if (disposedMs !== null && disposedMs < createdMs) {
      badDisposedRows += 1;
      continue;
    }

    let sentiment: number | null = null;
    if (o.sentiment !== '' && o.sentiment !== undefined) {
      const v = Number(o.sentiment);
      if (v >= 1 && v <= 5) sentiment = v;
      else sentimentZeroRows += 1; // 0 或越界 = 未评，按空值处理
    }

    let topicL2 = o.topic_l2;
    if (!KNOWN_L2.has(topicL2)) {
      topicL2 = '其他';
      unknownTopicL2Rows += 1;
    }

    const flagReignited = (o.is_reignited === '1' ? 1 : 0) as 0 | 1;
    const byEvent = false; // 缺陷(D2)：不并事件表，只看 is_reignited 字段
    if (!flagReignited && byEvent) reigniteFromEvent += 1;

    if (closedMs !== null && dateStr(closedMs) !== dateStr(createdMs)) crossMidnightRows += 1;

    clues.push({
      clueId: o.clue_id,
      channel: o.channel as Channel,
      authorTier: o.author_tier,
      siteCode: o.site_code,
      monitorLine: o.monitor_line,
      topicL1: o.topic_l1,
      topicL2,
      priority: o.priority as Priority,
      createdMs,
      firstReviewMs,
      disposedMs,
      closedMs,
      status: o.status,
      analystId: o.analyst_id,
      sentiment,
      flagReignited,
      reigniteCount: Number(o.reignite_count || 0),
      sourceTopicId: o.source_topic_id,
      reignited: flagReignited === 1 || byEvent,
    });
  }

  clues.sort((a, b) => a.createdMs - b.createdMs || (a.clueId < b.clueId ? -1 : 1));

  const analysts: Analyst[] = toObjects(parseCsv(t.analysts)).map((o) => ({
    analystId: o.analyst_id,
    shift: o.shift,
    beat: o.beat,
    joinCohort: o.join_cohort,
    isNightShift: o.is_night_shift === '1',
    active: o.active === '1',
    city: o.city,
  }));

  const rules: AlertRule[] = toObjects(parseCsv(t.rules)).map((o) => ({
    monitorLine: o.monitor_line,
    priority: o.priority as Priority,
    firstReviewLimitMin: Number(o.first_review_limit_min),
    disposeLimitHour: Number(o.dispose_limit_hour),
  }));

  const sites: Site[] = toObjects(parseCsv(t.sites)).map((o) => ({
    siteCode: o.site_code,
    siteName: o.site_name,
    city: o.city,
    timezone: o.timezone,
  }));

  const stats: CleanStats = {
    clueRows: rawClues.length,
    duplicateRows,
    badDisposedRows,
    utcConvertedRows,
    sentimentZeroRows,
    unknownTopicL2Rows,
    reigniteFromEvent,
    eventRows,
    crossMidnightRows,
  };

  return { clues, analysts, rules, sites, stats };
}
